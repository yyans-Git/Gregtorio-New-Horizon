(function(root){
 'use strict';
 var S,save,host,U,serial=0,timer,observer,resizeFrame=0;
 var diagramTop=20;
 function E(s){return root.esc(String(s==null?'':s));}
 function label(k){return String(GD.items[k]||CONTENT.item(k)?.name||k).replace(/§[0-9a-fk-or]/gi,'');}
 function dimName(id){return(GD.dims||[]).find(function(d){return d.key===id;})?.name||(root.DIMENSIONS?DIMENSIONS.name(id):id);}
 function persist(){clearTimeout(timer);timer=setTimeout(function(){if(save)save();},200);}
 function item(k,n,chance,cls,size,tip,wrap){tip=tip||label(k)+(n!=null?' ×'+n:'')+(chance!=null&&chance<10000?'，'+chance/100+'%':'');return '<button type="button" class="ore-slot '+(cls||'')+'" data-ore-item="'+E(k)+'" data-lookup-key="'+E(k)+'" data-tip="'+E(tip)+'" aria-label="'+E(tip)+'">'+flowIcon(iconOrText(k,size||30),wrap)+(n!=null&&n>1?'<span class="ore-amount">'+n+'</span>':'')+'</button>';}
 function fluid(f,mb,cls,size,tip,wrap){tip=tip||(GD.fluids[f]||f)+(mb!=null?' '+mb+' mB':'');return '<button type="button" class="ore-slot fluid '+(cls||'')+'" data-ore-fluid="'+E(f)+'" data-lookup-fluid="'+E(f)+'" data-tip="'+E(tip)+'" aria-label="'+E(tip)+'">'+flowIcon(FLUID_PRESENTATION.html(f,size||30),wrap)+'</button>';}
 function choose(id){if(!ORE_GUIDE.get(id))return;U.material=id;paintResults();detail();persist();}
 function paintResults(){var rows=ORE_GUIDE.search(U.search),list=host.querySelector('.ore-results'),scroll=list.scrollTop;UI_KIT.patch(list,rows.map(function(m){return '<button type="button" data-ore-select="'+E(m.id)+'" class="'+(m.id===U.material?'on':'')+'" data-tip="'+E(m.name)+'" aria-label="'+E(m.name)+'">'+iconOrText(m.k,30)+'</button>';}).join(''));list.scrollTop=scroll;host.querySelector('.ore-count').textContent=rows.length+' 种矿物';}
 function dimChip(id){
  var d=ORE_GUIDE.dimension(id),tag=d.tier==null?'':'T'+d.tier;
  return '<span class="ore-dim">'+(d.src?'<img class="ore-dim-face" src="'+E(d.src)+'" alt="">':'')+
   '<span class="ore-dim-text"><b>'+E(d.name)+'</b>'+(tag?'<em>'+tag+'</em>':'')+'</span></span>';
 }
 function sources(m){
  var list=ORE_GUIDE.sources(m.id),seen={},veins=[];
  list.veins.forEach(function(v){
   var key=v.name;
   if(!seen[key]){seen[key]={name:v.name,dims:[],height:v.heightRange,weight:v.weight};veins.push(seen[key]);}
   if(!seen[key].dims.some(function(x){return x.id===v.dim;}))seen[key].dims.push({id:v.dim});
  });
  var out=veins.map(function(v){
   return '<section class="ore-vein"><header class="ore-vein-head"><b>'+E(v.name)+'</b>'+
    '<span class="ore-meta">高度 '+v.height[0]+'～'+v.height[1]+'，权重 '+v.weight+'</span></header>'+
    '<div class="ore-dims">'+v.dims.map(function(d){return dimChip(d.id);}).join('')+'</div></section>';
  }).join('');
  out+=list.small.map(function(v){
   return '<section class="ore-vein"><header class="ore-vein-head"><b>零散小矿</b>'+
    '<span class="ore-meta">高度 '+v.heightRange[0]+'～'+v.heightRange[1]+'</span></header>'+
    '<div class="ore-dims">'+dimChip(v.dim)+'</div></section>';
  }).join('');
  return out||'<p class="ore-empty">没有这种矿物的矿脉记录</p>';
 }
 function machineKey(map){var id=map==='furnace'?'e_furnace':map.replace(/^gt\.recipe\./,''),cat=GD.machines.cats.find(function(c){return c.id===id;}),tiers=cat&&cat.tiers||[];return tiers.find(function(t){return t.t===3;})?.k||tiers[0]?.k||JEI.groupInfo(map).key;}
 function diagramHtml(d){var top=diagramTop,height=d.height-top,paths=d.paths.map(function(p){return '<path d="'+p.points.map(function(v,i){return(i?'L':'M')+v.x+','+v.y;}).join(' ')+'"'+(p.arrow?' marker-end="url(#ore-native-arrow)"':'')+'/>';}).join(''),slots='';
  function slot(p,x,y,big){var cls='ore-native-slot'+(big?' ore-big':'');return '<div class="ore-native-cell" style="left:'+x+'px;top:'+(y-top)+'px">'+(p?(p.target==='fluid'?fluid(p.key,p.amount,cls,16):item(p.key,p.amount,p.chance,cls,16)):'<span class="ore-slot '+cls+' ore-empty-slot" aria-hidden="true"></span>')+'</div>';}
  d.inputs.forEach(function(p){slots+=slot(p,p.x,p.y,true);});d.groups.forEach(function(g){slots+='<div data-ore-group="'+g.id+'">';for(var i=0;i<g.width*g.height;i++)slots+=slot(g.items[i],g.x+i%g.width*18,g.y+Math.floor(i/g.width)*18,false);slots+='</div>';});
  var machines=d.machines.filter(function(p){return !p.additional;}).map(function(p){var info=JEI.groupInfo(p.map),k=machineKey(p.map),tip=info.name+(p.additional?'':'，'+p.recipe.eut+' EU/t，'+p.recipe.durationTicks/20+' s');return '<button type="button" class="ore-native-machine" style="left:'+p.x+'px;top:'+(p.y-top)+'px" data-ore-recipe="'+E(p.recipe.id)+'" data-ore-base="'+E(p.recipe.in[0].k)+'" data-ore-map="'+E(p.map)+'" data-tip="'+E(tip)+'" aria-label="'+E(info.name)+'">'+iconOrText(k,16)+'</button>';}).join('');
  return '<div class="ore-native" style="height:'+height+'px" aria-label="'+E(d.material.name)+'加工流程"><svg width="'+d.width+'" height="'+height+'" viewBox="0 '+top+' '+d.width+' '+height+'" aria-hidden="true"><defs><marker id="ore-native-arrow" markerWidth="4" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L4,2.5 L0,5 Z"/></marker></defs><g>'+paths+'</g></svg>'+slots+machines+'</div>';
 }
 // All materials use the same logical coordinates. The viewport comes from JEI.
 var flowView={x:1,y:9,width:237,height:240,scaleX:1.45};
 function flowIcon(html,wrap){
  return wrap?'<span class="ore-flow-icon">'+html+'</span>':html;
 }
 function flowPosition(x,y){
  return 'left:'+(x*flowView.scaleX-flowView.x)/flowView.width*100+'%;top:'+(y-flowView.y)/flowView.height*100+'%';
 }
 function flowGroup(g){
  var spec=ORE_GUIDE.diagramLayouts[g.id],dir=spec.dir||1,center=g.x+(g.width-1)*9;
  var outlet=g.y+(dir<0?(g.height-1)*18:0);
  if(g.id==='pureCentrifuge')outlet+=4;
  var reagent=g.items.find(function(p){return p.input;});
  var products=g.items.filter(function(p){return !p.input;});
  if(g.id==='sift'){
   var rows=Math.ceil(products.length/g.width);
   return {target:{x:center,y:outlet},up:true,columns:g.width,slots:products.map(function(p,i){
    return {p:p,x:g.x+(i%g.width)*18,y:outlet+(Math.floor(i/g.width)-rows+1)*24,role:'screened'};
   })};
  }
  var primary=g.id==='sharedCentrifuge'?products.find(function(p){return p.target==='fluid'&&p.chance===10000;}):products[0];
  primary=primary||products[0];
  var ordered=[primary].concat(products.filter(function(p){return p!==primary;}));
  var slots=ordered.map(function(p,i){return {p:p,x:center,y:outlet+dir*i*24,role:i?'side':'main'};});
  return {target:{x:center,y:outlet},up:dir<0,columns:1,slots:slots,
   reagent:reagent&&{p:reagent,x:center,y:35,role:'reagent'}};
 }
 function flowPoint(p){return [p.x*flowView.scaleX,p.y];}
 function flowBounds(nodes){
  var points=nodes.map(flowPoint),xs=points.map(function(p){return p[0];}),ys=points.map(function(p){return p[1];});
  var radius=11.6;
  return [Math.min.apply(null,xs)-radius,Math.min.apply(null,ys)-radius,
   Math.max.apply(null,xs)+radius,Math.max.apply(null,ys)+radius];
 }
 function flowPieces(points,obstacles){
  // Break strokes at slot edges so even transparent sprites never have a wire under them.
  var pieces=[];
  for(var i=1;i<points.length;i++){
   var from=points[i-1],to=points[i],axis=from[0]===to[0]?1:0,across=1-axis;
   var length=Math.abs(to[axis]-from[axis]),sign=Math.sign(to[axis]-from[axis]);
   if(!length)continue;
   var cuts=obstacles.filter(function(box){return box[across]<=from[across]&&from[across]<=box[across+2];}).map(function(box){
    var a=(box[axis]-from[axis])*sign,b=(box[axis+2]-from[axis])*sign;
    return [Math.max(0,Math.min(a,b)),Math.min(length,Math.max(a,b))];
   }).filter(function(p){return p[0]<p[1];}).sort(function(a,b){return a[0]-b[0];});
   var at=0;
   function piece(end){
    if(end-at<.15)return;
    var first=from.slice(),last=from.slice();
    first[axis]+=at*sign;last[axis]+=end*sign;
    pieces.push('M'+first.join(',')+' L'+last.join(','));
   }
   for(var cut of cuts){piece(cut[0]);at=Math.max(at,cut[1]);}
   piece(length);
  }
  return pieces.join(' ');
 }
 function compactFlowLayout(d){
  var inputs=d.inputs.map(function(p){return {p:p,x:p.x,y:p.y,role:'source'};});
  var groups=new Map(d.groups.map(function(g){return [g.id,flowGroup(g)];}));
  var machines=d.machines.map(function(p){
   var spec=ORE_GUIDE.diagramLayouts[p.stage],dir=spec.dir||1;
   var delta=p.stage==='pureCentrifuge'||p.stage==='sift'?0:dir<0?4:-4;
   return Object.assign({},p,{y:p.y+delta,key:machineKey(p.map)});
  });
  var obstacles=inputs.concat(machines).map(function(node){return flowBounds([node]);});
  for(var group of groups.values()){
   obstacles.push(flowBounds(group.slots));
   if(group.reagent)obstacles.push(flowBounds([group.reagent]));
  }
  var wires=[];
  function wire(points,arrow,stage,style,inlet){
   var shape=flowPieces(points,obstacles);
   if(shape)wires.push({shape:shape,arrow:arrow,stage:stage,style:style,inlet:inlet});
  }
  d.paths.forEach(function(p){
   var points=p.points.map(flowPoint),group=groups.get(p.stage);
   if(p.arrow&&group&&!p.inlet)points[points.length-1]=flowPoint(group.target);
   wire(points,p.arrow,p.stage,null,p.inlet);
  });
  machines.forEach(function(m){
   var reagent=groups.get(m.stage)?.reagent;
   if(!reagent)return;
   var start=flowPoint(reagent),end=flowPoint(m),lane=start[0]+(m.stage==='mercury'?15:14);
   wire([start,[lane,start[1]],[lane,end[1]],end],false,m.stage,'ore-flow-reagent-wire');
  });
  return {view:flowView,inputs:inputs,groups:groups,machines:machines,wires:wires,slotSize:22.5,slotPitch:24};
 }
 function compactFlowHtml(d){
  var layout=compactFlowLayout(d),inputs=layout.inputs,groups=layout.groups,machines=layout.machines;
  var paths=layout.wires.map(function(w){
   return '<path data-ore-wire="'+E(w.stage||'entry')+'"'+(w.style?' class="'+w.style+'"':'')+
    (w.inlet?' data-ore-inlet="'+E(w.inlet)+'"':'')+' d="'+w.shape+'"'+
    (w.arrow?' marker-end="url(#jei-ore-arrow)"':'')+'/>';
  }).join('');
  function slot(entry,inTray){
   var p=entry.p,role=entry.role,cls='ore-native-slot'+(role==='source'?' ore-big':'');
   var tip=p.target==='fluid'?(GD.fluids[p.key]||p.key):label(p.key);
   var content=p.target==='fluid'?fluid(p.key,p.amount,cls,20,tip,true):item(p.key,p.amount,p.chance,cls,20,tip,true);
   return '<div class="ore-native-cell" data-ore-role="'+role+'"'+(inTray?'':' style="'+flowPosition(entry.x,entry.y)+'"')+'>'+content+'</div>';
  }
  var outputs=Array.from(groups,function(entry){
   var id=entry[0],g=entry[1];
   var products=g.up&&g.columns===1?g.slots.slice().reverse():g.slots;
   var tray='<div class="ore-flow-tray" data-direction="'+(g.up?'up':'down')+'" style="'+
    flowPosition(g.target.x,g.target.y)+';--ore-tray-columns:'+g.columns+'">'+products.map(function(p){return slot(p,true);}).join('')+'</div>';
   return '<div data-ore-group="'+E(id)+'">'+tray+(g.reagent?slot(g.reagent):'')+'</div>';
  }).join('');
  var equipment=machines.map(function(p){
   var info=JEI.groupInfo(p.map),tip=info.name+'，'+p.recipe.eut+' EU/t，'+p.recipe.durationTicks/20+' s';
   return '<button type="button" class="ore-native-machine" style="'+flowPosition(p.x,p.y)+'" data-ore-recipe="'+E(p.recipe.id)+'" data-ore-base="'+E(p.recipe.in[0].k)+'" data-ore-map="'+E(p.map)+'" data-tip="'+E(tip)+'" aria-label="'+E(info.name)+'">'+flowIcon(iconOrText(p.key,20),true)+'</button>';
  }).join('');
  return '<div class="ore-native ore-native-compact" style="--ore-drawing-width:'+flowView.width+';--ore-drawing-height:'+flowView.height+'" aria-label="'+E(d.material.name)+'加工流程"><svg viewBox="'+[flowView.x,flowView.y,flowView.width,flowView.height].join(' ')+'" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="jei-ore-arrow" markerUnits="userSpaceOnUse" markerWidth="5" markerHeight="6.5" refX="5" refY="3.25" orient="auto"><path d="M0,0 L5,3.25 L0,6.5 Z"/></marker></defs><g>'+paths+'</g></svg>'+inputs.map(function(p){return slot(p);}).join('')+outputs+equipment+'</div>';
 }
 async function flowHtml(mat){var d=await ORE_GUIDE.diagram(mat,true);return compactFlowHtml(d);}
 function sourceHtml(mat){var m=ORE_GUIDE.get(mat);return m?sources(m):'';}
 function resize(){var body=host.querySelector('.ore-body');var scale=String(Math.max(0.1,Math.min(2,(body.clientWidth-4)/166)));if(host.style.getPropertyValue('--ore-scale')!==scale)host.style.setProperty('--ore-scale',scale);}
 async function detail(){var token=++serial,m=ORE_GUIDE.get(U.material),body=host.querySelector('.ore-body');host.querySelector('.ore-selected').textContent=m?m.name:'选择矿物';host.querySelectorAll('[data-ore-mode]').forEach(function(b){b.classList.toggle('on',b.dataset.oreMode===U.mode);b.setAttribute('aria-selected',String(b.dataset.oreMode===U.mode));});body.scrollTop=0;body.removeAttribute('aria-busy');if(!m){UI_KIT.patch(body,'');return;}if(U.mode==='source'){UI_KIT.patch(body,sources(m));return;}
  body.setAttribute('aria-busy','true');UI_KIT.patch(body,'<p class="ore-empty">正在查找加工配方…</p>');try{var diagram=await ORE_GUIDE.diagram(m.id);if(token!==serial)return;UI_KIT.patch(body,diagramHtml(diagram));resize();}catch(error){if(token===serial)UI_KIT.patch(body,'<p class="ore-empty">配方读取失败</p>');console.error(error);}finally{if(token===serial)body.removeAttribute('aria-busy');}
 }
 function init(state,onSave){S=state;save=onSave;host=document.getElementById('ore-guide');if(!host)return;if(observer)observer.disconnect();U=S.oreGuide=S.oreGuide||{};U.search=typeof U.search==='string'?U.search:'';U.dim=(GD.dims||[]).some(function(d){return d.key===U.dim;})?U.dim:'';U.mode=U.mode==='source'?'source':'process';
  host.innerHTML='<div class="ore-search"><input type="search" aria-label="搜索矿物" placeholder="搜索矿物" autocomplete="off"></div><div class="ore-count"></div><div class="ore-results"></div><div class="ore-selected"></div><nav class="ore-modes"><button data-ore-mode="process">加工</button><button data-ore-mode="source">来源</button></nav><div class="ore-body"></div>';
  host.querySelector('input').value=U.search;host.querySelector('input').oninput=function(e){if(e.isComposing)return;U.search=e.target.value;paintResults();persist();};host.querySelector('input').oncompositionend=function(e){U.search=e.target.value;paintResults();persist();};
  host.onclick=function(e){var b=e.target.closest('button');if(!b)return;e.stopPropagation();var d=b.dataset;if(d.oreSelect)return choose(d.oreSelect);if(d.oreMode){U.mode=d.oreMode;detail();persist();return;}if(d.oreRecipe)return JEI.open({key:d.oreBase,target:'item',mode:'uses',group:d.oreMap,recipeId:d.oreRecipe});if(d.oreItem||d.oreFluid)return RECIPE_QUERY.openFromElement(b,d.oreItem||d.oreFluid,'recipes',{target:d.oreFluid?'fluid':'item'});};
  host.oncontextmenu=function(e){var b=e.target.closest('[data-ore-item],[data-ore-fluid]');if(!b)return;e.preventDefault();e.stopPropagation();RECIPE_QUERY.openFromElement(b,b.dataset.oreItem||b.dataset.oreFluid,'uses',{target:b.dataset.oreFluid?'fluid':'item'});};
  observer=new ResizeObserver(function(){
   if(resizeFrame)return;
   resizeFrame=requestAnimationFrame(function(){resizeFrame=0;if(host.getClientRects().length)resize();});
  });
  observer.observe(host.querySelector('.ore-body'));
 }
 function show(){if(!host)return;paintResults();if(!ORE_GUIDE.get(U.material)){var first=ORE_GUIDE.search(U.search)[0];if(first)return choose(first.id);}detail();}
 root.ORE_GUIDE_UI={flowHtml:flowHtml,flowLayout:compactFlowLayout,sourceHtml:sourceHtml,init:init,show:show};
})(typeof window!=='undefined'?window:globalThis);
