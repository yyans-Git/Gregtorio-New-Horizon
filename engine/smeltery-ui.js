(function(root){
 'use strict';
 const pageSize=4,inputColumns=3,inputVisibleRows=3,visibleFluids=18;
 const inputViews=new WeakMap();
 let stockCache;
 let context,signature='';
 const pane=()=>TINKERS_WORKSHOP_UI.panel('furnace');
 const current=()=>context&&ENTITIES.get(context.state,context.furnaceUid);
 const ref=(kind,row,index)=>({type:'smeltery',uid:context.furnaceUid,kind,row,index});
 const square=TINKERS_WORKSHOP_UI.square;
 const slot=(ref,label,ghost,extra,showEmptyTip)=>TINKERS_WORKSHOP_UI.slot(context.state,ref,label,ghost,extra,showEmptyTip);
 const icon=(key,size)=>TINKERS_WORKSHOP_UI.icon(key,size);
 const fluidName=f=>GD.fluids[f]||f;
 const metals={'iron.molten':'#b9c7cf','copper.molten':'#d28c59','tin.molten':'#c9d4cf','bronze.molten':'#bc9655','gold.molten':'#d7bd51','glass.molten':'#9accc8','stone.seared':'#777f83','aluminum.molten':'#d6d9dc','aluminumbrass.molten':'#d6bd70','water':'#75aec9'};
 function color(f){
  if(metals[f])return metals[f];
  let h=0;for(const c of f)h=(h*31+c.charCodeAt(0))>>>0;
  return 'hsl('+(h%360)+' 32% 62%)';
 }
 function report(result){
  if(result.ok){TINKERS_WORKSHOP_UI.changed();return;}
  toastAt(null,({INPUT:'材料不足',EXPANSION_LIMIT:'冶炼炉已达到容量上限',NO_MACHINE:'库存中没有冶炼炉控制器',LIMIT:'最多 32 列浇铸槽',
   MACHINE:'找不到浇铸台或浇铸盆',LOCATION:'找不到可安装的浇铸台或浇铸盆'})[result.code]||SMELTERY.message(result.code));
 }
 function stock(S){
  if(stockCache?.state===S&&stockCache.revision===inventoryRevision)return stockCache.counts;
  const counts=new Map(COMMANDS.owned(S,SMELTERY.constructionMaterial).map(item=>[item.k,item.n]));
  stockCache={state:S,revision:inventoryRevision,counts};
  return counts;
 }
 function furnacePicker(furnaces,m){
  const selection=furnaces.length>1?'<select data-item-controls data-sm-furnaces aria-label="选择冶炼炉">'+furnaces.map((f,i)=>
   '<option value="'+esc(f.uid)+'"'+(f===m?' selected':'')+'>'+(i+1)+'</option>').join('')+'</select>':'';
  return selection;
 }
 function pool(m){
  const fluids=(m.tanksOut||[]).filter(Boolean),capacity=SMELTERY.capacity(m);
  const liquid=fluids.map(t=>'<i style="width:'+(t.mb/capacity*100)+'%;background:'+color(t.f)+'"></i>').join('');
  const overflow=fluids.length>visibleFluids;
  const buttons=fluids.slice(0,overflow?visibleFluids-1:visibleFluids).map((t,i)=>square(
   fluidName(t.f)+' '+t.mb.toLocaleString()+' mB'+(!i?'，优先浇铸':'\n点击后优先浇铸'),'data-sm-fluid="'+esc(t.f)+'" aria-pressed="'+(!i)+'"',
   '<i class="sm-fluid-chip" style="background:'+color(t.f)+'"></i>'));
  if(overflow)buttons.push('<label class="sm-fluid-more">…<select data-item-controls data-sm-fluids aria-label="更多熔液">'+
   '<option value="" disabled selected>…</option>'+fluids.map(t=>'<option value="'+esc(t.f)+'">'+esc(fluidName(t.f)+' '+t.mb.toLocaleString()+' mB')+'</option>').join('')+'</select></label>');
  return '<div class="sm-pool"><header><strong>熔池</strong><span>'+SMELTERY.total(fluids).toLocaleString()+' / '+capacity.toLocaleString()+' mB</span></header>'+
   '<div class="sm-reservoir">'+liquid+'</div><div class="sm-fluid-list">'+buttons.join('')+'</div></div>';
 }
 function deployment(m,furnaces){
  const S=context.state,draft=SMELTERY.construction(S,m),counts=stock(S);
  const enough=draft.cost.every(p=>(counts.get(p.k)||0)>=p.n);
  const cells=draft.required.map(part=>{
   const installed=draft.installed.find(p=>p.k===part.k)?.n||0;
   const have=(counts.get(part.k)||0)+installed;
   const needed=draft.cost.find(p=>p.k===part.k)?.n||0;
   return '<div class="sm-build-part"><span class="iw-slot">'+icon(part.k,23)+'</span>'+
    '<span>'+esc(nameOf(part.k))+'</span><output'+(needed>(counts.get(part.k)||0)?' class="is-missing"':'')+'>'+have.toLocaleString()+' / '+part.n+'</output></div>';
  }).join('');
  return '<div class="sm-deployment" data-ui-key="sm-deployment"><section class="sm-panel"><header><strong>所需材料</strong>'+
   (context.newFurnace?square('返回冶炼炉','data-sm-back="1"','‹'):furnacePicker(furnaces,m))+
   '</header><div class="sm-build-parts">'+cells+'</div><footer><button type="button" class="sm-text-button" data-item-controls data-sm-deploy="1"'+
   (enough?'':' disabled')+'>部署冶炼炉</button></footer></section></div>';
 }
 function expansion(m){
  const {k,n}=SMELTERY.expansion,have=stock(context.state).get(k)||0;
  return '<section class="sm-panel sm-expansion" aria-label="扩建"><span class="iw-slot" data-tip="'+esc(nameOf(k))+'">'+icon(k,23)+'</span>'+
   '<output>'+have.toLocaleString()+' / '+n+'</output><button type="button" class="sm-text-button" data-item-controls data-sm-expand="1"'+
   (have>=n&&SMELTERY.canExpand(m)?'':' disabled')+'>扩建</button></section>';
 }
 const stationRequired='先装浇铸台或浇铸盆';
 function station(m,row,index){
  const id=esc(row.id),child=SMELTERY.child(context.state,m,row);
  return '<article class="sm-lane" data-sm-row="'+id+'" aria-label="第 '+(index+1)+' 列浇铸槽">'+
   slot(ref('faucet',row.id),child?'放入浇注口':stationRequired,SMELTERY.faucet,'sm-faucet-control')+
   slot(ref('cast',row.id,0),child?'铸模或原料':stationRequired)+
   slot(ref('station',row.id),'浇铸台或浇铸盆',SMELTERY.kinds.table)+
   slot(ref('output',row.id,0),'产物',null,'iw-output')+
   slot(ref('hopper',row.id),child?'放入漏斗可将产物收纳进仓库':stationRequired,SMELTERY.hopper)+
   '<div class="sm-lane-foot"><button type="button" class="iw-switch" data-item-controls data-sm-auto="'+id+'" aria-label="自动浇铸" aria-pressed="'+
    !!child?.automaticCasting+'"'+(!(child?.automaticCasting||SMELTERY.canAutoCast(m,child))?' disabled':'')+'><span></span></button>'+
   '<div class="iw-progress" aria-hidden="true"><i data-sm-cast-progress="'+id+'"></i></div></div></article>';
 }
 function recovery(w,children,legacy){
  const items=[];
  for(const child of children){
   const row=w.rows.find(r=>r.uid===child.uid);if(!row)continue;
   child.castingRecovery.forEach((s,i)=>{if(s)items.push(slot(ref('recovery',row.id,i),'取出旧工位物品'));});
   child.outs.forEach((s,i)=>{if(s&&i)items.push(slot(ref('output',row.id,i),'取出浇铸产物',null,'iw-output'));});
  }
  for(const child of legacy)items.push(square('安装 '+nameOf(child.k),'data-sm-import="'+esc(child.uid)+'"',icon(child.k)));
  return items.length?'<div class="iw-recovery" aria-label="旧存档物品和待安装设备">'+items.join('')+'</div>':'';
 }
 function body(m,w,castPage,furnaces,children,legacy){
  if(context.newFurnace||!m?.structure?.formed)return deployment(context.newFurnace?null:m,furnaces);
  const fuel=m.tanksIn?.[0],tip='岩浆 '+(fuel?.mb||0).toLocaleString()+' mB';
  const castPages=Math.ceil(w.rows.length/pageSize);
  const rails=Array.from({length:pageSize},(_,i)=>{
   const index=castPage*pageSize+i,row=w.rows[index];
   return row?station(m,row,index):'<div class="sm-empty-lane" aria-hidden="true"></div>';
  }).join('');
  return '<div class="sm-workspace" data-ui-key="sm-workspace"><section class="sm-panel sm-main"><header><strong>原料</strong><div class="iw-controls">'+
   furnacePicker(furnaces,m)+square('再建一座冶炼炉','data-sm-new="1"','+')+'</div></header>'+
   '<div class="sm-charge"><div class="sm-inputs"><div class="sm-input-scroll" data-ui-preserve role="group" aria-label="熔炼原料">'+
   '<div class="sm-input-grid"><div class="sm-input-visible"></div></div></div>'+
   '<div class="iw-progress" aria-label="熔炼进度"><i data-sm-melt-progress></i></div></div>'+
   '<div class="sm-fuel">'+slot({type:'machine',uid:m.uid,kind:'fin',index:0},'用桶或单元加入岩浆','minecraft:lava_bucket@0')+
   '<div class="sm-lava-level" data-tip="'+tip+'">'+FLUID_RENDERER.html(fuel,STRUCTURES.instance(m).fluidInputTanks[0])+'</div></div></div>'+pool(m)+'</section>'+
   '<section class="sm-panel sm-casting"><header><strong>浇铸</strong><div class="iw-controls">'+
   (castPages>1?square('上一组浇铸','data-sm-page="-1"','‹',castPage===0,'')+square('下一组浇铸','data-sm-page="1"','›',castPage+1>=castPages,''):'')+
   square('添加浇铸槽','data-sm-add="1"','+',w.rows.length>=32)+'</div></header>'+
   '<div class="sm-lanes">'+rails+'</div></section>'+expansion(m)+'</div>'+recovery(w,children,legacy);
 }
 const castingTips={FLUID_AMOUNT:'底层熔液不够浇一批',RECIPE:'底层熔液不适用当前铸模',
  LOCAL_FLUID:'浇铸槽还有其他熔液',RUNNING:'正在冷却',CASTING_COOLING:'正在冷却',CASTING_OUTPUT:'先取走产物'};
 function setTip(node,tip){
  if(tip){if(node.dataset.tip!==tip)node.dataset.tip=tip;}
  else if(node.hasAttribute('data-tip'))node.removeAttribute('data-tip');
 }
 function paint(host,m,children){
  const bar=host.querySelector('[data-sm-melt-progress]');
  if(bar){
   const pct=m.job?Math.min(100,m.job.progressTicks/m.job.durationTicks*100):0;
   const width=pct+'%',tip=m.status?.text||'';
   if(bar.style.width!==width)bar.style.width=width;
   setTip(bar.parentElement,tip);
  }
  for(const lane of host.querySelectorAll('[data-sm-row]')){
   const row=m.smelteryCasting.rows.find(r=>r.id===lane.dataset.smRow),child=children.find(c=>c.uid===row?.uid);
   const progress=lane.querySelector('[data-sm-cast-progress]');
   const current=child?.job?Math.min(100,child.job.progressTicks/child.job.durationTicks*100):0;
   const width=current+'%';
   if(progress.style.width!==width)progress.style.width=width;
   const automatic=lane.querySelector('[data-sm-auto]');
   const local=(child?.tanksIn||[]).filter(Boolean).map(t=>fluidName(t.f)+' '+t.mb+' mB');
   const status=child?.status;
   const active=!!child?.automaticCasting;
   const failure=active&&status&&!['FLUID','CASTING_MANUAL','CASTING_READY'].includes(status.code)?
    castingTips[status.code]||status.text:null;
   setTip(automatic,['自动浇铸',failure,...local].filter(Boolean).join('\n'));
  }
 }
 // Keep the full scroll height while rendering only the nearby rows.
 function renderInputs(scroller,m){
  let view=inputViews.get(scroller);
  if(!view){
   view={grid:scroller.firstElementChild,slots:scroller.querySelector('.sm-input-visible')};
   inputViews.set(scroller,view);
   scroller.addEventListener('scroll',()=>renderInputs(scroller,view.machine));
  }
  const switched=view.machine!==m;
  if(switched){view.machine=m;scroller.scrollTop=0;}
  const count=SMELTERY.inputSlots(m),rows=count/inputColumns;
  if(view.rows!==rows){view.grid.style.setProperty('--sm-rows',rows);view.rows=rows;}
  const rowHeight=scroller.clientHeight/inputVisibleRows;
  if(!rowHeight)return;
  const top=Math.floor(scroller.scrollTop/rowHeight);
  const first=Math.max(0,top-1);
  const start=first*inputColumns,end=Math.min(rows,top+inputVisibleRows+2)*inputColumns;
  const next=JSON.stringify(m.ins.slice(start,end));
  if(switched||view.start!==start||view.stacks!==next){
   view.start=start;view.stacks=next;
   view.slots.style.setProperty('--sm-first-row',first);
   UI_KIT.patch(view.slots,Array.from({length:end-start},(_,i)=>{
    const index=start+i;
    return '<div class="sm-melt-slot" data-ui-key="sm-melt-'+index+'">'+slot(ref('input',null,index),'熔炼原料',null,null,false)+
     '<div class="sm-slot-heat iw-progress" aria-hidden="true" hidden><i data-sm-slot-progress="'+index+'"></i></div></div>';
   }).join(''));
  }
  for(const fill of view.slots.querySelectorAll('[data-sm-slot-progress]')){
   const progress=SMELTERY.heatProgress(m,Number(fill.dataset.smSlotProgress));
   const width=(Math.min(1,progress)*100)+'%';
   if(fill.style.width!==width)fill.style.width=width;
   const hidden=!(progress>0);
   if(fill.parentElement.hidden!==hidden)fill.parentElement.hidden=hidden;
  }
 }
 function render(session,host,force){
  context=session;
  const furnaces=SMELTERY.worldFurnaces(session.state,session.state.ui.dim);
  const m=furnaces.find(f=>f.uid===session.furnaceUid)||furnaces[0];
  session.furnaceUid=m?.uid;
  let w,page=0,children=[],legacy=[];
  if(m){
   ENGINE.ensure(m);w=SMELTERY.ensure(m,session.state);
   children=SMELTERY.stations(session.state,m);
   page=Math.min(session.castPages.get(m)??0,Math.ceil(w.rows.length/pageSize)-1);
   legacy=session.state.fx.machines.filter(c=>Object.values(SMELTERY.kinds).includes(c.k)&&c.location?.kind==='world'&&c.location.dim===m.location.dim);
  }
  const counts=stock(session.state);
  const next=JSON.stringify([furnaces.map(f=>f.uid),m?.uid,page,session.newFurnace,[...counts],w,m?.tanksIn,m?.tanksOut,m?.structure,
   children.map(c=>[c.uid,c.k,c.ins,c.outs,!!c.job,c.castingParts,c.attachments,c.castingRecovery,c.automaticCasting]),legacy.map(c=>c.uid)]);
  if(force||next!==signature){
   signature=next;const scroll=host.scrollTop;
   UI_KIT.patch(host,body(m,w,page,furnaces,children,legacy));host.scrollTop=scroll;
   ITEM_DRAG.refresh(host);
  }
  if(m?.structure?.formed&&!session.newFurnace){
   renderInputs(host.querySelector('.sm-input-scroll'),m);
   paint(host,m,children);
  }
 }
 function openFurnace(state){
  if(!pane()||context?.state!==state||context.newFurnace)return null;
  const m=current();
  return m?.structure?.formed?m:null;
 }
 function feedTargets(m,stack){
  if(!stack||Object.values(SMELTERY.kinds).includes(stack.k)||stack.k===SMELTERY.faucet||
   stack.k===SMELTERY.hopper||stack.k.startsWith('TConstruct:metalPattern@')||!SMELTERY.acceptsMelt(stack))return [];
  const count=SMELTERY.inputSlots(m),needed=ITEM_TRANSFER.count(stack),destinations=[];
  for(let i=0;i<count&&destinations.length<needed;i++){
   if(!m.ins[i])destinations.push(ref('input',null,i));
  }
  return destinations;
 }
 function targets(source,state,stack){
  const m=openFurnace(state);
  if(!m)return null;
  return source.type==='bag'?feedTargets(m,stack):[{type:'bag',group:true}];
 }
 function shiftFeed(source,state,stack){
  const m=source.type==='bag'&&openFurnace(state);
  return m?feedTargets(m,stack):null;
 }
 document.addEventListener('pointerdown',function(e){
  const element=e.target.closest('.iw-window [data-transfer-ref]'),m=current();
  if(!element||!pane()?.contains(element)||!m||e.button===1)return;
  const r=JSON.parse(element.dataset.transferRef);
  if(r.type!=='smeltery'||!r.row||ITEM_DRAG.quickModifier(e))return;
  const S=context.state,held=ITEM_CURSOR.held(S);
  const child=SMELTERY.child(S,m,SMELTERY.row(m,r.row,S));
  if(!child&&held&&['faucet','cast','hopper'].includes(r.kind)){
   e.preventDefault();e.stopImmediatePropagation();ITEM_DRAG.end();toastAt(null,stationRequired);return;
  }
  if(r.kind!=='faucet'||e.button!==0||held)return;
  if(!SMELTERY.hasFaucet(child))return;
  e.preventDefault();e.stopImmediatePropagation();ITEM_DRAG.end();report(SMELTERY.pour(S,m,child));
 },true);
 document.addEventListener('change',function(e){
  if(!pane()?.contains(e.target))return;
  if(e.target.matches('[data-sm-furnaces]')){context.furnaceUid=e.target.value;context.newFurnace=false;TINKERS_WORKSHOP_UI.refresh();return;}
  if(e.target.matches('[data-sm-fluids]')&&e.target.value)report(SMELTERY.selectFluid(current(),e.target.value));
 });
 document.addEventListener('click',function(e){
  const button=e.target.closest('button');
  if(!button||!pane()?.contains(button)||button.disabled)return;
  const d=button.dataset,action=Object.keys(d).find(key=>key.startsWith('sm'));
  if(!action)return;
  e.preventDefault();e.stopImmediatePropagation();
  const m=current(),S=context.state;
  if(d.smDeploy){
   const r=SMELTERY.deploy(S,S.ui.dim,context.newFurnace?null:m);
   if(r.ok){context.furnaceUid=r.machine.uid;context.newFurnace=false;}
   return report(r);
  }
  if(d.smNew||d.smBack){context.newFurnace=!!d.smNew;return TINKERS_WORKSHOP_UI.refresh();}
  if(!m)return;
  const w=m.smelteryCasting;
  if(d.smPage){
   const page=context.castPages.get(m)??0;
   const next=Math.max(0,Math.min(page+Number(d.smPage),Math.ceil(w.rows.length/pageSize)-1));
   context.castPages.set(m,next);
   return TINKERS_WORKSHOP_UI.refresh();
  }
  if(d.smAuto){
   const child=SMELTERY.child(S,m,SMELTERY.row(m,d.smAuto,S));
   const result=SMELTERY.setAutomatic(m,child,!child?.automaticCasting);
   if(result.ok)TINKERS_WORKSHOP_UI.changed();else report(result);
   return;
  }
  if(d.smFluid)return report(SMELTERY.selectFluid(m,d.smFluid));
  if(d.smExpand)return report(SMELTERY.expand(S,m));
  if(d.smAdd){
   const r=SMELTERY.addRow(S,m);
   if(r.ok)context.castPages.set(m,Math.floor((w.rows.length-1)/pageSize));
   return report(r);
  }
  if(d.smImport){
   const child=ENTITIES.get(S,d.smImport);
   if(child)return report(SMELTERY.install(S,m,child.k===SMELTERY.kinds.table?'table':'basin',child.uid));
  }
 },true);
 root.SMELTERY_UI={open:(uid,S,save)=>TINKERS_WORKSHOP_UI.open('furnace',S,save,uid),render,targets,shiftFeed,refresh:()=>TINKERS_WORKSHOP_UI.refresh()};
})(window);
