(() => {
  'use strict';

  const id = 'gregtorio:chemical-bath:cool-hot-coolant';
  const ventFamily = /^IC2:reactorVent(?:Core|Diamond|Gold|Spread)?@/;
  const cellFamily = /^(?:IC2:reactorCoolant(?:Simple|Triple|Six)@|gregtech:gt\.\d+k_(?:Helium|NaK|Space)_Coolantcell@)/;
  const tools = [...new Set(CONTENT.data.items
    .filter(item=>item.meta!==32767 && (ventFamily.test(item.k) || cellFamily.test(item.k)))
    .map(item=>CONTENT.canonicalKey(item.k)))];
  if (!CONTENT.recipe(id)) CONTENT.registerRecipe({
    id, map:'gt.recipe.chemicalbath', durationTicks:20, eut:16, usagePriority:1,
    in:[], out:[],
    req:[{k:tools[0],alternatives:tools,n:1,consumed:false}],
    fin:[{f:'ic2hotcoolant',mb:250}], fout:[{f:'ic2coolant',mb:250}],
  });
})();
