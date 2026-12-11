(function(root){
 'use strict';

 var containerRegistry,filledContainers;
 var itemForms=new Map();
 var formPattern=/^(ingotHot|dustTiny|dustSmall|dustImpure|dustPure|crushedCentrifuged|crushedPurified|crushed|rawOre|ore|plateDense|plateDouble|plateTriple|plateQuadruple|plateQuintuple|stickLong|gearGtSmall|gearGt|wireFine|wireGt\d\d|itemCasing|springSmall|ingot|nugget|dust|gem|plate|foil|bolt|screw|ring|stick|block|rotor|round|spring|lens)([A-Z].*)$/;
 var directForms={ingot:['dust','nugget','ingotHot','ore','rawOre'],dust:['ore','rawOre','crushed','crushedPurified','crushedCentrifuged','dustPure','dustImpure','ingot','gem'],
  dustSmall:['dust'],dustTiny:['dust'],nugget:['ingot'],block:['ingot','gem','dust'],plate:['ingot','gem'],stick:['ingot','gem'],stickLong:['stick'],
  foil:['plate','ingot'],bolt:['stick','ingot'],screw:['bolt','stick','ingot'],ring:['stick','ingot'],gearGt:['ingot','plate'],gearGtSmall:['ingot','plate'],
  wireGt01:['ingot','stick'],wireFine:['wireGt01','ingot'],itemCasing:['plate','ingot'],spring:['stickLong','stick'],springSmall:['stick'],round:['nugget','ingot'],lens:['plate','gem']};
 function itemForm(key){
  if(!itemForms.has(key)){
   var match=formPattern.exec(CONTENT.tag(key)||'');
   itemForms.set(key,match&&Object.hasOwn(GD.materialInfo,match[2])?{form:match[1],material:match[2]}:null);
  }
  return itemForms.get(key);
 }
 function productKey(entry){
  var out=entry.recipe.out;
  if(typeof out==='string')return out;
  var first=out?.[0];
  return first&&(first.chance??10000)===10000?first.k:null;
 }
 function sourceRank(key,product,form){
  if(key===product||form.material==='Wood')return 0;
  var source=itemForm(key);
  return source?.material===form.material&&directForms[form.form]?.includes(source.form)?1:0;
 }
 function orderedIngredients(keys,product){
  var form=product&&itemForm(product);
  if(form&&keys.length>1){
   var ranks=keys.map(function(key){return sourceRank(key,product,form);});
   if(!ranks.every(function(rank,i){return !i||ranks[i-1]>=rank;})){
    keys=keys.map(function(key,i){return {key:key,rank:ranks[i]};}).sort(function(a,b){return b.rank-a.rank;}).map(function(row){return row.key;});
   }
  }
  return CONTENT.preferIron(keys,key=>[key]);
 }
 function bestRank(keys,product,form){
  var rank=0;
  for(var key of keys)rank=Math.max(rank,sourceRank(key,product,form));
  return rank;
 }
 function recipeRank(entry,product){
  if(!product||product!==productKey(entry))return 0;
  var form=itemForm(product),r=entry.recipe,keys;
  if(!form)return 0;
  if(entry.kind==='craft'){
   var slots=r.slots.filter(function(keys,i){return !r.flags?.nonConsumedSlots?.includes(i)&&!root.CRAFT_TOOLS?.spec(keys);});
   var first=slots[0];
   if(first&&slots.every(function(slot){return slot===first||slot.length===first.length&&slot.every(function(key){return first.includes(key);});}))keys=first;
  }else if(entry.kind==='furnace')keys=[r.input];
  else if(!r.fin.some(function(p){return p.mb>0&&p.consumed!==false;})){
   var inputs=r.in.filter(function(p){return p.n>0&&p.consumed!==false;});
   if(inputs.length===1)keys=inputs[0].alternatives||[inputs[0].k];
  }
  return keys?bestRank(keys.filter(CONTENT_SCOPE.ingredientAllowed),product,form):0;
 }
 function fixedItem(key,content,containers){
  var item=content.item(key);
  return !item||!!item.nbt||containers.has(key)||!!root.CRAFT_TOOLS?.rule(key).containerTool;
 }
 function describe(entry,ref,choiceKey,scope){
  var r=entry.recipe,shape,columns=[],values=[];
  function variable(id,target,key){columns.push({id:id,target:target});values.push(key);return null;}
  function item(id,choices){
   var key=choiceKey(choices);
   if(key===null)return false;
   variable(id,'item',key);
   return true;
  }
  if(ref.kind==='craft'&&r.source==='runtime'&&(!r.station||r.station==='workbench')){
   var retained=r.flags?.nonConsumedSlots||[];
   shape={...r,slots:r.slots.map(function(choices,i){return !retained.includes(i)&&item('craft:'+i,choices)?null:choices;})};
  }else if((ref.kind==='machine'||ref.kind==='custom'&&r.jeiVariants===true)&&
   !r.nbtSensitive&&!r.extra?.special&&!r.research&&!root.ASSEMBLY_LINES?.researchStickFor(r.id)){
   shape={...r,in:r.in.map(function(p,i){
    if(!(p.n>0)||p.consumed===false||!item('in:'+i,p.alternatives||[p.k]))return p;
    var input={...p,k:null};
    delete input.alternatives;
    return input;
   }),fin:r.fin.map(function(p,i){
    var flexible=p.mb>0&&p.consumed!==false&&scope.fluidAllowed(p.f)&&Object.hasOwn(GD.fluids,p.f);
    return {...p,f:flexible?variable('fin:'+i,'fluid',p.f):p.f};
   })};
  }else if(ref.kind==='furnace'){
   shape={...r,input:item('in:0',[r.input])?null:r.input};
  }
  if(!columns.length)return null;
  delete shape.id;
  delete shape.sourceIndex;
  delete shape.jeiVariants;
  if(entry.kind==='craft')delete shape.ri; // Position in the crafting page's index, not a recipe property.
  // Only consumed ingredient identity is masked. Layout, quantities, outputs and recipe rules define the page.
  return {signature:JSON.stringify([entry.kind,shape]),columns:columns,values:values};
 }

 function* buildPage(bucket,optionKeys,product){
  var first=bucket[0],tuples=new Map(),entries=new Map();
  for(var row of bucket){
   entries.set(row.id,row.values);
   var key=JSON.stringify(row.values);
   if(!tuples.has(key))tuples.set(key,row.id);
   yield;
  }
  if(tuples.size<2)return null;
  var columns=first.columns,width=columns.length,domains=columns.map(function(){return new Set();}),distinct=[];
  // Duplicate source rows still have their own IDs for bookmarks.
  for(var id of tuples.values()){
   var values=entries.get(id);distinct.push(values);
   values.forEach(function(value,i){domains[i].add(value);});
   yield;
  }
  var axes=[],linked=[];
  for(var i=0;i<width;i++){
   if(domains[i].size<2)continue;
   var complement=new Set(),expected=distinct.length/domains[i].size;
   if(Number.isInteger(expected)){
    for(var values of distinct){
     complement.add(JSON.stringify(values.slice(0,i).concat(values.slice(i+1))));
     if(complement.size>expected)break;
     yield;
    }
   }
   // Every choice must occur with every combination in the other columns.
   if(complement.size===expected)axes.push([i]);
   else linked.push(i);
  }
  if(linked.length)axes.push(linked);

  var bySlot=new Map();
  for(var positions of axes){
   var options=[],optionIndex=new Map();
   for(var values of distinct){
    var option=positions.map(function(i){return values[i];}),signature=JSON.stringify(option);
    if(!optionIndex.has(signature)){optionIndex.set(signature,options.length);options.push(option);}
    yield;
   }
   var preferred=CONTENT.preferIron(options,option=>option);
   if(preferred!==options){
    options=preferred;
    optionIndex=new Map(options.map((option,i)=>[JSON.stringify(option),i]));
   }
   var slots=positions.map(function(i){return columns[i];});
   var axis={positions:positions,slots:slots,options:options,index:optionIndex,
    pick:options.length>12||slots.some(function(slot){return slot.target!==slots[0].target;})||
     slots.some(function(_,i){return new Set(options.map(function(option){return option[i];})).size!==options.length;})};
   if(slots.length===1&&slots[0].target==='item'&&options.some(function(option){return optionKeys.has(option[0]);})){
    // This slot is independent of the other slots. Offer its native candidates through the same control.
    var materials=new Map();
    for(var [index,[value]] of options.entries()){
     for(var key of orderedIngredients(optionKeys.get(value)||[value],product)){
      if(!materials.has(key))materials.set(key,[]);
      materials.get(key).push(index);
      yield;
     }
    }
    axis.materials=materials;
    axis.pick=true;
   }
   slots.forEach(function(slot){bySlot.set(slot.id,axis);});
  }
  return {
   controls:bySlot,
   ingredients:function(value){return orderedIngredients(optionKeys.get(value)||[value],product);},
   selected:function(id,axis){return axis.index.get(JSON.stringify(axis.positions.map(function(i){return entries.get(id)[i];})));},
   choose:function(id,axis,index){
    var values=entries.get(id).slice(),choice=axis.options[index];
    if(!choice)return null;
    axis.positions.forEach(function(pos,i){values[pos]=choice[i];});
    return tuples.get(JSON.stringify(values))||null;
   }
  };
 }

 function* collect(rows,resolve,content,scope,product){
  if(containerRegistry!==GD.containerRegistry){containerRegistry=GD.containerRegistry;filledContainers=new Set(containerRegistry.map(function(c){return c.filled;}));}
  var buckets=new Map(),pageFor=new Map(),pages=[],ranks=new Map();
  var choiceCache=new WeakMap(),optionKeys=new Map();
  function choiceKey(choices){
   if(choices.length===1){var k=choices[0];return scope.ingredientAllowed(k)&&!fixedItem(k,content,filledContainers)?k:null;}
   if(choiceCache.has(choices))return choiceCache.get(choices);
   var allowed=choices.filter(function(key){return scope.ingredientAllowed(key);}),key=null;
   // Keep each native slot's full candidate list together. Do not expand its combinations.
   if(allowed.length&&!allowed.some(function(k){return fixedItem(k,content,filledContainers);})){
    key=allowed[0];
    if(allowed.length>1){key=JSON.stringify(allowed);optionKeys.set(key,allowed);}
   }
   choiceCache.set(choices,key);
   return key;
  }
  for(var row of rows){
   var ref=row.ref,entry=resolve(row);if(!entry?.recipe)continue;
   if(product)ranks.set(ref.id,recipeRank(entry,product));
   var candidate=describe(entry,ref,choiceKey,scope);
   if(candidate){
    var bucket=buckets.get(candidate.signature);
    if(!bucket)buckets.set(candidate.signature,bucket={rows:[],product:productKey(entry)});
    bucket.rows.push({id:ref.id,columns:candidate.columns,values:candidate.values});
   }
   yield;
  }
  for(var {rows:bucket,product:output} of buckets.values()){
   if(bucket.length<2)continue;
   var form=output&&itemForm(output);
   if(form){
    for(var row of bucket){
     row.rank=0;
     row.values.forEach(function(value,i){
      if(row.columns[i].target==='item')row.rank+=bestRank(optionKeys.get(value)||[value],output,form);
     });
     yield;
    }
    bucket.sort(function(a,b){return b.rank-a.rank;});
   }
   bucket=CONTENT.preferIron(bucket,row=>row.values);
   var controls=yield* buildPage(bucket,optionKeys,output);
   if(!controls)continue;
   var page={id:bucket[0].id,variants:controls};
   for(var row of bucket){pageFor.set(row.id,page);yield;}
  }
  var offsets=new Map();
  for(var row of rows){
   var id=row.ref.id,page=pageFor.get(id)||{id:id};
   if(page.offset==null){page.offset=pages.length;pages.push(page);}
   yield;
  }
  if(product)pages.sort(function(a,b){return (ranks.get(b.id)||0)-(ranks.get(a.id)||0);});
  pages.forEach(function(page,i){page.offset=i;offsets.set(page.id,i);});
  for(var [id,page] of pageFor){
   offsets.set(id,page.offset);
   yield;
  }
  return {pages:pages,offsets:offsets};
 }
 async function group(rows,resolve,yieldWork,product){
  var steps=collect(rows,resolve,CONTENT,CONTENT_SCOPE,product),deadline=performance.now()+4,count=0;
  for(var step=steps.next();!step.done;step=steps.next())if((++count&15)===0&&performance.now()>deadline){await yieldWork();deadline=performance.now()+4;}
  return step.value;
 }
 root.JEI_RECIPE_VARIANTS={group:group,productKey:productKey,recipeRank:recipeRank,orderedIngredients:orderedIngredients};
})(typeof window!=='undefined'?window:globalThis);
