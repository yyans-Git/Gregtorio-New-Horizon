/* Recover equipment and extracted contents from retired world sites. */
(function(root){
 'use strict';
 function accepts(kind,key){
  var d=DEFS.of(key);
  return kind==='generator'&&!!d&&d.generator&&(!!d.fuelMap||d.fuelFamily==='steam')&&!d.requiresStructure;
 }
 function retireLiquidSites(S){
  var world=S.mechanisms?.worldLiquids;
  if(!world?.fields?.length)return;
  var retired=new Set(world.fields.filter(function(f){return f.type==='river'||f.type==='lava';}).map(function(f){return f.id;}));
  if(!retired.size)return;
  for(var m of (S.fx?.machines||[]).slice()){
   if(m.location?.kind==='world-site'&&retired.has(m.location.siteId)){
    var result=ENTITIES.pack(S,m.uid);
    if(!result.ok)throw Error('旧取水或岩浆设备无法收回 '+m.uid+' '+result.code);
   }
   if(retired.has(m.pumpFieldId)){m.pumpFieldId=null;m.pumpClock=0;}
  }
  world.fields=world.fields.filter(function(f){return !retired.has(f.id);});
 }
 function recover(S,operation,warehouse){
  var result=operation(warehouse?.(S));
  while(result.code==='SLOTS'){
   var chests=S.chests||(S.chests=[]);
   chests.push({name:'箱子'+(chests.length+1),slots:Array(27).fill(null)});
   result=operation(warehouse?.(S));
  }
  if(!result.ok)throw Error('旧油泉设备无法收回：'+result.code);
 }
 function recoverFluids(S,m,warehouse){
  if(ENTITIES.retainsContents(m))return;
  var rows=ENTITIES.fluidContents(S,m.uid),items=[];
  if(!rows.length)return;
  var cell=FLUID_CONTAINER_ITEMS.inspect(S,{k:'IC2:itemFluidCell@0',n:1});
  for(var t of rows){
   if(!Number.isSafeInteger(t.mb)||t.mb<=0||!Object.hasOwn(GD.fluids,t.f))throw Error('旧油泉流体无效');
   var full=Math.floor(t.mb/cell.capacity),rest=t.mb%cell.capacity;
   if(full)items.push({k:FLUID_CONTAINER_ITEMS.converted(cell,t.f,cell.capacity).k,n:full});
   if(rest)items.push(FLUID_CONTAINER_ITEMS.converted(cell,t.f,rest));
  }
  recover(S,function(boxes){return COMMANDS.returnItems(S,items,{warehouse:boxes,requireOutputSpace:true,
   release:function(){
    for(var t of rows){
     var device=ENTITIES.get(S,t.uid);
     if(t.scalar)device[t.scalar]=0;
     else if(t.structure)device.structure[t.field][t.index]=null;
     else device[t.field][t.index]=null;
    }
   }});},warehouse);
 }
 function retireOil(S,warehouse){
  ACTION_QUEUE.removeWhere(S,function(a){return a.type==='gather'&&a.src==='find_liquid_oil';});
  var liquid=S.mechanisms?.worldLiquids,fields=liquid?.fields||[];
  var types=new Map(fields.map(function(site){return [site.id,site.type];}));
  var equipment=(S.fx?.machines||[]).filter(function(m){
   if(m.location?.kind==='world-site')return !types.has(m.location.siteId)||types.get(m.location.siteId)==='oil';
   return ENTITIES.active(m)&&DEFS.of(m.k)?.behavior==='world_fluid_pump';
  });
  for(var m of equipment){
   recoverFluids(S,m,warehouse);
   recover(S,function(boxes){return ENTITIES.pack(S,m.uid,{storageOnly:true,warehouse:boxes});},warehouse);
  }
  if(liquid){
   liquid.fields=fields.filter(function(site){return site.type!=='oil';});
   if(!liquid.fields.length)delete S.mechanisms.worldLiquids;
  }
 }
 root.WORLD_SITES={accepts:accepts,retireLiquidSites:retireLiquidSites,retireOil:retireOil};
})(typeof window!=='undefined'?window:globalThis);
