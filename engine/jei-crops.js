(function(root) {
  'use strict';

  const plantId = 'crop:plant';
  const crossId = 'crop:cross';
  const breederId = 'crop:breeder';
  const categories = {
    [plantId]: {name:'种植',key:'minecraft:wheat_seeds@0'},
    [crossId]: {name:'杂交',key:'cropsnh:cropSticks@0'},
    [breederId]: {name:'作物培育机',key:'gregtech:gt.blockmachines@28028'},
  };
  const percent = new Intl.NumberFormat('zh-CN',{style:'percent',maximumFractionDigits:2});
  const number = new Intl.NumberFormat('zh-CN');
  const plants = new Map();
  const harvests = new Map();
  let prepared;
  let data;

  function add(index,key,value) {
    if (!index.has(key)) index.set(key,new Set());
    index.get(key).add(value);
  }

  for (const [id,crop] of Object.entries(root.CROP_GROWTH.crops)) {
    for (const key of crop.alternates || (crop.alternate?[crop.alternate]:[])) {
      add(plants,root.CONTENT.canonicalKey(key),id);
    }
    for (const [key] of crop.drops) add(harvests,root.CONTENT.canonicalKey(key),id);
  }

  function seedKeys() {
    return Object.keys(root.CROP_GROWTH.crops).map(species=>root.CROP_SEEDS.encode({species,growth:1,gain:1,resistance:1,scanned:true}));
  }

  function prepare() {
    if (prepared) return prepared;
    prepared = (async () => {
      const steps = root.CROP_JEI_DATA.steps(root,false);
      let deadline = performance.now()+5;
      let next = steps.next();
      while (!next.done) {
        if (performance.now()>deadline) {
          await new Promise(resolve=>setTimeout(resolve,0));
          deadline = performance.now()+5;
        }
        next = steps.next();
      }
      const {catalog,chanceRows,fieldIndex,machines,fluid} = next.value;
      const breederInputs = new Map(), breederOutputs = new Map();
      for (const recipe of machines) {
        add(breederOutputs,recipe.to,recipe);
        for (const id of recipe.parents) add(breederInputs,id,recipe);
      }
      data = {catalog,chanceRows,fieldIndex,breederInputs,breederOutputs,fluid};
      return data;
    })().catch(error=>{prepared=undefined;throw error;});
    return prepared;
  }

  async function scenes(query) {
    if (query.target!=='item' || !root.CONTENT_SCOPE.allowed(query.key)) return [];
    const key = query.key;
    const seed = root.CROP_SEEDS.decode(key);
    const inputs = new Set(plants.get(key));
    if (seed) inputs.add(seed.species);
    const products = [...(harvests.get(key)||[])];
    if (!inputs.size&&!products.length) return [];

    const index = await prepare();
    const uses = query.mode==='uses';
    const itemName = root.GD.items[key]||root.CONTENT.item(key)?.name;
    const related = new Set([...inputs,...products.filter(id=>!uses||index.catalog[id].name===itemName)]);
    const crosses = new Set(), breeders = new Set();
    const machines = uses?index.breederInputs:index.breederOutputs;
    for (const id of related) {
      for (const route of index.fieldIndex[id][uses?1:0]) crosses.add(route);
      for (const recipe of machines.get(id)||[]) breeders.add(recipe);
    }
    return [
      {id:plantId,rows:uses?[...inputs]:products},
      {id:crossId,rows:[...crosses].map(i=>index.chanceRows[i])},
      {id:breederId,rows:[...breeders]},
    ].filter(scene=>scene.rows.length);
  }

  function routeHash(value) {
    let hash=2166136261;
    const text=JSON.stringify(value);
    for (let i=0;i<text.length;i++) hash=Math.imul(hash^text.charCodeAt(i),16777619);
    return (hash>>>0).toString(36);
  }

  function pageKey(scene,row) {
    if (scene.id===plantId) return `${scene.id}:${row}`;
    if (scene.id===crossId) return `${scene.id}:${row[0].join('+')}:${routeHash(row[1])}`;
    return `${scene.id}:${row.to}:${routeHash([row.parents,row.catalysts,row.bottom])}`;
  }

  function select(scene,query) {
    const offset = query.recipeId?scene.rows.findIndex(row=>pageKey(scene,row)===query.recipeId):-1;
    query.offset = offset>=0?offset:Math.max(0,Math.min(query.offset,scene.rows.length-1));
    query.recipeId = pageKey(scene,scene.rows[query.offset]);
  }

  function art(id,esc,size) {
    const sprite = root.CROP_GROWTH.crops[id].images?.at(-1);
    return sprite?`<img class="jei-crop-art" src="modicons/cropsnh/${esc(sprite)}"${size?` width="${size}" height="${size}"`:''} alt="">`:'';
  }

  function cropSlot(id,ui,growing=false,amount=null) {
    const crop=data.catalog[id];
    const key=growing?(crop.alternates[0]||crop.seed):crop.seed;
    return ui.slot(key,'item',amount,{art:growing?art(id,ui.esc):'',label:growing?crop.name:null});
  }

  function soils(title,keys,ui) {
    const content=keys.length?`<div class="jei-crop-soils">${keys.map(key=>ui.slot(key,'item')).join('')}</div>`:'<div>无要求</div>';
    return `<section class="jei-crop-soil"><h4>${title}</h4>${content}</section>`;
  }

  function soilRequirements(crop,ui) { return soils('种植土',crop.soil,ui)+soils('底土',crop.bottom,ui); }

  function pager(index,count,parent=false) {
    const unit = parent?'组亲本':'条配方';
    return `<button type="button" data-jei-crop-page="-1" aria-label="上一${unit}"${index===0?' disabled':''}>‹</button>`+
      `<span class="jei-crop-page-position">${index+1} / ${count}</span>`+
      `<button type="button" data-jei-crop-page="1" aria-label="下一${unit}"${index+1===count?' disabled':''}>›</button>`;
  }

  function arrow(direction,position='') {
    return `<span class="jei-crop-arrow ${direction}"${position?` style="${position}"`:''} aria-hidden="true"></span>`;
  }

  function parents(ids,ui) {
    const [left,right,top,lower] = ids.length===2?ids:[ids[1],ids[2],ids[0],ids[3]];
    const middle = top?3:1;
    const position = (col,row)=>`grid-column:${col};grid-row:${row}`;
    const parent = (id,col,row)=>`<div style="${position(col,row)}">${cropSlot(id,ui,true)}</div>`;
    const rack = `<span class="jei-slot jei-crop-rack" role="img" aria-label="杂交架" data-tip="杂交架" style="${position(3,middle)}">`+
      '<span class="gn-bed" aria-hidden="true"><span class="gn-rack-icon" data-double="true"></span></span></span>';
    return `<div class="jei-crop-parents" data-count="${ids.length}">`+
      (top?parent(top,3,1)+arrow('down',position(3,2)):'')+
      parent(left,1,middle)+arrow('right',position(2,middle))+rack+arrow('left',position(4,middle))+parent(right,5,middle)+
      (lower?arrow('up',position(3,4))+parent(lower,3,5):'')+'</div>';
  }

  function cross([ids,outcomes],index,count,ui) {
    const ready = Math.max(...ids.map(id=>data.catalog[id].ready));
    const children = outcomes.map(([id,chance])=>{
      const name = ui.esc(data.catalog[id].name);
      const probability = percent.format(chance);
      return `<button type="button" class="jei-crop-offspring" data-jei-crop-soil="${ui.esc(id)}" aria-expanded="false">`+
        `<span class="jei-slot" aria-hidden="true">${art(id,ui.esc)}</span><span class="jei-crop-offspring-name" title="${name}">${name}</span><span class="jei-crop-chance">${probability}</span></button>`;
    }).join('');
    return '<section aria-label="亲本"><div class="jei-crop-subhead"><strong>亲本</strong>'+
      (count>1?`<div class="jei-crop-parent-pager">${pager(index,count,true)}</div>`:'')+'</div>'+parents(ids,ui)+
      (ready>0?`<p class="jei-crop-ready">亲本生长进度 ≥ ${ready}%</p>`:'')+'</section>'+
      '<div class="jei-crop-subhead jei-crop-offspring-head"><strong>后代</strong><span>点击查看土壤要求</span></div>'+children;
  }

  function flow(inputs,outputs,fluid='') {
    return `<div class="jei-io jei-crop-io"><section class="jei-flow-section"><h4>原料</h4>${inputs}${fluid}</section>`+
      arrow('right')+`<section class="jei-flow-section"><h4>产物</h4>${outputs}</section></div>`;
  }

  function plant(id,ui) {
    const crop=data.catalog[id];
    const input=ui.slot(crop.alternates[0]||crop.seed,'item',1);
    const output=crop.drops.map(([key,count,chance])=>ui.slot(key,'item',count,{chance})).join('');
    const conditions=crop.bed?`<p>工业农场 ${ui.esc(crop.bed)}</p>`:
      soilRequirements(crop,ui)+(crop.lights?`<p>生长时段 ${ui.esc(crop.lights)}</p>`:'');
    return flow(`<div class="jei-crop-flow-slots">${input}</div>`,`<div class="jei-crop-flow-slots">${output}</div>`)+conditions;
  }

  function grid(slots) {
    const empty='<span class="jei-slot empty" aria-hidden="true"></span>';
    return `<div class="jei-slots jei-craft-grid">${slots.join('')}${empty.repeat(Math.max(0,9-slots.length))}</div>`;
  }

  function breeder(recipe,ui) {
    const inputs=recipe.parents.map(id=>cropSlot(id,ui,false,1));
    for (const [options,count] of recipe.catalysts) inputs.push(ui.slot(options[0],'item',count));
    const fluid='<div class="jei-crop-liquid">'+ui.slot(data.fluid,'fluid')+
      `<span>${number.format(recipe.fluid)} mB 起<br>（随三维增加）</span></div>`;
    const params=[['时长',`${recipe.time} s`],['最低电压',recipe.minimum],['功率',`${number.format(recipe.eut)} EU/t`],['成功率',`${recipe.chance}%`]];
    return flow(grid(inputs),grid([cropSlot(recipe.to,ui,false,1)]),fluid)+
      '<dl class="jei-params">'+params.map(([label,value])=>`<div><dt>${label}</dt><dd>${ui.esc(value)}</dd></div>`).join('')+'</dl>'+
      '<p>亲本种子袋需鉴定</p>'+(recipe.bottom.length?soils('底土',recipe.bottom,ui):'');
  }

  function render(box,scene,query,ui,star) {
    const row=scene.rows[query.offset];
    const crossing=scene.id===crossId;
    const head='<span class="jei-craft-placeholder" aria-hidden="true"></span>'+
      (crossing?'':pager(query.offset,scene.rows.length))+star;
    const content=crossing?cross(row,query.offset,scene.rows.length,ui):scene.id===plantId?plant(row,ui):breeder(row,ui);
    box.innerHTML=`<div class="jei-recipe-heading">${head}</div><article class="jei-crop-scene">${content}</article>`;
  }

  function toggleSoil(box,button,ui) {
    const top=button.getBoundingClientRect().top;
    const current=box.querySelector('.jei-crop-offspring[aria-expanded="true"]');
    if (current) current.setAttribute('aria-expanded','false');
    box.querySelector('.jei-crop-soil-detail')?.remove();
    if (current!==button) {
      button.setAttribute('aria-expanded','true');
      button.insertAdjacentHTML('afterend',`<div class="jei-crop-soil-detail">${soilRequirements(data.catalog[button.dataset.jeiCropSoil],ui)}</div>`);
    }
    box.scrollTop+=button.getBoundingClientRect().top-top;
  }

  root.JEI_CROPS = {categories,seedKeys,scenes,select,render,toggleSoil};
})(globalThis);
