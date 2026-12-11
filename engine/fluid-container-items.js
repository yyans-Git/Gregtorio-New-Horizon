/* Portable fluid containers expose contents and capacity independently of their destination. */
(function(root){
 'use strict';
 var universal='IC2:itemFluidCell@0',marker='~fluid.',storedMarker='~stored.',sizes={[universal]:1000},tankSizes=new Map();
 [8000,512000,32000,64000,128000,2048000,8192000,32768000,131072000].forEach(function(capacity,index){sizes['gregtech:gt.metaitem.01@'+(32405+index)]=capacity;});
 function cell(k){
  k=CONTENT.canonicalKey(k);
  if(typeof k!=='string')return null;
  var pos=k.indexOf('~'),key=pos<0?k:k.slice(0,pos),capacity=sizes[key];
  if(!capacity)return null;
  if(pos<0||(key===universal&&CONTENT.rawItems[k]?.nbt==='{}'))return {empty:key,capacity:capacity,fluid:null,amount:0};
  if(!k.startsWith(marker,pos))return null;
  return decode(k.slice(pos+marker.length),key,capacity);
 }
 function decode(value,key,capacity){
  var end=value.indexOf('.');
  if(end<1)return null;
  var count=value.slice(0,end),amount=Number(count),fluid;
  if(!Number.isSafeInteger(amount)||amount<1||amount>capacity||String(amount)!==count)return null;
  try{fluid=decodeURIComponent(value.slice(end+1));}catch(e){return null;}
  if(!Object.hasOwn(GD.fluids,fluid)||CONTENT.canonicalFluid(fluid)!==fluid||encodeURIComponent(fluid)!==value.slice(end+1))return null;
  return {empty:key,capacity:capacity,fluid:fluid,amount:amount};
 }
 Object.keys(sizes).forEach(function(key){
  var base=CONTENT.rawItems[key];if(!base)return;
  CONTENT.registerItemFamily(key,function(k){
   var value=cell(k);if(!value?.amount)return null;
   return Object.assign({},base,{k:k,base:key,name:GD.items[key]||base.name,nbt:{fluid:value.fluid,amount:value.amount}});
  });
 });
 var fixedRegistry, fixedCount, fixedKeys;
 function fixedContainer(k){
  var rows=GD.containerRegistry||[];
  if(rows!==fixedRegistry||rows.length!==fixedCount){
   fixedRegistry=rows;fixedCount=rows.length;fixedKeys=new Set();
   rows.forEach(function(p){
    if(!Number.isSafeInteger(p.amount)||p.amount<1||!p.empty||!p.filled||p.empty===p.filled)return;
    fixedKeys.add(CONTENT.canonicalKey(p.empty));
    fixedKeys.add(CONTENT.canonicalKey(p.filled));
   });
  }
  return fixedKeys.has(k);
 }
 function storedTank(k){
  if(typeof k!=='string')return null;
  var at=k.indexOf(storedMarker);
  if(at<0)return null;
  var base=k.slice(0,at),capacity=tankSizes.get(base);
  return capacity?decode(k.slice(at+storedMarker.length),base,capacity):null;
 }
 function tankKey(key,fluid,amount){
  return amount?key+storedMarker+amount+'.'+encodeURIComponent(CONTENT.canonicalFluid(fluid)):key;
 }
 function packedTank(m){
  var capacity=tankSizes.get(m.k),t=m.tanksIn?.[0];
  if(!capacity)return null;
  if(!t||t.mb===0)return {k:m.k,n:1};
  if(!Number.isSafeInteger(t.mb)||t.mb<1||t.mb>capacity)return null;
  var key=tankKey(m.k,t.f,t.mb);
  return storedTank(key)?{k:key,n:1}:null;
 }
 DEFS.list().forEach(function(d){
  if(d.behavior!=='fluid_storage'||d.requiresStructure||d.fluidInputTanks?.length!==1)return;
  var base=CONTENT.rawItems[d.key];
  if(!base)return;
  tankSizes.set(d.key,d.fluidInputTanks[0]);
  CONTENT.registerItemFamily(d.key,function(k){
   var value=storedTank(k);
   return value?Object.assign({},base,{k:k,base:d.key,name:GD.items[d.key]||base.name,
    nbt:JSON.stringify([value.fluid,value.amount])}):null;
  });
 });
 function cellKey(key,fluid,amount){return amount?key+marker+amount+'.'+encodeURIComponent(CONTENT.canonicalFluid(fluid)):key;}
 function cellText(k){var info=cell(k);return info&&FLUID_PRESENTATION.storageText(info.fluid,info.amount,info.capacity)||'';}
 function inspect(S,stack){
  if(!stack)return null;
  var spec=cell(stack.k);if(spec&&!stack.entityUid)return Object.assign(spec,{stack:stack,cell:true});
  var encoded=storedTank(stack.k);
  if(encoded&&!stack.entityUid)return Object.assign(encoded,{stack:stack,entity:null});
  var d=DEFS.of(CONTENT.canonicalKey(stack.k));
  if(!d||d.behavior!=='fluid_storage'||d.requiresStructure||!d.fluidInputTanks||d.fluidInputTanks.length!==1)return null;
  var m=stack.entityUid&&ENTITIES.get(S,stack.entityUid);
  if(stack.entityUid&&(!m||m.k!==stack.k||!m.location||m.location.kind!=='packed'))return null;
  var t=m?(m.tanksIn||[])[0]:stack.fluidContent;
  return {stack:stack,entity:m||null,empty:d.key,capacity:d.fluidInputTanks[0],fluid:t&&t.f,amount:t&&t.mb||0};
 }
 function converted(info,fluid,amount){
  if(info.cell)return {k:cellKey(info.empty,fluid,amount),n:1};
  return {k:tankKey(info.empty,fluid,amount),n:1};
 }
 function activate(item){
  var info=storedTank(item.k);
  return info?{tanksIn:[{f:info.fluid,mb:info.amount}]}:
   item.fluidContent?{tanksIn:[GTTransactions.clone(item.fluidContent)]}:null;
 }
 function firstFluid(h){
  for(var part of TRANSPORT_PORTS.fluidParts(h))for(var i of part.indices||part.tanks?.keys()||[]){
   var tank=part.tanks[i];if(tank?.mb>0)return tank.f;
  }
  return null;
 }
 function plan(info,h,collect,count){
  var fluid=info.fluid||(collect&&firstFluid(h));
  if(!fluid)return {ok:false,code:'FLUID_AMOUNT'};
  if(h.forFluid)h=h.forFluid(fluid);
  var per=collect?info.capacity-info.amount:info.amount,liquid=TRANSPORT_PORTS.fluidPlan(h,fluid,per*count,!collect);
  if(!liquid.moved)return {ok:false,code:collect?'FLUID_AMOUNT':'TANK'};
  return {ok:true,liquid:liquid,fluid:fluid,per:per,collect:collect};
 }
 function gatherKey(k,fluid){var info=cell(k);return info?.empty===universal&&!info.amount?cellKey(universal,fluid,1000):null;}
 function manual(S,source,target,commit,limit,options){
  var stack=source.get(),info=inspect(S,stack);if(!info)return null;
  var h=TRANSPORT_PORTS.manualFluid(ENGINE.networks,S,target.machine,target.kind,target.index);if(!h)return {ok:false,code:'FLUID'};
  var collect=options?.collect??(target.kind==='fout'||!info.amount);
  if((target.kind==='fout'&&!collect)||(collect?info.amount>=info.capacity:!info.amount))return {ok:false,code:'FLUID'};
  var count=Math.min(stack.n||1,limit==null?stack.n||1:limit),transfer=plan(info,h,collect,count);
  if(!transfer.ok)return transfer;
  var liquid=transfer.liquid,fluid=transfer.fluid,per=transfer.per;
  if(info.entity){
    var next=collect?info.amount+liquid.moved:info.amount-liquid.moved;
    if(commit){liquid.commit();info.entity.tanksIn[0]=next?{f:fluid,mb:next}:null;}
    return {ok:true,k:stack.k,moved:1,remaining:1,mb:liquid.moved,operation:collect?'装出':'倒入'};
  }
  var n=Math.ceil(liquid.moved/per),left=liquid.moved,changed=[];
  for(var i=0;i<n;i++){
   var amount=Math.min(per,left),value=converted(info,fluid,info.amount+(collect?amount:-amount)),previous=changed.at(-1);left-=amount;
   if(previous?.k===value.k&&!GTTransactions.isInstance(value)&&previous.n<CORE.maxStack(value.k))previous.n++;
   else changed.push(value);
  }
  var storages=ENTITIES.storage(S),boxes=storages.map(GTTransactions.clone),at=storages.indexOf(source.arr),rest=(stack.n||1)>n?Object.assign({},stack,{n:(stack.n||1)-n}):null;
  if(at>=0)boxes[at][source.index]=rest;
  changed.forEach(function(value){
    if(!rest&&source.accepts(value)&&source.cap(value)>=value.n){rest=value;if(at>=0)boxes[at][source.index]=value;return;}
    var temp=[value];for(var i=0;i<boxes.length&&temp[0];i++)CORE.transferSlot({from:CORE.slotBox(temp),index:0,to:CORE.slotBox(boxes[i])});if(temp[0])left++;
  });
  if(left)return {ok:false,code:'SLOTS'};
  if(commit){liquid.commit();storages.forEach(function(a,i){a.splice.apply(a,[0,a.length].concat(boxes[i]));});if(at<0)source.set(rest);}
  return {ok:true,k:stack.k,moved:n,remaining:(stack.n||1)-n,mb:liquid.moved,operation:collect?'装出':'倒入'};
 }
 root.FLUID_CONTAINER_ITEMS={cell:cell,storedTank:storedTank,packedTank:packedTank,canStack:function(k){return !!(cell(k)||storedTank(k)||tankSizes.has(k)||fixedContainer(k));},cellText:cellText,gatherKey:gatherKey,inspect:inspect,converted:converted,activate:activate,manual:manual,plan:plan};
})(typeof window!=='undefined'?window:globalThis);
