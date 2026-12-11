(function (root) {
  'use strict';
  const TX = GTTransactions;
  const offsets = [[0,-1],[1,0],[0,1],[-1,0]];

  function locate(S, machine) {
    if (!machine || !ENTITIES.isGrid(machine)) return null;
    const factory = BLUEPRINTS.ensure(S);
    const board = factory.blueprints.find(b=>b.id===machine.location.blueprintId);
    if (!board || !BLUEPRINTS.access(S,board.dimension)) return null;
    const index = MULTIBLOCKS.index(BLUEPRINTS.view(factory,board));
    if (index[machine.x+','+machine.y]!==machine) return null;
    return {index,boardId:board.id,machine};
  }

  function link(S, station) {
    if (!CRAFTING_STATION.supported(station)) return null;
    const site = locate(S,station);
    return site && {machine:station,boardId:site.boardId,x:station.x,y:station.y};
  }

  function linkedMachines(station, index) {
    const found = new Set();
    for (const [dx,dy] of offsets) {
      const machine = index[(station.x+dx)+','+(station.y+dy)];
      if (!machine) continue;
      if (DRAWER_CONTROLLER.supported(machine)) {
        for (const drawer of DRAWER_CONTROLLER.drawers(machine,index)) found.add(drawer);
        continue;
      }
      const chest = LINE_STORAGE.spec(machine);
      if ((chest && !chest.hopper) || WAREHOUSE_DRAWERS.isDrawer(machine) ||
          DEFS.of(machine.k)?.behavior==='item_storage') found.add(machine);
    }
    return [...found];
  }

  function endpoints(S,machine) {
    const refs = [];
    function slots(field, kind) {
      const capacity = DEFS.of(machine.k)?.slots[kind] || 0;
      machine[field]?.slice(0,capacity).forEach((stack,index)=>{
        if (!stack) return;
        const endpoint = ITEM_TRANSFER.endpoint(S,{type:'machine',uid:machine.uid,kind,index});
        if (endpoint?.get && !endpoint.locked()) refs.push(endpoint);
      });
    }
    slots('ins','in');
    if (DEFS.of(machine.k)?.behavior==='item_storage') {
      slots('outs','out');
      refs.push({id:machine.uid+':stock',get:()=>machine.itemStore||null,set:stack=>{machine.itemStore=stack;}});
    }
    return refs;
  }

  function resolve(S, context) {
    const station = context?.machine;
    const site = locate(S,station);
    if (!site || site.boardId!==context.boardId || station.x!==context.x || station.y!==context.y) return null;
    const machines = linkedMachines(station,site.index);
    const groups = [station,...machines].map(machine=>({machine,slots:endpoints(S,machine)}));
    return {machines,groups};
  }

  function capture(S, context) {
    const links = context && resolve(S,context);
    if (context && !links) return null;
    const slots = links?.groups.flatMap(group=>group.slots) || [];
    const bag = S.inv, grid = MANUAL_WORKBENCH.ensure(S).slots, tools = S.tools;
    const live = [bag,grid,slots.map(slot=>slot.get())];
    const stock = {storages:TX.clone(live),tools:TX.clone(tools)};
    const slotIds = slots.map(slot=>slot.id);
    const stamp = JSON.stringify([live,tools,slotIds]);

    function commit(next) {
      const fresh = context && resolve(S,context);
      if (context && !fresh) return false;
      const current = fresh?.groups.flatMap(group=>group.slots) || [];
      if (bag!==S.inv || grid!==S.workbench?.slots || tools!==S.tools ||
          stamp!==JSON.stringify([[bag,grid,current.map(slot=>slot.get())],tools,current.map(slot=>slot.id)])) return false;
      const [newBag,newGrid,newStock] = next.storages;
      const changes = [];
      for (let i=0;i<current.length;i++) {
        const before = live[2][i], after = newStock[i];
        if (JSON.stringify(before)===JSON.stringify(after)) continue;
        if (!before || after && (TX.count(after)>TX.count(before) ||
            JSON.stringify({...after,n:before.n})!==JSON.stringify(before))) return false;
        changes.push([current[i],after]);
      }
      for (const [slot,stack] of changes) slot.set(stack);
      for (const [liveBox,nextBox] of [[bag,newBag],[grid,newGrid]]) {
        for (let i=0;i<liveBox.length;i++) {
          if (JSON.stringify(liveBox[i])!==JSON.stringify(nextBox[i])) liveBox[i]=nextBox[i];
        }
      }
      for (const id of Object.keys(tools)) if (!next.tools[id]) delete tools[id];
      for (const [id,stack] of Object.entries(next.tools)) {
        if (JSON.stringify(tools[id])!==JSON.stringify(stack)) tools[id]=stack;
      }
      return true;
    }
    return {stock,commit};
  }

  function available(S,context) {
    const links = resolve(S,context);
    return links && {
      items:links.groups.flatMap(group=>group.slots.map(slot=>slot.get())),
      count:links.machines.length,
    };
  }

  function dashboard(S,machine) {
    const site = locate(S,machine);
    if (!site) return [];
    const machines = DRAWER_CONTROLLER.supported(machine) ? DRAWER_CONTROLLER.drawers(machine,site.index) :
      linkedMachines(machine,site.index);
    return machines.map(m=>({machine:m,items:endpoints(S,m).map(slot=>slot.get()).filter(Boolean)}));
  }

  root.CRAFTING_STATION_LINKS = {link,available,capture,dashboard};
})(globalThis);
