(function(root) {
  'use strict';
  const drawerItem = DRAWER_CONTENT.drawer;
  const stackCount = 512;
  const revisions = new WeakMap();
  const caches = new WeakMap();
  const stockIndices = new WeakMap();
  const empty = Object.freeze([]);
  const isDrawer = m => m?.k === drawerItem;
  const stored = m => m.ins[0];

  function canStore(stack) {
    return typeof stack?.k === 'string' && !!CONTENT.item(stack.k) &&
      !GTTransactions.isInstance(stack) && CORE.maxStack(stack.k) > 1;
  }

  function capacity(m, stack) {
    return (m.drawerOneStack ? 1 : stackCount) * CORE.maxStack(stack.k);
  }

  function acceptsStack(current, stack) {
    return canStore(stack) &&
      (!current || CONTENT.canonicalKey(current.k) === CONTENT.canonicalKey(stack.k));
  }

  function accepts(m, stack) {
    return acceptsStack(stored(m), stack);
  }

  function available(m, stack) {
    return accepts(m, stack) ? Math.max(0, capacity(m, stack) - ITEM_TRANSFER.count(stored(m))) : 0;
  }

  function setStack(S, m, stack) {
    const priorKey = stored(m)?.k;
    m.ins[0] = stack;
    if (m.location.kind === 'warehouse') {
      const uids = order(S);
      revisions.set(uids, {});
      if (priorKey !== stack?.k) stockIndices.delete(uids);
    }
  }

  function configure(m, setting, enabled) {
    if (!isDrawer(m) || !ENTITIES.isGrid(m) || typeof enabled !== 'boolean') return 'TARGET';
    if (setting === 'oneStack') {
      const stack = stored(m);
      if (enabled && stack && stack.n > CORE.maxStack(stack.k)) return 'CONTENTS';
      m.drawerOneStack = enabled;
    } else if (setting === 'overflow') {
      m.voidOverflow = enabled;
    } else return 'TARGET';
    return null;
  }

  function order(S) {
    return S.warehouseDrawers?.uids || empty;
  }

  function changeOrder(S, uids) {
    S.warehouseDrawers = { uids };
  }

  function list(S) {
    const uids = order(S);
    if (!uids.length) return empty;
    const cached = caches.get(S);
    if (cached?.uids === uids) return cached.drawers;
    const entities = new Map((S.fx?.machines || empty).filter(isDrawer).map(m => [m.uid, m]));
    const drawers = uids.map(uid => entities.get(uid));
    caches.set(S, { uids, drawers });
    return drawers;
  }

  function deploy(S) {
    const hand = ITEM_TRANSFER.endpoint(S, { type: 'cursor' });
    let source = hand;
    let item = hand.get();
    if (!item) {
      for (const slots of ENTITIES.storage(S)) {
        const index = slots.findIndex(stack => stack?.k === drawerItem && !GTTransactions.isInstance(stack));
        if (index < 0) continue;
        item = slots[index];
        source = { set: value => { slots[index] = value; } };
        break;
      }
    }
    const result = deployFrom(S, source, item);
    if (result.ok && source === hand && ITEM_TRANSFER.count(item) === 1) S.itemCursor = null;
    return result;
  }

  function deployFrom(S, source, item = source?.get()) {
    if (!item || item.k !== drawerItem) return { ok: false, code: 'ITEM' };
    const count = ITEM_TRANSFER.count(item);
    if (!Number.isSafeInteger(count) || count < 1 || item.entityUid && count !== 1) {
      return { ok: false, code: 'ITEM' };
    }
    const placed = ENTITIES.activate(S, item, { kind: 'warehouse' });
    if (!placed.ok) return placed;
    const m = placed.machine;
    m.drawerOneStack = false;
    m.voidOverflow = false;
    source.set(count === 1 ? null : { k: drawerItem, n: count-1 });
    changeOrder(S, order(S).concat(m.uid));
    return placed;
  }

  function remove(S, uid, options) {
    const uids = order(S);
    if (!uids.includes(uid)) return { ok: false, code: 'TARGET' };
    const result = ENTITIES.pack(S, uid, options);
    if (result.ok) changeOrder(S, uids.filter(value => value !== uid));
    return result;
  }

  function reference(m) {
    return { type: 'warehouseDrawer', uid: m.uid };
  }

  function matching(S, stack) {
    const uids = order(S);
    if (!uids.length || !canStore(stack)) return empty;
    let index = stockIndices.get(uids);
    if (!index) {
      index = new Map();
      for (const drawer of list(S)) {
        const key = stored(drawer)?.k;
        if (!key) continue;
        const canonical = CONTENT.canonicalKey(key);
        if (!index.has(canonical)) index.set(canonical, []);
        index.get(canonical).push(drawer);
      }
      stockIndices.set(uids, index);
    }
    return index.get(CONTENT.canonicalKey(stack.k)) || empty;
  }

  function targets(S, stack) {
    return matching(S, stack).filter(m => available(m, stack)).map(reference);
  }

  function collectionPlan(S) {
    if (!order(S).length) return null;
    const contents = new Map();
    return {
      deposit(stack, amount) {
        let left = amount;
        for (const drawer of matching(S, stack)) {
          const current = contents.get(drawer) || stored(drawer);
          const put = Math.min(left, Math.max(0, capacity(drawer, stack) - current.n));
          if (!put) continue;
          contents.set(drawer, { k: current.k, n: current.n + put });
          left -= put;
          if (!left) break;
        }
        return amount - left;
      },
      commit() {
        for (const [drawer, stack] of contents) setStack(S, drawer, stack);
      }
    };
  }

  function organize(S, sources) {
    const destinations = new Map();
    for (const m of list(S)) {
      const stack = stored(m);
      if (!stack || !available(m, stack)) continue;
      const key = CONTENT.canonicalKey(stack.k);
      if (!destinations.has(key)) destinations.set(key, { drawers: [], index: 0 });
      destinations.get(key).drawers.push(m);
    }
    const totals = new Map();
    if (!destinations.size) return totals;
    for (const { stack, ref } of sources) {
      if (!canStore(stack)) continue;
      const key = CONTENT.canonicalKey(stack.k);
      const row = destinations.get(key);
      if (!row) continue;
      let left = ITEM_TRANSFER.count(stack);
      while (left > 0 && row.index < row.drawers.length) {
        const m = row.drawers[row.index];
        const result = ITEM_TRANSFER.move(S, ref, reference(m), { swap: false, n: left });
        if (!result.ok || !available(m, stack)) row.index++;
        if (result.ok) {
          left -= result.moved;
          totals.set(key, (totals.get(key) || 0) + result.moved);
        }
      }
    }
    return totals;
  }

  function contentsKey(machine) {
    return isDrawer(machine) ? stored(machine)?.k || null : null;
  }

  function packedContentsKey(S, stack) {
    return stack?.k === drawerItem && stack.entityUid ? contentsKey(ENTITIES.get(S, stack.entityUid)) : null;
  }

  ITEM_TRANSFER.register('warehouseDrawer', (S, ref) => {
    const m = ENTITIES.get(S, ref.uid);
    if (!isDrawer(m) || !['grid','warehouse'].includes(m.location?.kind)) return null;
    return {
      get: () => stored(m),
      set: stack => setStack(S, m, stack),
      accepts: stack => accepts(m, stack),
      canRestore: stack => accepts(m, stack),
      cap: stack => capacity(m, stack),
      leftPickupToBag: true,
      rightPickup: () => 1
    };
  });

  function planInput(snapshot, stack, amount) {
    const current = snapshot.stack;
    if (!acceptsStack(current, stack)) return { moved: 0, stack: current };
    const count = ITEM_TRANSFER.count(current);
    const kept = Math.min(amount, Math.max(0, capacity(snapshot.rules, stack) - count));
    return {
      moved: snapshot.rules.voidOverflow ? amount : kept,
      stack: kept ? { k: CONTENT.canonicalKey(stack.k), n: count + kept } : current
    };
  }

  TRANSPORT_PORTS.register({
    supports: c => isDrawer(c.index[c.cell]) ? c.kind === 'item' : undefined,
    resolve(c) {
      const m = c.index[c.cell];
      if (!isDrawer(m)) return undefined;
      if (c.kind !== 'item' || !TRANSPORT_PORTS.coverAllows(m,c.side,c.kind,c.direction)) return null;
      if (c.direction === 'import' && c.payload && !accepts(m, c.payload)) return null;
      const handler = TRANSPORT_PORTS.itemHandler(m.ins, CORE.slotBox(m.ins), m);
      return TRANSPORT_PORTS.withItemSlotPlan(handler, 0, () => ({
        drawerOneStack: !!m.drawerOneStack,
        voidOverflow: !!m.voidOverflow
      }), planInput);
    }
  });

  ENGINE.registerBehavior('bulk_drawer', {
    gridTick: false,
    retainsContents: true,
    hasPackedSettings: m => !!m.drawerOneStack,
    ensure(m) {
      if (!m.ins.length) m.ins.push(null);
    }
  });
  const slots = { in: 1, out: 0, fluid: 0 };
  const name = GD.items[drawerItem];
  GD.extraMachineDefinitions.push({
    key: drawerItem, cat: 'bulk_drawer', cn: name, entityName: name, tag: '储物',
    behavior: 'bulk_drawer', recipeMap: 'none:storage', tier: 0, volt: 0, slots,
    storage: true, preserveItemSlots: true, fluidInputTanks: [], fluidOutputTanks: [],
    energyCapacity: 0, startEnergy: 0, amperage: 0, autoItems: false, autoFluids: false,
    noFaceSettings: true, supportsCovers: false, runSwitch: false, controlCircuit: false, windowWidth: 380
  });
  GD.machines.cats.push({ id:'bulk_drawer', cn:name, slots, tiers:[{t:0,k:drawerItem,name}] });
  DEFS.rebuild();

  function migrate(S) {
    const old = S.warehouseDrawers;
    if (!old || old.uids) return;
    if (!Array.isArray(old.drawers) || !Number.isSafeInteger(old.sequence)) throw Error('抽屉存档格式无效');
    const ids = new Map();
    const uids = old.drawers.map(drawer => {
      if (!drawer || !Number.isSafeInteger(drawer.id) || drawer.id < 1 || drawer.id > old.sequence ||
          ids.has(drawer.id) || !/^StorageDrawers:fullDrawers1@[0-5]$/.test(drawer.key)) throw Error('抽屉记录无效');
      const stack = drawer.stack;
      const m = ENTITIES.create(S, drawerItem, { kind:'warehouse' }, {
        ins: [stack && CONTENT.item(stack.k) ? stack : null]
      });
      ids.set(drawer.id, m.uid);
      return m.uid;
    });
    const origin = S.itemCursor?.origin;
    if (origin?.type === 'warehouseDrawer') {
      const uid = ids.get(origin.uid);
      if (uid) S.itemCursor.origin = { type:'warehouseDrawer', uid };
    }
    S.warehouseDrawers = { uids };
  }

  function validate(S) {
    const data = S.warehouseDrawers;
    if (data && !Array.isArray(data.uids)) throw Error('抽屉存档格式无效');
    const uids = order(S), listed = new Set(uids);
    const warehouse = new Set();
    for (const m of S.fx?.machines || empty) {
      if (!isDrawer(m)) continue;
      const location = m.location?.kind;
      if (!['grid','packed','warehouse'].includes(location) || !Array.isArray(m.ins) || m.ins.length !== 1) {
        throw Error('抽屉位置或库存无效');
      }
      if ([m.drawerOneStack,m.voidOverflow].some(value=>value!=null && typeof value!=='boolean')) {
        throw Error('抽屉设置无效');
      }
      if (location === 'warehouse') {
        warehouse.add(m.uid);
        if (m.drawerOneStack || m.voidOverflow) throw Error('仓库抽屉设置无效');
      }
      const stack = stored(m);
      if (stack && (!canStore(stack) || !Number.isSafeInteger(stack.n) || stack.n < 1 || stack.n > capacity(m, stack))) {
        throw Error('抽屉物品数量无效');
      }
    }
    if (listed.size !== uids.length || warehouse.size !== listed.size || uids.some(uid => !warehouse.has(uid))) {
      throw Error('仓库抽屉记录无效');
    }
  }

  STATE_SCHEMA.register('warehouse-drawers', ['warehouseDrawers']);
  SAVE_MIGRATIONS.register('warehouse-drawers', { steps:[migrate], validate });
  root.WAREHOUSE_DRAWERS = { drawerItem, stackCount, isDrawer, stored, canStore, capacity, configure, deploy, deployFrom, remove, list, organize,
    revision: S => revisions.get(order(S)) || order(S), reference, targets, available, collectionPlan, contentsKey, packedContentsKey };
})(typeof window !== 'undefined' ? window : globalThis);
