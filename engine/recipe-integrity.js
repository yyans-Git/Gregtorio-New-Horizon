/* Canonical furnace entries and recipe choices for merged material variants. */
(function(root) {
 'use strict';
 const content=root.CONTENT;
 const rules=root.RECIPE_CORRECTIONS;
 const retired=new Set(rules.inactiveCraft.map(id=>'craft:'+id));
 const mapsWithUnimplementedDevices=new Set(rules.unimplementedMaps);
 let machineMaps,furnaceIndices;

 function nativeRow(map,id){
  return content.data.maps[map]?.find(row=>row[0]===id);
 }
 function retireNative(map,ids){
  for(const id of ids)retired.add('gt:'+map+':'+id);
 }
 function oreKey(k){
  return /^gregtech:gt\.blockores@\d+$/.test(k);
 }
 function installOreChoices(){
  const maps=['gt.recipe.hammer','gt.recipe.macerator','gt.recipe.centrifuge','gtpp.recipe.multicentrifuge'];
  for(const map of maps){
   const seen=new Set();
   for(const row of content.data.maps[map]||[]){
    if((row[9]||0)&39||row[1]?.length!==1)continue;
    const [index,count]=row[1][0], key=content.canonicalKey(content.data.items[index].k);
    if(!oreKey(key)||!CONTENT_SCOPE.recipeAllowed(content.decode(map,row)))continue;
    const match=JSON.stringify([key,count,row[4],row[5],row[7],row[8],row[9],row[10]]);
    if(seen.has(match))retireNative(map,[row[0]]);
    else seen.add(match);
   }
  }
  installSagOreChoices();
 }
 function installUnifiedOreRecipes(){
  const maps=['gt.recipe.blastfurnace','gt.recipe.fog_molten','tst.recipe.OreProcessingRecipes',
   'tst.recipe.StellarForgeRecipes','tst.recipe.IndustrialAlchemyTowerRecipe'];
  for(const map of maps){
   const groups=new Map();
   for(const row of content.data.maps[map]||[]){
    const original=(row[1]||[]).map(slot=>content.data.items[slot[0]].k);
    if(!original.some(oreKey))continue;
    const recipe=content.decode(map,row);
    if(!recipe.enabled||recipe.fake||recipe.dataError||!CONTENT_SCOPE.recipeAllowed(recipe))continue;
    const signature=JSON.stringify([original.map(k=>content.canonicalKey(k)).sort(),
     recipe.fin.map(fluid=>fluid.f).sort(),recipe.req.map(req=>JSON.stringify(req)).sort(),
     Object.entries(recipe.conditions).sort(),recipe.nbtSensitive]);
    if(!groups.has(signature))groups.set(signature,[]);
    groups.get(signature).push({row,recipe,ores:original.filter(oreKey).sort().join('|')});
   }
   for(const group of groups.values()){
    if(new Set(group.map(candidate=>candidate.ores)).size<2)continue;
    const rank=candidate=>[candidate.recipe.out[0]?.chance??10000,
     candidate.recipe.out[0]?.n??candidate.recipe.fout[0]?.mb??0,
     candidate.recipe.out.slice(1).reduce((sum,item)=>sum+item.n*(item.chance??10000),0)];
    group.sort((a,b)=>{
     const aa=rank(a),bb=rank(b);
     return bb[0]-aa[0]||bb[1]-aa[1]||bb[2]-aa[2]||a.row[0]-b.row[0];
    });
    retireNative(map,group.slice(1).map(candidate=>candidate.row[0]));
   }
  }
 }
 function installSagOreChoices(){
  const seen=new Set();
  for(const recipe of content.customRecipes){
   if(recipe.map!=='enderio:sagmill'||!recipe.enabled||recipe.fake||!CONTENT_SCOPE.recipeAllowed(recipe))continue;
   const input=recipe.in.length===1&&recipe.in[0];
   if(!input)continue;
   const inputs=input.alternatives||[input.k];
   const process=JSON.stringify([input.n,recipe.eut,recipe.durationTicks,recipe.fin,recipe.req,recipe.conditions,recipe.costs]);
   const available=inputs.filter(key=>{
    key=content.canonicalKey(key);
    if(!oreKey(key))return true;
    const signature=process+':'+key;
    if(seen.has(signature))return false;
    seen.add(signature);
    return true;
   });
   if(!available.length)retired.add(recipe.id);
   else if(available.length!==inputs.length)recipe.in=[{...input,k:available[0],alternatives:available}];
  }
 }
 function installCraftChoices(){
  const groups=content.data.ingredientGroups, cache=new Map();
  for(const row of content.data.crafting){
   const ingredient=rules.excludedCraftAlternatives[row[0]];
   if(!ingredient)continue;
   const unwanted=content.itemIndices[ingredient];
   row[3]=row[3].map(group=>{
    if(group<0||!groups[group].includes(unwanted)||groups[group].length<2)return group;
    const key=group+':'+unwanted;
    if(!cache.has(key)){cache.set(key,groups.length);groups.push(groups[group].filter(index=>index!==unwanted));}
    return cache.get(key);
   });
  }
 }
 function installMachineInputAlternatives(){
  const items=content.data.items;
  for(const [map,byOutput] of Object.entries(rules.machineInputAlternatives)){
   for(const row of content.data.maps[map]||[]){
    const output=row[2]?.[0], fixes=output&&byOutput[items[output[0]].k];
    if(!fixes)continue;
    for(const slot of row[1]){
     const [index,count]=slot;
     const fix=fixes.find(entry=>entry.input===items[index].k&&entry.count===count);
     if(!fix)continue;
     const alternatives=fix.alternatives.map(key=>content.itemIndices[key]).filter(Number.isInteger);
     if(alternatives.length)slot[2]=alternatives;
    }
   }
  }
 }
 function installProcessCorrections(){
  for(const [map,ids] of Object.entries(rules.inactiveMachines))retireNative(map,ids);
  for(const [map,recipes] of Object.entries(rules.machineCircuits||{})){
   for(const [id,value] of Object.entries(recipes)){
    const row=nativeRow(map,Number(id));
    const circuit=row?.[7]?.find(req=>req[0]==='circuit');
    if(!circuit)throw Error('Missing numbered circuit in '+map+':'+id);
    circuit[1]=value;
    delete content.recipeById['gt:'+map+':'+id];
   }
   delete content.maps[map];
   delete content.availableMaps[map];
   delete content.inputIndices[map];
  }
  const toxicPowder=content.recipe('cropsnh:native:1ef28ff0091823')?.out[0]?.k;
  if(toxicPowder)content.ingredientAlternatives['IC2:itemGrinPowder@0']=['IC2:itemGrinPowder@0',toxicPowder];
  const moltenCell=content.itemIndices['miscutils:itemCellIodine@0'];
  if(moltenCell!=null){
   const fill=nativeRow('gt.recipe.fluidcanner',175),empty=nativeRow('gt.recipe.fluidcanner',176);
   if(fill&&empty){fill[2][0][0]=moltenCell;empty[1][0][0]=moltenCell;}
  }
  // Preserve the material throughput where the native durations cannot be used.
  for(const [map,records] of Object.entries(rules.nativeDurations))for(const [id,ticks] of Object.entries(records)){
   const row=nativeRow(map,Number(id));
   if(row&&row[3]<=0)row[3]=ticks;
  }
 }


 function furnaces(){
  if(furnaceIndices)return furnaceIndices;
  const selected=new Map();
  content.data.furnace.forEach((row,index)=>{
   if(WOOD_CLEANUP.formerFurnaceRows.has(index))return;
   const input=content.canonicalKey(content.data.items[row[0]].k);
   const output=content.canonicalKey(content.data.items[row[1]].k);
   if(!CONTENT_SCOPE.recipeAllowed({in:input,out:output}))return;
   const previous=selected.get(input),count=row[2]||1;
   if(!previous||oreKey(input)&&previous.output===output&&count>previous.count)
    selected.set(input,{index,output,count});
  });
  furnaceIndices=Array.from(selected.values(),entry=>entry.index);
  return furnaceIndices;
 }
 function applyItemNames(){
  for(const [key,name] of Object.entries(rules.itemNames)){
   const item=content.item(key);
   if(item){item.name=name;GD.items[key]=name;}
  }
 }
 function machineVisible(map){
  if(!mapsWithUnimplementedDevices.has(map))return true;
  if(!machineMaps){
   machineMaps=new Set(DEFS.list().map(def=>def.recipeMap));
   for(const profile of Object.values(STRUCTURES.profiles)){
    for(const mode of profile.modes||[])machineMaps.add(mode.map||mode.definition?.recipeMap);
   }
  }
  return machineMaps.has(map);
 }
 root.RECIPE_INTEGRITY={allowed:id=>!retired.has(id),furnaces,machineVisible,applyItemNames};
 installCraftChoices();
 installMachineInputAlternatives();
 installProcessCorrections();
 installUnifiedOreRecipes();
 installOreChoices();
 GD.furnace=furnaces().map(index=>{
  const row=content.data.furnace[index];
  return {in:content.canonicalKey(content.data.items[row[0]].k),out:content.canonicalKey(content.data.items[row[1]].k),n:row[2]};
 });
})(typeof window!=='undefined'?window:globalThis);
