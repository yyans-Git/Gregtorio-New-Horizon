/* Tool selection refers to private inventory or a virtual configuration. */
(function(root){
 'use strict';
 var rules=MACHINE_STORAGE_RULES,molds=new Set(rules.molds),dies=new Set(rules.dies),lenses=new Set(Object.keys(CONTENT.data.ore).filter(function(k){return /^lens[A-Z]/.test(k);}).flatMap(function(k){return CONTENT.data.ore[k].map(function(i){return CONTENT.data.items[i].base||CONTENT.data.items[i].k;});})),profiles=new WeakMap();
 var recipeTools=Object.fromEntries(Object.entries({
  "gt.recipe.alloysmelter": [
   "TConstruct:metalPattern@0",
   "TGregworks:tgregworks.shardcast@0",
   "dreamcraft:item.MoldBoots@0",
   "dreamcraft:item.MoldChestplate@0",
   "dreamcraft:item.MoldHelmet@0",
   "dreamcraft:item.MoldLeggings@0",
   "gregtech:gt.metaitem.01@32301",
   "gregtech:gt.metaitem.01@32302",
   "gregtech:gt.metaitem.01@32303",
   "gregtech:gt.metaitem.01@32305",
   "gregtech:gt.metaitem.01@32306",
   "gregtech:gt.metaitem.01@32307",
   "gregtech:gt.metaitem.01@32308",
   "gregtech:gt.metaitem.01@32309",
   "gregtech:gt.metaitem.01@32314",
   "gregtech:gt.metaitem.01@32323",
  ],
  "gt.recipe.extruder": [
   "TConstruct:metalPattern@1",
   "TConstruct:metalPattern@12",
   "TConstruct:metalPattern@14",
   "TConstruct:metalPattern@15",
   "TConstruct:metalPattern@16",
   "TConstruct:metalPattern@2",
   "TConstruct:metalPattern@20",
   "TConstruct:metalPattern@25",
   "TConstruct:metalPattern@3",
   "TConstruct:metalPattern@4",
   "TConstruct:metalPattern@7",
   "TGregworks:tgregworks.shardcast@0",
   "dreamcraft:item.BowFletchingCast@0",
   "dreamcraft:item.ExtruderShapeBoat@0",
   "gregtech:gt.metaitem.01@32304",
   "gregtech:gt.metaitem.01@32350",
   "gregtech:gt.metaitem.01@32351",
   "gregtech:gt.metaitem.01@32352",
   "gregtech:gt.metaitem.01@32353",
   "gregtech:gt.metaitem.01@32354",
   "gregtech:gt.metaitem.01@32355",
   "gregtech:gt.metaitem.01@32356",
   "gregtech:gt.metaitem.01@32357",
   "gregtech:gt.metaitem.01@32358",
   "gregtech:gt.metaitem.01@32359",
   "gregtech:gt.metaitem.01@32360",
   "gregtech:gt.metaitem.01@32361",
   "gregtech:gt.metaitem.01@32362",
   "gregtech:gt.metaitem.01@32363",
   "gregtech:gt.metaitem.01@32371",
   "gregtech:gt.metaitem.01@32372",
   "gregtech:gt.metaitem.01@32373",
   "gregtech:gt.metaitem.01@32374",
   "gregtech:gt.metaitem.01@32375",
   "gregtech:gt.metaitem.01@32376",
   "gregtech:gt.metaitem.01@32377",
   "miscutils:MU-metaitem.01@32040",
   "miscutils:item.BasicAgrichemItem@22",
  ],
  "gt.recipe.fluidsolidifier": [
   "TwistSpaceTechnology:MetaItem01@3",
   "dreamcraft:item.MoldBoots@0",
   "gregtech:gt.metaitem.01@32301",
   "gregtech:gt.metaitem.01@32302",
   "gregtech:gt.metaitem.01@32303",
   "gregtech:gt.metaitem.01@32305",
   "gregtech:gt.metaitem.01@32306",
   "gregtech:gt.metaitem.01@32307",
   "gregtech:gt.metaitem.01@32308",
   "gregtech:gt.metaitem.01@32309",
   "gregtech:gt.metaitem.01@32313",
   "gregtech:gt.metaitem.01@32314",
   "gregtech:gt.metaitem.01@32317",
   "gregtech:gt.metaitem.01@32318",
   "gregtech:gt.metaitem.01@32319",
   "gregtech:gt.metaitem.01@32320",
   "gregtech:gt.metaitem.01@32321",
   "gregtech:gt.metaitem.01@32322",
   "gregtech:gt.metaitem.01@32323",
   "gregtech:gt.metaitem.01@32324",
   "gregtech:gt.metaitem.01@32325",
   "gregtech:gt.metaitem.01@32326",
   "gregtech:gt.metaitem.01@32327",
   "gregtech:gt.metaitem.01@32328",
   "gregtech:gt.metaitem.01@32329",
   "gregtech:gt.metaitem.01@32330",
   "gregtech:gt.metaitem.01@32331",
   "gregtech:gt.metaitem.03@32194",
  ],
  "gt.recipe.laserengraver": [
   "Botania:rainbowRod@0",
   "bartworks:gt.bwMetaGeneratedlens@1",
   "bartworks:gt.bwMetaGeneratedlens@10023",
   "bartworks:gt.bwMetaGeneratedlens@11358",
   "bartworks:gt.bwMetaGeneratedlens@11499",
   "bartworks:gt.bwMetaGeneratedlens@19",
   "bartworks:gt.bwMetaGeneratedlens@20",
   "bartworks:gt.bwMetaGeneratedlens@21",
   "bartworks:gt.bwMetaGeneratedlens@22",
   "bartworks:gt.bwMetaGeneratedlens@23",
   "bartworks:gt.bwMetaGeneratedlens@24",
   "bartworks:gt.bwMetaGeneratedlens@25",
   "bartworks:gt.bwMetaGeneratedlens@35",
   "bartworks:gt.bwMetaGeneratedlens@36",
   "bartworks:gt.bwMetaGeneratedlens@4",
   "bartworks:gt.bwMetaGeneratedlens@43",
   "bartworks:gt.bwMetaGeneratedlens@5",
   "bartworks:gt.bwMetaGeneratedlens@7",
   "bartworks:gt.bwMetaGeneratedlens@8",
   "bartworks:gt.bwMetaGeneratedlens@89",
   "bartworks:gt.bwMetaGeneratedlens@9",
   "bartworks:gt.bwMetaGeneratedlens@91",
   "dreamcraft:item.ChromaticLens@0",
   "dreamcraft:item.MysteriousCrystalLens@0",
   "dreamcraft:item.ReinforcedGlassLense@0",
   "gregtech:gt.metaitem.01@24209",
   "gregtech:gt.metaitem.01@24347",
   "gregtech:gt.metaitem.01@24500",
   "gregtech:gt.metaitem.01@24501",
   "gregtech:gt.metaitem.01@24502",
   "gregtech:gt.metaitem.01@24503",
   "gregtech:gt.metaitem.01@24504",
   "gregtech:gt.metaitem.01@24505",
   "gregtech:gt.metaitem.01@24506",
   "gregtech:gt.metaitem.01@24507",
   "gregtech:gt.metaitem.01@24508",
   "gregtech:gt.metaitem.01@24509",
   "gregtech:gt.metaitem.01@24510",
   "gregtech:gt.metaitem.01@24511",
   "gregtech:gt.metaitem.01@24512",
   "gregtech:gt.metaitem.01@24513",
   "gregtech:gt.metaitem.01@24514",
   "gregtech:gt.metaitem.01@24515",
   "gregtech:gt.metaitem.01@24521",
   "gregtech:gt.metaitem.01@24527",
   "gregtech:gt.metaitem.01@24528",
   "gregtech:gt.metaitem.01@24532",
   "gregtech:gt.metaitem.01@24533",
   "gregtech:gt.metaitem.01@24540",
   "gregtech:gt.metaitem.01@24541",
   "gregtech:gt.metaitem.01@24542",
   "gregtech:gt.metaitem.01@24543",
   "gregtech:gt.metaitem.01@24544",
   "gregtech:gt.metaitem.01@24545",
   "gregtech:gt.metaitem.01@24890",
   "miscutils:MU-metaitem.01@32105",
   "miscutils:MU-metaitem.01@32140",
   "supersolarpanel:solarsplitter@0",
  ],
 }).map(function(entry){
  return [entry[0],new Set(entry[1].map(function(k){return CONTENT.baseKey(k);}))];
 }));
 function profile(d){if(!d)return null;if(profiles.has(d))return profiles.get(d);var p=null;
  if(/^gregtech:gt.blockmachines@/.test(d.key)&&!d.multiblock&&!d.requiresStructure&&!d.worldOnly&&root.ENGINE&&ENGINE.behaviors&&ENGINE.behaviors[d.behavior]&&ENGINE.behaviors[d.behavior].personalStorage){
   var electric=d.volt>0&&!d.steamPowered&&d.behavior!=='boiler',shape=d.recipeMap==='gt.recipe.laserengraver'?'lens':d.recipeMap==='gt.recipe.extruder'?'die':['gt.recipe.alloysmelter','gt.recipe.fluidsolidifier'].includes(d.recipeMap)?'mold':null;
   p={slots:electric?2:1,electric:electric,shape:shape,shapeSlots:shape?10:0,shapeLimit:shape==='lens'?3:1,recipeTools:recipeTools[d.recipeMap]};
  }profiles.set(d,p);return p;
 }
 function ensure(m){var p=profile(DEFS.of(m.k));if(!p)return null;if(!m.personalStorage)m.personalStorage={items:[],shapes:[]};['items','shapes'].forEach(function(k){if(!Array.isArray(m.personalStorage[k]))m.personalStorage[k]=[];});while(m.personalStorage.items.length<p.slots)m.personalStorage.items.push(null);while(m.personalStorage.shapes.length<p.shapeSlots)m.personalStorage.shapes.push(null);return p;}
 function acceptsShape(p,k){
  var key=CONTENT.baseKey(k);
  return !!p?.shape&&((p.shape==='die'?dies:p.shape==='lens'?lenses:molds).has(key)||p.recipeTools.has(key));
 }
 function toolProfile(m){var p=m&&profile(DEFS.of(m.k));return p?.shape?p:null;}
 function isTool(m,k){return acceptsShape(toolProfile(m),k);}
 function selected(m){
  var p=toolProfile(m),chosen=m?.processingTools;
  if(!p||!chosen)return [];
  if(chosen.source==='virtual'&&Array.isArray(chosen.items))return chosen.items.filter(function(s){
   return s&&Number.isSafeInteger(s.n)&&s.n>0&&CONTENT.item(s.k)&&acceptsShape(p,s.k);
  });
  return storageChoices(m).map(function(entry){return m.personalStorage.shapes[entry.index];});
 }
 function storageChoices(m){
  var chosen=m?.processingTools,slots=m?.personalStorage?.shapes;
  if(chosen?.source!=='storage'||!Array.isArray(chosen.entries)||!Array.isArray(slots))return [];
  return chosen.entries.filter(function(entry){
   return Number.isInteger(entry?.index)&&slots[entry.index]?.k===entry.key;
  });
 }
 function selection(m,entries){
  var p=toolProfile(m);
  if(!p||!Array.isArray(entries)||entries.length>p.shapeLimit||new Set(entries.map(function(e){return e?.index;})).size!==entries.length)return false;
  if(entries.some(function(e){
   var s=m.personalStorage?.shapes?.[e?.index];return !Number.isInteger(e?.index)||e.index<0||e.index>=p.shapeSlots||
    !s||e.key!==s.k||!acceptsShape(p,s.k);
  }))return false;
  m.processingTools={source:'storage',entries:entries.map(function(e){return {index:e.index,key:e.key};})};
  return true;
 }
 function virtualSelection(m,items){
  var p=toolProfile(m);
  if(!p||!items.length||items.length>p.shapeLimit||items.some(function(s){return !acceptsShape(p,s.k);}))return null;
  return {source:'virtual',items:items.map(function(s){return {k:s.k,n:s.n};})};
 }
 function prioritize(m,candidates,match){
  var available=selected(m);
  if(!available.length||candidates.length<2)return candidates;
  var preferred=[],ordinary=[];
  for(var recipe of candidates){
   var usesTool=(recipe?.req||[]).some(function(r){
    return r.k&&available.some(function(item){return match(r,item,recipe);});
   });
   (usesTool?preferred:ordinary).push(recipe);
  }
  return preferred.concat(ordinary);
 }
 function migrateSelection(S){
  for(var m of S.fx?.machines||[]){
   var p=toolProfile(m);if(!p)continue;
   ensure(m);
   var storage=m.personalStorage.shapes, entries=[];
   for(var i=0;i<(m.ins||[]).length;i++){
    var s=m.ins[i];if(!s||s.entityUid||!acceptsShape(p,s.k))continue;
    var index=storage.findIndex(function(v){return v?.k===s.k;});
    if(index<0){index=storage.indexOf(null);if(index<0)continue; storage[index]=Object.assign({},s,{n:1});s.n--;if(!s.n)m.ins[i]=null;}
    if(!entries.some(function(e){return e.index===index;}))entries.push({index:index,key:storage[index].k});
   }
   var legacy=(m.configurationItems||(m.configurationItem?[m.configurationItem]:[])).filter(function(s){return s&&acceptsShape(p,s.k);});
   var override=virtualSelection(m,legacy);
   if(!m.processingTools&&override)m.processingTools=override;
   if(!m.processingTools&&entries.length)selection(m,entries.slice(0,p.shapeLimit));
   if(legacy.length){
    var ordinary=(m.configurationItems||(m.configurationItem?[m.configurationItem]:[])).filter(function(s){return s&&!acceptsShape(p,s.k);});
    m.configurationItems=ordinary;m.configurationItem=ordinary[0]||null;
   }
  }
 }
 function battery(s){return s&&rules.batteries[CONTENT.baseKey(s.k)]||null;}
 function charge(s){
  var r=battery(s);if(!r)return 0n;
  var value=s.electricCharge;
  if(value==null){
   var item=CONTENT.item(s.k),nbt=item&&item.nbt;
   if(r.chargeTag){
    var tags=nbt&&SNBT.tryParse(nbt);
    value=Math.trunc(tags&&tags[r.chargeTag]||0);
   }else{
    var match=nbt&&/['"]?GT\.ItemCharge['"]?\s*:\s*(-?\d+)[lL]?/.exec(nbt);
    value=match?match[1]:'0';
   }
  }
  try{var n=BigInt(value),cap=BigInt(r.capacity);return n<0n?0n:n>cap?cap:n;}catch(_){return 0n;}
 }
 function endpoint(S,ref){var m=ENTITIES.get(S,ref.uid),p=m&&ensure(m),i=Number(ref.index);if(!p||!ENTITIES.active(m)||!['items','shapes'].includes(ref.kind)||!Number.isInteger(i)||i<0||i>=(ref.kind==='items'?p.slots:p.shapeSlots))return null;var arr=m.personalStorage[ref.kind];return{id:JSON.stringify(ref),ref:ref,arr:arr,index:i,get:function(){return arr[i]||null;},set:function(v){
   var chosen=m.processingTools;
   if(ref.kind==='shapes'&&chosen?.source==='storage'&&arr[i]?.k!==v?.k)chosen.entries=storageChoices(m).filter(function(e){return e.index!==i;});
   arr[i]=v;
  },locked:function(){return false;},accepts:function(s){return ref.kind==='items'||!s.entityUid&&acceptsShape(p,s.k);},cap:function(s){return ref.kind==='shapes'||GTTransactions.isInstance(s)||i===0&&p.electric&&battery(s)?1:CORE.maxStack(s.k);}};}
 function contents(m){return m.personalStorage?(m.personalStorage.items||[]).concat(m.personalStorage.shapes||[]).filter(Boolean):[];}
 function transferEnergy(s,eu,capacity,direction){
  var r=battery(s);
  if(!r||!direction)return 0;
  var discharge=direction==='discharge';
  if(discharge?r.mode!==-2&&r.mode!==-3:r.mode!==-1&&r.mode!==-3)return 0;
  var stored=charge(s),limit=BigInt(Math.max(0,Math.floor(r.transfer)));
  var available=discharge?stored:BigInt(r.capacity)-stored;
  var moved=Math.min(discharge?capacity-eu:eu,Number(available>limit?limit:available));
  if(moved<=0)return 0;
  var delta=discharge?moved:-moved;
  s.electricCharge=String(stored-BigInt(delta));
  return delta;
 }
 function energy(m,d){
  var p=ensure(m);if(!p||!p.electric)return false;
  var s=m.personalStorage.items[0],r=battery(s);if(!r||(s.n==null?1:s.n)!==1||r.tier>d.tier)return false;
  var eu=Math.max(0,Math.floor(m.eu||0)),capacity=Math.max(0,Math.floor(d.energyCapacity||0));
  var delta=transferEnergy(s,eu,capacity,eu<capacity/3?'discharge':eu>capacity*2/3?'charge':null);
  if(!delta)return false;
  m.eu=eu+delta;
  return true;
 }
 function priority(ref,s){if(ref.type!=='machineStorage')return 1;if(ref.kind==='shapes')return 0;return ref.index===0&&battery(s)?0:2;}
 function slot(m,kind,i,label,glyph){var s=m.personalStorage[kind][i],r=battery(s),tip=s?nameOf(s.k)+(s.n>1?' ×'+s.n:''):label;if(r&&(r.mode===-1||!/^gregtech:gt\.metaitem\.01@/.test(s.k)))tip+='，'+charge(s).toLocaleString()+' / '+BigInt(r.capacity).toLocaleString()+' EU';return '<span class="mslot'+(s?'':' mslot-empty')+'" data-transfer-ref="'+esc(JSON.stringify({type:'machineStorage',uid:m.uid,kind:kind,index:i}))+'" data-tip="'+esc(tip)+'" aria-label="'+esc(tip)+'">'+(s?iconHtml(s.k,30):glyph?'<span class="machine-storage-mark">'+UI_KIT.glyph(glyph,17)+'</span>':'<span class="mplus">+</span>')+(s&&s.n>1?'<span class="mn">'+s.n+'</span>':'')+'</span>';}
 function html(m,energy){
  var p=ensure(m);if(!p)return {personal:'',shapes:''};
  var h='<div class="machine-personal-storage'+(p.electric?' machine-powered-storage':'')+'">';
  if(p.electric)h+='<div class="machine-battery-slot">'+slot(m,'items',0,'电池或储物','wire')+'</div>'+(energy||'');
  h+='<div class="machine-spare-slot">'+slot(m,'items',p.electric?1:0,'储物','store')+'</div></div>';
  var title=p.shape==='die'?'模头存储槽':p.shape==='lens'?'透镜存储槽':'模具存储槽';
  var shapes=p.shape?'<div class="machine-shape-storage"><small>'+title+'</small><div>'+
    Array.from({length:p.shapeSlots},function(_,i){return slot(m,'shapes',i,title.replace(/存储槽$/, ''));}).join('')+'</div></div>':'';
  return {personal:h,shapes:shapes};
 }
 root.MACHINE_STORAGE={toolProfile:toolProfile,isTool:isTool,selected:selected,selection:selection,virtualSelection:virtualSelection,storageChoices:storageChoices,prioritize:prioritize,migrateSelection:migrateSelection,profile:profile,ensure:ensure,endpoint:endpoint,contents:contents,battery:battery,charge:charge,transferEnergy:transferEnergy,energy:energy,priority:priority,html:html};
 ITEM_TRANSFER.register('machineStorage',endpoint);
})(typeof window!=='undefined'?window:globalThis);

ITEM_STORES.registerEntity('machine-private',function(S,m){
 if(!m.personalStorage)return;
 return {views:['items','shapes'].map(function(field){var arr=m.personalStorage[field];return ITEM_STORES.view(m.uid+':private:'+field,arr,arr);})};
});
