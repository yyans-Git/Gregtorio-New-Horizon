/* Player actions share one saved queue. Automatic devices do not occupy it. */
(function(root){
 'use strict';
 function ensure(S){
  if(!Array.isArray(S.actionQueue))S.actionQueue=S.act?[S.act]:[];
  S.actionSequence=S.actionSequence||0;
  S.act=S.actionQueue[0]||null;return S.actionQueue;
 }
 function enqueue(S,a){var q=ensure(S);a.queueId='a'+(++S.actionSequence);q.push(a);S.act=q[0];return a;}
 function finish(S){var q=ensure(S);q.shift();S.act=q[0]||null;return S.act;}
 function cancel(S,id){var q=ensure(S),i=q.findIndex(function(a){return a.queueId===id;});if(i<0)return false;q.splice(i,1);S.act=q[0]||null;return true;}
 function move(S,id,delta){var q=ensure(S),i=q.findIndex(function(a){return a.queueId===id;}),j=i+delta;if(i<0||j<0||j>=q.length)return false;var a=q[i];q[i]=q[j];q[j]=a;S.act=q[0];return true;}
 function removeWhere(S,p){S.actionQueue=ensure(S).filter(function(a){return !p(a);});S.act=S.actionQueue[0]||null;}
 function relink(S){ensure(S).forEach(function(a){if(!a.queueId)a.queueId='a'+(++S.actionSequence);if(a.type==='gather')delete a.spd;if(a.type==='mine')delete a.period;});removeWhere(S,function(a){if(a.type!=='mine')return false;var v=(S.veins||[]).find(function(v){return v.id===a.veinId;});if(!v)throw Error('采矿任务找不到矿脉：'+a.veinId);a.vein=v;return false;});}
 root.ACTION_QUEUE={ensure:ensure,enqueue:enqueue,finish:finish,cancel:cancel,move:move,removeWhere:removeWhere,relink:relink};

 var unlockRules={world_nasa:{quests:[2744],mode:'all'}};MECHANISMS.stations.nasa.featureUnlock='world_nasa';
 root.FEATURE_UNLOCKS={rules:unlockRules,register:function(id,r){unlockRules[id]=r;},isOpen:function(S,id){var r=unlockRules[id];if(!r)return true;var done=function(q){return !!(S.qever&&S.qever[q]);};return r.mode==='any'?r.quests.some(done):r.quests.every(done);}};
 var C=CONTENT,oldGroup=WORLD_SCENES.groupOf,oldNames=WORLD_SCENES.names;
 oldNames.pasture='草原';oldNames.wilds='荒野冒险';oldNames.smallOres='零散小矿';oldNames.meadow='花丛';oldNames.adventure='Boss战';
 Object.keys(ACTIVITIES.definitions).forEach(function(id){var d=ACTIVITIES.definitions[id];if(id==='gather_wool')d.name='收集羊毛';if(id==='hunt_cattle')d.name='收集皮革';if(id==='gather_feathers')d.name='收集羽毛';if(id==='gather_eggs')d.name='寻找鸡蛋';if(d.weightedDrops)d.veinSource=true;if(/gather_(poppies|dandelions|white_tulips|goldenrod|glowflower)/.test(id))d.worldAdvanced=false;});
 WORLD_SCENES.groupOf=function(d){if(d.veinSource)return'veinSources';if(d.id==='dig_dirt')return'forest';if(d.id==='gather_glowflower')return'meadow';if(d.gravelOre)return'smallOres';return oldGroup(d);};
 function add(d){d.effortTimeIsIdleDesign=true;GD.sources.push(d);ACTIVITIES.register(d);}
 [['aluminium','铝','TConstruct:GravelOre@4'],['zinc','锌','dreamcraft:ZincGravelOre@0']].forEach(function(v){if(C.item(v[2]))add({id:'gather_gravel_ore_'+v[0],name:'挖掘'+v[1]+'矿砂砾',dim:'overworld',time:GD.looseOreSearchSeconds,timing:'search',gravelOre:true,conditions:{tool:'shovel'},toolTypes:['shovel'],out:[[v[2],1]]});});

 const VEIN_LIMIT=32;
 const villageSupplies=[
  ['harvestcraft:peanutItem@0',200,4,12],
  ['minecraft:brick_block@0',250,1,8],
  ['minecraft:hardened_clay@0',175,1,8]
 ];
 const smelteryAmounts={'TConstruct:Smeltery@2':[4,12],'TConstruct:SearedBlock@1':[1,3]};
 const villageCasts=[
  'TConstruct:metalPattern@0','TConstruct:metalPattern@2','TConstruct:metalPattern@3',
  'TConstruct:metalPattern@4','TConstruct:blankPattern@1','TConstruct:metalPattern@1'
 ];
 // 300 tickets: 2% for the controller, 13% per other part, and 20% shared by the six casts.
 const villageEquipment=[
  ...WORLD_SCENES.smelteryKit.map(([key])=>[key,key===SMELTERY.key?6:39]),
  ...villageCasts.map(key=>[key,10])
 ];
 const equipmentWeight=villageEquipment.reduce((total,[,weight])=>total+weight,0);
 function rollVillageLoot(seed){
  const rng={randomState:seed},out=[];
  for(const [k,chance,min,max] of villageSupplies){
   if(ACTIVITIES.random(rng,1000)<chance)out.push({k,n:min+ACTIVITIES.random(rng,max-min+1)});
  }
  if(ACTIVITIES.random(rng,1000)<600){
   const draws=1+ACTIVITIES.random(rng,3);
   for(let draw=0;draw<draws;draw++){
    let ticket=ACTIVITIES.random(rng,equipmentWeight);
    for(const [k,weight] of villageEquipment){
     ticket-=weight;
     if(ticket>=0)continue;
     const range=smelteryAmounts[k];
     out.push({k,n:range?range[0]+ACTIVITIES.random(rng,range[1]-range[0]+1):1});
     break;
    }
   }
  }
  return out;
 }
 function dimension(x){return x&&x.dim||'overworld';}
 function targetDimension(S,dim){return dim||S.ui&&S.ui.dim||'overworld';}
 function veins(S,dim){dim=targetDimension(S,dim);return(S.veins||[]).filter(function(v){return dimension(v)===dim;});}
 function veinRoom(S,dim){dim=targetDimension(S,dim);return DIMENSIONS.hasVeins(dim)?Math.max(0,VEIN_LIMIT-veins(S,dim).length):0;}
 function startSurvey(S,dim,cycles){
  dim=targetDimension(S,dim);
  if(!DIMENSIONS.open(S,dim))return null;
  var room=discoveryRoom(S,dim);
  if(!room)return null;
  var n=Math.max(1,Math.min(Math.floor(cycles)||1,room));
  return ACTION_QUEUE.enqueue(S,{type:'explore',dim:dim,cycles:n,done:0,prog:0});
 }
 function discoveryRoom(S,dim){
  dim=targetDimension(S,dim);
  var queued=ACTION_QUEUE.ensure(S).filter(function(a){return a.type==='explore'&&dimension(a)===dim;}).reduce(function(n,a){return n+Math.max(0,(a.cycles||a.target||0)-(a.done||0));},0);
  return Math.max(0,veinRoom(S,dim)-queued);
 }
 add({id:'village_supplies',name:'搜集村庄物资',icon:'minecraft:brick_block@0',scene:'村庄',dim:'overworld',time:30,out:[],
  hoverDescription:'花生、砖块、硬化黏土、冶炼炉部件、黄铜铸模',
  outputDescription:'花生、砖块、硬化黏土、匠魂冶炼炉部件和铸模',
  emptyLootNotice:true,
  outcome:function(S,a){return rollVillageLoot(ACTIVITIES.random(a,4294967295)||1);}
 });
 function veinId(S,v){if(!v.id)v.id='vein'+(S.veinSequence=(S.veinSequence||0)+1);return v.id;}
 function abandonVein(S,id){var list=S.veins||[],i=list.findIndex(function(v){return veinId(S,v)===id;});if(i<0)return false;list.splice(i,1);ACTION_QUEUE.removeWhere(S,function(a){return a.veinId===id;});return true;}
 function abandonVeins(S,dim){
  dim=targetDimension(S,dim);
  var ids=new Set(veins(S,dim).map(function(v){return veinId(S,v);}));
  if(!ids.size)return 0;
  S.veins=S.veins.filter(function(v){return !ids.has(v.id);});
  ACTION_QUEUE.removeWhere(S,function(a){return a.type==='mine'&&ids.has(a.veinId);});
  return ids.size;
 }
 var retiredSources=new Set([
  'find_liquid_river','find_liquid_lava','tc_find_node','adventure_find_end_wilds','hunt_slimes',
  'village_search','village_forage','village_plunder','gather_carrots','gather_potatoes',
  'gather_gravel_ore_iron','gather_gravel_ore_gold','gather_gravel_ore_copper','gather_gravel_ore_tin'
 ]);
 function retireGatherActions(S){
  ACTION_QUEUE.removeWhere(S,a=>a?.type==='gather'&&retiredSources.has(a.src));
 }
 function restore(S){
  retireGatherActions(S);
  ACTION_QUEUE.removeWhere(S,a=>a.type==='explore'&&!DIMENSIONS.hasVeins(dimension(a)));
  ACTION_QUEUE.relink(S);
 }
 function migrate(S){
  (S.veins||[]).forEach(function(v){if(!v.dim)v.dim='overworld';veinId(S,v);});
  (S.actionQueue||[]).forEach(function(a){if(a.type==='mine'&&!a.veinId&&a.vein){var v=(S.veins||[]).find(function(v){return v===a.vein||v.id&&v.id===a.vein.id;});if(!v)throw Error('采矿任务缺少矿脉引用');a.veinId=v.id;}});
  S.worldFlowVersion=1;
  (S.veins||[]).forEach(function(v){
   if(!/[A-Za-z]/.test(v.name||''))return;
   var candidates=DIMENSIONS.veins(dimension(v));
   var native=candidates.find(function(p){return p.enum===v.enum;})||candidates.find(function(p){return p.ores[0]?.key===v.ores?.[0]?.key;});
   if(native)v.name=native.name;
  });
  restore(S);
 }
 function retireVillageDiscovery(S){if(S.mechanisms)delete S.mechanisms.villages;}
 root.WORLD_DISCOVERY={retireVillageDiscovery:retireVillageDiscovery,limit:VEIN_LIMIT,startSurvey:startSurvey,dimension:dimension,veins:veins,veinRoom:veinRoom,discoveryRoom:discoveryRoom,veinId:veinId,abandonVein:abandonVein,abandonVeins:abandonVeins,migrate:migrate,restore:restore,retireGatherActions:retireGatherActions};
})(typeof window!=='undefined'?window:globalThis);

STATE_SCHEMA.register("world-discovery",["act", "actionQueue", "actionSequence", "worldFlowVersion", "veinSequence", "veins"]);
