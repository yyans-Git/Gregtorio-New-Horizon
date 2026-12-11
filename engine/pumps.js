/* The basic pump extracts Overworld reservoir fluids on the factory grid. */
(function(root){
 'use strict';
 var rules=GD.pumpRules;
 if(!rules)return;
 var basicKey=rules.tiers.find(function(p){return p.tag==='LV';}).key;
 var defs=rules.tiers.map(function(p){
  return Object.assign({},p,{cat:'world_fluid_pump',cn:({LV:'基础泵',MV:'优质泵',HV:'进阶泵'})[p.tag],
   behavior:'world_fluid_pump',recipeMap:'none:world_fluid_pump',volt:DEFS.voltOf(p.tier),maxRecipeEUt:0,
   energyCapacity:DEFS.voltOf(p.tier)*64,startEnergy:0,amperage:2,noOverclock:true,controlCircuit:false,
   autoItems:p.key!==basicKey,autoFluids:true,slots:{in:p.key===basicKey?0:2,out:p.key===basicKey?0:2,fluid:p.fluidCapacity},fluidInputTanks:[],fluidOutputTanks:[p.fluidCapacity],
   uiPanels:p.key===basicKey?['world_fluid_pump']:[]});
 });
 defs.forEach(function(d){GD.extraMachineDefinitions.push(d);GD.items[d.key]=d.cn;});
 GD.machines.cats.push({id:'world_fluid_pump',cn:'天然液池泵',slots:{in:2,out:2,fluid:16000},
  tiers:defs.map(function(d){return{t:d.tier,k:d.key,name:d.cn,tag:d.tag};})});
 function supported(m){return m.k===basicKey;}
 function entries(m){
  return supported(m)&&ENTITIES.isGrid(m)&&ENTITIES.dimension(m)==='overworld'?GD.dimensionalFluids.overworld:[];
 }
 function selected(m,list){
  var choice=list.find(function(row){return row[0]===(m.pumpFluid||'oil');});
  return (choice||list[0])?.[0];
 }
 function setFluid(m,fluid){
  var list=entries(m);
  if(!list.some(function(row){return row[0]===fluid;}))return {ok:false,code:'SOURCE'};
  if(selected(m,list)!==fluid){
   m.pumpFluid=fluid;
   m.pumpClock=0;
  }
  return {ok:true};
 }
 function fail(m,code,text){
  m.status={code:code,text:text};
  return false;
 }
 function tick(m,context){
  if(!supported(m))return fail(m,'SOURCE','请使用油气流体钻机');
  var fluid=selected(m,entries(m));
  if(!fluid)return fail(m,'SOURCE','此维度没有可抽取的流体');
  var d=context.definition,tank=m.tanksOut[0];
  if(tank?.mb>0&&tank.f!==fluid)return fail(m,'FLUID_OUTPUT','先取出输出槽内的流体');
  var stored=tank?.mb||0;
  if(stored+d.bucketMb>d.fluidOutputTanks[0])return fail(m,'FLUID_OUTPUT','流体输出已满');
  if(m.eu<d.energyPerDraw)return fail(m,'ENERGY','缺电');
  m.pumpClock=GAME_TIME.advance(context.state,m.pumpClock,d.intervalTicks,1);
  m.status={code:'PUMPING',text:'抽取中'};
  if(m.pumpClock<d.intervalTicks)return false;
  m.pumpClock=0;
  m.tanksOut[0]={f:fluid,mb:stored+d.bucketMb};
  m.eu-=d.energyPerDraw;
  m.energySpent=(m.energySpent||0)+d.energyPerDraw;
  m.pumpProduced=(m.pumpProduced||0)+d.bucketMb;
  m.pumpDraws=(m.pumpDraws||0)+1;
  return true;
 }

 ENGINE.registerBehavior('world_fluid_pump',{
  tick:tick,
  status:function(m,d,make){
   if(m.status?.code==='PUMPING')return make('pumping',m,'抽取中');
  },
  acceptsItem:function(){return false;},acceptsFluid:function(){return false;}
 });

 root.PUMPS={basicKey:basicKey,rules:rules,definitions:defs,entries:entries,selected:selected,setFluid:setFluid};
 DEFS.rebuild();
})(typeof window!=='undefined'?window:globalThis);
