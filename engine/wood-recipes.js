(function (root) {
 'use strict';
 const W=root.WOOD_CLEANUP, F=root.FARM_CLEANUP, C=root.CONTENT, data=C.data;
 const retired=key=>W.items.has(key)||F.retired(key);
 const retiredRecipes=new Set();
 const itemAt=index=>data.items[index].k;
 const canonical=index=>C.canonicalKey(itemAt(index));
 const resolve=key=>C.itemIndices[key];
 const normalizedIndices=(indices,recipeId)=>{
  const keys=indices.map(canonical),choices=W.choices(keys,recipeId);
  return choices.length===keys.length&&choices.every((key,pos)=>key===keys[pos])
   ? indices:choices.map(resolve);
 };
 const oldGroups=data.ingredientGroups;
 const changedGroups=new Set();
 data.ingredientGroups=oldGroups.map(function(group,index){
  const next=normalizedIndices(group);
  if(next.length===group.length&&next.every((item,pos)=>item===group[pos]))return group;
  changedGroups.add(index);
  return next;
 });
 const craftKey=row=>JSON.stringify([canonical(row[1]),row[2],
  row[3].map(index=>index<0?null:data.ingredientGroups[index].slice().sort((a,b)=>a-b)),...row.slice(4)]);
 const unaffected=new Set();
 for(const row of data.crafting){
  if(!row[3].some(index=>changedGroups.has(index)))unaffected.add(craftKey(row));
 }
 const filteredCraftKeys=new Set();
 data.crafting=data.crafting.filter(function(row){
  const groups=row[3].filter(index=>index>=0);
  const id='craft:'+row[0];
  if(retired(canonical(row[1]))||groups.some(index=>!data.ingredientGroups[index].length||!W.keepsWoodInput(id,data.ingredientGroups[index].map(canonical)))){
   retiredRecipes.add(id);
   return false;
  }
  if(!groups.some(index=>changedGroups.has(index)))return true;
  const signature=craftKey(row);
  if(unaffected.has(signature)||filteredCraftKeys.has(signature)){
   retiredRecipes.add(id);
   return false;
  }
  filteredCraftKeys.add(signature);
  return true;
 });

 for(const [map,rows] of Object.entries(data.maps)){
  data.maps[map]=rows.filter(function(row){
   const id='gt:'+map+':'+row[0];
   const inputs=(row[1]||[]).map(function(input){
    const [index,count,alternatives]=input;
    const choices=normalizedIndices([index,...(alternatives||[])],id);
    if(!choices.length||!W.keepsWoodInput(id,choices.map(canonical)))return null;
    if(choices[0]===index&&choices.length===1&&!alternatives)return input;
    return choices.length===1?[choices[0],count]:[choices[0],count,choices];
   });
   const req=row[7]||[];
   // The fish pond rolls each output separately. Keep the slots and weights of the remaining fish.
   if (id==='gt:gtpp.recipe.fishpond:0') row[2]=row[2].filter(part=>!F.retired(canonical(part[0])));
   if(inputs.includes(null)||req.some(part=>part[0]!=='circuit'&&retired(canonical(part[1])))||
      (row[2]||[]).some(part=>retired(canonical(part[0])))){
    retiredRecipes.add(id);
    return false;
   }
   if(row[1])row[1]=inputs;
   return true;
  });
 }
 // Keep native furnace row IDs stable for saved references.
 W.formerFurnaceRows=new Set();
 data.furnace.forEach(function(row,index){
  const key=canonical(row[0]);
  const input=W.choices([key],'furnace:'+index);
  if(!input.length||retired(canonical(row[1]))||!W.keepsWoodInput('furnace:'+index,input)){
   W.formerFurnaceRows.add(index);
   retiredRecipes.add('furnace:'+index);
  }else if(input[0]!==key)row[0]=resolve(input[0]);
 });

 function normalizeRegistered(recipe){
  for(const part of recipe.in.concat(recipe.req)){
   if(!part.k)continue;
   const options=W.choices(part.alternatives||[part.k],recipe.id);
   if(!options.length||!W.keepsWoodInput(recipe.id,options))return false;
   part.k=options[0];
   if(options.length>1)part.alternatives=options;
   else delete part.alternatives;
  }
  return !recipe.out.some(part=>retired(part.k));
 }
 C.customRecipes=C.customRecipes.filter(function(recipe){
  if(normalizeRegistered(recipe))return true;
  delete C.recipeById[recipe.id];
  retiredRecipes.add(recipe.id);
  return false;
 });
 W.recipes=retiredRecipes;
})(typeof window!=='undefined'?window:globalThis);
