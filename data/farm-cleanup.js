(function (root) {
  'use strict';
  // Pam items required by a crop or a supported processing chain.
  const pam = new Set([
    "harvestcraft:barleyItem@0",
    "harvestcraft:barleyseedItem@0",
    "harvestcraft:blackberryItem@0",
    "harvestcraft:blackberryseedItem@0",
    "harvestcraft:blueberryItem@0",
    "harvestcraft:blueberryseedItem@0",
    "harvestcraft:chilipepperItem@0",
    "harvestcraft:chilipepperseedItem@0",
    "harvestcraft:cottonItem@0",
    "harvestcraft:cottonseedItem@0",
    "harvestcraft:coffeebeanItem@0",
    "harvestcraft:cucumberItem@0",
    "harvestcraft:cucumberseedItem@0",
    "harvestcraft:garlicItem@0",
    "harvestcraft:gooseberryItem@0",
    "harvestcraft:grapeItem@0",
    "harvestcraft:grapeseedItem@0",
    "harvestcraft:lemonItem@0",
    "harvestcraft:onionItem@0",
    "harvestcraft:onionseedItem@0",
    "harvestcraft:pamlemonSapling@0",
    "harvestcraft:peanutItem@0",
    "harvestcraft:raspberryItem@0",
    "harvestcraft:raspberryseedItem@0",
    "harvestcraft:saltItem@0",
    "harvestcraft:seaweedItem@0",
    "harvestcraft:strawberryItem@0",
    "harvestcraft:strawberryseedItem@0",
    "harvestcraft:tealeafItem@0",
    "harvestcraft:teaseedItem@0",
    "harvestcraft:tomatoItem@0",
    "harvestcraft:tomatoseedItem@0",
    "harvestcraft:turnipItem@0",
    "harvestcraft:turnipseedItem@0",
    "harvestcraft:wovencottonItem@0",
  ]);
  // Prepared foods left without a recipe after trimming the optional cooking branches.
  const sideProducts = new Set([
    'Avaritia:Cosmic_Meatballs@0', 'Avaritia:Ultimate_Stew@0', 'cookingforblockheads:toast@0',
    'DraconicEvolution:dezilsMarshmallow@0', 'TConstruct:jerky@3', 'dreamcraft:item.WetTofu@0',
    'kubatech:kubaitems@14', 'kubatech:kubaitems@19'
  ]);
  const peanut = 'harvestcraft:peanutItem@0';
  const peanutOil = new Set(['gt:gt.recipe.fluidextractor:10713', 'extension:forestry:squeezer:1']);
  const coloredStone = /^ExtraUtilities:color_(?:stonebrick|hellsand)@/;
  const baseKey = key => key.replace(/@32767$/, '@0');

  const retiredSubstrate = key => coloredStone.test(key);

  function retired(key) {
    return retiredSubstrate(key) || sideProducts.has(key) || key.startsWith('harvestcraft:') && !pam.has(baseKey(key));
  }

  function inputAllowed(key, recipeId) {
    return !retired(key) && (baseKey(key) !== peanut || peanutOil.has(recipeId));
  }

  root.FARM_CLEANUP = { retired, retiredSubstrate, inputAllowed };
})(typeof window !== 'undefined' ? window : globalThis);
