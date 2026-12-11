/* This list specifies dependency order only; each owner implements its format. */
(function(root){
 'use strict';
 var M=SAVE_MIGRATIONS;
 M.register('pick-progression',{steps:[SAVE_PICK_PROGRESSION.migrate]});
 M.register('identity',{steps:[SAVE_ITEMS.migrate,SAVE_ITEMS.migrateCatalystDamage,SAVE_ITEMS.retireFlintAndSteelDamage,SAVE_IRON_CRAFTING.migrate]});
 M.register('page',{steps:[PAGE_SAVE.migrate],restore:PAGE_SAVE.restore});
 M.register('factory-fields',{steps:[FACTORY_STATE.migrate]});
 M.register('runtime',{steps:[ENGINE.migrateFields]});
 M.register('outlet-facing',{steps:[ENGINE.migrateOutletFaces]});
 M.register('basic-pump-pickup',{steps:[function(S){ENTITIES.resetLegacyMachinePacks(S,PUMPS.basicKey);}]});
 M.register('packed-entities',{steps:[ENTITIES.migratePickup]});
 M.register('space',{steps:[SPACE_FACILITIES.migrate,SPACE_FACILITIES.migrateNasaRecipe]});
 M.register('smeltery',{steps:[SMELTERY.migrate,SMELTERY.migrateInputSlots]});
 M.register('world',{steps:[WORLD_DISCOVERY.migrate,WORLD_WORK.migrate,WORLD_SITES.retireLiquidSites,WORLD_DISCOVERY.retireVillageDiscovery,WORLD_WORK.retireRepeatWash],restore:WORLD_DISCOVERY.restore});
 M.register('coke-oven',{steps:[COKE_OVEN.migrate]});
 M.register('gtnh-2.9-structures',{steps:[GT29_STRUCTURES.migrate]});
 M.register('multiblocks',{steps:[MULTIBLOCKS.migrate],restore:MULTIBLOCKS.restore});
 M.register('rc-advanced-coke',{steps:[RC_MACHINES.migrateAdvancedFuelSlot]});
 M.register('rc-boiler',{steps:[RC_MACHINES.migrateBoilerFuelWait]});
 M.register('rc-tanks',{steps:[RC_TANKS.migrate]});
 M.register('workstations',{steps:[TINKER_WORKSTATIONS.migrate,TINKER_WORKSTATIONS.retireRepairSlots]});
 M.register('water',{steps:[WATER.migrate]});
 M.register('connections',{steps:[PIPE_CONNECTIONS.migrate]});
 M.register('fusion-layout',{steps:[FUSION_REACTORS.migrate,FUSION_REACTORS.retireMaintenance]});
 M.register('installations',{steps:[function(S){MULTIBLOCKS.pruneInstalled(S);MACHINE_COVERS.pruneInstalled(S);PIPE_CONNECTIONS.pruneCovers(S);},MULTIBLOCKS.pruneInstalled]});
 M.register('factory',{steps:[],restore:function(S){FACTORY_STATE.prepare(S);FLUID_CONTAINERS.migrate(S);},validate:function(S){GRID_SPACE.validateSaved(S);}});
 M.register('tool-durability',{steps:[SAVE_TOOL_DURABILITY.migrate,SAVE_PLAIN_TOOLS.migrate]});
 M.register('ae',{steps:[function(S){if(!S.ae)return;AE_STATE.ensure(S);(S.fx&&S.fx.machines||[]).forEach(function(m){if(AE_LEGACY.migrate(S,m)===false)throw Error('AE旧投料配置无法转换：'+m.uid);});}],restore:function(S){if(S.ae)AE_STATE.ensure(S);}});
 M.register('tool-cleanup',{steps:[SAVE_TOOL_CLEANUP.migrate,SAVE_TOOL_CLEANUP.retireUnusedTinkerForms]});
 M.register('retired-content',{steps:[
  function(S){SAVE_ITEMS.retire(S,CONTENT_SCOPE.retiredItems);},
  function(S){SAVE_ITEMS.retire(S,DRAWER_CONTENT.retired);},
  function(S){
   const {retiredItems,retiredFluids,duplicateRecipes}=FERTILIZER_CONTENT;
   CONTENT.normalizeState(S,{preserveSlots:true});
   SAVE_ITEMS.retire(S,new Set([...retiredItems,...retiredFluids]),{includeSettings:true});
   SAVE_ITEMS.visitSavedObjects(S,function(record){
    for(const field of ['recipeId','recipeLock','id']){
     if(duplicateRecipes.has(record[field]))record[field]=duplicateRecipes.get(record[field]);
    }
   });
  },
  SAVE_ITEMS.retireCatalogItems,
  function(S){SAVE_ITEMS.retire(S,CONTENT_SCOPE.retiredFarmTools,{includeSettings:true});}
 ]});
 M.register('factory-layout',{steps:[FACTORY_LAYOUT.migrateWorkshop],restore:FACTORY_LAYOUT.restore});
 M.register('quest-rewards',{steps:[],restore:QUEST_REWARDS.restore});
 M.register('task-currencies',{steps:[TASK_CURRENCIES.retireLegacyItems],restore:TASK_CURRENCIES.restore});
 M.register('surface-oil',{steps:[function(S){WORLD_SITES.retireOil(S);}]});
 M.register('task-shop',{steps:[],restore:TASK_SHOP.restore});
 M.register('machine-tool-selection',{steps:[MACHINE_STORAGE.migrateSelection]});
})(typeof window!=='undefined'?window:globalThis);
