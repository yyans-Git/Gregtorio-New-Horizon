(function (root) {
  'use strict';

  const B = MULTIBLOCK_CATALOG;
  const map = 'gt.recipe.solarfactory';
  const layers = [
    [
      ['EAAAE', 'AAAAA', 'AAAAA', 'AAAAA', 'EAAAE'],
      ['E   E', ' GGG ', ' G G ', ' GGG ', 'E   E'],
      ['E   E', ' GGG ', ' G G ', ' GGG ', 'E   E'],
      ['E   E', ' GGG ', ' G G ', ' GGG ', 'E   E'],
      ['EA~AE', 'AAAAA', 'AAAAA', 'AAAAA', 'EAAAE']
    ],
    [
      [' F     F ', 'FFF   FFF', ' FFF FFF ', '  FBBBF  ', '  FBBBF  ', ' FFFFFFF ', 'FFF   FFF', ' F     F '],
      ['BBB   BBB', 'BBB   BBB', 'BB     BB', '   BBB   ', '   BBB   ', 'BB     BB', 'BBB   BBB', 'BBB   BBB'],
      ['BF     FB', 'FBGGGGGBF', ' GGGGGGG ', ' GGGGGGG ', ' GGGGGGG ', ' GGGGGGG ', 'FBGGGGGBF', 'BF     FB'],
      ['BF     FB', 'FBGGGGGBF', ' G     G ', ' G     G ', ' G     G ', ' G     G ', 'FBGGGGGBF', 'BF     FB'],
      ['BF     FB', 'FBGGGGGBF', ' G     G ', ' G     G ', ' G     G ', ' G     G ', 'FBGGGGGBF', 'BF     FB'],
      ['BBBB~BBBB', 'BBFFFFFBB', 'BFPPPPPFB', 'BFPPPPPFB', 'BFPPPPPFB', 'BFPPPPPFB', 'BBFFFFFBB', 'BBBBBBBBB']
    ],
    [
      ['   CCC   ', '  CCPCC  ', ' CCPPPCC ', 'CCPPPPPCC', ' CCPPPCC ', '  CCPCC  ', '   CCC   '],
      ['   GGG   ', '  C   C  ', ' G     G ', 'C       C', ' G     G ', '  C   C  ', '   GGG   '],
      ['   CCC   ', '  CCCCC  ', ' CCCCCCC ', 'CCCCHCCCC', ' CCCCCCC ', '  CCCCC  ', '   CCC   '],
      ...Array.from({ length: 4 }, () => ['         ', '  FGGGF  ', '  G   G  ', 'F G H G F', '  G   G  ', '  FGGGF  ', '         ']),
      ['   CCC   ', '  CCCCC  ', ' CCCCCCC ', 'CCCCHCCCC', ' CCCCCCC ', '  CCCCC  ', '   CCC   '],
      ['   G~G   ', '  C   C  ', ' G     G ', 'C       C', ' G     G ', '  C   C  ', '   GGG   '],
      ['   CCC   ', '  CCPCC  ', ' CCPPPCC ', 'CCPPPPPCC', ' CCPPPCC ', '  CCPCC  ', '   CCC   ']
    ]
  ];
  const casings = ['A', 'B', 'C'];
  const glass = 'minecraft:glass@0';
  const precision = tier => 'GoodGenerator:preciseUnitCasing@' + tier;
  const components = {
    A: B.block(4, 1), B: B.block(4, 0), C: B.block(8, 7),
    E: 'gregtech:gt.blockframes@335', F: 'gregtech:gt.blockframes@81',
    G: glass, H: B.block(11, 7)
  };
  const profiles = layers.map((model, index) => {
    const casing = casings[index];
    const counts = {};
    for (const cell of model.flat().join('')) counts[cell] = (counts[cell] || 0) + 1;
    const pattern = model[0].map((row, y) => Array.from(row, (_, x) => {
      const column = model.map(layer => layer[y][x]);
      const part = ['~', casing, 'G', 'P', 'H', 'E', 'F'].find(code => column.includes(code));
      return part === '~' ? 'C' : part === casing ? 's' : part?.toLowerCase() || ' ';
    }).join(''));
    const cy = pattern.findIndex(row => row.includes('C'));
    return { casing, counts, pattern, shape: { w: pattern[0].length, h: pattern.length, cx: pattern[cy].indexOf('C'), cy } };
  });
  const version = m => m.structureSize?.model || m.structure?.variant?.model || 1;
  const modelOf = m => profiles[version(m) - 1];
  const precisionTier = v => v.precision ?? 0;
  const officialTiers = [15, 35, 50];

  const profile = B.basic({
    id: 'solar_factory', name: GD.items[B.key(367)], meta: 367, map, pattern: profiles[0].pattern,
    resize: v => profiles[(v.model || 1) - 1].shape,
    parts(v) {
      const model = profiles[(v.model || 1) - 1];
      return [B.part(components[model.casing], model.counts[model.casing])].concat(
        Object.keys(components).filter(c => !casings.includes(c) && model.counts[c]).map(c => B.part(components[c], model.counts[c])),
        model.counts.P ? [B.part(precision(precisionTier(v)), model.counts.P)] : []
      );
    },
    defaultPorts: [51, 71, 81], maintenance: true, muffler: false,
    limits: (m, ports, plan, issues) => STRUCTURE_CORE.reserve(issues,'外壳位',plan.fixed[0].n,officialTiers[version(m) - 1]),
    definition: { startEnergy: 0, inputIsolationFixed: true, autoFluids: false },
    portRequirements: { fluidIn: 1 },
    capability(m, c) {
      c.definition = { maxParallel: version(m) === 1 ? 1 : Math.pow(2, precisionTier(m.structure.variant) + 3) };
    }
  });
  profile.dimensions = [{ key: 'model', label: '结构', min: 1, max: 3, initial: 1, choices: [[1, '基础'], [2, '进阶'], [3, '终极']] }];
  profile.visualPattern = m => modelOf(m).pattern;
  profile.renderWithItemIcons = true;
  profile.casingKeys = m => [components[modelOf(m).casing]];
  profile.portFace = (x, y, dir, m) => {
    const pattern = modelOf(m).pattern;
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
    return pattern[y][x] === 's' && (pattern[y + dy]?.[x + dx] || ' ') === ' ';
  };
  profile.allowedFace = (m, face, hatch) => !hatch.steamComponent &&
    ['energy', 'itemIn', 'itemOut', 'fluidIn'].includes(hatch.type);
  profile.multiAmpEnergy = true;
  profile.materialKey = (m, cell, part) => part === 's' ? components[modelOf(m).casing]
    : part === 'p' ? precision(precisionTier(m.structure?.variant || m.buildPlan || {}))
      : components[part?.toUpperCase()] || null;

  STRUCTURE_UPGRADES.register('solar_factory', [
    {
      field: 'precision', label: '精密机械方块', options: ['I', 'II', 'III', 'IV'],
      allows: m => version(m) > 1,
      parts(tier, m) {
        const count = m ? modelOf(m).counts.P : Math.max(...profiles.map(p => p.counts.P || 0));
        return count ? [B.part(precision(tier), count)] : [];
      }
    }
  ]);

  const wafers = [32033, 32034, 32035, 32151, 32153, 32722, 32723].map(meta => 'gregtech:gt.metaitem.03@' + meta);
  function requirements(recipe) {
    const meta = recipe.extra?.metadata?.solar_factory_wafer_data;
    if (!meta) return {};
    return {
      tier: meta['SolarFactoryRecipeData.tierRequired'],
      wafer: meta['SolarFactoryRecipeData.minimumWaferTier'],
      count: meta['SolarFactoryRecipeData.minimumWaferCount']
    };
  }

  CONTENT.registerRecipeAdapter(map, recipe => {
    const { wafer, count } = requirements(recipe);
    if (!wafer || !count) return;
    const allowed = wafers.slice(wafer - 1);
    recipe.in.push({ k: allowed[0], n: count, alternatives: allowed });
  });

  profile.checkRecipe = (m, recipe) => {
    const { tier } = requirements(recipe);
    if (tier && version(m) < tier) return { ok: false, code: 'CAPABILITY', text: '太阳能板制造厂需要 ' + tier + ' 级结构' };
  };
  profile.prepareRecipe = (m, recipe, context) => {
    const { wafer, count } = requirements(recipe);
    if (!wafer || !count || version(m) === 1) return recipe;
    const ingredient = recipe.in[recipe.in.length - 1];
    const valid = wafers.slice(wafer - 1);
    const stacks = context.group?.items || m.ins;
    const selected = stacks.find(stack => stack && !stack.entityUid && stack.n >= ingredient.n && valid.includes(CONTENT.baseKey(stack.k)));
    if (!selected) return { ok: false, code: 'ITEM_INPUT', text: '缺少合格晶圆' };
    const multiplier = Math.min(2, 1 +
      (version(m) === 3 ? 0.5 : 0.25) * valid.indexOf(CONTENT.baseKey(selected.k)));
    return Object.assign({}, recipe, {
      in: recipe.in.slice(0, -1).concat({ k: selected.k, n: ingredient.n }),
      out: recipe.out.map(p => Object.assign({}, p, { n: Math.floor(p.n * multiplier) }))
    });
  };

  if (root.JEI) JEI.registerParameter((recipe, add) => {
    if (recipe.map !== map) return;
    const { tier } = requirements(recipe);
    if (tier) add('结构等级', String(tier));
  });
})(typeof window !== 'undefined' ? window : globalThis);
