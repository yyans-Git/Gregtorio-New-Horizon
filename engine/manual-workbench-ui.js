(function(root){
 'use strict';
 var hooks,host,mounts,signature='',toolGrid,toolSlots,toolVersion=-1,toolState;
 function craftingToolSlots(){
  var candidates=new Map(),found=new Set(),checked=new Set();
  GD.tools.types.forEach(function(type){
   if(type.use!=='craft'||type.id==='rolling_pin')return;
   type.keys.forEach(function(key){if(key.startsWith('gregtech:')&&CRAFT_TOOLS.rule(key).containerTool)candidates.set(CONTENT.baseKey(key),type.id);});
  });
  var total=new Set(candidates.values()).size;
  for(var recipe of GD.craft){
   if(recipe.station||recipe.width>3||recipe.height>3)continue;
   for(var alternatives of recipe.slots){
    if(checked.has(alternatives))continue;
    var matches=[];
    for(var key of alternatives){
     if(!key.startsWith('gregtech:'))continue;
     var id=candidates.get(CONTENT.baseKey(key));
     if(id&&!found.has(id))matches.push(id);
    }
    if(matches.length&&!MANUAL_WORKBENCH.acceptsRecipe(recipe))continue;
    checked.add(alternatives);
    matches.forEach(function(id){found.add(id);});
   }
   if(found.size===total)break;
  }
  return WORLD_PANELS.equipmentSlots.filter(function(id){return found.has(id);});
 }
 function refreshTools(S){
  var hide=S.ui.page!=='craft';
  if(toolGrid.hidden!==hide)toolGrid.hidden=hide;
  if(hide)return;
  var revision=hooks.stockVersion();
  if(toolState===S&&toolVersion===revision)return;
  toolState=S;toolVersion=revision;
  if(!toolSlots)toolSlots=craftingToolSlots();
  UI_KIT.patch(toolGrid,toolSlots.map(hooks.toolCell).join(''));
 }
 function refresh(){
  if(!host)return;
  var S=hooks.state(),mount=mounts.get(S.ui.page);
  if(!mount)return;
  if(host.parentNode!==mount)mount.prepend(host);
  refreshTools(S);
  var b=MANUAL_WORKBENCH.ensure(S),hit=MANUAL_WORKBENCH.match(S),next=JSON.stringify([MANUAL_WORKBENCH.bench(S),b.slots,hit&&hit.recipe.id]);if(next===signature)return;signature=next;
  host.querySelectorAll('[data-workbench-slot]').forEach(function(el){var i=+el.dataset.workbenchSlot,s=b.slots[i],locked=!MANUAL_WORKBENCH.enabled(S,i),tip=s?hooks.name(s.k):locked?'放置工作台解锁此格':'';el.classList.toggle('locked',locked);el.setAttribute('aria-disabled',String(locked));if(tip)el.setAttribute('data-tip',tip);else el.removeAttribute('data-tip');el.removeAttribute('title');el.setAttribute('aria-label','工作台第 '+(i+1)+' 格'+(tip?'：'+tip:''));UI_KIT.patch(el,s?hooks.icon(s.k,30)+'<span class="n">'+ITEM_TRANSFER.count(s)+'</span>':'');});
  var result=host.querySelector('[data-workbench-result]'),tip=hit?hooks.name(hit.recipe.out)+'\nShift 点击批量合成到背包':'';result.disabled=!hit;if(tip)result.setAttribute('data-tip',tip);else result.removeAttribute('data-tip');result.removeAttribute('title');result.setAttribute('aria-label',hit?hooks.name(hit.recipe.out):'合成产物');UI_KIT.patch(result,hit?hooks.icon(hit.recipe.out,32)+'<span class="n">'+hit.recipe.n+'</span>':'');
 }
 function init(options){hooks=options;host=document.getElementById('manual-workbench');signature='';if(!host)return;
  mounts=new Map([['craft',host.parentNode],['chest',document.getElementById('warehouse-workbench')]]);
  host.innerHTML='<div class="workbench-heading"><strong>手动摆放</strong><button type="button" class="btn" data-workbench-clear="1">材料收回背包</button></div>'+
   '<div class="workbench-row"><div id="workbench-tools-grid" class="workbench-tools-grid" role="group" aria-label="合成工具槽" hidden></div>'+
   '<div class="workbench-combine"><div class="workbench-grid">'+Array.from({length:9},function(_,i){return'<button type="button" class="workbench-slot" data-workbench-slot="'+i+'" data-transfer-ref=\'{"type":"workbench","index":'+i+'}\' aria-label="工作台第 '+(i+1)+' 格"></button>';}).join('')+'</div><span class="workbench-arrow">→</span><button type="button" class="workbench-slot workbench-result" data-workbench-result="1" aria-label="取出合成产物"></button></div></div>';
  toolGrid=host.querySelector('#workbench-tools-grid');
  host.addEventListener('pointerdown',function(e){var result=e.target.closest('[data-workbench-result]');if(!result||result.disabled||e.button!==0&&e.button!==2)return;e.preventDefault();e.stopImmediatePropagation();var r=MANUAL_WORKBENCH.take(hooks.state(),hooks.processor,e.shiftKey);if(r.ok)hooks.changed();else hooks.toast(r.code==='OUTPUT'?'放不下产物，材料未消耗':'当前材料不能完成合成');refresh();ITEM_DRAG.refresh();});
  host.addEventListener('click',function(e){if(e.target.closest('[data-workbench-result]')){e.preventDefault();e.stopPropagation();return;}if(e.target.closest('[data-workbench-clear]')){var r=MANUAL_WORKBENCH.clear(hooks.state());if(r.moved)hooks.changed();if(r.remaining)hooks.toast('背包已满，未收回的材料保留在工作台');refresh();}});refresh();
 }
 root.MANUAL_WORKBENCH_UI={init:init,refresh:refresh};
})(typeof window!=='undefined'?window:globalThis);
