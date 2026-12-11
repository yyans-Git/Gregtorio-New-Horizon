(function (root) {
  'use strict';

  const { layouts, items, icons } = GT29_MULTIBLOCK_DATA;
  const prefix = 'gregtech:gt.blockmachines@';
  const profiles = new Map();
  const offsets = [[0,-1],[1,0],[0,1],[-1,0]];
  const ordinaryHatches=new Set(['energy','steam','itemIn','itemOut','fluidIn','fluidOut']);
  const materialTools = new Set(['maintenance', 'muffler']);
  const forks = {
    [prefix + '15552']: [prefix + '792', 'gt.recipe.press', 'industrialformingpress29'],
    [prefix + '15551']: [prefix + '850', 'gt.recipe.chemicalbath', 'industrialchemicalbath29'],
  };
  let readingLegacyStructure = false;

  for (const [key, name] of Object.entries(items)) {
    const at = key.lastIndexOf('@'), id = key.slice(0, at);
    CONTENT.registerItem({ k: key, base: key, id, meta: +key.slice(at + 1), name, maxStack: 64 });
    GD.items[key] = name;
    if (!GD.catalog.includes(key)) GD.catalog.push(key);
  }
  for (const key of Object.keys(items)) {
    for (const group of ['faceIcons', 'gridFaceIcons', 'iconOverrides']) (GD[group] ||= {})[key] = icons[key];
  }

  function defaultLayout(variants, v) {
    return variants[variants.length === 2 && v.maceratorSize === 2 ? 1 : 0];
  }

  function variantFor(m, override) {
    return { ...m.buildPlan, ...m.structure?.variant, ...override, ...m.structureSize };
  }

  function material(key, variant, oldParts) {
    if (Array.isArray(key)) return key[Number(!!(variant.pressure || variant.cokeTier))];
    switch (key) {
      case '$shell': return oldParts[0].k;
      case '$machineShell': return 'gregtech:gt.blockcasings@' + (variant.machine | 0);
      case '$pipeShell': return 'gregtech:gt.blockcasings2@' + (12 + (variant.pipe | 0));
      case '$coil': return 'gregtech:gt.blockcasings5@' + (variant.coil | 0);
      case '$glass': return 'minecraft:glass@0';
      case '$itemPipeShell': return 'gregtech:gt.blockcasings11@' + (variant.itemPipe | 0);
      case '$solenoid': return 'gregtech:gt.blockcasings.cyclotron_coils@' + (variant.solenoid | 0);
      case '$water': return 'mcb:water';
      case '$lava': return 'mcb:lava';
      default: return key;
    }
  }

  function portTypes(config, defaults) {
    const oldTypes = new Map();
    for (const part of defaults) {
      const spec = MULTIBLOCKS.spec(part.k);
      if (spec) oldTypes.set(spec.type, (oldTypes.get(spec.type) || 0) + part.n);
    }
    const controller = config.rows.findIndex(row => row.includes('~'));
    config.shape = { w: config.rows[0].length, h: config.rows.length, cx: config.rows[controller].indexOf('~'), cy: controller };
    config.faces = new Map();
    const all = [];
    for (let y = 0; y < config.shape.h; y++) {
      for (let x = 0; x < config.shape.w; x++) {
        const symbol = config.rows[y][x];
        if (!config.materials[symbol]) continue;
        const [material, , roles] = config.materials[symbol];
        for (const [dir, [dx, dy]] of offsets.entries()) {
          const neighbor = config.rows[y + dy]?.[x + dx];
          if (neighbor && neighbor !== ' ') continue;
          const id = x + ',' + y + ',' + dir;
          const use = roles.filter(type => !materialTools.has(type));
          all.push({ id, x, y, dir, material, use });
          if (use.length) config.faces.set(id, use);
        }
      }
    }
    // Rear-facing hatches enter the front view at an exposed edge on the same side
    // of the structure where possible. The dedicated turbine rotor slots stay separate.
    const claimed = new Set();
    config.defaultPorts = new Map();
    const reserved = [...oldTypes].sort((a,b) => {
      const priority = type => type === 'dynamo' || type === 'turbineRotor' ? 0 : 1;
      return priority(a[0])-priority(b[0]);
    });
    for (const [type, need] of reserved) {
      const fallback = all.filter(f => !claimed.has(f.id) && (f.use.includes(type) ||
        !f.use.includes('turbineRotor') && !['$water','$lava','$glass'].includes(f.material)));
      fallback.sort((a,b) => Number(b.use.includes(type))-Number(a.use.includes(type)) ||
        (type === 'dynamo' ? b.x-a.x || b.dir-a.dir : 0));
      const faces = fallback.slice(0,need);
      if (faces.length !== need) throw Error('Insufficient faces on GT 2.9 structure: ' + config.source);
      config.defaultPorts.set(type, new Set(faces.map(face => face.id)));
      for (const face of faces) {
        claimed.add(face.id);
        if (type === 'turbineRotor') face.use = [type];
        else if (!face.use.includes(type)) face.use.push(type);
        config.faces.set(face.id, face.use);
      }
    }
  }

  function projectRearHatches(layout) {
    const front=new Set(),perimeter=[];
    layout.rows.forEach((row,y)=>[...row].forEach((symbol,x)=>{
      const material=layout.materials[symbol];
      if (!material) return;
      const textureKeys=Array.isArray(material[0])?material[0]:[material[0]];
      offsets.forEach(([dx,dy],side)=>{
        const next=layout.rows[y+dy]?.[x+dx];
        if(next&&next!==' ')return;
        material[2].forEach(role=>front.add(role));
        if(!textureKeys.some(key=>/\$water|\$lava|\$glass|mcb:|:glass|:BW_GlasBlocks|\.blockframes/.test(key)))
          perimeter.push(x+','+y+','+side);
      });
    }));
    const supported=new Set([...layout.faces.values()].flat());
    const source=new Set(Object.values(layout.materials).flatMap(material=>material[2]));
    const concealed=[...source].filter(role=>ordinaryHatches.has(role)&&supported.has(role)&&!front.has(role));
    if(!concealed.length)return;
    for(const id of perimeter){
      const roles=layout.faces.get(id)||[];
      if(roles.every(role=>ordinaryHatches.has(role)))layout.faces.set(id,[...new Set([...roles,...concealed])]);
    }
  }
  function retireInteriorFaces(layout) {
    const retired = new Map();
    for (const [id, roles] of layout.faces) {
      const [x,y,side] = id.split(',').map(Number), [dx,dy] = offsets[side];
      if (layout.rows[y+dy]?.[x+dx] !== ' ') continue;
      retired.set(id, roles);
      layout.faces.delete(id);
      for (const preferred of layout.defaultPorts.values()) preferred.delete(id);
    }
    return retired;
  }

  function profileFor(key, variants, old, filterPort) {
    const out = { ...old, key, native29: true, renderWithItemIcons: true };
    function layoutFor(m, v) {
      if (variants.length === 1) return variants[0];
      const size = m.structureSize?.maceratorSize ?? v?.maceratorSize ??
        m.structure?.variant?.maceratorSize ?? m.buildPlan?.maceratorSize;
      return variants[size === 2 ? 1 : 0];
    }
    if (key in forks) {
      const [parent, map, id] = forks[key];
      const extra = { ...DEFS.of(parent), key, cn: items[key], recipeMap: map, structureProfile: id };
      const stored = GD.extraMachineDefinitions.find(d => d.key === key);
      if (stored) Object.assign(stored,extra);
      else GD.extraMachineDefinitions.push(extra);
      DEFS.register(extra);
      out.id = id;
      out.name = items[key];
      out.modes = null;
    }
    const extraSteamInput = key === prefix + '31078';
    const steam = [31041,31078,31084].some(id => key === prefix + id);
    function ports(raw) {
      const ports = raw.parts.filter(p => MULTIBLOCKS.spec(p.k) && (!filterPort || filterPort(MULTIBLOCKS.spec(p.k))));
      if (extraSteamInput) ports.push({ k: prefix + '51', n: 1 });
      return ports;
    }
    // The projection retains its optional input socket. Quick assembly does
    // not buy it, and the existing casing ledger keeps the same counts.
    if (key === prefix + '792') out.modes = null;
    if (key === prefix + '850') out.modes = old.modes?.filter(m => m.map !== 'gt.recipe.chemicalbath');
    if (variants.length === 2) out.dimensions = [{ key:'maceratorSize', label:'结构级别', min:1, max:2, initial:1 }];
    const sample = old.build({});
    const retiredFaces = new Map();
    for (const config of variants) {
      portTypes(config, ports(sample));
      projectRearHatches(config);
      if (key === prefix + '998') retiredFaces.set(config, retireInteriorFaces(config));
    }
    if (key in forks) MULTIBLOCKS.registerShape(out.id, variants[0].shape);
    out.visualPattern = m => layoutFor(m).rows;
    out.shape = (m, v) => layoutFor(m,v).shape;
    // Installed hatches in old chemical plants keep their original face until removed.
    const retiredFace = (m,id) => retiredFaces.get(layoutFor(m))?.get(id);
    const oldPort = (m,id) => retiredFace(m,id) && MULTIBLOCKS.at(m,id);
    out.portFace = (x,y,dir,m) => {
      const id = x + ',' + y + ',' + dir;
      return layoutFor(m).faces.has(id) || !!oldPort(m,id);
    };
    out.allowedFace = (m,f,s) => {
      if (steam && (s.type === 'itemIn' || s.type === 'itemOut') && !s.steamComponent) return false;
      if (out.portRequirements?.[s.type]?.max === 0) return false;
      return !!layoutFor(m).faces.get(f.id)?.includes(s.type) ||
        oldPort(m,f.id)?.k === (s.k || s.key) && retiredFace(m,f.id)?.includes(s.type) === true;
    };
    out.portChoices = (m,k,faces) => {
      const preferred = layoutFor(m).defaultPorts.get(MULTIBLOCKS.spec(k).type);
      if (!preferred) return faces;
      return faces.slice().sort((a,b) => Number(preferred.has(b.id))-Number(preferred.has(a.id)));
    };
    if (old.catalog) out.limits = (m,list,plan,issues) => !old.catalog.limits || old.catalog.limits(m,list,plan,issues);
    if (key === prefix + '31073') out.limits = null;
    if (key === prefix + '31073') out.faceHint = (m,f) => out.allowedFace(m,f,{type:'turbineRotor'}) ? '转子仓' : null;
    out.materialKey = (m,c) => {
      const v = variantFor(m), config = defaultLayout(variants,v);
      const symbol = config.rows[c.dy]?.[c.dx], rule = config.materials[symbol];
      return rule ? material(rule[0],v,rule[0] === '$shell' ? old.build(v).parts : []) : null;
    };
    out.casingKeys = (m) => {
      const v = variantFor(m), config = defaultLayout(variants,v), raw = old.build(v);
      return [...new Set(Object.values(config.materials).filter(rule => rule[2].length).map(rule => material(rule[0],v,raw.parts)))];
    };
    out.build = v => {
      const config = defaultLayout(variants,v), raw = old.build(v), hatches = ports(raw);
      const shell = Object.entries(config.materials).sort((a,b) => Number(b[1][2].length>0) - Number(a[1][2].length>0) || b[1][1]-a[1][1]);
      const fixed = new Map();
      const reductions = hatches.map(p => [MULTIBLOCKS.spec(p.k).type,p.n]);
      for (const p of raw.parts) {
        if (p.k === prefix + '90') reductions.push(['maintenance',p.n]);
        if (p.k === prefix + '91') reductions.push(['muffler',p.n]);
      }
      for (const [, [k, count, roles]] of shell) {
        const key = material(k,v,raw.parts);
        if (key.startsWith('mcb:')) continue;
        let number = count;
        for (const row of reductions) {
          if (!roles.includes(row[0])) continue;
          const used = Math.min(number,row[1]);
          number -= used; row[1] -= used;
        }
        fixed.set(key,(fixed.get(key) || 0) + number);
      }
      if (reductions.some(row => row[1] > 0)) {
        const casing = fixed.keys().next().value;
        fixed.set(casing, fixed.get(casing) - reductions.reduce((total,row) => total + row[1],0));
      }
      const auxiliary = raw.parts.filter(p => p.k === prefix + '90' || p.k === prefix + '91');
      const installedByPreset = extraSteamInput ? hatches.filter(p => MULTIBLOCKS.spec(p.k).type !== 'fluidIn') : hatches;
      return { ...raw, parts: [...fixed].filter(row => row[1]).map(([k,n]) => ({k,n})).concat(installedByPreset,auxiliary) };
    };
    const groupParts = (field, i, m, matches) => out.build({ ...variantFor(m || {}), [field]:i }).parts.filter(part => matches(part.k));
    const groups = [];
    for (const group of old.upgrades || []) {
      if (group.field === 'casing' && key === prefix + '797') continue;
      let matches;
      if (group.field === 'coil') matches = k => k.startsWith('gregtech:gt.blockcasings5@');
      if (group.field === 'pressure') matches = k => !MULTIBLOCKS.spec(k);
      if (!matches) {
        const known = new Set(STRUCTURE_UPGRADES.keys(group));
        matches = k => known.has(k);
      }
      const parts = (i,m) => groupParts(group.field,i,m,matches);
      if (parts(0).length) groups.push({ ...group, parts });
    }
    if ([1159,791,849,862,14002].some(id => key === prefix + id) && !groups.some(g => g.field === 'coil')) {
      const [,count] = Object.values(variants[0].materials).find(row => row[0] === '$coil');
      groups.push(STRUCTURE_UPGRADES.coil(count));
    }
    if (key === prefix + '791' && !groups.some(g => g.field === 'cokeTier')) {
      const family = variants[0].materials.E[0];
      groups.push({ field:'cokeTier',label:'焦炉机械方块',options:family.map(k => GD.items[k]),
        parts:i=>[{k:family[i],n:variants[0].materials.E[1]}] });
    }
    if (key === prefix + '849') groups.push({field:'solenoid', label:'螺线管线圈',
      options: Array.from({length:11},(_,i) => GD.items['gregtech:gt.blockcasings.cyclotron_coils@'+i]),
      parts:i=>[{k:'gregtech:gt.blockcasings.cyclotron_coils@'+i,n:6}]});
    if (key === prefix + '811') groups.push({field:'itemPipe', label:'物品管道方块',
      options: Array.from({length:8},(_,i) => GD.items['gregtech:gt.blockcasings11@'+i]),
      parts:i=>[{k:'gregtech:gt.blockcasings11@'+i,n:10}]});
    out.upgrades = groups;
    out.fields = [...new Set([...(old.fields || []).filter(field => !(key === prefix + '797' && field === 'casing')), ...groups.map(g => g.field)])];
    out.upgradableMaterialKeys = [...new Set(groups.flatMap(g => STRUCTURE_UPGRADES.keys(g)))];
    if (key in forks) {
      out.catalog = { ...out.catalog, id: out.id };
      STRUCTURES.register(out);
    }
    return out;
  }

  for (const [key,variants] of Object.entries(layouts)) {
    const old = STRUCTURES.profile({k:forks[key]?.[0] || key});
    if (!old) throw Error('Missing structure for GT 2.9 update: ' + key);
    let filterPort = null;
    if (key === prefix + '792' || key === prefix + '850' || key === prefix + '15552')
      filterPort = s => s.type !== 'fluidOut' && (key !== prefix + '792' || s.type !== 'fluidIn');
    profiles.set(key,profileFor(key,variants,old,filterPort));
  }

  function profile(m) { return readingLegacyStructure && m.gtStructureRevision !== 29 ? null : profiles.get(m.k); }

  function obsolete(m) { return layouts[m.k] && m.gtStructureRevision !== 29 && ENTITIES.isGrid(m); }

  function markPlacement(m) { if (layouts[m.k]) m.gtStructureRevision = 29; }

  function migrate(S, planWarehouse) {
    if (!S.fx?.machines?.some(obsolete)) return;
    readingLegacyStructure = true;
    try {
      BLUEPRINTS.ensure(S);
      const placed = S.fx.machines.filter(obsolete), saved = new Map();
      function savedCells(machine) {
        if (!saved.has(machine)) saved.set(machine,root.FACTORY_LAYOUT?.savedCells(machine));
        return saved.get(machine);
      }
      for (const machine of placed) {
        if (MULTIBLOCKS.live(machine)) MULTIBLOCKS.bind(machine);
        const warehouse = typeof planWarehouse === 'function' ? planWarehouse(S) : null;
        const result = ENTITIES.dismantle(S,machine.uid,{empty:true,savedCells,warehouse});
        if (!result.ok) throw Error('旧结构拆除失败：' + machine.uid + ' / ' + result.code);
      }
    } finally {
      readingLegacyStructure = false;
    }
  }

  root.GT29_STRUCTURES = { profile, migrate, markPlacement, icons };
})(globalThis);
