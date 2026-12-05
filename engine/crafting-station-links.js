(function(root){
 'use strict';
 const KEY='TConstruct:CraftingStation@0',DIR=[[0,-1],[1,0],[0,1],[-1,0]],C=root.CONTENT;
 function canonical(k){return C.canonicalKey(k);}
 function isStation(k){return canonical(k)===KEY;}
 function active(S){return (S&&S.fx&&S.fx.machines||[]).filter(m=>isStation(m.k)&&root.ENTITIES&&ENTITIES.active(m));}
 function deployed(S){return active(S).length>0;}
 function station(S){return active(S)[0]||null;}
 function boardFor(S,st){
  const f=S&&S.fx;if(!f)return null;
  if(!root.BLUEPRINTS)return f;
  const list=f.blueprints||[],id=st&&st.location&&st.location.blueprintId||f.activeBlueprintId;
  if(!list.length)return f;
  return BLUEPRINTS.view(f,list.find(b=>b.id===id)||list[0]);
 }
 function name(k){return typeof nameOf==='function'?nameOf(k):C.item(k)&&C.item(k).name||k;}
 const superViews=new WeakMap();
 function superStore(m){
  let view=superViews.get(m);
  if(!view){view={arr:[m.itemStore||null],sync:function(){m.itemStore=this.arr.find(Boolean)||null;}};superViews.set(m,view);}
  if(!Array.isArray(view.arr))view.arr=[m.itemStore||null];
  if(view.arr[0]!==m.itemStore)view.arr.splice(0,view.arr.length,m.itemStore||null);
  return view.arr;
 }
 function links(S,st){
  if(!S||!st||!root.ENTITIES||!ENTITIES.active(st))return[];
  const board=boardFor(S,st);if(!board)return[];
  const out=[],seen=new Set();
  function add(arr,kind,label,machine,side){
   if(!Array.isArray(arr)||seen.has(arr))return;
   seen.add(arr);out.push({arr,kind,label,machine:machine||null,side:side});
  }
  DIR.forEach(([dx,dy],side)=>{
   const x=st.x+dx,y=st.y+dy,cell=x+','+y;
   let chest=board.chest&&board.chest[cell];
   if(chest&&!Array.isArray(chest.slots)&&root.FACTORY_STATE)chest=FACTORY_STATE.chest(chest);
   if(chest&&Array.isArray(chest.slots))add(chest.slots,'chest','箱子',null,side);
   const m=(board.machines||[]).find(entry=>root.ENTITIES&&ENTITIES.isGrid(entry)&&entry.x===x&&entry.y===y);
   if(!m)return;
   if(root.DRAWER_CONTROLLER&&DRAWER_CONTROLLER.isController(m.k)){
    DRAWER_CONTROLLER.drawers(S,m).forEach(d=>add(d.ins,'drawer',name(d.k)+'（管理器）',d,side));
    return;
   }
   if(root.WAREHOUSE_DRAWERS&&WAREHOUSE_DRAWERS.isDrawer(m)){add(m.ins,'drawer',name(m.k),m,side);return;}
   const spec=root.LINE_STORAGE&&LINE_STORAGE.spec(m);
   if(spec&&!spec.hopper){add(m.ins,'container',name(m.k),m,side);return;}
   const d=root.DEFS&&DEFS.of(m.k);
   if(d&&(d.behavior==='item_storage'||d.storage&&m.itemStore)){add(superStore(m),'super_chest',name(m.k),m,side);return;}
  });
  return out;
 }
 function storages(S){const st=station(S);if(!st)return[];return [st.ins||[]].concat(links(S,st).map(e=>e.arr));}
 function externalStorages(S){const st=station(S);return st?links(S,st).map(e=>e.arr):[];}
 function sync(S){(S&&S.fx&&S.fx.machines||[]).forEach(m=>{const view=superViews.get(m);if(view)view.sync();});}
 root.CRAFTING_STATION_LINKS={key:KEY,isStation,active,station,deployed,boardFor,links,storages,externalStorages,sync};
})(typeof window!=='undefined'?window:globalThis);
