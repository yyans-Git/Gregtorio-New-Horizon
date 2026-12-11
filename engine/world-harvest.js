/* Natural exposed obsidian, using the running pack's actual harvest requirement. */
(function(root){
 'use strict';
 var key='minecraft:obsidian@0',properties=NATIVE_RULES.properties(key),level=properties&&properties.blockHarvestLevel;
 if(!Number.isSafeInteger(level))throw Error('Missing native obsidian harvest level');
 var source={id:'mine_obsidian',name:'开采黑曜石',dim:'overworld',scene:'岩壁洞穴',icon:key,breakBlock:key,time:WORK_TIME.breakTicks(key,null)/20,
  out:[[key,1]],toolTypes:['pick'],requiredHarvestLevel:level,effortTimeIsIdleDesign:false,
  outputDescription:'熔岩池边缘的天然黑曜石 ×1',
  requirementDescription:function(S){return '装备挖掘等级 '+level+' 或以上的镐'+(MINING.findPick(S,level)?'，已满足':'');}};
 GD.sources.push(source);ACTIVITIES.register(source);
 function miningSource(id,name,dim,key){
  var action={id:id,name:name,dim:dim,icon:key,breakBlock:key,time:WORK_TIME.breakTicks(key,null)/20,
   out:[[key,1]],conditions:{tool:'pick'},toolTypes:['pick']};
  ACTIVITIES.register(action);
  return action;
 }
 GD.sources.unshift(miningSource('mine_netherrack','挖下界岩','nether','minecraft:netherrack@0'));
 GD.sources.push(miningSource('mine_end_stone','挖末地石','end','minecraft:end_stone@0'),
  miningSource('mine_aurora_brick','挖极光方块(beta)','twilight','TwilightForest:tile.TFAuroraBrick@0'));
 root.WORLD_HARVEST={obsidian:source};
})(typeof window!=='undefined'?window:globalThis);
