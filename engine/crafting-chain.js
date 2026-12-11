(function (root) {
  'use strict';
  const TX = GTTransactions;
  const MAX_BATCHES = 64;
  const MAX_WORK = 4000;
  const MAX_DEPTH = 96;
  const MAX_SHORTAGE_ROUTES = 12;
  const limit = Symbol('crafting chain limit');

  function packed(draft) {
    const bag = draft.storages[0];
    const rest = draft.storages.at(-1).filter(Boolean);
    const next = TX.planOutput(bag,rest,bag.length,k=>CONTENT.maxStack(k),true);
    return next && {...draft,storages:[next,...draft.storages.slice(1,-1)]};
  }

  function plan(S, recipe, stock, {processor, bench, bookmarks = [], batches = 1, reportShortages = false}) {
    if (!MANUAL_WORKBENCH.acceptsRecipe(recipe)) return {ok:false,code:'RECIPE'};
    const candidates = [...new Set(bookmarks)].filter(r=>MANUAL_WORKBENCH.acceptsRecipe(r));
    const candidatesBySlot = new WeakMap();
    const matchesBySlot = new WeakMap();
    function matchesIngredient(alts,key) {
      let matches = matchesBySlot.get(alts);
      if (!matches) matchesBySlot.set(alts,matches=new Map());
      if (!matches.has(key)) matches.set(key,CRAFT_TOOLS.matchesIngredient(alts,key));
      return matches.get(key);
    }
    function producesFor(alts) {
      if (!candidatesBySlot.has(alts)) {
        candidatesBySlot.set(alts,candidates.filter(r=>processor.slotKind(alts).tool
          ? CRAFT_TOOLS.accepts(alts,{k:r.out,n:r.n||1})
          : matchesIngredient(alts,r.out)));
      }
      return candidatesBySlot.get(alts);
    }
    // Reachability ignores counts and tool wear. It can prove a chain is blocked;
    // the transaction planner still decides quantities and competing allocations.
    function canReach(target, draft) {
      const keys = new Set();
      const stock = [];
      function add(stack) {
        if (stack && !stack.entityUid && !keys.has(stack.k)) {
          keys.add(stack.k);
          stock.push(stack);
        }
      }
      draft.storages.forEach(box=>box.forEach(add));
      Object.values(draft.tools||{}).forEach(add);
      // A bookmarked step can return an empty container as a side effect.
      for (const container of GD.containerRegistry||[]) add({k:container.empty,n:1});
      const possible = row=>row.slots.every(alts=>processor.slotKind(alts).tool
        ? stock.some(stack=>CRAFT_TOOLS.accepts(alts,stack))
        : stock.some(stack=>matchesIngredient(alts,stack.k)));
      const pending = new Set(candidates);
      let grown = true;
      while (grown) {
        if (possible(target)) return true;
        const before = keys.size;
        for (const row of pending) if (row!==target && possible(row)) {
          pending.delete(row);
          add({k:row.out,n:row.n||1});
        }
        grown = keys.size!==before;
      }
      return false;
    }

    let work = MAX_WORK;
    function spend() {
      if (--work < 0) throw limit;
    }

    // Use the same matching rules as ordinary crafting, including overlapping substitutions.
    function gaps({stacks,requirements,accepts}, extra) {
      spend();
      return TX.ingredientGaps(extra?[...stacks,extra]:stacks,requirements,accepts);
    }

    function supplyMissing(current, draft, ancestors, input, index) {
      const alternatives = current.slots[index];
      const tool = CRAFT_TOOLS.spec(alternatives);
      const usable = key => CONTENT.item(key) && input.accepts(input.requirements[index],{k:key,n:1}) &&
        !ancestors.some(parent=>CONTENT.canonicalKey(parent.out)===key);
      const choices = tool?[tool.key,...alternatives]:alternatives;
      const key = choices.map(k=>CONTENT.canonicalKey(k)).map(k=>{
        const item = CONTENT.item(k);
        if (item?.meta!==32767) return k;
        return CONTENT.byRawId[item.id]?.map(raw=>CONTENT.canonicalKey(raw))
          .find(value=>CONTENT.item(value)?.meta!==32767&&usable(value))??k;
      }).find(k=>k&&usable(k));
      if (!key) return null;
      const buffer = draft.storages.at(-1);
      const filled = TX.planOutput(buffer,[{k:key,n:1}],buffer.length,k=>CONTENT.maxStack(k),true);
      if (!filled) throw limit;
      const shortages = new Map(draft.shortages);
      const existing = shortages.get(key);
      shortages.set(key,{key,n:(existing?.n||0)+1,label:tool?.name});
      return {...draft,storages:[...draft.storages.slice(0,-1),filled],shortages};
    }

    let problem, shortageProblem;
    const exhausted = new Set();
    const recipeIds = new Map([recipe,...candidates].map((row,index)=>[row,index]));
    function* craft(current, draft, ancestors, visited = new Set()) {
      spend();
      if (ancestors.includes(current)) return;
      if (ancestors.length >= MAX_DEPTH) throw limit;
      const buffer = draft.storages.length-1;
      const result = processor.plan(current,draft.storages,draft.tools,{
        state:S,bench,toolOnlyBoxes:[1],outputBoxes:[buffer],returnBoxes:[buffer],requireOutputSpace:true,
        explainInput:true,matchIngredient:matchesIngredient,
        preferStack:ancestors.length ? stack=>!ancestors.some(parent=>parent.slots.some(alts=>
          matchesIngredient(alts,stack.k))) : undefined,
      });
      const measuring = Boolean(draft.shortages);
      if (result.ok) {
        yield {...draft,storages:result.storages,tools:result.tools,steps:draft.steps+1};
        return;
      }
      if (result.code !== 'INPUT') {
        if (!measuring && !ancestors.length) problem = result;
        if (measuring && !shortageProblem && result.code!=='OUTPUT') shortageProblem=result.code;
        return;
      }
      const missing = result.input.missing;
      if (!measuring && !ancestors.length && problem?.code !== 'OUTPUT' &&
          (!problem?.missing || missing.length<problem.missing.length)) {
        problem = {code:'INPUT',missing:missing.map(i=>current.slots[i])};
      }
      if (!measuring && !ancestors.length && !visited.size && !canReach(current,draft)) return;
      const direct = new Set(missing.flatMap(index=>producesFor(current.slots[index])));
      const signature = JSON.stringify([draft.storages,draft.tools]);
      const branch = JSON.stringify([ancestors.map(row=>recipeIds.get(row)),recipeIds.get(current),
        signature, measuring ? Array.from(draft.shortages,([key,row])=>[key,row.n]) : null]);
      if (visited.has(signature) || exhausted.has(branch)) return;
      const tried = new Set(visited).add(signature);
      const viable = dependency => dependency!==current && !ancestors.includes(dependency);
      function* choices() {
        for (const dependency of direct) if (viable(dependency)) yield dependency;
        // A producer for an allocated slot can free its substitute for an unmatched slot.
        const indirect = new Set(current.slots.flatMap(producesFor));
        for (const dependency of indirect) {
          if (!viable(dependency) || direct.has(dependency)) continue;
          if (gaps(result.input,{k:dependency.out,n:dependency.n||1}).length<missing.length) yield dependency;
        }
      }
      let resolved = false;
      const parents = [...ancestors,current];
      for (const dependency of choices()) {
        for (const next of craft(dependency,draft,parents)) {
          for (const complete of craft(current,next,ancestors,tried)) {
            resolved = true;
            yield complete;
          }
        }
      }
      if (measuring && !resolved) {
        // A missing intermediate is a shopping-list item only when its recipe was not bookmarked.
        const leaf = missing.find(index=>!producesFor(current.slots[index]).length);
        if (leaf!==undefined) {
          const next = supplyMissing(current,draft,ancestors,result.input,leaf);
          if (next) {
            for (const complete of craft(current,next,ancestors,tried)) {
              resolved = true;
              yield complete;
            }
          }
        }
      }
      if (!resolved && !visited.size) exhausted.add(branch);
    }

    function measureShortages() {
      // Run only after a failed manual request, with fresh inventory and a hypothetical supply ledger.
      work = MAX_WORK;
      exhausted.clear();
      const temporary = {storages:[...stock.storages,Array(64).fill(null)],tools:stock.tools,steps:0,shortages:new Map()};
      let best, bestCount = Infinity, routes = 0;
      try {
        for (const result of craft(recipe,temporary,[])) {
          const rows = [...result.shortages.values()];
          const count = rows.reduce((total,row)=>total+row.n,0);
          if (count<bestCount || count===bestCount && rows.length<best.length) {
            best=rows;
            bestCount=count;
          }
          if (count<=1 || ++routes>=MAX_SHORTAGE_ROUTES) break;
        }
      } catch (error) {
        if (error!==limit) throw error;
        if (!best) return {ok:false,code:'LIMIT'};
      }
      return best?.length ? {ok:false,code:'INPUT',shortages:best} : {ok:false,code:shortageProblem||'CHAIN_BLOCKED'};
    }

    let draft = stock, made = 0, steps = 0;
    const count = Math.min(MAX_BATCHES,Math.max(1,Math.floor(batches)||1));
    try {
      while (made<count) {
        problem = null;
        let next;
        const buffer = Array(32).fill(null);
        for (const result of craft(recipe,{...draft,storages:[...draft.storages,buffer],steps:0},[])) {
          const end = packed(result);
          if (end) {next=end;break;}
          problem={code:'OUTPUT'};
        }
        if (!next) break;
        draft=next;
        steps+=next.steps;
        made++;
      }
    } catch (error) {
      if (error !== limit) throw error;
      problem={code:'LIMIT'};
    }
    if (!made) {
      if (reportShortages && (problem?.code==='INPUT' || problem?.code==='LIMIT')) {
        const shortage = measureShortages();
        if (problem.code!=='LIMIT' || shortage.code==='INPUT') return shortage;
      }
      return {ok:false,...(problem||{code:'INPUT'})};
    }
    return {ok:true,storages:draft.storages,tools:draft.tools,made,steps,stopped:problem?.code};
  }

  function shortageGroups(shortages, byOutput) {
    const materials = [], bookmarks = [];
    function hasRecipe(key) {
      return byOutput.get(CONTENT.canonicalKey(key))?.some(MANUAL_WORKBENCH.acceptsRecipe);
    }
    for (const row of shortages) {
      const item = CONTENT.item(row.key);
      const craftable = item && (hasRecipe(row.key) || item.meta===32767 &&
        CONTENT.byRawId[item.id]?.some(hasRecipe));
      (craftable?bookmarks:materials).push(row);
    }
    return {materials,bookmarks};
  }

  root.CRAFTING_CHAIN = {plan,shortageGroups,MAX_BATCHES};
})(globalThis);
