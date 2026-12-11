(function (root) {
  'use strict';

  function recover(state, board) {
    const devices = ENTITIES.prepareBoardDismantle(state, board.machines);
    if (!devices.ok) return devices;

    const items = devices.items.concat(GRID_TRANSPORTS.boardItems(board));
    // Legacy saves can still contain a chest or belt in a separate grid layer.
    for (const chest of Object.values(board.chest)) {
      if (!chest) continue;
      items.push({k: chest.chestKey || 'minecraft:chest@0', n: 1}, ...chest.slots.filter(Boolean));
    }
    for (const belt of Object.values(board.belt)) {
      if (belt?.beltKey) items.push({k: belt.beltKey, n: 1});
      if (belt?.k && belt.n > 0) items.push({k: belt.k, n: belt.n});
    }

    if (!devices.valid()) return {ok: false, code: 'SOURCE_CHANGED'};
    if (items.length) {
      const result = DROPPED_ITEMS.add(state, items);
      if (!result.ok) return result;
    }
    devices.commit();
    const kinds = new Set(items.map(item => CONTENT.canonicalKey(item.k))).size;
    return {ok: true, kinds, text: kinds ? `掉落物新增 ${kinds} 类物品` : '已删除画布'};
  }

  root.BLUEPRINT_REMOVAL = {recover};
})(typeof window !== 'undefined' ? window : globalThis);
