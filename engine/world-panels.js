/* World facilities use one catalogue and focused, stable secondary panels. */
(function(root){
 'use strict';
 var ctx=null,stockRevision=-1,stock=new Map();
 const equipmentSlots=Object.freeze([
  'pick','axe','shovel','sword','hoe','shears','hammer','saw','file','wrench','screwdriver','wirecutter',
  'softmallet','mortar','plantLens','spade','wateringCan','crowbar','knife','rolling_pin','brickform'
 ]);
 function equipmentSlot(key){
  const type=PLAYER_TOOLS.slotType(key);
  return equipmentSlots.includes(type)?type:null;
 }
 function E(s){return esc(s);}function B(label,attr,disabled){return '<button class="btn" '+attr+(disabled?' disabled':'')+'>'+label+'</button>';}
 function icon(k,size){return iconHtml(k,size||32);}function owned(k){
  if(stockRevision!==inventoryRevision){stock.clear();stockRevision=inventoryRevision;}
  if(!stock.has(k))stock.set(k,COMMANDS.owned(S,function(key){return key===CONTENT.canonicalKey(k);}).reduce(function(n,o){return n+o.n;},0));
  return stock.get(k);
 }
 var groups=[{id:'bench',name:'工作台',placeName:'放置工作台',icon:'minecraft:crafting_table@0',unlockOnly:true},{id:'furnace',name:'熔炉',icon:'minecraft:furnace@0',sub:''},
 {id:'smeltery',name:'匠魂工坊',icon:'TConstruct:Smeltery@0',sub:''},{id:'wash',name:'河岸炼药锅',icon:'minecraft:cauldron@0',sub:'沿河清洗，占用动作队列'},
 {id:'workshop',catalogueHidden:true,parent:'smeltery',name:'匠魂工具工作站',icon:'TConstruct:ToolStationBlock@0',sub:'模具、部件和装配'},
 {id:'patternchest',catalogueHidden:true,parent:'smeltery',name:'模具箱',icon:'TConstruct:ToolStationBlock@5',sub:'存放匠魂模具'},
 {id:'stencil',catalogueHidden:true,parent:'smeltery',name:'模具加工台',icon:'TConstruct:ToolStationBlock@10',sub:'制作工具模具'},{id:'partbuilder',catalogueHidden:true,parent:'smeltery',name:'部件加工台',icon:'TConstruct:ToolStationBlock@1',sub:'制作工具部件'},
 {id:'toolstation',catalogueHidden:true,parent:'smeltery',name:'工具装配台',icon:'TConstruct:ToolStationBlock@0',sub:'装配工具与更换部件'},{id:'nasa',catalogueHidden:true,name:'NASA工作台',icon:'GalacticraftCore:tile.rocketWorkbench@0',sub:'航天器装配',unlock:'world_nasa'}];
 function machines(id){return(S.fx&&S.fx.machines||[]).filter(function(m){var d=DEFS.of(m.k);return m.location&&m.location.kind==='world'&&m.location.dim===S.ui.dim&&d&&d.recipeMap==='tconstruct:'+id;});}
 function count(g){if(g.id==='workshop')return ['stencil','partbuilder','toolstation'].reduce(function(n,id){return n+machines(id).length;},0);return g.id==='bench'?S.bench:g.id==='furnace'?S.furs.length:g.id==='wash'?RIVER_WASH.ensure(S).pots.length:g.id==='smeltery'?SMELTERY.worldFurnaces(S,S.ui.dim).length:g.id==='nasa'?Number(!!MECHANISMS.stationFor(S,'nasa')):machines(g.id).length;}
 function card(g,n){return '<button class="facility-card" data-wp-open="'+g.id+'">'+icon(g.icon,40)+'<span><b>'+g.name+'</b>'+(g.sub?'<small>'+g.sub+'</small>':'')+'</span><em>'+n+(g.id==='wash'?' / 16':'')+'</em><span class="facility-chevron">›</span></button>';}
 function entryFor(id){var g=groups.find(function(entry){return entry.id===id;});if(!g||g.unlock&&!FEATURE_UNLOCKS.isOpen(S,g.unlock))return null;var deployed=!!(g.unlockOnly&&count(g));return {id:g.id,name:!deployed&&g.placeName||g.name,icon:g.icon,deployed:deployed};}
 function open(title,body,parent){if(FACTORY.isOpen&&FACTORY.isOpen())FACTORY.close();closeCount();var el=$('#popup');el.hidden=false;el.classList.add('noback');var key=JSON.stringify([ctx&&ctx.view,ctx&&ctx.uid,title,parent]),win=el.querySelector('.wp-window');if(win&&win._worldPanelView===key){var host=win.querySelector('.wp-body'),top=host.scrollTop,winTop=win.scrollTop;if(win._worldPanelBody!==body)UI_KIT.patch(host,body);host.scrollTop=top;win.scrollTop=winTop;}else{el.innerHTML='<div class="box wp-window"><header class="wp-heading">'+(parent?B('‹ 返回','data-wp-open="'+parent+'"'):'')+'<div><h3>'+E(title)+'</h3></div>'+B('关闭','data-popclose="1"')+'</header><div class="wp-body">'+body+'</div></div>';el.firstElementChild._worldPanelView=key;}el.firstElementChild._worldPanelBody=body;el.firstElementChild.dataset.wpView=ctx.view;fit();}
 function addButton(g){return B('＋ 部署','data-wp-add="'+g.id+'"');}
 function openGroup(id){if(id!=='hammer'&&S.ui.dim!=='overworld')return;if(id==='bench')return deployBench();if(id==='hammer')return hammer();if(id==='smeltery'||id==='workshop')return TINKERS_WORKSHOP_UI.open(null,S,save);if(['stencil','partbuilder','toolstation','patternchest'].includes(id))return TINKERS_WORKSHOP_UI.open('tools',S,save,TINKER_WORKSTATIONS.station(S,id)[0]?.uid);ctx={view:id};var g=groups.find(function(g){return g.id===id;});if(!g)return;
  if(g.unlock&&!FEATURE_UNLOCKS.isOpen(S,g.unlock))return;
  if(id==='wash')return wash();
  if(id==='furnace')return furnace();
  if(id==='nasa'&&count(g)){WORLD_UI.nasa(S);return;}
  var rows=machines(id).map(function(m,i){return entityRow(m,g.name+' '+(i+1));}).join('');
  if(!rows)rows='<div class="wp-empty">'+icon(g.icon,48)+'<h4>尚未部署'+g.name+'</h4></div>';
  open(g.name,'<div class="wp-toolbar"><p>'+(g.sub?g.sub+'，':'')+'已部署 '+count(g)+'</p>'+addButton(g)+'</div><div class="facility-list">'+rows+'</div>',g.parent||(g.catalogueHidden?'workshop':null));
 }
 function entityRow(m,label){return '<article class="facility-row facility-device"><button class="facility-entry" data-wp-device="'+m.uid+'">'+icon(m.k,40)+'<span class="facility-description"><b>'+E(label)+'</b><small>'+E(m.status&&m.status.text||'等待操作')+'</small></span><span class="facility-chevron">›</span></button><div class="facility-actions">'+B('拆除','data-wp-pack="'+m.uid+'"')+'</div></article>';}
 function choices(id){var g=groups.find(function(g){return g.id===id;}),keys;
  if(!g||id==='bench')return;
  if(id==='patternchest')keys=PATTERN_CHEST.keys;else if(['furnace','smeltery','wash','nasa'].includes(id))keys=[g.icon];else keys=TINKER_TOOLS.definitions.filter(function(d){return d.recipeMap==='tconstruct:'+id;}).map(function(d){return d.key;});
  var stock=COMMANDS.owned(S,function(k){return keys.includes(k);});ctx={view:'add',parent:id};
  open('部署'+g.name,'<div class="wp-owned-grid">'+stock.map(function(o){return B(icon(o.k,28)+'<span>'+E(nameOf(o.k))+'<small>物品栏 '+o.bag+'，仓库 '+o.warehouse+'</small></span>','data-wp-place="'+id+'" data-key="'+E(o.k)+'" data-tip="优先使用物品栏"');}).join('')+(stock.length?'':'<div class="wp-empty">库存中还没有可部署的方块。</div>')+'</div>',g.parent||id);
 }
 function place(id,key){var r;
  if(id==='bench')return;
  if(id==='furnace'){var n=S.furs.length;deployFurnace();if(S.furs.length>n)furnace(n);return;}
  else if(id==='smeltery')r=SMELTERY.deploy(S,S.ui.dim);
  else if(id==='wash')r=RIVER_WASH.add(S);
  else if(id==='nasa')r=MECHANISMS.deployStation(S,'nasa');
  else r=ENTITIES.deploy(S,key,{kind:'world',dim:S.ui.dim});
  report(r,'已部署'+nameOf(key));if(id==='wash'){if(r.ok)ctx.pot=RIVER_WASH.ensure(S).pots.at(-1).id;return wash();}openGroup(id);
 }
 function report(r,label){if(!r)return;if(r.ok){transferTip(r,label);markInv();markDynamic();save();renderDyn();}else toastAt(null,({INPUT:'库存材料不足',TOOL:'需要锻造锤',NO_MACHINE:'库存中没有这个方块',LIMIT:'已达到部署上限',QUEUED:'这个活动已在队列中',PLOT:'需要空种植位',GROWTH:'树木还在生长',RESIN:'树脂正在恢复',CONTENTS:'先取出槽位内物品',SLOTS:'所选槽位已满',RECIPE:'这个物品不能在炼药锅中清洗',STATION:'先部署一个炼药锅',RUNNING:'等待当前加工批次完成',OUTPUT:'仓库空间不足',LOCATION:'目标已不存在',FLUID_CONTENTS:'先取走炉内剩余流体'})[r.code]||r.code);}
 function returnBar(parent){var box=$('#popup .box');if(!box||box.querySelector('.wp-return'))return;var el=document.createElement('div');el.className='wp-return';el.innerHTML=B('‹ 返回'+(groups.find(function(g){return g.id===parent;})||{name:'世界设施'}).name,'data-wp-open="'+parent+'"');box.prepend(el);}
 function device(uid){var m=ENTITIES.get(S,uid);if(!m)return;if(m.k===SMELTERY.key){ctx={view:'smeltery-controller',uid:uid};return SMELTERY_UI.open(uid,S,save);}if(TINKER_WORKSTATIONS.family(m.k)){ctx={view:'workstation',uid:uid};return TINKER_WORKSTATIONS_UI.open(uid,S,save);}var parent=ctx&&ctx.view||'smeltery';ctx={view:'device',parent:parent,uid:uid};FACTORY.openDetail(uid,S.fx,S,save);returnBar(parent);}
 function washSlot(p,field){
  var stack=p[field],label=E(stack?nameOf(stack.k):field==='input'?'原料':'产物');
  var tooltip=stack?' data-tip="'+label+'"':'';
  return '<div class="wash-slot-cell"><button class="wash-slot" data-wp-wslot="'+p.id+'" data-field="'+field+'" aria-label="'+label+'"'+tooltip+'>'+
   (stack?icon(stack.k,28)+'<span>'+stack.n+'</span>':'<span class="slot-placeholder">'+(field==='input'?'+':'−')+'</span>')+'</button></div>';
 }

 function fluidGatherSlot(id,kind){
  const stack=WORLD_FLUID_GATHER.storage(S,id)?.[kind], input=kind==='input';
  const label=E(stack?nameOf(stack.k):input?'放入空桶':'取出装满的桶');
  const tip=stack?' data-tip="'+label+'"':'';
  return '<button class="wash-slot" data-transfer-ref="'+E(JSON.stringify(WORLD_FLUID_GATHER.ref(id,kind)))+'" aria-label="'+label+'"'+tip+'>'+
   (stack?icon(stack.k,28)+(stack.n>1?'<span>'+stack.n+'</span>':''):'<span class="slot-placeholder" aria-hidden="true">'+(input?'+':'−')+'</span>')+'</button>';
 }
 function openFluidGather(id){
  if(!WORLD_FLUID_GATHER.canUse(S,id)||S.ui.dim!==ACTIVITIES.definitions[id].dim)return;
  ctx={view:'fluid-gather',uid:id};
  const title=ACTIVITIES.definitions[id].name;
  open(title,'<div class="wp-fluid-gather-flow"><div data-fluid-gather-slot="input"></div><span class="wp-process-arrow" aria-hidden="true">→</span><div data-fluid-gather-slot="output"></div></div><div class="wp-progress" role="progressbar" aria-label="'+E(title)+'"><i></i></div><div class="wp-fluid-gather-status"><span role="status"></span><button class="btn" data-wp-fluid-gather-resume="1" hidden>继续</button></div>');
  refreshFluidGather();
 }
 function refreshFluidGather(){
  const win=$('#popup .wp-window[data-wp-view="fluid-gather"]');if(!win)return;
  const id=ctx.uid;
  win.querySelectorAll('[data-fluid-gather-slot]').forEach(el=>patchChanged(el,fluidGatherSlot(id,el.dataset.fluidGatherSlot)));
  const a=WORLD_FLUID_GATHER.pending(S,id), period=secs(ACTIVITIES.definitions[id].time);
  const progress=a&&a.prog?Math.min(1,a.prog/period):0;
  if(win._fluidGatherProgress!==progress){setProgress(win.querySelector('.wp-progress'),progress);win._fluidGatherProgress=progress;}
  const status=!a?'':a===S.act?(a.blocked==='BUFFER'?'先取出产物':''):'排队中';
  const label=win.querySelector('[role="status"]');
  if(label.textContent!==status)label.textContent=status;
  const button=win.querySelector('[data-wp-fluid-gather-resume]');
  button.hidden=!!a||!WORLD_FLUID_GATHER.storage(S,id)?.input;
 }
 var cauldron='minecraft:cauldron@0';
 function wash(){
  if(!ctx||ctx.view!=='wash')ctx={view:'wash'};
  open('河岸炼药锅','<div class="wp-wash-layout"><div class="wp-pot-grid" aria-label="炼药锅"></div><section class="wp-wash-detail"></section></div><div class="wp-footer"><span data-wash-queue role="status"></span>'+B('洗矿','data-wp-washgo="1"')+'</div>');
  refreshWash();
 }
 function refreshWash(){
  var win=$('#popup .wp-window[data-wp-view="wash"]');if(!win)return;
  var pots=RIVER_WASH.ensure(S).pots,p=RIVER_WASH.pot(S,ctx.pot)||pots[0],potStock=owned(cauldron);
  ctx.pot=p?p.id:null;
  var grid=pots.map(function(pot,i){
   return B(icon(cauldron,24),'data-wp-pot="'+pot.id+'" aria-label="炼药锅 '+(i+1)+'" aria-pressed="'+(p===pot)+'"');
  });
  if(grid.length<16){
   grid.push(B('+','data-wp-place="wash" data-key="'+cauldron+'" aria-label="部署炼药锅" data-tip="部署炼药锅"',!potStock));
   while(grid.length<16)grid.push('<span aria-hidden="true"></span>');
  }
  patchChanged(win.querySelector('.wp-pot-grid'),grid.join(''));
  var detail=p?'<div class="wp-device-heading"><b>炼药锅 '+(pots.indexOf(p)+1)+'</b>'+B('拆除','data-wp-potremove="'+p.id+'"',!!(p.input||p.output||p.progress))+'</div><div class="wash-flow">'+washSlot(p,'input')+'<span class="wp-process-arrow" aria-hidden="true">→</span>'+washSlot(p,'output')+'</div><div class="wp-progress" role="progressbar" aria-label="洗矿进度"><i></i></div>':'<div class="wp-device-placeholder">'+icon(cauldron,40)+'<span>尚未部署炼药锅</span></div>';
  var pane=win.querySelector('.wp-wash-detail');
  patchChanged(pane,detail);
  var progress=pane.querySelector('.wp-progress');
  if(progress)setProgress(progress,Math.min(1,p.progress/secs(RIVER_WASH.ticksPerItem/20)));
  var q=ACTION_QUEUE.ensure(S).findIndex(function(a){return a.type==='riverwash';});
  var label=q<0?'':q>0?'排队中':S.act.blocked==='BUFFER'?'产物槽已满':'洗矿中';
  var status=win.querySelector('[data-wash-queue]');
  if(status.textContent!==label)status.textContent=label;
  win.querySelector('[data-wp-washgo]').disabled=q>=0||!pots.some(function(pot){return pot.input;});
 }
 function patchChanged(el,html){
  if(el._markup===html)return;
  UI_KIT.patch(el,html);el._markup=html;
 }
 function setProgress(el,progress){
  el.firstElementChild.style.width=(progress*100).toFixed(1)+'%';
  el.setAttribute('aria-valuenow',Math.round(progress*100));
 }
 function furnace(i){
  if(!ctx||ctx.view!=='furnace')ctx={view:'furnace'};
  var f=S.furs[i]||S.furs[ctx.furnace]||S.furs[0];
  ctx.furnace=S.furs.indexOf(f);
  open('熔炉','<div class="wp-device-strip" aria-label="熔炉"></div><section class="wp-furnace-detail"><div class="furgrid2"></div><div class="wp-progress"><i></i></div><div class="wp-furnace-status" role="status"></div></section><div class="wp-footer"><span></span><button class="btn" data-furhop="" data-tip="将产物自动收纳到仓库箱子的空位">安装漏斗</button></div>');
  refreshFurnacePanel();
 }
 function refreshFurnacePanel(){
  var win=$('#popup .wp-window[data-wp-view="furnace"]');if(!win)return;
  var strip=win.querySelector('.wp-device-strip'),offset=strip.scrollLeft;
  var tray=S.furs.map(function(f,i){return B(furnaceIcon(f)+'<span>'+(i+1)+'</span>','data-wp-furnace="'+i+'" aria-label="熔炉 '+(i+1)+'" aria-pressed="'+(ctx.furnace===i)+'"');}).join('');
  patchChanged(strip,tray+B('+','data-wp-place="furnace" data-key="minecraft:furnace@0" aria-label="部署熔炉" data-tip="部署熔炉"',!owned('minecraft:furnace@0')));
  strip.scrollLeft=offset;
  if(!strip.onwheel)strip.onwheel=function(e){
   if(e.ctrlKey||e.deltaX||strip.scrollWidth<=strip.clientWidth)return;
   var old=strip.scrollLeft;strip.scrollLeft+=e.deltaY;
   if(strip.scrollLeft!==old)e.preventDefault();
  };
  refreshFurnace(win);
 }
 function furnaceSlot(index,item,kind){
  var labels={in:'原料',fuel:'燃料',out:'产物'};
  return '<span class="mx-slot-wrap"><div class="fslot" data-fur="'+index+'" data-fk="'+kind+'" aria-label="'+E(item?nameOf(item.k):labels[kind])+'">'+(item?icon(item.k,32):'<span class="fplus">+</span>')+(item&&item.n>1?'<span class="fn">'+item.n+'</span>':'')+'</div></span>';
 }
 function refreshFurnace(win){
  const i=ctx.furnace,f=S.furs[i],host=win.querySelector('.furgrid2');
  const bar=win.querySelector('.wp-progress'),label=win.querySelector('.wp-furnace-status');
  const hopper=win.querySelector('[data-furhop]');
  hopper.dataset.furhop=f?String(i):'';
  hopper.textContent=f?.hop?'已安装漏斗':'安装漏斗';
  hopper.disabled=!f||!!f.hop||!have(HOPPER);
  bar.dataset.furwinbar=f?String(i):'';
  ctx.furnaceBar=bar.firstElementChild;
  const current=f&&FURNACES.state(f);
  if(!f||!current.can||!current.burning)bar.firstElementChild.style.width='0%';
  const status=!f?'尚未部署熔炉':f.status||(!f.input?'':!current.recipe?'无法烧炼':!current.can?'产物槽已满':!current.burning?'缺少燃料':'');
  if(label.textContent!==status)label.textContent=status;
  if(countOpen())return;
  const signature=JSON.stringify([i,f?.input,f?.fuel,f?.out]);
  if(host._slotsSignature===signature)return;
  UI_KIT.patch(host,f?'<div class="fcol">'+furnaceSlot(i,f.input,'in')+furnaceSlot(i,f.fuel,'fuel')+'</div><span class="farrow" aria-hidden="true">→</span><div class="fcol">'+furnaceSlot(i,f.out,'out')+'</div>':'<div class="wp-device-placeholder">'+icon('minecraft:furnace@0',40)+'</div>');
  host._slotsSignature=signature;
 }
 function animateFurnace(){
  if(ctx?.view!=='furnace'||!ctx.furnaceBar?.isConnected)return;
  var furnace=S.furs[ctx.furnace];
  if(furnace)ctx.furnaceBar.style.width=(FURNACES.state(furnace).progress*100).toFixed(2)+'%';
 }

 function tools(){
  ctx={view:'tools'};
  open('工具管理','<div class="wp-tool-grid" data-wp-tool-slots role="group" aria-label="装备槽"></div>');
  var win=$('#popup .wp-window');
  win.setAttribute('role','dialog');
  win.setAttribute('aria-label','工具管理');
  win.dataset.usesInventory='true';
  refreshTools();
 }
 function refreshTools(){
  if(ctx.stockRevision===inventoryRevision)return;
  var win=$('#popup .wp-window[data-wp-view="tools"]');
  if(!win)return;
  patchChanged(win.querySelector('[data-wp-tool-slots]'),equipmentSlots.map(toolCellHtml).join(''));

  ctx.stockRevision=inventoryRevision;
 }

 function fit(){
  var el=$('#popup .wp-window');if(!el||!ctx)return;
  var zoom=uiZoom(),width={'fluid-gather':248,wash:392,furnace:310,hammer:350,tools:440}[ctx.view]||560;
  var availableWidth=(window.innerWidth-32)/zoom;
  var height=Math.max(150,(window.innerHeight-122)/zoom);
  if(ctx.view==='tools'){
   var popupBounds=el.parentElement.getBoundingClientRect();
   var railEnd=$('#nav').getBoundingClientRect().right;
   var inset=8+Math.max(0,(railEnd-popupBounds.left)/zoom);
   var margin=Math.ceil(inset)+'px';
   if(el.style.marginInlineStart!==margin)el.style.marginInlineStart=margin;
   availableWidth=popupBounds.width/zoom-inset-8;
   var inventoryTop=$('#bottom').getBoundingClientRect().top;
   var panelTop=el.getBoundingClientRect().top;
   height=Math.min(height,Math.max(56,(inventoryTop-panelTop)/zoom-8));
  }
  var fitWidth=Math.max(1,Math.floor(Math.min(width,availableWidth)))+'px',fitHeight=Math.floor(height)+'px';
  if(el.style.width!==fitWidth)el.style.width=fitWidth;
  if(el.style.maxHeight!==fitHeight)el.style.maxHeight=fitHeight;
 }
 function furnaceIcon(f){return '<img class="ic facility-furnace-face" width="25" height="25" src="modicons/phase82/furnace_'+(FURNACES.state(f).burning?'on':'off')+'.png" alt="">';}
 function refresh(){if(!ctx||$('#popup').hidden)return;fit();if(ctx.view==='fluid-gather')refreshFluidGather();if(ctx.view==='wash')refreshWash();if(ctx.view==='furnace')refreshFurnacePanel();if(ctx.view==='tools')refreshTools();if(ctx.view==='hammer'&&ctx.stockRevision!==inventoryRevision)hammer();if(ctx.view==='device')returnBar(ctx.parent);}
 if(document.addEventListener)document.addEventListener('click',function(e){var t=e.target.closest('[data-wp-open],[data-wp-add],[data-wp-place],[data-wp-furnace],[data-furhop],[data-wp-device],[data-wp-pack],[data-wp-pot],[data-wp-potremove],[data-wp-hammer],[data-wp-washgo],[data-wp-fluid-gather-resume],[data-wp-tools]');
  if(!t)return;
  e.stopImmediatePropagation();var d=t.dataset;
  if(d.wpOpen)return openGroup(d.wpOpen);if(d.wpAdd)return choices(d.wpAdd);if(d.wpPlace)return place(d.wpPlace,d.key);
  if(d.wpFurnace!=null)return furnace(+d.wpFurnace);
  if(d.furhop){report(FURNACES.installHopper(S,+d.furhop,HOPPER),'安装漏斗');return refreshFurnacePanel();}
  if(d.wpDevice)return device(d.wpDevice);if(d.wpPack){var parent=ctx.view;report(ENTITIES.pack(S,d.wpPack),'拆除设施');return openGroup(parent);}
  if(d.wpPot){ctx.pot=d.wpPot;return refreshWash();}
  if(d.wpHammer){var r=FIELDWORK.executeAll(S,ctx.recipe);report(r,'处理完成');return hammer();}
  if(d.wpPotremove){report(RIVER_WASH.remove(S,d.wpPotremove),'拆除炼药锅');return wash();}
  if(d.wpFluidGatherResume){if(ctx?.view==='fluid-gather'&&WORLD_FLUID_GATHER.resume(S,ctx.uid)){markDynamic();save();refreshFluidGather();}return;}
  if(d.wpWashgo){report(RIVER_WASH.enqueue(S),'洗矿已加入队列');return refreshWash();}
  if(d.wpTools)return tools();
 },true);
 root.WORLD_PANELS={equipmentSlots,equipmentSlot,choices:choices,entryFor:entryFor,open:openGroup,openFluidGather,furnace:furnace,animateFurnace:animateFurnace,refresh:refresh,refreshDrag:function(){if(!ctx||$('#popup').hidden)return;refresh();},usesInventory:function(){return !!ctx&&['fluid-gather','wash','furnace','tools'].includes(ctx.view);},close:function(){ctx=null;},fieldwork:function(){var el=$('#fieldwork');if(el&&!el.closest('[hidden]'))UI_KIT.patch(el,'<div class="cards">'+cardHtml(icon('gregtech:gt.metatool.01@12',36),'手锤砸矿','','data-wp-open="hammer"','')+'</div>');},hammer:hammer};
 function hammer(){
  if(!ctx||ctx.view!=='hammer')ctx={view:'hammer'};
  open('手锤砸矿','<div class="wp-hammer-controls"><select aria-label="原矿" data-wp-ore></select><div class="wp-hammer-preview"></div></div><div class="wp-footer"><span role="status" data-wp-hammer-status></span>'+B('全部处理','data-wp-hammer="1"')+'</div>');
  var win=$('#popup .wp-window'),select=win.querySelector('[data-wp-ore]'),snapshot=FIELDWORK.inventorySnapshot(S),rows=FIELDWORK.available(S,'hammer',snapshot);
  if(!rows.some(function(r){return ctx.recipe===r.id;}))ctx.recipe=rows[0]?.id;
  patchChanged(select,rows.length?rows.map(function(r){return '<option value="'+E(r.id)+'">'+E(nameOf(r.input))+'</option>';}).join(''):'<option>没有可处理的原矿</option>');
  select.disabled=!rows.length;
  if(ctx.recipe)select.value=ctx.recipe;
  select.onchange=function(){ctx.recipe=select.value;updateHammer(win,FIELDWORK.inventorySnapshot(S));};
  updateHammer(win,snapshot);
  ctx.stockRevision=inventoryRevision;
 }
 function updateHammer(win,snapshot){
  var recipe=FIELDWORK.recipes[ctx.recipe],n=recipe?FIELDWORK.count(S,recipe.input,snapshot):0,tool=!!FIELDWORK.hammer(S);
  var preview=recipe?[{k:recipe.input,n:n},{k:recipe.output,n:recipe.n*n}]:[null,null];
  patchChanged(win.querySelector('.wp-hammer-preview'),preview.map(function(item){
   return '<span class="wp-hammer-item"'+(item?' data-tip="'+E(nameOf(item.k))+'"':'')+'>'+(item?icon(item.k,28)+'<b>'+item.n.toLocaleString()+'</b>':'')+'</span>';
  }).join('<span aria-hidden="true" class="wp-process-arrow">→</span>'));
  win.querySelector('[data-wp-hammer-status]').textContent=tool?'':'需要锻造锤';
  win.querySelector('[data-wp-hammer]').disabled=!tool||!n;
 }

})(typeof window!=='undefined'?window:globalThis);
