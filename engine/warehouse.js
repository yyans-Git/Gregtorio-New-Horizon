/* Matching drawers precede the selected chest for quick deposits. */
(function(root){
 'use strict';
 function ensure(S){
  var state=S.warehouse||(S.warehouse={sequence:0,targetId:null}),used=new Set();
  state.sequence=Math.max(0,Math.floor(Number(state.sequence)||0));
  (S.chests||[]).forEach(function(chest){
   if(!chest.itemStoreId||used.has(chest.itemStoreId)){
    do{chest.itemStoreId='warehouse-'+(++state.sequence);}while(used.has(chest.itemStoreId)||(S.chests||[]).some(function(other){return other!==chest&&other.itemStoreId===chest.itemStoreId;}));
   }
   used.add(chest.itemStoreId);
  });
  if(!used.has(state.targetId))state.targetId=(S.chests||[])[0]?.itemStoreId||null;
  return state;
 }
 function selected(S){var state=ensure(S);return(S.chests||[]).find(function(c){return c.itemStoreId===state.targetId;})||null;}
 function select(S,id){var state=ensure(S);if(!(S.chests||[]).some(function(c){return c.itemStoreId===id;}))return false;state.targetId=id;return true;}
 function target(S){var chest=selected(S);return chest?{type:'chest',storeId:chest.itemStoreId,group:true}:null;}
 function targets(S,stack){
  var refs=WAREHOUSE_DRAWERS.targets(S,stack),chest=target(S);
  if(chest)refs.push(chest);
  return refs;
 }
  function* stockSources(S) {
    for (const [store, slots] of ENTITIES.storage(S).entries()) {
      for (const [index, stack] of slots.entries()) {
        if (stack) yield {stack, ref:store ? {type:'chest',box:store-1,index} : {type:'bag',index}};
      }
    }
  }

  function organizeDrawers(S) {
    return [...WAREHOUSE_DRAWERS.organize(S, stockSources(S)).values()].reduce((total, n) => total + n, 0);
  }

  function storeItems(S, items, {emptyOnly = false} = {}) {
    if (!items.length) return {ok:false,code:'EMPTY'};
    const cells = [];
    const stacks = [];
    for (const {slots} of S.chests || []) {
      for (const [index, stack] of slots.entries()) {
        if (emptyOnly && stack) continue;
        cells.push({slots,index});
        stacks.push(stack);
      }
    }
    const additions = items.map(item => ({...item,k:CONTENT.canonicalKey(item.k),n:ITEM_TRANSFER.count(item)}));
    const planned = GTTransactions.planOutput(stacks,additions,stacks.length,CORE.maxStack,true);
    if (!planned) return {ok:false,code:'WAREHOUSE_FULL'};
    cells.forEach(({slots,index}, at) => { slots[index] = planned[at]; });
    return {ok:true,moved:additions.reduce((total,item) => total + item.n, 0)};
  }

  function collectDrawer(S, machine) {
    const drawers = WAREHOUSE_DRAWERS;
    const stored = drawers.stored(machine);
    if (!stored) return {ok:false,code:'EMPTY'};
    let room = drawers.available(machine,stored);
    if (!room) return {ok:false,code:'DRAWER_FULL'};
    const destination = drawers.reference(machine);
    const key = CONTENT.canonicalKey(stored.k);
    let moved = 0;
    for (const {stack,ref} of stockSources(S)) {
      if (!drawers.canStore(stack) || CONTENT.canonicalKey(stack.k) !== key) continue;
      const result = ITEM_TRANSFER.move(S,ref,destination,{n:room,swap:false});
      if (result.ok) {
        moved += result.moved;
        room -= result.moved;
        if (!room) break;
      }
    }
    return moved ? {ok:true,moved,key} : {ok:false,code:'NO_MATCH'};
  }

 root.WAREHOUSE={ensure:ensure,selected:selected,select:select,target:target,targets:targets,organizeDrawers:organizeDrawers,storeItems:storeItems,collectDrawer:collectDrawer};
})(typeof window!=='undefined'?window:globalThis);

STATE_SCHEMA.register("warehouse",["warehouse"]);
