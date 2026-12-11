(function (root) {
  'use strict';

  const key = 'TConstruct:CraftingStation@0';
  const behavior = 'crafting_station';
  const directions = [[0,-1],[1,0],[0,1],[-1,0]];
  const workbenches = new WeakMap();
  const processor = new CraftingProcessor(CONTENT, { isTool: k => Boolean(CRAFT_TOOLS.type(k)) });
  let catalog;

  function ensure(machine) {
    const slots = machine.ins ||= [];
    while (slots.length < 9) slots.push(null);
    return slots;
  }

  function workbench(machine) {
    const slots = ensure(machine);
    let local = workbenches.get(machine);
    if (local?.workbench.slots !== slots) {
      local = { bench: 1, workbench: { slots } };
      workbenches.set(machine, local);
    }
    return local;
  }

  function supported(machine) { return machine?.k === key; }

  function scope(S, station) {
    if (!supported(station) || !ENTITIES.isGrid(station)) return null;
    const fx = BLUEPRINTS.ensure(S);
    const board = fx.blueprints.find(b => b.id === station.location.blueprintId);
    if (!board || !BLUEPRINTS.access(S, board.dimension)) return null;
    const index = MULTIBLOCKS.index(BLUEPRINTS.view(fx,board));
    if (index[station.x+','+station.y] !== station) return null;
    return directions.map(([dx,dy]) => {
      const m = index[(station.x+dx)+','+(station.y+dy)];
      const spec = LINE_STORAGE.spec(m);
      if (!spec || spec.hopper) return null;
      return m;
    });
  }

  function recipeCatalog() {
    if (catalog?.source === GD.craft) return catalog;
    const byId = new Map(), products = new Map(), byName = new Map();
    for (const recipe of GD.craft || []) {
      if (!MANUAL_WORKBENCH.acceptsRecipe(recipe)) continue;
      byId.set(recipe.id,recipe);
      let product = products.get(recipe.out);
      if (!product) {
        const name = GD.items[recipe.out] || CONTENT.item(recipe.out)?.name || recipe.out;
        const title = name.toLowerCase();
        product = {name,title,key:recipe.out.toLowerCase(),variants:[]};
        products.set(recipe.out,product);
        if (!byName.has(title)) byName.set(title,[]);
        byName.get(title).push(product);
      }
      product.variants.push(recipe);
    }
    catalog = {source:GD.craft,byId,products,byName};
    return catalog;
  }

  function* matchingProducts(index, text) {
    const exact = index.byName.get(text) || [];
    yield* exact;
    for (const product of index.products.values()) {
      if (product.title !== text && (product.title.includes(text) || product.key.includes(text))) yield product;
    }
  }

  function supplies(S, station, chests) {
    return [S.inv,ensure(station),...chests.filter(Boolean).map(m => m.ins)];
  }

  function renderRecipe(r) { return {id:r.id,key:r.out,count:r.n||1,ingredients:r.slots.map(a=>a[0])}; }

  function search(S, station, query, page) {
    const text = String(query || '').trim().toLowerCase().slice(0,80);
    if (!text) return {recipes:[],more:false};
    const chests = scope(S,station);
    if (!chests) return {recipes:[],more:false};
    const boxes = supplies(S,station,chests), tools = S.tools || {};
    const orderedStock = CRAFT_TOOLS.ordered(boxes,tools);
    const start = Math.max(0,Number.isSafeInteger(page)?page:0)*12;
    let skipped = 0;
    const recipes = [];
    for (const product of matchingProducts(recipeCatalog(),text)) {
      for (const recipe of product.variants) {
        if (skipped++ < start) continue;
        if (recipes.length === 12) return {recipes,more:true};
        const canMake = processor.plan(recipe,boxes,tools,{state:S,bench:true,checkOnly:true,orderedStock}).ok;
        recipes.push({...renderRecipe(recipe),name:product.name,canMake});
      }
    }
    return {recipes,more:false};
  }

  const ref = (m,index) => ({type:'machine',uid:m.uid,kind:'in',index});
  const fail = code => ({ok:false,code});

  ITEM_TRANSFER.register('craftStationChest',(S,r) => {
    const m = scope(S,ENTITIES.get(S,r.uid))?.[r.side];
    return m?.uid === r.chest ? ITEM_TRANSFER.endpoint(S,ref(m,r.index)) : null;
  });

  function command(S, station, input, returnInput) {
    const chests = scope(S,station);
    if (!chests) return fail('STALE_TARGET');
    const grid = ensure(station), bag = {type:'bag',group:true};
    const index = input.index;
    const validGrid = Number.isInteger(index) && index >= 0 && index < 9;
    if (input.operation === 'supply') {
      const chest = input.side === -1 ? null : chests[input.side];
      if (input.side !== -1 && (!chest || chest.uid !== input.chest)) return fail('SOURCE_CHANGED');
      const from = chest ? ref(chest,input.slot) : {type:'bag',index:input.slot};
      if (!validGrid || !input.identity) return fail('SOURCE_CHANGED');
      return ITEM_TRANSFER.move(S,from,ref(station,index),{n:input.whole?undefined:1,swap:false,identity:input.identity});
    }
    if (input.operation === 'return') {
      if (!validGrid || !input.identity) return fail('SOURCE_CHANGED');
      const source = ref(station,index);
      return returnInput ? returnInput(S,source,input.identity,input.whole) :
        ITEM_TRANSFER.move(S,source,bag,{swap:false,identity:input.identity});
    }
    if (input.operation === 'clear') {
      const moved = grid.reduce((total,stack,i) => total + (stack ? ITEM_TRANSFER.move(S,ref(station,i),bag,{swap:false}).moved || 0 : 0),0);
      return moved ? {ok:true,moved} : fail(grid.some(Boolean)?'OUTPUT':'EMPTY');
    }
    const local = workbench(station);
    let recipe, bindings;
    if (input.operation === 'take') {
      const hit = MANUAL_WORKBENCH.match(local);
      if (!hit || hit.recipe.id !== input.id) return fail('SOURCE_CHANGED');
      recipe = hit.recipe;
      bindings = hit.bindings;
    } else if (input.operation === 'fill' || input.operation === 'make') {
      recipe = recipeCatalog().byId.get(input.id);
      if (!recipe) return fail('RECIPE');
      if (input.operation === 'fill') {
        return MANUAL_WORKBENCH.fill({...local,inv:S.inv,tools:S.tools || {}},recipe,chests.filter(Boolean).map(m => m.ins));
      }
    } else return fail('COMMAND');

    const boxes = bindings ? [grid,S.inv] : supplies(S,station,chests);
    const tools = bindings ? {} : S.tools || {};
    const destination = bindings ? 1 : 0;
    const plan = processor.plan(recipe,boxes,tools,{state:S,bench:true,bindings,
      outputBoxes:[destination],returnBoxes:[destination],returnContainersToSource:true,requireOutputSpace:true});
    if (!plan.ok) return plan;
    processor.commit(plan,boxes,tools);
    return {ok:true,moved:plan.output.n,crafted:{key:plan.output.k,name:GD.items[plan.output.k],count:plan.output.n}};
  }

  const definition = {key,cn:'合成站',cat:behavior,behavior,recipeMap:'none:crafting_station',tier:0,
    volt:0,energyCapacity:0,startEnergy:0,amperage:0,slots:{in:9,out:0,fluid:0},
    preserveItemSlots:true,manualLogistics:true,noFaceSettings:true,supportsCovers:false,
    runSwitch:false,controlCircuit:false,autoItems:false,autoFluids:false,resetOnDismantle:true,windowWidth:430};
  if (CONTENT.item(key)) {
    if (!GD.extraMachineDefinitions.some(d => d.key === key)) GD.extraMachineDefinitions.push(definition);
    DEFS.register(definition);
  }
  ENGINE.registerBehavior(behavior,{ensure,slotAccepts:(m,i,stack)=>!stack.entityUid,tick:()=>false});
  TRANSPORT_PORTS.register({
    supports:c=>supported(c.index[c.cell])?false:undefined,
    resolve:c=>supported(c.index[c.cell])?null:undefined,
  });
  root.CRAFTING_STATION = {key,behavior,supported,scope,search,command,
    result: m => { const hit = MANUAL_WORKBENCH.match(workbench(m)); return hit && renderRecipe(hit.recipe); }};
})(globalThis);
