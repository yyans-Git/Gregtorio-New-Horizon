(function(root) {
  'use strict';

  function restock(S, machine) {
    const kinds = new Set(machine.ins.filter(Boolean).map(stack => CONTENT.canonicalKey(stack.k)));
    if (!kinds.size) return {ok:false,code:'EMPTY'};
    const from = CORE.slotBox(S.inv);
    const to = CORE.slotBox(machine.ins);
    let matched = false;
    let moved = 0;
    for (const [index, stack] of S.inv.entries()) {
      if (!stack || !kinds.has(CONTENT.canonicalKey(stack.k)) || !LINE_STORAGE.accepts(machine,stack.k)) continue;
      matched = true;
      moved += CORE.transferSlot({from,to,index}).moved;
    }
    return moved ? {ok:true,moved} : {ok:false,code:matched?'SLOTS':'NO_MATCH'};
  }

  function organize(S, machine) {
    ENTITIES.normalizePortableTanks(S,machine.ins);
    const keys = [...new Set(machine.ins.filter(Boolean).map(stack => CONTENT.canonicalKey(stack.k)))];
    if (!keys.length) return {ok:false,code:'EMPTY'};
    const order = new Map(ITEM_ORDER.catalog(keys).map((key,index) => [key,index]));
    CORE.organize(machine.ins,(a,b) => order.get(a)-order.get(b));
    return {ok:true};
  }

  function run(S, uid, action) {
    const machine = ENTITIES.get(S,uid);
    if (!machine) return {ok:false,code:'TARGET'};
    const onBoard = ENTITIES.isGrid(machine) && BLUEPRINTS.here(S.fx,machine);
    if (WAREHOUSE_DRAWERS.isDrawer(machine)) {
      const inWarehouse = machine.location?.kind === 'warehouse' && WAREHOUSE_DRAWERS.list(S).includes(machine);
      if (!onBoard && !inWarehouse) return {ok:false,code:'TARGET'};
      if (action === 'collect') return WAREHOUSE.collectDrawer(S,machine);
      if (action === 'remove') return inWarehouse ? WAREHOUSE_DRAWERS.remove(S,uid,{storageOnly:true})
        : ENTITIES.dismantle(S,uid,{storageOnly:true});
      if (action === 'empty') {
        const stored = WAREHOUSE_DRAWERS.stored(machine);
        if (!stored) return {ok:false,code:'EMPTY'};
        const slot = ITEM_TRANSFER.endpoint(S,WAREHOUSE_DRAWERS.reference(machine));
        const result = WAREHOUSE.storeItems(S,[stored],{emptyOnly:true});
        if (result.ok) slot.set(null);
        return result;
      }
    } else if (onBoard && LINE_STORAGE.spec(machine) && !LINE_STORAGE.spec(machine).hopper) {
      if (action === 'restock') return restock(S,machine);
      if (action === 'sort') return organize(S,machine);
      if (action === 'stow') {
        const result = WAREHOUSE.storeItems(S,machine.ins.filter(Boolean));
        if (result.ok) machine.ins.fill(null);
        return result;
      }
    }
    return {ok:false,code:'TARGET'};
  }

  root.LINE_STORAGE_ACTIONS = { run };
})(typeof window !== 'undefined' ? window : globalThis);
