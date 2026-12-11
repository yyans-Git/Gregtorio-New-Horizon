/* Railcraft 9.16.33: native blast recipes, mixed furnace batches and thermal boilers. */
(function(root){
 'use strict';var C=CONTENT,TX=GTTransactions,rules=GD.nativeMultiblocks,models=[[1,1],[2,2],[2,3],[3,2],[3,3],[3,4]];
 function fail(m,code,text){m.status={code:code,text:text};return false;}
 function register(key,id,name,behavior,map,slots,fin,fout,shape,build,extra){var d=Object.assign({key:key,cat:id,cn:name,tag:'RC多方块',tier:0,volt:0,maxRecipeEUt:0,behavior:behavior,recipeMap:map,slots:slots,fluidInputTanks:fin,fluidOutputTanks:fout,energyCapacity:0,startEnergy:0,amperage:0,autoItems:true,autoFluids:true,multiblock:true,requiresStructure:true,structureProfile:id,noOverclock:true,controlCircuit:false},extra||{});GD.extraMachineDefinitions.push(d);GD.machines.cats.push({id:id,cn:name,slots:slots,tiers:[{t:0,k:key,name:name,tag:'RC多方块'}]});STRUCTURES.register({id:id,key:key,name:name,fields:[],build:build});MULTIBLOCKS.registerShape(id,Object.assign({builtin:true,builtinFaces:true},shape));var p=STRUCTURES.profiles[id];p.showStructure=true;return p;}
 var advancedKey='Railcraft:machine.alpha@12',ovenKey='Railcraft:machine.alpha@3';
 rules.rcBlastRecipes.forEach(function(row,i){var a=row['BlastFurnaceRecipe.input'],b=row['BlastFurnaceRecipe.output'];C.registerRecipe({id:'native:rcblast:'+i,map:'railcraft:blastfurnace',in:[{k:a.id+'@'+a.damage,n:a.count||1}],out:[{k:b.id+'@'+b.damage,n:b.count||1}],eut:0,durationTicks:row['BlastFurnaceRecipe.cookTime'],nbtSensitive:!!row['BlastFurnaceRecipe.matchNBT'],provenance:{file:'railcraft_blastFurnace.jsonl',record:i,nativeUnit:'ticks'}});});
 var advanced=register(advancedKey,'advancedcoke','RC高级焦炉','rc_advanced_coke','railcraft:blastfurnace',{in:2,out:1,fluid:0},[],[],{w:3,h:4,cx:1,cy:2},function(){return {parts:[{k:advancedKey,n:33}],power:0};},{preserveItemSlots:true});
 advanced.help='完整炉体34块，原料与燃料分别放置；产物从所选出口输出。';
 advanced.onDisassemble=function(m){m.rcBurnTicks=0;};
 var blastFuelKeys=new Set(['Thaumcraft:ItemResource@0','Railcraft:fuel.coke@0','Railcraft:cube@0','minecraft:coal@0','minecraft:coal@1','minecraft:coal_block@0'].map(function(k){return C.canonicalKey(k);}));
 function blastFuel(k){return blastFuelKeys.has(C.canonicalKey(k))?FURNACES.fuelTicks(k):0;}
 function migrateAdvancedFuelSlot(S){
  (S.fx&&S.fx.machines||[]).forEach(function(m){
   if(m.k!==advancedKey||!m.ins||m.ins[1])return;
   var fuel=m.ins[0];
   if(!fuel||!blastFuel(fuel.k))return;
   // If fuel is also a recipe input, only a failed first tick proves it was displaced.
   var stoppedOnIgnition=m.job&&m.job.progressTicks===0&&m.workStopReason?.code==='FUEL';
   if(!stoppedOnIgnition&&C.candidates('railcraft:blastfurnace',[fuel],[]).length)return;
   m.ins[0]=null;
   m.ins[1]=fuel;
  });
 }
 ENGINE.registerBehavior('rc_advanced_coke',{acceptsItemAt:function(m,k,index){return index===1?blastFuel(k)>0:index===0&&C.candidates('railcraft:blastfurnace',[{k:k,n:1}],[]).length>0;},acceptsItem:function(m,k){return blastFuel(k)>0||C.candidates('railcraft:blastfurnace',[{k:k,n:1}],[]).length>0;},tick:function(m,ctx){
  if(!m.structure||!m.structure.formed)return fail(m,'STRUCTURE','高级焦炉结构未完成');
  if(!m.job){if((m.rcBurnTicks||0)<5&&(!m.ins[1]||!blastFuel(m.ins[1].k)))return fail(m,'FUEL','燃料槽需要煤、木炭或焦煤');var input=m.ins[0],r=input&&C.candidates('railcraft:blastfurnace',[input],[]).find(function(r){return ENGINE.batch.check(m,r,ctx.world).ok;});if(!r)return fail(m,'WAITING_INPUT','需要高级焦炉原料，并留出产物空间');if(!ENGINE.batch.start(m,r,ctx.world))return false;}
  if((m.rcBurnTicks||0)<5){var slot=m.ins[1]&&blastFuel(m.ins[1].k)>0?1:-1;if(slot<0)return fail(m,'FUEL','高级焦炉需要煤、木炭或焦煤等燃料');var fuel=m.ins[slot],burn=blastFuel(fuel.k);m.rcBurnTicks=(m.rcBurnTicks||0)+burn;fuel.n--;if(!fuel.n)m.ins[slot]=null;}
  m.rcBurnTicks-=5;return ENGINE.batch.tick(m,ctx.world);
 }});
 // Railcraft 9.16.33 EnumMachineAlpha.STEAM_OVEN metadata.
 register(ovenKey,'rcoven','RC蒸汽炉','rc_steam_oven','native:rcsteamoven',{in:9,out:9,fluid:8000},[8000],[],{w:2,h:2,cx:0,cy:1},function(){return {parts:[{k:ovenKey,n:7}],power:0};},{inputTankFluids:[['steam','ic2steam']]});
 STRUCTURES.profiles.rcoven.bodyHtml=function(m,unit){return '<img class="rc-oven-front" src="modicons/ae/rc-steam-oven-front.png" width="'+(unit*2)+'" height="'+(unit*2)+'" alt="">';};
 GD.furnace.forEach(function(f,i){if(f.out==='minecraft:coal@1')return;C.registerRecipe({id:'native:rcsteamoven:'+i,map:'native:rcsteamoven',in:[{k:f.in,n:1}],out:[{k:f.out,n:f.n||1}],fin:[{f:'steam',mb:8000}],durationTicks:256,eut:0,notes:['整炉最多混烧9件物品，一炉共消耗8000 mB蒸汽，不烧制木炭。'],provenance:{backend:'Railcraft TileSteamOven',furnaceInput:f.in}});});
 function ovenBatch(m){var remaining=copy(m.ins),outputs=[],used=[],n=0,changed=true;while(n<9&&changed){changed=false;for(var i=0;i<remaining.length&&n<9;i++){var s=remaining[i],r=s&&FURNACES.find(s.k);if(!r||r.out==='minecraft:coal@1')continue;var next=MULTIBLOCK_OUTPUT.items(m,outputs.concat([{k:r.out,n:r.n||1}]));if(!next)continue;outputs.push({k:r.out,n:r.n||1});used.push({k:s.k,n:1});s.n--;if(!s.n)remaining[i]=null;n++;changed=true;}}if(!n)return null;return {id:'native:rcsteamoven:mixed',map:'native:rcsteamoven',enabled:true,fake:false,eut:0,durationTicks:256,in:STRUCTURE_CORE.counts(used),out:STRUCTURE_CORE.counts(outputs),fin:[{f:'steam',mb:8000}],fout:[],req:[],conditions:{}};}
 function copy(v){return TX.clone(v);}
 ENGINE.registerBehavior('rc_steam_oven',{
  layout:function(d,kit){return{cells:kit.grid(9,8,17,3).map(function(p,i){return{kind:'in',index:i,x:p[0],y:p[1]};}).concat(kit.grid(9,116,17,3).map(function(p,i){return{kind:'out',index:i,x:p[0],y:p[1]};}),[{kind:'fin',index:0,x:95,y:35,label:'蒸汽'}]),circuit:null,progress:{x:65,y:18,h:49,icon:'steam'},width:176,height:80};},
  acceptsItem:function(m,k){var r=FURNACES.find(k);return !!r&&r.out!=='minecraft:coal@1';},acceptsFluid:function(m,f){return /^(steam|ic2steam)$/.test(f);},tick:function(m,ctx){if(!m.structure||!m.structure.formed)return fail(m,'STRUCTURE','蒸汽炉需要8个炉体方块');if(!m.job){var r=ovenBatch(m);if(!r)return fail(m,'WAITING_INPUT','需要可烧制原料与产物空间');var fluid=copy(r);if(!m.tanksIn.some(function(t){return t&&t.f==='steam'&&t.mb>=8000;}))fluid.fin=[{f:'ic2steam',mb:8000}];if(!ENGINE.batch.start(m,fluid,ctx.world))return false;}return ENGINE.batch.tick(m,ctx.world);}});
 function shapeSize(m){MULTIBLOCKS.lockSize(m);var v=m.structureSize||{},model=models[v.model||0];return {width:model[0],layers:model[1],count:model[0]*model[0]*model[1],high:v.pressure===1};}
 function boilerPlan(m){var s=shapeSize(m);return {parts:[{k:m.k,n:s.width*s.width-1},{k:'Railcraft:machine.beta@'+(s.high?4:3),n:s.count}].filter(function(p){return p.n>0;}),power:0,fluidInputTanks:[s.count*4000].concat(m.k==='Railcraft:machine.beta@6'?[16000]:[]),fluidOutputTanks:[s.count*(s.high?32000:16000)]};}
 function boilerInstance(m,d){var p=boilerPlan(m);return Object.assign({},d,{slots:Object.assign({},d.slots,{fluid:p.fluidOutputTanks[0]}),fluidInputTanks:p.fluidInputTanks,fluidOutputTanks:p.fluidOutputTanks,inputTankFluids:[['water']].concat(m.k==='Railcraft:machine.beta@6'?[Object.keys(rules.rcBoilerFuels)]:[])});}
 function boilerEndpoint(m,x,y,side,kind,make){if(!m.structure||!m.structure.formed||kind==='wire')return null;var sh=MULTIBLOCKS.shape(m),local=MULTIBLOCKS.localFace(m,x,y,side),face=MULTIBLOCKS.faces(m).find(function(f){return f.id===local.id;});if(!face)return null;var bottom=face.y===sh.h-1;if(kind==='item'&&(!bottom||m.k!=='Railcraft:machine.beta@5'))return null;var v=make(m,x,y,side);v.allowInputFromOutputSide=true;v._inputKinds=bottom?(m.k==='Railcraft:machine.beta@5'?['fluid','item']:['fluid']):[];v._outputKinds=bottom?[]:['fluid'];return v;}
 function boilerViews(m,make){if(!m.structure||!m.structure.formed)return [];return MULTIBLOCKS.faces(m).map(function(f){var w=MULTIBLOCKS.worldFace(m,f);return boilerEndpoint(m,w.x,w.y,w.side,'fluid',make);}).filter(Boolean);}
 function boilerBody(m,u){var s=shapeSize(m),h='';for(var y=0;y<=s.layers;y++)for(var x=0;x<s.width;x++){var bottom=y===s.layers,controller=bottom&&x===Math.floor(s.width/2),file=bottom?controller?'rcboiler-F':'rcboiler-b':'rcboiler-s',point=MULTIBLOCKS.point(m,x,y);h+='<span class="mb-block'+(!m.structure||!m.structure.formed?' mb-gap':'')+'" style="left:'+point.x*u+'px;top:'+point.y*u+'px;width:'+u+'px;height:'+u+'px"><img src="modicons/phase84/'+file+'.png" width="'+u+'" height="'+u+'" alt=""></span>';}return h;}
 [5,6].forEach(function(meta){var key='Railcraft:machine.beta@'+meta,id='rcboiler_'+(meta===5?'solid':'fluid'),name=meta===5?'RC固态燃料锅炉':'RC液态燃料锅炉',p=register(key,id,name,'rc_boiler','none:rcboiler',{in:meta===5?4:0,out:1,fluid:16000},meta===5?[4000]:[4000,16000],[16000],{w:1,h:2,cx:0,cy:1,resize:function(v){var model=models[v.model||0];return {w:model[0],h:model[1]+1,cx:Math.floor(model[0]/2),cy:model[1]};}},function(v){return boilerPlan({k:key,structureSize:v});},{noFaceSettings:true,inputTankFluids:[['water']].concat(meta===6?[Object.keys(rules.rcBoilerFuels)]:[]),uiPanels:['rc_boiler']});
  p.dimensions=[{key:'model',label:'规格',min:0,max:5,initial:0,choices:models.map(function(s,i){return [i,s[0]+'×'+s[0]+'×'+s[1]+' 锅炉层'];})},{key:'pressure',label:'压力',min:0,max:1,initial:0,choices:[[0,'低压'],[1,'高压']]}];p.help='尺寸和压力部署后固定；燃烧室接水与燃料，其余锅炉方块输出蒸汽。';p.plan=function(m){return boilerPlan(m);};p.instance=boilerInstance;p.endpoint=boilerEndpoint;p.networkViews=boilerViews;p.autoOutput=function(m,x,y,side,kind){return kind==='fluid'&&MULTIBLOCKS.localFace(m,x,y,side).y<MULTIBLOCKS.shape(m).h-1;};p.bodyHtml=boilerBody;p.onDisassemble=function(m){['rcHeat','rcCycle','rcBurning','rcFuelCredit','rcWaterFraction'].forEach(function(k){delete m[k];});};
 });
 function heat(m){return Number.isFinite(m.rcHeat)?m.rcHeat:20;}function cool(m){var s=shapeSize(m),max=s.high?1000:500;var next=Math.max(20,heat(m)-(.05+heat(m)/max*.15)/s.count);m.rcHeat=next;return next;}
 function heatFuelCost(s,temperature){
  var max=s.high?1000:500;
  return (8-s.count*8*.0125+.8*Math.min(temperature/500,1)+4*(max/1000))*s.count;
 }
 function boilerFuelTime(m,S){
  var credit=m.job?.rcBurn??m.rcFuelCredit??0;
  if(!(credit>0))return 0;
  var size=shapeSize(m),period=GAME_TIME.ticks(S,size.high?8:16);
  return Math.floor(credit/heatFuelCost(size,heat(m)))*period;
 }
 var boilerFuelRecipe='native:rcboiler:fuel';
 function bankBoilerFuel(m){
  if(!m.job)return;
  m.rcFuelCredit=m.job.rcBurn||0;
  m.job=null;
 }
 function migrateBoilerFuelWait(S){
  (S.fx&&S.fx.machines||[]).forEach(function(m){
   if(DEFS.of(m.k)?.behavior!=='rc_boiler'||m.job?.recipeId!==boilerFuelRecipe||!m.workStopped||m.workAllowed||m.workStopReason?.code!=='FUEL')return;
   bankBoilerFuel(m);
   m.rcBurning=false;
   m.workAllowed=true;
   m.workStopped=false;
   m.enabled=true;
   delete m.workStopReason;
   fail(m,'FUEL','RC锅炉需要燃料');
  });
 }
 // Debit fuel and return containers only when the next burn cycle can finish.
 function refillBoiler(m,needed,definition){
  var credit=0,used=0;
  if(m.k==='Railcraft:machine.beta@6'){
   var tank=m.tanksIn[1],value=tank&&rules.rcBoilerFuels[tank.f];
   if(!(value>0)||tank.mb*value/1000<needed)return 0;
   used=Math.min(tank.mb,Math.ceil(needed/value)*1000);
   credit=used*value/1000;
   m.tanksIn[1]=tank.mb>used?{f:tank.f,mb:tank.mb-used}:null;
  }else{
   if(!m.ins.some(Boolean))return 0;
   var staged=Object.assign({},m,{ins:TX.clone(m.ins)});
   for(var i=0;i<staged.ins.length&&credit<needed;i++){
    var stack=staged.ins[i],burn=stack&&FURNACES.fuelTicks(stack.k);
    if(!(burn>0))continue;
    var container=NATIVE_RULES.container(stack.k);
    while(stack.n>0&&credit<needed){
     var out=container?MULTIBLOCK_OUTPUT.items(staged,[{k:container,n:1}],definition):staged.outs;
     if(!out)break;
     staged.outs=out;
     stack.n--;
     credit+=burn;
     used++;
    }
    if(!stack.n)staged.ins[i]=null;
   }
   if(credit<needed)return 0;
   m.ins=staged.ins;
   m.outs=staged.outs;
  }
  m.rcFuelUsed=(m.rcFuelUsed||0)+used;
  return credit;
 }
 function boilerFuelJob(credit){
  return {recipeId:boilerFuelRecipe,recipe:{id:boilerFuelRecipe,map:'none:rcboiler',enabled:true,eut:0},durationTicks:credit,progressTicks:0,EUt:0,inputs:[],fluidInputs:[],outputs:[],fluidOutputs:[],boilerPower:0,rcBurn:credit};
 }
 ENGINE.registerBehavior('rc_boiler',{idleTick:cool,acceptsItem:function(m,k){return m.k==='Railcraft:machine.beta@5'&&FURNACES.fuelTicks(k)>0;},acceptsFluid:function(m,f){return f==='water'||m.k==='Railcraft:machine.beta@6'&&!!rules.rcBoilerFuels[f];},summary:function(m){var s=shapeSize(m);return [(s.high?'高压':'低压')+'，'+s.count+'个锅炉方块',heat(m).toFixed(1)+'°C','累计产汽 '+(m.rcSteamProduced||0)+' mB'];},tick:function(m,ctx){
  if(!m.structure||!m.structure.formed){cool(m);return fail(m,'STRUCTURE','RC锅炉结构未完成');}var s=shapeSize(m),period=s.high?8:16,max=s.high?1000:500,fast=GAME_TIME.oneTick(ctx.state),current=heat(m);m.rcCycle=fast?period:Math.min(period,(m.rcCycle||0)+1);
  if(m.rcCycle>=period){var fraction=(m.rcWaterFraction||0)+(current>=100?s.count*current/500:0),water=Math.floor(fraction),steam=water*160,output=steam?MULTIBLOCK_OUTPUT.fluids(m,[{f:'steam',mb:steam}],ctx.definition):m.tanksOut;
   var tankFull=!steam&&m.tanksOut[0]?.mb>=ctx.definition.fluidOutputTanks[0]&&!MULTIBLOCK_OUTPUT.mode(m).fluid;
   if(!output||tankFull){cool(m);return fail(m,'FLUID_OUTPUT','等待排汽');}
   if(water&&(!m.tanksIn[0]||m.tanksIn[0].f!=='water'||m.tanksIn[0].mb<water)){cool(m);return fail(m,'NO_WATER_HOT','锅炉缺水，安全停机；补水后手动开机');}
   var needed=heatFuelCost(s,current);
   var credit=m.job?(m.job.rcBurn||0):(m.rcFuelCredit||0),added=0;
   if(credit<needed&&MACHINE_CONTROL.allowed(m,ctx.definition))added=refillBoiler(m,needed-credit,ctx.definition);
   m.rcBurning=credit+added>=needed;
   if(m.rcBurning){
    if(m.job){m.job.rcBurn+=added;m.job.durationTicks+=added;}
    else{m.job=boilerFuelJob(credit+added);m.rcFuelCredit=0;}
    m.job.rcBurn-=needed;m.job.progressTicks+=needed;m.job.inputs=[];m.job.fluidInputs=[];
   }else{
    bankBoilerFuel(m);
    if(current<100){cool(m);return fail(m,'FUEL','RC锅炉需要燃料');}
   }
   m.rcCycle=0;
   if(water){m.tanksIn[0].mb-=water;if(!m.tanksIn[0].mb)m.tanksIn[0]=null;m.tanksOut=output;m.rcSteamProduced=(m.rcSteamProduced||0)+steam;m.rcWaterUsed=(m.rcWaterUsed||0)+water;}m.rcWaterFraction=fraction-water;
  }
  if(m.rcBurning){m.rcHeat=fast?max:Math.min(max,current+(.05+(max-current)/max*.15)/s.count);}else cool(m);
  var hot=heat(m)>=100;
  var status=hot?(m.rcBurning?'BOILING':'RESIDUAL_STEAM'):(m.rcBurning?'HEATING':'FUEL');
  m.status={code:status,text:heat(m).toFixed(1)+'°C，'+(m.rcBurning?(s.high?'高压':'低压'):hot?'余热产汽':'等待燃料')};return true;
 }});
 root.RC_MACHINES={ovenKey:ovenKey,advancedKey:advancedKey,boilerSize:shapeSize,boilerHeat:heat,boilerFuelTime:boilerFuelTime,models:models,blastFuel:blastFuel,migrateAdvancedFuelSlot:migrateAdvancedFuelSlot,migrateBoilerFuelWait:migrateBoilerFuelWait};DEFS.rebuild();
})(typeof window!=='undefined'?window:globalThis);
