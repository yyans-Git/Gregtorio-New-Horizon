(function(root) {
  'use strict';

  function* steps({ CROP_GROWTH: growth, CROP_SEEDS: seeds, CONTENT, CONTENT_SCOPE, GD, DEFS, SEARCH_TEXT }, includeSearch = true) {
    const { crops, soils, bottomFits, substrate, choices } = growth;
    const { mutations, pools, equipment, devices } = GD.cropsNH;
    const voltage = devices.voltage;
    const allowed = key => CONTENT_SCOPE.allowed(key);
    const keys = raw => [...new Set(raw.map(key=>CONTENT.canonicalKey(key)))].filter(allowed);
    const soilKeys = raw => keys(raw.map(substrate));
    const bottomKeys = groups => soilKeys((groups?.[0] || []).filter(key=>bottomFits(groups,key)));
    const isFieldCrop = id => !crops[id].bedTier;
    const catalog = Object.create(null);
    for (const [id,crop] of Object.entries(crops)) {
      const seed = seeds.encode({species:id,growth:1,gain:1,resistance:1,scanned:true});
      const name = crop.name + '种子袋';
      const day = (crop.minLight || 0)<=15&&(crop.maxLight ?? 15)>=15;
      const night = (crop.minLight || 0)<=7&&(crop.maxLight ?? 15)>=7;
      const lights = day&&night?'':day?'白天':night?'夜间':'当前昼夜均不满足';
      const material = rows=>rows.filter(([key])=>allowed(key)).map(([key,count,chance])=>[CONTENT.canonicalKey(key),count,chance ?? 10000]);
      catalog[id]={name:crop.name,seed,search:includeSearch?SEARCH_TEXT.index(name,null,seed):undefined,alternates:keys(crop.alternates || (crop.alternate?[crop.alternate]:[])),
        soil:soilKeys(soils[crop.soil]),bottom:bottomKeys(crop.bottom),ready:Math.round((crop.crossing ?? .8)*100),lights,
        drops:material(crop.drops),catalysts:material(crop.catalysts || []),bed:crop.bedTier?voltage[crop.bedTier]:null};
      yield;
    }
    const poolsFor = new Map();
    for (const pool of pools) for (const id of pool) {
      if (!poolsFor.has(id)) poolsFor.set(id,[]);
      poolsFor.get(id).push(pool);
    }
    const chanceRows = [];
    const fieldIndex = Object.fromEntries(Object.keys(catalog).map(id=>[id,[[],[]]]));
    const pages = new Map();
    function route(parents, bottom) {
      const chosen = choices(new Set(parents),false).filter(row=>bottomFits(row.bottom,bottom));
      const common = chosen.length?[]:(poolsFor.get(parents[0]) || []).filter(pool=>parents.every(id=>pool.includes(id)));
      if (!chosen.length&&!common.length) return null;
      const cross = new Map(), totals = new Map();
      function add(to,id,probability) {
        if (isFieldCrop(id)&&catalog[id].soil.length) to.set(id,(to.get(id)||0)+probability);
      }
      // Field tick: one third reach the split. Half spread a parent; half attempt a cross.
      for (const row of chosen) add(cross,row.to,1/6/chosen.length);
      for (const pool of common) for (const id of pool) add(cross,id,1/6/common.length/pool.length);
      if (!cross.size) return null;
      for (const [id,p] of cross) totals.set(id,p);
      for (const id of parents) add(totals,id,1/6/parents.length);
      const results = [...totals].sort(([a,pa],[b,pb])=>pb-pa || catalog[a].name.localeCompare(catalog[b].name,'zh-CN'));
      return { parents, results, cross, common };
    }
    function pageOf(row) {
      const signature = JSON.stringify([row.parents.slice().sort(),row.results]);
      if (!pages.has(signature)) {
        pages.set(signature,chanceRows.length);
        chanceRows.push([row.parents,row.results]);
      }
      return pages.get(signature);
    }
    function include(rows,page) { if (!rows.includes(page)) rows.push(page); }
    for (const mutation of mutations) {
      yield;
      if (mutation.machineOnly || !mutation.parents.every(isFieldCrop)) continue;
      for (const bottom of mutation.bottom?.length?bottomKeys(mutation.bottom):[null]) {
        const row = route(mutation.parents,bottom);
        if (!row?.cross.has(mutation.to)) continue;
        const page = pageOf(row);
        include(fieldIndex[mutation.to][0],page);
        for (const id of row.parents) include(fieldIndex[id][1],page);
      }
    }
    // Each pool supplies a usable example in either direction. The computed outcomes include every shared pool.
    for (const [species,index] of Object.entries(fieldIndex)) {
      yield;
      if (!isFieldCrop(species)) continue;
      const related = [...(poolsFor.get(species) || [])].sort((a,b)=>a.length-b.length);
      for (const pool of related) {
        const partners = pool.filter(id=>id!==species&&isFieldCrop(id)&&catalog[id].soil.length);
        if (species==='wheat'&&pool.length===7&&partners.includes('flax')) {
          partners.splice(partners.indexOf('flax'),1);
          partners.unshift('flax');
        }
        const usage = partners.map(id=>route([species,id],null)).find(row=>row?.common.includes(pool));
        if (usage) include(index[1],pageOf(usage));
        if (!catalog[species].soil.length) continue;
        let recipe = null;
        for (let i=0;i<partners.length&&!recipe;i++) for (let j=i+1;j<partners.length&&!recipe;j++) {
          const trial = route([partners[i],partners[j]],null);
          if (trial?.common.includes(pool)&&trial.cross.has(species)) recipe = trial;
        }
        if (recipe) include(index[0],pageOf(recipe));
      }
    }
    const machines = mutations.flatMap(row=>{
      const crop = crops[row.to];
      const catalysts = (row.catalysts || []).map(([tag,amount])=>[
        keys(tag==='Bricks'?['minecraft:brick_block@0']:(CONTENT.data.ore[tag.slice(4)] || []).map(i=>CONTENT.data.items[i].k)),Number(amount),
      ]);
      const bottom = bottomKeys(row.bottom);
      if (catalysts.some(([options])=>!options.length) || (row.bottom?.length&&!bottom.length)) return [];
      const tier = crop.machineTier || 1;
      const minimum = equipment.genTiers.find(current=>current>=tier&&row.parents.length+catalysts.length<=(current<3?3:6));
      if (minimum==null) return [];
      return [{parents:row.parents,to:row.to,catalysts,bottom,minimum:voltage[minimum],fluid:144*crop.tier+216,
        time:Math.floor(400*1.3**(tier-1))/20,eut:DEFS.voltOf(tier)*15/16,chance:Math.min(100,30+10*minimum)}];
    });
    return {catalog,chanceRows,fieldIndex,machines,fluid:devices.enrich,bag:seeds.key};
  }

  function build(source) {
    const iterator = steps(source);
    let next = iterator.next();
    while (!next.done) next = iterator.next();
    return next.value;
  }

  root.CROP_JEI_DATA = {steps,build};
})(globalThis);
