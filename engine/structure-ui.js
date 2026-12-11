(function(root){
 'use strict';
 var fields={
  energyTier:{label:'能源仓等级',initial:1,choices:[1,2,3,4,5].map(function(t){return[t,DEFS.tagOf(t)];})},
  energyHatches:{label:'能源仓数量',initial:2,choices:[[1,'1 个，2 A'],[2,'2 个，4 A']]},
  coil:{label:'线圈',initial:0,choices:['白铜','坎塔尔','镍铬','TPV合金','HSS-G'].map(function(n,i){return[i,n];})},
  height:{label:'塔高',initial:4,min:3,max:12},
  fluidTier:{label:'蒸汽输出仓等级',initial:1,choices:[1,2,3].map(function(t){return[t,DEFS.tagOf(t)+'，'+8000*Math.pow(2,t)+' mB'];})},
  fluidInputs:{label:'流体输入仓数量',initial:4,choices:[1,2,3,4].map(function(n){return[n,n+' 个'];})},
  fluidOutputs:{label:'流体输出仓数量',initial:4,choices:[1,2,3,4].map(function(n){return[n,n+' 个'];})}
 };
 function refreshIssues(host,m,plan){
  var win=host.closest('.machine-window'),region=win&&win.querySelector('.mb-structure-issues');
  if(!region)return;
  var groups=STRUCTURE_CORE.diagnostics(m,plan),stamp=JSON.stringify(groups);
  if(region._issues===stamp)return;
  region._issues=stamp;
  region.hidden=!groups.length;
  if(groups.length)region.tabIndex=0;
  else region.removeAttribute('tabindex');
  region.replaceChildren(...groups.map(function(group){
   var section=document.createElement('section'),label=document.createElement('h4'),list=document.createElement('ul');
   label.textContent=group.label;
   group.items.forEach(function(text){
    var item=document.createElement('li');
    item.textContent=text;
    list.appendChild(item);
   });
   section.append(label,list);
   return section;
  }));
 }
 function bodyMap(m){
  var bounds=MULTIBLOCKS.bounds(m),unit=34;
  return '<div class="mb-map" style="width:'+(bounds.w*unit)+'px;height:'+(bounds.h*unit)+'px">'+MULTIBLOCK_UI.bodyHtml(m,unit)+'</div>';
 }
 function initBody(host,m){
  var hasFaceSettings=SURFACE_IO.supported(m);
  var middle=hasFaceSettings?'<div class="machine-io-host"></div>':MULTIBLOCK_LAYOUT.splitPreview(
   bodyMap(m),'<div class="mb-port-pane"><div class="mb-port-inner resource-host"></div></div>');
  host.innerHTML='<section class="structure-panel">'+
   '<div class="sb-fields"></div>'+middle+'<div class="mb-material-zone">'+MULTIBLOCK_LAYOUT.column('固定','mb-fixed',MULTIBLOCK_LAYOUT.fixedFill('class="btn sb-build"'))+
   '</div></section>';
  var viewport=host.querySelector('.mb-map-host');
  if(viewport)MULTIBLOCK_LAYOUT.preview(viewport,viewport.firstElementChild,host.querySelector('.mb-view-tools')).draw();
  host.onclick=function(e){var button=e.target.closest('[data-mb-page]');if(button)MULTIBLOCK_LAYOUT.activatePage(button);};
 }
 function refreshBody(host,m,parts,installed){
  var ready=!!m.structure?.formed;
  var build=host.querySelector('.sb-build');if(build.disabled!==ready)build.disabled=ready;
  var counts=new Map();
  installed.forEach(function(p){var k=CONTENT.canonicalKey(p.k);counts.set(k,(counts.get(k)||0)+p.n);});
  var rows=parts.map(function(p){
   var k=CONTENT.canonicalKey(p.k),name=GD.items[k]||k,have=counts.get(k)||0;
   return MULTIBLOCK_LAYOUT.fixedRow(k,name,have,p.n);
  });
  MULTIBLOCK_LAYOUT.page(host.querySelector('.mb-fixed'),rows);
  var shell=host.querySelector('.mb-map-host'),layer=shell?.firstElementChild;
  if(layer&&!SURFACE_IO.supported(m)){
   var stamp=JSON.stringify([m.rotation,ready,parts,installed]);
   if(stamp!==shell._bodyStamp){
    UI_KIT.patch(layer,bodyMap(m));shell._bodyStamp=stamp;
    MULTIBLOCK_LAYOUT.preview(shell,layer,host.querySelector('.mb-view-tools')).draw();
   }
  }
 }
 function mount(host,m,S,save){
  if(root.MULTIBLOCK_UI&&MULTIBLOCKS.managed(m))return MULTIBLOCK_UI.mount(host,m,S,save);
  if(!host)return;var p=STRUCTURES.profile(m);
  if(p&&p.mount){p.mount(host,m,S,save);refreshIssues(host,m);return;}
  if(host._structureContext&&host._structureContext.m===m){host._refresh();return;}
  host.innerHTML='';
  if(p){
   var builtin=root.MULTIBLOCK_WINDOW&&MULTIBLOCK_WINDOW.supported(m),bodyLayout=builtin&&MULTIBLOCK_WINDOW.bodyLayout(m);
   var variant=Object.assign({},m.buildPlan||{},m.structure&&m.structure.variant||{});
   host._structureContext={m:m,S:S};
   var tag=builtin?'section':'details',heading=builtin?'div':'summary';
   if(bodyLayout)initBody(host,m);
   else host.innerHTML='<'+tag+' class="structure-panel"><'+heading+' class="legacy-structure-status">结构材料</'+heading+'><div class="sb-fields"></div><div class="mb-material-zone"><section class="mb-material-column"><div class="mb-material-head">固定</div><div class="sb-parts '+(builtin?'mb-material-list':'mb-materials')+'"></div>'+MULTIBLOCK_LAYOUT.fixedFill('class="btn sb-build"')+'</section><section class="mb-material-column"><div class="mb-material-head">'+MULTIBLOCK_LAYOUT.replaceableLabel+'</div><div class="mb-material-list mb-material-empty">—</div></section></div><p class="dim"></p></'+tag+'>';
   if(builtin&&!bodyLayout&&!(root.SURFACE_IO&&SURFACE_IO.supported(m))){
    var shell=document.createElement('div'),shape=MULTIBLOCKS.bounds(m),unit=34;
    shell.className='mb-interface';shell.innerHTML='<div class="mb-preview"><div class="mb-map-host"><div class="mb-map-layer"><div class="mb-map" style="width:'+(shape.w*unit)+'px;height:'+(shape.h*unit)+'px">'+MULTIBLOCK_UI.bodyHtml(m,unit)+'</div></div></div>'+MULTIBLOCK_LAYOUT.toolbar+'</div><div class="mb-port-pane"></div>';
    host.prepend(shell);
    var viewport=shell.querySelector('.mb-map-host');MULTIBLOCK_LAYOUT.preview(viewport,viewport.firstElementChild,shell.querySelector('.mb-view-tools')).draw();
   }
   (p.fields||[]).forEach(function(key){var spec=fields[key];if(!spec)return;if(variant[key]==null)variant[key]=spec.initial;
    var label=document.createElement('label');label.textContent=spec.label+' ';var control=document.createElement(spec.choices?'select':'input');control.className='sb-'+key;
    if(spec.choices)spec.choices.forEach(function(choice){var o=document.createElement('option');o.value=choice[0];o.textContent=choice[1];control.appendChild(o);});
    else{control.type='number';control.min=spec.min;control.max=spec.max;control.style.width='50px';}control.value=variant[key];
    control.onchange=function(){variant[key]=Math.max(spec.min==null?-Infinity:spec.min,Math.min(spec.max==null?Infinity:spec.max,+control.value));refresh();};label.appendChild(control);host.querySelector('.sb-fields').appendChild(label);
   });
   function refresh(){var plan=STRUCTURES.plan(m,variant),installed=m.structure&&m.structure.installedParts||[];
    if(bodyLayout){
     refreshBody(host,m,plan.parts,installed);
     refreshIssues(host,m,plan);
     return;
    }
    var node=host.querySelector('.sb-parts'),next=document.createElement('div'),owned=COMMANDS.owned(S);
    plan.parts.forEach(function(part){
     var k=CONTENT.canonicalKey(part.k),count=function(parts){return parts.reduce(function(n,p){return n+(CONTENT.canonicalKey(p.k)===k?p.n:0);},0);};
     var row=document.createElement('div'),icon=document.createElement('span'),name=document.createElement('span'),amount=document.createElement('b');
     row.className='mb-material-row';icon.className='mb-material-icon';icon.innerHTML=root.iconOrText(k,24);
     name.textContent=GD.items[k]||k;amount.textContent=(m.structure?'已装 '+count(installed):'持有 '+count(owned))+' / '+part.n;
     row.append(icon,name,amount);next.appendChild(row);
    });
    if(plan.durationMultiplier){var text=document.createElement('p');text.className='dim';text.textContent='当前线圈工时倍率 ×'+Number(plan.durationMultiplier.toFixed(3));next.appendChild(text);}
    UI_KIT.patch(node,next.innerHTML);
    refreshIssues(host,m,plan);
   }
   host._refresh=refresh;
   function report(result){
    var msg=({INPUT:'缺少结构材料',OUTPUT:'库存没有回收空间',RUNNING:'等待当前批次完成',CONTENTS:'先取出受影响的内部物品与流体'})[result.code]||result.code;
    if(result.ok){ENGINE.ensure(m);if(root.__fxRepaint)root.__fxRepaint();}
    if(!result.ok&&typeof toastAt==='function')toastAt(null,msg);if(save)save();if(typeof markInv==='function')markInv();
    refresh();
    if(result.ok&&root.FACTORY&&FACTORY.refreshInventory)FACTORY.refreshInventory(S,save);
   }
   if(p.showStructure&&!builtin)host.querySelector('details').open=true;
   if(p.help&&!bodyLayout)host.querySelector('.dim').textContent=p.help;
   host.querySelector('.sb-build').onclick=function(){report(STRUCTURES.fillFixed(S,m,variant));};refresh();
  }
  if(!root.MULTIBLOCKS&&m.k!=='gregtech:gt.blockmachines@1172'){
   var cleanrooms=(S.fx.machines||[]).filter(function(c){return c.k==='gregtech:gt.blockmachines@1172'&&ENTITIES.active(c)&&c.location&&m.location&&c.location.blueprintId===m.location.blueprintId&&c.structure&&c.structure.formed;});
   if(cleanrooms.length){var label=document.createElement('label');label.textContent='所在洁净室 ';var select=document.createElement('select');select.innerHTML='<option value="">未关联</option>'+cleanrooms.map(function(c){return'<option value="'+c.uid+'">'+c.uid+'，'+((c.cleanliness||0)/100)+'%</option>';}).join('');select.value=m.cleanroomUid||'';select.onchange=function(){m.cleanroomUid=select.value;if(save)save();};label.appendChild(select);host.appendChild(label);}
  }
 }
 root.STRUCTURE_UI={mount:mount,refreshIssues:refreshIssues};
})(typeof window!=='undefined'?window:globalThis);
