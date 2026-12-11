(() => {
  'use strict';
  const decoration = new Set([
    'ExtraUtilities:colorStoneBrick','ExtraUtilities:color_lightgem',
    'ExtraUtilities:color_stone','ExtraUtilities:color_quartzBlock',
    'ExtraUtilities:color_redstoneLight','ExtraUtilities:color_brick',
    'ExtraUtilities:color_obsidian','Botany:stained',
  ]);
  const usefulPanes = new Set([0,1,5,14,15]);
  const usefulWool = new Set([0,1,14]);
  const usefulCarpets = new Set([0,14]);

  function retired(key) {
    const at = key.lastIndexOf('@');
    const item = key.slice(0,at);
    const meta = Number(key.slice(at+1).split('~',1)[0]);
    if (decoration.has(item) || item==='IC2:itemCasing') return true;
    if (item==='ExtraBees:honeyDrop') return meta>=8 && meta<=23;
    if (item==='minecraft:carpet') return meta<16 && !usefulCarpets.has(meta);
    if (item==='minecraft:wool') return meta<16 && !usefulWool.has(meta);
    if (item==='minecraft:stained_glass_pane'||item==='minecraft:stained_glass') return meta<16 && !usefulPanes.has(meta);
    if (item==='bartworks:BW_GlasBlocks') return meta>=6 && meta<=10;
    if (item==='gregtech:gt.blockconcretes') return meta<16 && meta!==0 && meta!==8;
    return false;
  }

  globalThis.CATALOG_VARIANT_CLEANUP={retired};
})();
