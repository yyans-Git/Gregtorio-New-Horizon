(function (root) {
  'use strict';
  // 0.2.13 keeps the station link/transaction layer and the craft-page hooks.
  // This module only adapts that UI to our CRAFTING_CHAIN engine.
  const empty = Object.freeze([]);
  let context = null, store = null, lastPoll = -Infinity;

  function enter(S,machine) {
    context=CRAFTING_STATION_LINKS.link(S,machine);
    store=null;
    lastPoll=-Infinity;
    return Boolean(context);
  }

  function leave() {
    context=store=null;
  }

  function refresh(S,changed,force = false) {
    const banner = document.querySelector('[data-craft-station-banner]');
    if (context && (force || performance.now()-lastPoll>=350)) {
      lastPoll=performance.now();
      const current=CRAFTING_STATION_LINKS.available(S,context);
      const stamp=current&&JSON.stringify(current);
      if (store?.stamp!==stamp) {
        if (current) store={...current,stamp};
        else leave();
        changed();
      }
    }
    if(!banner)return;
    banner.hidden=!context;
    if (context) {
      const label='合成站（连接 '+(store?.count||0)+' 个储物设备）';
      const title=banner.querySelector('span');
      if (title.textContent!==label) title.textContent=label;
    }
  }

  function bookmarks(S,byId) {
    return [...new Set((S.jei?.bookmarks||[]).map(b=>byId.get(b.recipeId)).filter(Boolean))];
  }

  function capture(S) {
    return CRAFTING_STATION_LINKS.capture(S,context);
  }

  function labelOf(key) {
    if (typeof nameOf==='function') return nameOf(key);
    const item=CONTENT.item(key);
    return item&&item.name||key;
  }

  function missingRows(result) {
    const rows=new Map();
    for (const row of result?.missing||[]) {
      const key=CONTENT.canonicalKey(row.k);
      const current=rows.get(key);
      if (current) current.n+=row.n;
      else rows.set(key,{key,n:row.n,label:labelOf(key)});
    }
    return [...rows.values()];
  }

  function shortageGroups(shortages, byOutput) {
    const materials = [], bookmarks = [];
    function hasRecipe(key) {
      return byOutput?.get(CONTENT.canonicalKey(key))?.some(MANUAL_WORKBENCH.acceptsRecipe);
    }
    for (const row of shortages) {
      const item = CONTENT.item(row.key);
      const craftable = item && (hasRecipe(row.key) || item.meta===32767 &&
        CONTENT.byRawId[item.id]?.some(hasRecipe));
      (craftable?bookmarks:materials).push(row);
    }
    return {materials,bookmarks};
  }

  function command(S,recipe,{processor,byId,operation,batches=1,preferMaterials=false}) {
    const tx=capture(S);
    if (!tx) return {ok:false,code:'SOURCE_CHANGED'};
    if (operation==='fill') {
      const [inv,slots,linked]=tx.stock.storages;
      const tools=tx.stock.tools;
      const draft={inv,tools,bench:S.bench,workbench:{slots}};
      const result=MANUAL_WORKBENCH.fill(draft,recipe,[linked],preferMaterials?MANUAL_WORKBENCH.planPreferred:undefined);
      if (!result.ok) return result;
      return tx.commit({storages:[inv,slots,linked],tools})?result:{ok:false,code:'SOURCE_CHANGED'};
    }
    const config={
      processor,
      storages:tx.stock.storages,
      tools:tx.stock.tools,
      bench:!!context||S.bench>0,
      toolOnlyBoxes:[1],
      // Linked storages are read-only for this transaction: capture() only
      // accepts decreases there, so products go to the player's bag.
      outputBoxes:[0],
      returnBoxes:[0],
      requireOutputSpace:false,
    };
    const selected=operation==='make'?empty:bookmarks(S,byId);
    if (operation==='count') {
      const max=CRAFTING_CHAIN.MAX_COUNT;
      const current=CRAFTING_CHAIN.estimate(S,recipe,{...config,bookmarks:empty,max});
      const automatic=selected.length?CRAFTING_CHAIN.estimate(S,recipe,{...config,bookmarks:selected,max}):current;
      return {ok:true,current,automatic,limited:current>=max||automatic>=max};
    }
    const count=Math.max(1,Math.min(CRAFTING_CHAIN.MAX_COUNT,Math.floor(batches)||1));
    let made=0,steps=0,drops=[],last=null;
    for (let i=0;i<count;i++) {
      const plan=CRAFTING_CHAIN.plan(S,recipe,{...config,bookmarks:selected});
      if (!plan.ok) {last=plan;break;}
      const result=CRAFTING_CHAIN.execute(S,plan,config);
      steps+=result.made||0;
      if (result.drops?.length) drops.push(...result.drops);
      if (!result.ok||result.made!==plan.steps.length) {last=result;break;}
      made++;
    }
    if (made) {
      if (!tx.commit({storages:config.storages,tools:config.tools}))
        return {ok:false,code:'SOURCE_CHANGED',made:0};
      if (drops.length&&root.DROPPED_ITEMS) {
        DROPPED_ITEMS.ensure(S);
        DROPPED_ITEMS.add(S,drops);
      }
    }
    if (!made) {
      const failure=last||{code:'INPUT'};
      const shortages=missingRows(failure);
      return {ok:false,code:failure.code||'INPUT',
        shortages:shortages.length?shortages:undefined};
    }
    return {ok:true,made,steps,drops:drops.length?drops:undefined,
      stopped:last?.code};
  }

  root.CRAFTING_AUTO_UI = {enter,leave,refresh,active:()=>Boolean(context),linked:()=>store?.items||empty,
    command,shortageGroups};
})(globalThis);
