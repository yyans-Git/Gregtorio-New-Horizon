(function(root){
 'use strict';
 var KEY='StorageDrawers:controller@0',RANGE=4,C=root.CONTENT;
 function canonical(k){return C.canonicalKey(k);}
 function isController(k){return canonical(k)===KEY;}
 function drawers(S,m){
  if(!S||!m||!isController(m.k)||!root.ENTITIES||!ENTITIES.active(m)||!ENTITIES.isGrid(m))return[];
  var blueprintId=m.location&&m.location.blueprintId||S.fx&&S.fx.activeBlueprintId;
  return (S.fx&&S.fx.machines||[]).filter(function(d){
   if(d===m||!root.WAREHOUSE_DRAWERS||!WAREHOUSE_DRAWERS.isDrawer(d)||!ENTITIES.active(d)||!ENTITIES.isGrid(d))return false;
   if((d.location&&d.location.blueprintId||S.fx.activeBlueprintId)!==blueprintId)return false;
   return Math.max(Math.abs(d.x-m.x),Math.abs(d.y-m.y))<=RANGE;
  });
 }
 function nameOf_(k){return typeof nameOf==='function'?nameOf(k):C.item(k)&&C.item(k).name||k;}
 function linkHtml(S,m){
  var list=drawers(S,m);
  if(!list.length)return '<p class="craft-station-empty">周围 4 格内没有抽屉。</p>';
  return list.map(function(d){
   var stacks=(d.ins||[]).filter(Boolean).slice(0,18),total=(d.ins||[]).reduce(function(n,s){return n+(s&&s.n!=null?s.n:1);},0);
   return '<div class="station-link-row"><header>'+(root.iconHtml?iconHtml(d.k,22):'')+'<strong>'+esc(nameOf_(d.k))+'</strong><b>'+total+'</b></header><div class="station-link-items">'+
    (stacks.length?stacks.map(function(s){return '<span class="station-link-item" title="'+esc(nameOf_(s.k))+'">'+(root.iconHtml?iconHtml(s.k,22):'')+(s.n>1?'<i>'+s.n+'</i>':'')+'</span>';}).join(''):'<span class="station-empty">空</span>')+'</div></div>';
  }).join('');
 }
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 var item=C.item(KEY);
 var name=item&&item.name||'抽屉管理器';
 GD.extraMachineDefinitions.push({key:KEY,cat:'drawer_controller',cn:name,entityName:name,tag:'储物',tier:0,volt:0,behavior:'drawer_controller',recipeMap:'none:storage',slots:{in:0,out:0,fluid:0},storage:true,fluidInputTanks:[],fluidOutputTanks:[],energyCapacity:0,startEnergy:0,amperage:0,autoItems:false,autoFluids:false,noFaceSettings:true,supportsCovers:false,runSwitch:false,controlCircuit:false,resetOnDismantle:true,windowWidth:420});
 GD.machines.cats.push({id:'drawer_controller',cn:name,slots:{in:0,out:0,fluid:0},tiers:[{t:0,k:KEY,name:name,tag:'储物'}]});
 DEFS.rebuild();
 ENGINE.registerBehavior('drawer_controller',{gridTick:false,status:function(m,d,make){var n=drawers(root.ENGINE&&ENGINE.state,m).length;return make(n?'stored':'empty',m,'已连接 '+n+' 个抽屉');}});
 if(root.ITEM_STORES)ITEM_STORES.registerEntity('drawer-controller',function(S,m){
  if(!isController(m.k))return null;
  return {views:drawers(S,m).map(function(d){return ITEM_STORES.view(d.uid+':drawer',d.ins,d.ins,{recover:false});})};
 });
 if(root.LINE_STORAGE_UI)LINE_STORAGE_UI.register('drawer_controller',{
  layout:'<div class="craft-station-panel"><div class="craft-station-links"></div></div>',
  refresh:function(body,m){
   var S=root.ENGINE&&ENGINE.state,host=body.querySelector('.craft-station-links'),html=linkHtml(S,m);
   if(host&&host._sig!==html){UI_KIT.patch(host,html);host._sig=html;}
  }
 });
 root.DRAWER_CONTROLLER={key:KEY,range:RANGE,isController:isController,drawers:drawers};
})(typeof window!=='undefined'?window:globalThis);
