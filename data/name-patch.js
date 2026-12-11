/* 物品改名补丁：在全部运行时脚本加载完之后执行，改 GD.items 与 CONTENT.item().name 两处。
   新增条目在这里追加，不要改 data/generated 里的原始数据。 */
(function(){
  var names={
    'gregtech:gt.blockmachines@19032':'TST 大型蒸汽锻造锤',
    'minecraft:written_book@0':'成书',
    'Forestry:fertilizerCompound@0':'林业肥料',
    'gregtech:gt.blockmachines@26763':'EX 虚空矿机 I',
    'gregtech:gt.blockmachines@26764':'EX 虚空矿机 II',
    'gregtech:gt.blockmachines@26765':'EX 虚空矿机 III',
    'cropsnh:materialLeaf@34':'钻石甘蔗',
    'Forestry:saplingGE@32767':'林业树苗',
    'minecraft:tnt@32767':'TNT 炸药',
    'minecraft:fire@32767~73ae514eaa80a306c152':'火',
    'salisarcana:rodPlaceholder@32767':'法杖杖柄占位物',
    'salisarcana:capPlaceholder@32767':'法杖杖端占位物',
    'ThaumicHorizons:cloudGlowingTH@32767':'发光云'
  };
  window.GD=window.GD||{};
  window.GD.items=window.GD.items||{};
  Object.keys(names).forEach(function(k){
    window.GD.items[k]=names[k];
    var it=window.CONTENT&&window.CONTENT.item&&window.CONTENT.item(k);
    if(it)it.name=names[k];
  });
  (GD.recipeMapLabels??={})['tst.recipe.SuperWaterPurifierVisualRecipeMap']='超级净水器';
  const {oldLiquid,retiredFluids}=FERTILIZER_CONTENT;
  for(const id of [oldLiquid,...retiredFluids]) delete GD.fluids[id];
})();
