(function(root){
 'use strict';
 var discoveryOpen=null;
 let mapActionsHtml;
 function button(label,attrs,disabled){return '<button class="btn" '+attrs+(disabled?' disabled':'')+'>'+label+'</button>';}
 function actionTile(key,label,icon,attributes,deployed=false){
  const tag=deployed?'div':'button type="button"';
  return '<'+tag+' class="world-action-tile" data-ui-key="'+esc(key)+'" '+attributes+'>'
   +'<span aria-hidden="true">'+iconHtml(icon,30)+'</span><span>'+esc(label)+'</span>'
   +(deployed?'</div>':'</button>');
 }
 function sourceTile(S,s){return actionTile('source:'+s.id,s.name,s.icon||s.out?.[0]?.[0]||'@dim/'+S.ui.dim,'data-psrc="'+esc(s.id)+'"'+UI_KIT.actionHelpAttributes(s.hoverDescription));}
 function actionLink(id,label,icon,attributes){return actionTile('link:'+id,label,icon,attributes);}
 function facilityTile(entry){
  return actionTile('facility:'+entry.id,entry.name,entry.icon,entry.deployed
   ?'data-facility-unlock="'+esc(entry.id)+'"'
   :'data-wp-open="'+esc(entry.id)+'"',entry.deployed);
 }
 function tileList(html){return '<div class="world-action-tiles">'+html+'</div>';}
 function mapLink(S,id){
  switch(id){
   case 'veins': return DIMENSIONS.hasVeins(S.ui.dim)?actionLink(id,'寻找矿脉','minecraft:iron_ore@0','data-discovery="veins"'):'';
   case 'hammer': return actionLink(id,'手锤砸矿','gregtech:gt.metatool.01@12','data-wp-open="hammer"');
   case 'slime': return discoveryLink(id,'slime_island_search');
   case 'end':
    if(!TRAVEL.can(S,id)){
     if(!TRAVEL.ensure(S).discoveries.stronghold)return discoveryLink(id,'locate_stronghold');
     return actionLink(id,'激活末地门','minecraft:end_portal_frame@0','data-discovery="travel:end"');
    }
    return actionLink(id,'前往末地','@dim/end','data-dimtab="end"');
   case 'nether': case 'twilight': {
    const open=TRAVEL.can(S,id),name=TRAVEL.definitions[id].name;
    return actionLink(id,open?'前往'+name:'开通'+name,'@dim/'+id,open?'data-dimtab="'+id+'"':'data-discovery="travel:'+id+'"');
   }
   case 'processing': return WORLD_MAP_CONTENT.processing(S.ui.dim).map(s=>sourceTile(S,s)).join('');
   default: return '';
  }
 }
 function discoveryLink(id,sourceId){
  const activity=ACTIVITIES.definitions[sourceId];
  return activity?actionLink(id,activity.name,activity.icon||'@dim/'+S.ui.dim,'data-discovery="'+esc(sourceId)+'"'+UI_KIT.actionHelpAttributes(activity.hoverDescription)):'';
 }
 function renderMapActions(S,region){
  const entries=WORLD_MAP_CONTENT.get(S.ui.dim,region.id);
  const facilities=entries.facilities.map(WORLD_PANELS.entryFor).filter(Boolean).map(facilityTile).join('');
  const sources=entries.sources.filter(source=>{
   if(WORLD_SCENES.groupOf(source)!=='processing'||!source.conditions?.ownedItemId)return true;
   return COMMANDS.owned(S,key=>CONTENT.item(key)?.id===source.conditions.ownedItemId).length>0;
  });
  const actions=$('#actions'),location=S.ui.dim+':'+region.id,title=$('#world-region-title');
  if(title.textContent!==region.name)title.textContent=region.name;
  const html=tileList(facilities+sources.map(source=>sourceTile(S,source)).join('')
   +entries.links.map(id=>mapLink(S,id)).join(''));
  if(mapActionsHtml!==html){
   UI_KIT.patch(actions,html);
   mapActionsHtml=html;
  }
  if(actions.dataset.location!==location){
   actions.dataset.location=location;
   actions.scrollTop=0;
  }
 }
 function render(S){
  renderDimTabs();
  const canOpen=DIMENSIONS.open(S,S.ui.dim);
  const map=WORLD_MAP_UI.render(S,canOpen,region=>{
   if(S.ui.dim==='overworld'&&region==='oil'){
    WORLD_MAP_UI.clearSelection();
    popup('原油','<p>抽取原油，请制作油气流体钻机放置于工厂画布中。</p>');
   }
   if(S.ui.pick&&!S.ui.pick.popup)S.ui.pick=null;
   renderSlot();
  });
  const fieldwork=$('#world-fieldwork');
  const fieldworkHidden=!!map||!canOpen;
  if(fieldwork&&fieldwork.hidden!==fieldworkHidden)fieldwork.hidden=fieldworkHidden;
  if(map){
   if(map.region)renderMapActions(S,map.region);
   else delete $('#actions').dataset.location;
   WORLD_MAP_UI.refreshArt(S,env('overworld',true));return;
  }
  mapActionsHtml=undefined;
  if(!canOpen){TRAVEL_UI.render($('#actions'),S,save);return;}
  var all=GD.sources.filter(inDim),resource=all.filter(function(s){return !['exploration','processing','veinSources'].includes(WORLD_SCENES.groupOf(s));}),groups=Array.from(new Set(resource.map(WORLD_SCENES.groupOf))),order=['forest','cave','river','pasture','meadow','smallOres','wilds','nether','fortress','adventure'];groups.sort(function(a,b){var x=order.indexOf(a),y=order.indexOf(b);return(x<0?99:x)-(y<0?99:y);});
  if(!groups.includes(S.ui.worldScene))S.ui.worldScene=groups[0];
  var h='<h3 class="sub">资源采集</h3><div class="world-scenes">'+groups.map(function(id){return '<button class="btn'+(S.ui.worldScene===id?' on':'')+'" data-worldscene="'+id+'">'+UI_KIT.glyph(({forest:'tree',cave:'cave',river:'river',pasture:'grass',wilds:'sword',meadow:'flower',adventure:'flag',smallOres:'ore',nether:'flask',fortress:'home'})[id]||'leaf')+'<span>'+esc(WORLD_SCENES.names[id]||id)+'</span>'+'</button>';}).join('')+'</div>'+tileList(resource.filter(s=>WORLD_SCENES.groupOf(s)===S.ui.worldScene).map(s=>sourceTile(S,s)).join(''));
  const exploration=mapLink(S,'veins')+all.filter(s=>WORLD_SCENES.groupOf(s)==='exploration')
   .map(s=>discoveryLink(s.id,s.id)).join('');
  if(exploration)h+='<h3 class="sub">探索发现</h3>'+tileList(exploration);
  const processing=mapLink(S,'processing');
  if(processing)h+='<details class="world-extra"><summary>就地转化</summary>'+tileList(processing)+'</details>';
  UI_KIT.patch($('#actions'),h);
 }
 function popup(title,body){
  const box=$('#popup'),view=discoveryOpen||title,oil=view==='oil'||view.startsWith('field:');
  if(FACTORY.isOpen&&FACTORY.isOpen())FACTORY.close();
  box.hidden=false;
  box.classList.add('noback');
  let win=box.querySelector('.world-discovery');
  const sameView=win?._worldView===view;
  if(sameView||(oil&&win?.classList.contains('oil-window'))){
   const host=win.querySelector('.discovery-body'),windowScroll=win.scrollTop,bodyScroll=sameView?host.scrollTop:0;
   const heading=win.querySelector('h3');
   if(heading.textContent!==title)heading.textContent=title;
   if(host._html!==body){UI_KIT.patch(host,body);host._html=body;}
   win.scrollTop=windowScroll;
   host.scrollTop=bodyScroll;
  }else{
   box.innerHTML='<div class="box world-discovery'+(oil?' oil-window':'')+'"><header class="wp-heading"><div><h3>'+esc(title)+'</h3></div>'+button('关闭','data-popclose="1"')+'</header><div class="discovery-body">'+body+'</div></div>';
   win=box.firstElementChild;
   win.querySelector('.discovery-body')._html=body;
  }
  win._worldView=view;
  const zoom=uiZoom(),top=document.getElementById('top').getBoundingClientRect().bottom+8;
  const bottom=Math.max(top+160,Math.min(window.innerHeight-8,document.getElementById('bottom').getBoundingClientRect().top-8));
  box.style.setProperty('--world-area-top',top/zoom+'px');
  box.style.setProperty('--world-area-bottom',(window.innerHeight-bottom)/zoom+'px');
  const availableWidth=(window.innerWidth-32)/zoom;
  win.style.width=Math.min(oil?540:620,availableWidth)+'px';
  win.style.maxHeight=Math.floor((bottom-top)/zoom)+'px';
 }
 function discovery(S,id){
  if(id==='veins'){VEIN_SURVEY_UI.open(S,S.ui.dim,()=>S.ui.page==='world'?S.ui.dim:null);return;}
  discoveryOpen=id;
  if(id==='slime_island_search'){openPicker('gather',id,ACTIVITIES.definitions[id].name);return;}
  if(id==='ruins'){popup('寻找遗迹','<p class="dim">遗迹探索与 LootGames 小游戏尚未开放。</p>');return;}
  if(id.startsWith('travel:')){var target=id.slice(7),d=TRAVEL.definitions[target];if(!d||TRAVEL.can(S,target))return;popup(target==='end'?'激活末地门':'开通'+d.name,'<div class="travel-popup-host"></div>');TRAVEL_UI.render(document.querySelector('.travel-popup-host'),S,save,target);return;}
  var d=ACTIVITIES.definitions[id];if(d){var detail=id==='locate_stronghold'?'<p>需要持有末影之眼。</p>':'';popup(d.name,(d.outputDescription?'<p class="dim">'+esc(d.outputDescription)+'</p>':'')+detail+button('安排寻找','data-discovery-search="'+id+'"'));}
 }
 function nasa(S){SPACE_UI.openNasa();}
 if(typeof document.addEventListener==='function'){document.addEventListener('click',function(e){if(e.target.closest('.world-discovery [data-psrc]'))closePopup();var t=e.target.closest('[data-discovery],[data-discovery-search],[data-world-device],[data-craft-more],[data-nasa-open],[data-nasa-make]');if(!t)return;e.stopImmediatePropagation();var d=t.dataset;
  if(d.nasaOpen){nasa(S);return;}
  if(d.nasaMake){var recipe=GD.craft.find(r=>r.id===d.nasaMake&&r.station==='nasa');if(recipe){make(recipe,1);markInv();save();nasa(S);}return;}
  if(d.discovery){discovery(S,d.discovery);markDynamic();return;}
  if(d.discoverySearch){var id=d.discoverySearch;closePopup();openPicker('gather',id,ACTIVITIES.definitions[id].name);renderDyn();return;}
  if(d.worldDevice){FACTORY.openDetail(d.worldDevice,S.fx,S,save);return;}

  if(d.craftMore){S.ui.recipePage=(S.ui.recipePage||1)+1;renderDetail();return;}
 });
 }
 root.WORLD_UI={dismissDiscovery:function(){discoveryOpen=null;},nasa:nasa,render:render,discovery:discovery,refresh:function(S){if(discoveryOpen&&document.querySelector('#popup:not([hidden]) .world-discovery')){discovery(S,discoveryOpen);}}};
})(typeof window!=='undefined'?window:globalThis);
