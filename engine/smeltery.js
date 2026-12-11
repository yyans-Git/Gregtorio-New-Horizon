/* Tinkers' Construct smeltery: one heat counter per input slot and shared fuel and molten pool. */
(function(root){
 'use strict';
 var key='TConstruct:Smeltery@0',brick='TConstruct:Smeltery@2';
 var baseBricks=18,expansionCost=12,slotsPerExpansion=9,volumePerExpansion=12960,maxExpansions=254,inputStackLimit=1;
 var baseParts=[{k:brick,n:baseBricks},{k:'TConstruct:Smeltery@1',n:1},{k:'TConstruct:LavaTank@0',n:1}];
 var meltMap='tconstruct:smelting',meltRecipes=new Map();
 // Tinkers stores heat in tenths of a degree, but the recipe registry uses whole degrees.
 const ambientTemperature=20,lavaTemperature=1300;
 var definitions=new WeakMap(),constructionKeys=new Set([key,...baseParts.map(function(p){return p.k;})]);
 GD.extraMachineDefinitions.push({key:key,cat:'tconstruct_smeltery',cn:'匠魂冶炼炉',tag:'冶炼',tier:0,volt:0,maxRecipeEUt:0,behavior:'tinkers_smeltery',recipeMap:meltMap,
  slots:{in:9,out:0,fluid:4000},fluidInputTanks:[4000],fluidOutputTanks:Array(9).fill(volumePerExpansion),totalFluidOutputCapacity:volumePerExpansion,
  energyCapacity:0,startEnergy:0,amperage:0,noOverclock:true,requiresStructure:true,multiblock:true,runSwitch:false,preserveItemSlots:true,structureProfile:'tconstruct_smeltery',autoItems:false,autoFluids:false});
 GD.machines.cats.push({id:'tconstruct_smeltery',cn:'匠魂冶炼炉',slots:{in:9,out:0,fluid:4000},tiers:[{t:0,tag:'冶炼',k:key,name:'匠魂冶炼炉'}]});GD.items[key]='冶炼炉控制器';CONTENT.alias('tconstruct_smeltery',meltMap);
 function brickCount(m){return (m?.structure?.installedParts||[]).reduce(function(n,p){return n+(p.k===brick?p.n:0);},0);}
 function expansions(m){return Math.min(maxExpansions,Math.max(0,Math.floor((brickCount(m)-baseBricks)/expansionCost)));}
 function inputSlots(m){return (1+expansions(m))*slotsPerExpansion;}
 function capacity(m){return (1+expansions(m))*volumePerExpansion;}
 function ensureInputs(m){if(!Array.isArray(m.ins))m.ins=[];var count=inputSlots(m);while(m.ins.length<count)m.ins.push(null);}
 function migrateInputSlots(S){
  for(const m of S.fx?.machines||[]){
   if(m.k!==key||!Array.isArray(m.ins))continue;
   const count=inputSlots(m);
   if(m.ins.length<=count&&!m.ins.some(s=>s?.n>inputStackLimit))continue;
   const inputs=Array.from({length:count},(_,i)=>m.ins[i]||null);
   const heat={...m.smelteryHeat},overflow=[];
   let free=0;
   m.ins.forEach((stack,index)=>{
    if(index>=count)delete heat[index];
    if(!stack)return;
    if(index>=count){overflow.push(stack);return;}
    if(!(stack.n>inputStackLimit))return;
    if(GTTransactions.isInstance(stack))throw Error('冶炼炉原料堆叠数量无效');
    inputs[index]={...stack,n:inputStackLimit};
    let remaining=stack.n-inputStackLimit;
    while(remaining>0){
     while(free<count&&inputs[free])free++;
     if(free===count)break;
     inputs[free]={...stack,n:inputStackLimit};
     delete heat[free];
     remaining-=inputStackLimit;
    }
    if(remaining)overflow.push({...stack,n:remaining});
   });
   if(overflow.length&&!DROPPED_ITEMS.add(S,overflow).ok)throw Error('冶炼炉原料迁移失败');
   m.ins=inputs;
   m.smelteryHeat=heat;
  }
 }
 function fixedBrick(k){return k===brick;}
 function construction(S,m){
  var parts=m?[...(m.structure?.installedParts||[])]:[];
  if(m)parts.push({k:key,n:1});
  var required=[{k:key,n:1},...baseParts];
  return {required:required,installed:STRUCTURE_CORE.counts(parts),cost:STRUCTURE_CORE.constructionCost(S,STRUCTURE_CORE.missing(parts,required),fixedBrick)};
 }
 function deploy(S,dim,m){
  dim=dim||'overworld';
  if(root.TRAVEL&&!TRAVEL.can(S,dim))return{ok:false,code:'DIMENSION'};
  if(m&&(m.k!==key||m.location?.kind!=='world'||m.location.dim!==dim||m.structure?.formed||m.job))return{ok:false,code:'STRUCTURE'};
  var draft=construction(S,m),installed=draft.installed.filter(function(p){return p.k!==key;});
  var complete=STRUCTURE_CORE.counts(installed.concat(STRUCTURE_CORE.missing(installed,baseParts)));
  var result=COMMANDS.exchange(S,draft.cost,[]);
  if(!result.ok)return result;
  var structure={formed:true,profile:'tconstruct_smeltery',installedParts:complete};
  if(m){m.structure=structure;ensureInputs(m);}
  else m=ENTITIES.create(S,key,{kind:'world',dim:dim},{structure:structure});
  return Object.assign(result,{machine:m});
 }
 function expand(S,m){
  if(!m||m.k!==key||m.location?.kind!=='world'||!m.structure?.formed)return{ok:false,code:'STRUCTURE'};
  if(expansions(m)>=maxExpansions)return{ok:false,code:'EXPANSION_LIMIT'};
  var result=COMMANDS.exchange(S,[{k:brick,n:expansionCost}],[]);
  if(!result.ok)return result;
  m.structure.installedParts=STRUCTURE_CORE.counts(m.structure.installedParts.concat({k:brick,n:expansionCost}));
  ensureInputs(m);
  return result;
 }
 function instance(m,d){
  var count=inputSlots(m),tanks=Math.max(9,(m.tanksOut||[]).filter(Boolean).length+1),cached=definitions.get(m);
  if(cached&&cached.base===d&&cached.definition.slots.in===count&&cached.definition.fluidOutputTanks.length===tanks)return cached.definition;
  var limit=capacity(m);
  var result=Object.assign({},d,{slots:Object.assign({},d.slots,{in:count}),slotCaps:{in:Array(count).fill(inputStackLimit)},
   fluidOutputTanks:Array(tanks).fill(limit),totalFluidOutputCapacity:limit});
  definitions.set(m,{base:d,definition:result});
  return result;
 }
 STRUCTURES.register({id:'tconstruct_smeltery',name:'匠魂冶炼炉',key:key,instance:instance,fixedBuildMaterial:fixedBrick,
  build:function(){return{parts:STRUCTURE_CORE.counts(baseParts),power:0};},
  plan:function(m){return{parts:m.structure?.formed?m.structure.installedParts:STRUCTURE_CORE.counts(baseParts),power:0};},
  fillFixed:function(S,m){return m.structure?.formed?{ok:true}:deploy(S,m.location?.dim,m);}});
 DEFS.rebuild();
 function total(tanks){return tanks.reduce(function(n,t){return n+(t?t.mb:0);},0);}
 function pool(m){var out=[],by=new Map();(m.tanksOut||[]).forEach(function(t){if(!t||!t.mb)return;if(!Number.isSafeInteger(t.mb)||t.mb<0)throw Error('熔池流体数量无效');if(by.has(t.f))by.get(t.f).mb+=t.mb;else{var s={f:t.f,mb:t.mb};by.set(t.f,s);out.push(s);}});while(out.length<9)out.push(null);m.tanksOut=out;return out;}
 function select(m,fluid){pool(m);var at=m.tanksOut.findIndex(function(t){return t?.f===fluid;});if(at<0)return{ok:false,code:'FLUID'};if(at)m.tanksOut.unshift(m.tanksOut.splice(at,1)[0]);return{ok:true};}
 function mix(m){
  pool(m);var limit=capacity(m),changed=false;for(var r of CONTENT.recipes('tconstruct:alloying')){
   var n=Infinity;for(var p of r.fin){var available=m.tanksOut.reduce(function(n,t){return n+(t&&t.f===p.f?t.mb:0);},0);n=Math.min(n,Math.floor(available/p.mb));}
   if(!Number.isSafeInteger(n)||n<=0)continue;
   var drain=GTTransactions.planDrain(m.tanksOut,r.fin.map(function(p){return{f:p.f,mb:p.mb*n};}));if(!drain)continue;
   var retained=drain.tanks.filter(Boolean);while(retained.length<9)retained.push(null);var fill=GTTransactions.planFill(retained,r.fout.map(function(p){return{f:p.f,mb:p.mb*n};}),Array(Math.max(9,retained.length+r.fout.length)).fill(limit));
   if(!fill||total(fill)>limit)continue;m.tanksOut=fill;changed=true;
  }pool(m);return changed;
 }
 function meltChoices(stack){
  if(!stack||!stack.k||stack.entityUid)return [];
  if(!meltRecipes.has(stack.k)){
   const choices=CONTENT.processingCandidates(meltMap,[stack],[]).filter(r=>
    r.in.length===1&&r.in[0].n===1&&r.fout.length===1&&!r.out.length&&!r.fin.length&&!r.req.length&&
    ENGINE.batch.matches(r.in[0],stack,r));
   meltRecipes.set(stack.k,choices);
  }
  return meltRecipes.get(stack.k);
 }
 function setInput(m,index,stack){
  if(m.smelteryHeat&&m.ins[index]?.k!==stack?.k)delete m.smelteryHeat[index];
  m.ins[index]=stack;
 }
 function heatProgress(m,index){
  const heat=m.smelteryHeat?.[index];
  return heat&&m.ins[index]?.k===heat.k?heat.ticks/heat.duration:0;
 }
 const waiting={code:'WAITING_INPUT',text:'等待可熔炼原料'};
 const tooHot={code:'TEMPERATURE',text:'超出岩浆燃料熔炼范围'};
 const poolFull={code:'FLUID_OUTPUT',text:'熔池空间不足'};
 const noFuel={code:'FUEL',text:'需要岩浆'};
 const running={code:'RUNNING',text:'熔炼中'};
 function fuelTick(m){
  if(!(m.smelteryFuelTicks>0)){
   const fuel=GTTransactions.planDrain(m.tanksIn,[{f:'lava',mb:15}]);
   if(!fuel){m.status=noFuel;return false;}
   m.tanksIn=fuel.tanks;
   m.smelteryFuelTicks=80;
   m.smelteryFuelSpent=(m.smelteryFuelSpent||0)+15;
  }
  m.smelteryFuelTicks--;
  return true;
 }
 function finishLegacyMelt(m,ctx){
  if(m.job.progressTicks>=m.job.durationTicks)return ENGINE.batch.finish(m,ctx.world);
  return fuelTick(m)&&ENGINE.batch.tick(m,ctx.world);
 }
 function meltSlots(m,S){
  const heat=m.smelteryHeat||(m.smelteryHeat={});
  let room=capacity(m)-total(m.tanksOut),heating=false,fluids,reason=waiting;
  for(let i=0;i<m.ins.length;i++){
   const stack=m.ins[i],previous=heat[i];
   if(!stack||stack.n<=0){
    if(previous)delete heat[i];
    continue;
   }
   const choices=meltChoices(stack),locked=m.recipeLock;
   const matched=previous?.k===stack.k&&Number.isSafeInteger(previous.ticks)&&previous.ticks>=0&&previous.recipeId;
   let recipe,canHeat=false;
   for(const choice of choices){
    const temperature=choice.tinkersTemperature;
    if((locked&&choice.id!==locked)||!(temperature>ambientTemperature)||temperature>lavaTemperature)continue;
    canHeat=true;
    if(choice.id===matched){recipe=choice;break;}
    if(!recipe&&choice.fout[0].mb<=room)recipe=choice;
   }
   const active=recipe&&recipe.id===matched&&previous.duration===recipe.durationTicks;
   if(previous&&!active)delete heat[i];
   if(!canHeat){if(choices.length&&reason===waiting)reason=tooHot;continue;}
   if(!recipe||recipe.fout[0].mb>room){reason=poolFull;continue;}
   if(!heating){if(!fuelTick(m))return false;heating=true;}
   const duration=recipe.durationTicks;
   const ticks=GAME_TIME.advance(S,active?previous.ticks:0,duration,1);
   if(ticks<duration){
    if(active)previous.ticks=ticks;
    else heat[i]={k:stack.k,recipeId:recipe.id,ticks:ticks,duration:duration};
    continue;
   }
   const output=recipe.fout[0];
   if(!fluids)fluids=new Map(m.tanksOut.filter(Boolean).map(t=>[t.f,t]));
   const existing=fluids.get(output.f);
   if(existing)existing.mb+=output.mb;
   else{
    const tank={f:output.f,mb:output.mb};
    fluids.set(tank.f,tank);
    m.tanksOut.push(tank);
   }
   room-=output.mb;
   m.ins[i]=stack.n>1?Object.assign({},stack,{n:stack.n-1}):null;
   delete heat[i];
   m.completedBatches=(m.completedBatches||0)+1;
  }
  if(fluids)mix(m);
  m.status=heating?running:reason;
  return heating;
 }
 ENGINE.registerBehavior('tinkers_smeltery',{
  ensure:ensureInputs,
  voidProtection:false,
  gate:function(m,d){if(d.attachmentOnly&&m.location&&m.location.kind==='world')return{status:{code:'INSTALL_IN_SMELTERY',text:'先安装到匠魂炉内'}};return null;},
  acceptsFluid:function(m,f){return f==='lava';},
  tick:function(m,ctx){
   if(!m.structure||!m.structure.formed){m.status={code:'STRUCTURE',text:'需要组装冶炼炉'};return false;}
   const mixed=m.tanksOut.some(Boolean)&&mix(m);
   // Old saves can have one batch whose input was already removed from the grid.
   if(m.job){
    const completed=finishLegacyMelt(m,ctx);
    if(!m.job)mix(m);
    return completed||mixed;
   }
   return meltSlots(m,ctx.state)||mixed;
  }
 });
 root.SMELTERY={inputStackLimit:inputStackLimit,migrateInputSlots:migrateInputSlots,mix:mix,setInput:setInput,acceptsMelt:stack=>meltChoices(stack).length>0,heatProgress:heatProgress,capacity:capacity,inputSlots:inputSlots,ensureInputs:ensureInputs,pool:pool,selectFluid:select,total:total,
  deploy:deploy,construction:construction,expand:expand,canExpand:function(m){return expansions(m)<maxExpansions;},
  constructionMaterial:function(k){return constructionKeys.has(k);},expansion:{k:brick,n:expansionCost}};
})(typeof window!=='undefined'?window:globalThis);
