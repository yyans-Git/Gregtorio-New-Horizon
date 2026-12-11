/* Shared world work: physical breaking time, planted trees and queued river washing. */
(function(root){
 'use strict';
 var C=CONTENT,TX=GTTransactions;
 var blocks={
  'minecraft:log':{hardness:2,tool:'axe',harvest:true},'minecraft:log2':{hardness:2,tool:'axe',harvest:true},
  'IC2:blockRubWood':{hardness:1,tool:'axe',harvest:true},'minecraft:dirt':{hardness:.5,tool:'shovel',harvest:true},
  'minecraft:sand':{hardness:.5,tool:'shovel',harvest:true},'minecraft:gravel':{hardness:.6,tool:'shovel',harvest:true},
  'minecraft:clay':{hardness:.6,tool:'shovel',harvest:true},'minecraft:soul_sand':{hardness:.5,tool:'shovel',harvest:true},
  'minecraft:reeds':{hardness:0,harvest:true},'minecraft:red_flower':{hardness:0,harvest:true},'minecraft:yellow_flower':{hardness:0,harvest:true},'minecraft:nether_wart':{hardness:0,harvest:true},'minecraft:cactus':{hardness:.4,harvest:true},'minecraft:glowstone':{hardness:.3,harvest:true},'minecraft:stone':{hardness:1.5,tool:'pick',harvest:false},
  'TConstruct:GravelOre':{hardness:3,tool:'shovel',harvest:false},'dreamcraft:ZincGravelOre':{hardness:3,tool:'shovel',harvest:false},
  'minecraft:obsidian':{hardness:50,tool:'pick',harvest:false},'TConstruct:slime.gel':{hardness:.5,harvest:true},
  'minecraft:netherrack':{hardness:.4,tool:'pick',harvest:false},
  'minecraft:end_stone':{hardness:3,tool:'pick',harvest:false},
  'TwilightForest:tile.TFAuroraBrick':{hardness:2,tool:'pick',harvest:false}
 };
 var sourceBlocks={chop_tree:'minecraft:log@0',gather_rubberwood:'IC2:blockRubWood@0',dig_dirt:'minecraft:dirt@0',dig_sand:'minecraft:sand@0',dig_gravel:'minecraft:gravel@0',dig_clay:'minecraft:clay@0',mine_training_stone:'minecraft:stone@0',gather_soulsand:'minecraft:soul_sand@0'};
 function toolType(k){return CRAFT_TOOLS.type(k);}
 function usable(s){return CRAFT_TOOLS.usable(s);}
 function speed(s,type){return usable(s)&&toolType(s.k)===type?PLAYER_TOOLS.speed(s.k):1;}
 function best(S,type){var inst=PLAYER_TOOLS.equipped(S,[type]);return inst?{k:inst.k,inst,speed:PLAYER_TOOLS.speed(inst.k),where:'tool',id:type}:null;}
 function profile(k){var item=C.item(k);if(!item)return null;if(/^gregtech:gt.blockores\d*$/.test(item.id))return{hardness:1,tool:'pick',harvest:false};return blocks[item.id]||null;}
 function breakTicks(k,s){var p=profile(k);if(!p)return null;var correct=usable(s)&&toolType(s.k)===p.tool,eff=correct?speed(s,p.tool):1;
  return Math.max(1,Math.ceil((p.harvest||correct?30:100)*p.hardness/eff-1e-7));
 }
 function seconds(S,d,a){
  var k=sourceBlocks[d.id]||d.breakBlock;
  if(d.id==='mine_cobble')k='minecraft:stone@0';
  if(!k)return d.time;
  var level=ACTIVITIES.pickLevel(d);
  if(level!==null){var qualified=MINING.findPick(S,level);return breakTicks(k,qualified&&qualified.inst)/20;}
  var p=profile(k),t=p&&p.tool&&best(S,p.tool);return breakTicks(k,t&&t.inst)/20;
 }
 Object.keys(sourceBlocks).forEach(function(id){var d=ACTIVITIES.definitions[id];if(d){d.breakBlock=sourceBlocks[id];d.time=breakTicks(d.breakBlock,null)/20;}});
 root.WORK_TIME={blocks:blocks,profile:profile,toolType:toolType,usable:usable,speed:speed,best:best,breakTicks:breakTicks,seconds:seconds};

 var washTicks=40, washMaxPots=16, washStackLimit=null;
 function washCapacity(key){return washStackLimit??CORE.maxStack(key);}
 function setWashStackLimit(limit){washStackLimit=limit;}
 function washing(S){if(!S.riverWash){var old=MECHANISMS.ensure(S).deployments.cauldron;S.riverWash={version:1,seq:old?1:0,pots:old?[{id:'pot1',input:null,output:null,progress:0}]:[]};delete MECHANISMS.ensure(S).deployments.cauldron;}return S.riverWash;}
 function pot(S,id){return washing(S).pots.find(function(p){return p.id===id;});}
 function washRecipe(k){return FIELDWORK.lists.wash.find(function(r){return C.matches(r.input,k);});}
 function addPot(S){var w=washing(S);if(w.pots.length>=washMaxPots)return{ok:false,code:'LIMIT'};var r=COMMANDS.exchange(S,[{k:'minecraft:cauldron@0',n:1}],[]);if(r.ok)w.pots.push({id:'pot'+(++w.seq),input:null,output:null,progress:0});return r;}
 function removePot(S,id){var w=washing(S),p=pot(S,id);if(!p)return{ok:false,code:'SLOT'};if(p.input||p.output||p.progress)return{ok:false,code:'CONTENTS'};var r=COMMANDS.returnItems(S,[{k:'minecraft:cauldron@0',n:1}],{drops:true});if(r.ok){w.pots=w.pots.filter(function(q){return q!==p;});ACTION_QUEUE.ensure(S).forEach(function(a){if(a.type==='riverwash'&&a.goals){a.target=Math.max(a.done||0,a.target-(a.goals[id]||0));delete a.goals[id];}});}return r;}
 function depositWash(S,id,k,n,source){var p=pot(S,id);if(!p)return{ok:false,code:'SLOT'};if(!washRecipe(k))return{ok:false,code:'RECIPE'};if(p.input&&p.input.k!==C.canonicalKey(k))return{ok:false,code:'CONTENTS'};var arr=[p.input],r=COMMANDS.deposit(S,CORE.slotBox(arr),k,n,{index:0,source});if(r.ok)p.input=arr[0];return r;}
 function takeWash(S,id,field,n){var p=pot(S,id);if(!p||!['input','output'].includes(field))return{ok:false,code:'SLOT'};var arr=[p[field]],r=COMMANDS.withdraw(S,arr,0,n);if(r.ok){p[field]=arr[0];if(field==='input'&&!p.input)p.progress=0;}return r;}
 function washBatch(S){
  var goals={},keys={},total=0;
  for(var p of washing(S).pots){
   if(!p.input)continue;
   goals[p.id]=p.input.n;keys[p.id]=p.input.k;total+=p.input.n;
  }
  return {goals:goals,keys:keys,total:total};
 }
 function enqueueWash(S){
  if(!washing(S).pots.length)return{ok:false,code:'STATION'};
  if(ACTION_QUEUE.ensure(S).some(function(a){return a.type==='riverwash';}))return{ok:false,code:'QUEUED'};
  var batch=washBatch(S);if(!batch.total)return{ok:false,code:'INPUT'};
  var a={type:'riverwash',name:'洗矿',done:0,target:batch.total,goals:batch.goals,keys:batch.keys,prog:0};
  ACTION_QUEUE.enqueue(S,a);return{ok:true,action:a};
 }
 function retireRepeatWash(S){
  ACTION_QUEUE.removeWhere(S,function(a){
   if(a.type!=='riverwash')return false;
   a.name='洗矿';
   if(!a.repeat){delete a.repeat;return false;}
   var batch=washBatch(S);
   delete a.repeat;a.goals=batch.goals;a.keys=batch.keys;a.target=(a.done||0)+batch.total;
   return !batch.total;
  });
 }
 function stepWash(S,a,dt,seconds){
  var changed=false,running=0,full=0,period=seconds==null?washTicks/20:seconds;
  for(var p of washing(S).pots){
   if(!a.goals[p.id])continue;
   if(!p.input||a.keys&&p.input.k!==a.keys[p.id]){a.goals[p.id]=0;continue;}
   var recipe=washRecipe(p.input.k);
   if(!recipe){a.goals[p.id]=0;continue;}
   var limit=washCapacity(recipe.output);
   if(p.output&&(p.output.k!==recipe.output||p.output.n+recipe.n>limit)){full++;continue;}
   running++;
   p.progress=root.GAME_TIME?GAME_TIME.elapsed(S,p.progress,period,dt):(p.progress||0)+dt;
   while(p.progress+1e-9>=period&&p.input&&a.goals[p.id]>0){
    if(p.output&&p.output.n+recipe.n>limit)break;
    if(--p.input.n===0)p.input=null;
    if(!p.output)p.output={k:recipe.output,n:0};
    p.output.n+=recipe.n;
    p.progress=p.input&&a.goals[p.id]>1?Math.max(0,p.progress-period):0;
    a.done++;a.goals[p.id]--;changed=true;
   }
  }
  if(!Object.values(a.goals).some(function(n){return n>0;})){a.complete=true;delete a.blocked;}
  else if(!running)a.blocked=full?'BUFFER':'INPUT';else delete a.blocked;
  return changed;
 }
 function estimateWash(S,a,seconds){
  var remaining=0;
  for(var p of S.riverWash?.pots||[]){
   var goal=a.goals?.[p.id]||0;
   if(!goal||!p.input||a.keys&&p.input.k!==a.keys[p.id]||!washRecipe(p.input.k))continue;
   remaining=Math.max(remaining,Math.min(goal,p.input.n)*seconds-(p.progress||0));
  }
  return remaining;
 }
 // Remove only the superseded natural-small-ore actions, preserving earned items.
 var removed=new Set(Object.values(ACTIVITIES.definitions).filter(function(d){return d.veinSource;}).map(function(d){return d.id;}));
 GD.sources=GD.sources.filter(function(d){return !removed.has(d.id);});removed.forEach(function(id){delete ACTIVITIES.definitions[id];});
 function migrate(S){washing(S);
  (S.fx&&S.fx.machines||[]).forEach(function(m){var d=DEFS.of(m.k);if(d&&d.worldWorkbench&&ENTITIES.isGrid(m)){m.location={kind:'world',dim:'overworld'};m.x=null;m.y=null;}});
 }
 ITEM_TRANSFER.register('wash',function(S,r){
  var p=pot(S,r.pot);if(!p||!['input','output'].includes(r.kind))return null;
  return {get:function(){return p[r.kind]||null;},set:function(v){var old=p[r.kind];p[r.kind]=v;if(r.kind==='input'&&(!v||old&&old.k!==v.k))p.progress=0;},accepts:function(s){return !s.entityUid&&r.kind==='input'&&!!washRecipe(s.k);},cap:function(s){return washCapacity(s.k);}};
 });
 root.RIVER_WASH={ticksPerItem:washTicks,maxPots:washMaxPots,capacity:washCapacity,setStackLimit:setWashStackLimit,ensure:washing,pot:pot,recipe:washRecipe,add:addPot,remove:removePot,deposit:depositWash,take:takeWash,enqueue:enqueueWash,step:stepWash,estimateSeconds:estimateWash};
 (TINKER_TOOLS.definitions||[]).forEach(function(d){d.worldOnly=true;d.worldWorkbench=true;d.autoItems=false;});DEFS.rebuild();
 root.WORLD_WORK={migrate:migrate,retireRepeatWash:retireRepeatWash};
})(typeof window!=='undefined'?window:globalThis);

STATE_SCHEMA.register("river-wash",["riverWash"]);

ITEM_STORES.registerState('washing',function(S){var wash=S.riverWash;return wash?wash.pots.map(function(p){return ITEM_STORES.view('world:wash:'+p.id,p,[p.input,p.output]);}):[];});
