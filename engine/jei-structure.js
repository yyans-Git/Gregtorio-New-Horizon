(() => {
  'use strict';

  const category = 'structure:guide';
  const directions = ['上侧', '右侧', '下侧', '左侧'];
  const offsets = [[0,-1],[1,0],[0,1],[-1,0]];
  const views = new WeakMap();
  const esc = value => window.esc(String(value ?? ''));

  function supports(query) {
    return query.target === 'item' && query.mode === 'recipes' && STRUCTURE_GUIDE.supports(query.key);
  }

  function blockArt(key, visual=key, tile=false) {
    const source = visual.startsWith('asset:') ? visual.slice(6) :
      MULTIBLOCK_VISUALS.texture(visual) || GD.gridCasingIcons?.[visual] || GD.gridFaceIcons?.[visual] || GD.faceIcons?.[visual];
    const tier = /^gregtech:gt\.blockcasings@(\d)$/.exec(visual);
    if (!source&&tier) return `<span class="jei-structure-casing" style="--casing:${Number(tier[1])*100/9}%"></span>`;
    if (source) return `<img src="${esc(source)}" alt="" draggable="false">`;
    const icon = iconOrText(key,24);
    return tile ? `<span class="jei-structure-item-art">${icon}</span>` : icon;
  }

  function material(part, model, allowChoices=false) {
    const tip = model.labels[part.key] || STRUCTURE_GUIDE.itemName(part.key);
    const set = allowChoices && part.set;
    const choices = allowChoices && !set && part.choices?.length > 1;
    const tag = set || choices ? 'button' : 'span';
    const action = set ? `data-structure-set="${esc(set)}"` : choices ? `data-structure-choice="${esc(part.key)}"` : '';
    return `<${tag} class="jei-slot jei-structure-material" ${action}${action?' type="button" aria-expanded="false"':''} data-tip="${esc(tip)}" aria-label="${esc(tip)} ×${part.amount}">${blockArt(part.key)}<span class="jei-amount">${part.amount}</span></${tag}>`;
  }

  function materialGroup(title, parts, model, clickable) {
    if (!parts.length) return '';
    return `<section><h4>${title}</h4><div class="jei-structure-materials">${parts.map(part=>material(part,model,clickable)).join('')}</div></section>`;
  }

  function grid(model) {
    const {machine,shape,faces} = model;
    const tank = RC_TANKS.type(machine);
    const anchor = MULTIBLOCKS.bounds(machine);
    const boiler = /^rcboiler_(solid|fluid)$/.exec(STRUCTURES.profile(machine).id)?.[1];
    const boilerSize = boiler && RC_MACHINES.boilerSize(machine);
    const pad = tank ? 0 : 1;
    const cols = shape.width+2*pad, rows = shape.height+2*pad;
    const fallback = model.fixed[0]?.key || model.variable[0]?.key || machine.k;
    const tiles = MULTIBLOCKS.cells(machine).map(cell=>{
      const {dx:x,dy:y} = cell;
      const controller = x===anchor.cx&&y===anchor.cy;
      let key = controller ? machine.k : MULTIBLOCK_VISUALS.materialKey(machine,cell) || fallback;
      let visual = MULTIBLOCK_VISUALS.tile(machine,cell) || key;
      if (tank) {
        const edge = x===0||y===0||x===shape.width-1||y===shape.height-1;
        key = controller ? tank.valve : edge ? tank.wall : tank.gauge;
        visual = 'asset:modicons/phase84/rctank-'+(controller?'v':edge?'s':'g')+'.png';
      } else if (boiler) {
        const bottom = cell.ly===boilerSize.layers;
        key = bottom ? machine.k : 'Railcraft:machine.beta@'+(boilerSize.high?4:3);
        visual = 'asset:modicons/phase84/rcboiler'+(controller?'_'+boiler+'-C':bottom?'-b':'-s')+'.png';
      }
      const name = ({'$water':'水','$lava':'岩浆','$glass':'玻璃','mcb:water':'水','mcb:lava':'岩浆'})[key] || STRUCTURE_GUIDE.itemName(key);
      return `<span class="jei-structure-block" data-structure-key="${esc(key)}"${controller?' data-controller':''} style="grid-area:${y+pad+1}/${x+pad+1}" data-tip="${esc(name)}">${blockArt(key,visual,true)}</span>`;
    });
    const arrows = faces.map(({id,x,y,side})=>{
      const [dx,dy] = tank ? [0,0] : offsets[side];
      const name = tank ? '阀门' : directions[side]+'仓位';
      return `<button type="button" class="jei-structure-port" data-structure-face="${esc(id)}" aria-label="${name}" aria-expanded="false" style="grid-area:${y+dy+pad+1}/${x+dx+pad+1}"><i aria-hidden="true" data-direction="${side}"></i></button>`;
    });
    return `<div class="jei-structure-preview" data-cols="${cols}" data-rows="${rows}"><div class="jei-structure-grid" style="--columns:${cols};--rows:${rows}">${tiles.join('')}${arrows.join('')}</div></div>`;
  }

  function heading({fields,shape}) {
    const settings = fields.map(field=>`<select aria-label="${esc(field.label)}" data-structure-size="${esc(field.key)}">`+
      field.choices.map(([value,label])=>`<option value="${value}"${value===field.value?' selected':''}>${esc(field.label)} ${esc(label)}</option>`).join('')+'</select>').join('');
    return `<header class="jei-structure-heading"><h3>结构图</h3><span>${shape.width} × ${shape.height}</span>${settings}<button type="button" data-structure-reset>看全</button></header>`;
  }

  function conditions(model) {
    if (!model.conditions.length) return '';
    return '<section class="jei-structure-conditions"><h3>成型条件</h3><dl>'+model.conditions.map(rule=>{
      const action = rule.materialSet ? `<button type="button" data-structure-set="${esc(rule.materialSet)}" aria-expanded="false">看搭配</button>` : esc(rule.value||'');
      return `<div><dt>${esc(rule.label)}</dt><dd>${action}</dd></div>`;
    }).join('')+'</dl></section>';
  }

  function fill(view, model) {
    const {root} = view;
    view.preview?.dispose();
    root.innerHTML = heading(model)+grid(model)+'<div class="jei-structure-parts">'+
      materialGroup('固定结构方块',model.fixed,model,false)+materialGroup('可变结构方块',model.variable,model,true)+
      '</div>'+conditions(model)+'<div class="jei-structure-popup" aria-live="polite" hidden></div>';
    view.preview = attachPreview(root.querySelector('.jei-structure-preview'),()=>closeDetails(view));
  }

  function attachPreview(preview, close) {
    const grid = preview.firstElementChild;
    const cols = Number(preview.dataset.cols), rows = Number(preview.dataset.rows);
    let width=0, height=0, unit=0, scale=1, x=0, y=0, pointer=null, dragged=false;
    const bounded=(pos,area,size)=>size<=area?(area-size)/2:Math.min(0,Math.max(pos,area-size));
    function draw() {
      x=bounded(x,width,cols*unit*scale);
      y=bounded(y,height,rows*unit*scale);
      grid.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
      preview.classList.toggle('pannable', cols*unit*scale>width+1 || rows*unit*scale>height+1);
    }
    function reset() {
      close();
      scale=1;
      x=(width-cols*unit)/2;
      y=(height-rows*unit)/2;
      draw();
    }
    function fit() {
      width=preview.clientWidth;
      height=preview.clientHeight;
      if (!width || !height) return;
      unit=Math.min(30,width/cols,height/rows);
      grid.style.width=`${cols*unit}px`;
      grid.style.height=`${rows*unit}px`;
      grid.style.setProperty('--item-scale',unit/24);
      reset();
    }
    function position(event) {
      const bounds=preview.getBoundingClientRect();
      return [(event.clientX-bounds.left)*width/bounds.width,(event.clientY-bounds.top)*height/bounds.height];
    }
    preview.addEventListener('wheel',event=>{
      if (!unit || !event.deltaY) return;
      event.preventDefault();
      close();
      const [px,py]=position(event), delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?height:1);
      const next=Math.max(.75,Math.min(Math.max(4,42/unit),scale*Math.exp(-delta*.0018)));
      x=px-(px-x)*next/scale;
      y=py-(py-y)*next/scale;
      scale=next;
      draw();
    },{passive:false});
    preview.addEventListener('pointerdown',event=>{
      if (event.button!==0 || !event.isPrimary || !unit) return;
      dragged=false;
      pointer={id:event.pointerId, start:position(event), x,y};
    });
    preview.addEventListener('pointermove',event=>{
      if (event.pointerId!==pointer?.id) return;
      const [px,py]=position(event), dx=px-pointer.start[0], dy=py-pointer.start[1];
      if (!dragged) {
        if (Math.hypot(dx,dy)<4 || !preview.classList.contains('pannable')) return;
        dragged=true;
        preview.setPointerCapture(event.pointerId);
        preview.classList.add('panning');
        close();
      }
      x=pointer.x+dx;
      y=pointer.y+dy;
      draw();
    });
    const stop=event=>{
      if (event.pointerId!==pointer?.id) return;
      pointer=null;
      preview.classList.remove('panning');
    };
    for (const type of ['pointerup','pointercancel','lostpointercapture']) preview.addEventListener(type,stop);
    preview.addEventListener('pointerleave',event=>{if (!dragged) stop(event);});
    preview.addEventListener('click',event=>{
      if (!dragged || event.detail===0) return;
      dragged=false;
      event.preventDefault();
      event.stopPropagation();
    },true);
    const size=new ResizeObserver(fit);
    size.observe(preview);
    fit();
    return {reset,dispose:()=>size.disconnect()};
  }

  function openDetails(view, button, contents) {
    const popup = view.root.querySelector('.jei-structure-popup');
    const previous = view.anchor;
    closeDetails(view);
    if (button===previous||!contents) return;
    view.anchor = button;
    button.setAttribute('aria-expanded','true');
    popup.innerHTML = contents;
    popup.hidden = false;
    popup.style.maxHeight = `${Math.max(54,view.host.clientHeight-8)}px`;
    const anchor = button.getBoundingClientRect(), area = view.root.getBoundingClientRect(), viewport = view.host.getBoundingClientRect();
    const left = Math.max(2,Math.min(area.width-popup.offsetWidth-3,anchor.left-area.left));
    const after = anchor.bottom+4;
    const top = after+popup.offsetHeight<=viewport.bottom ? after : Math.max(viewport.top+3,anchor.top-popup.offsetHeight-4);
    popup.style.left = `${left}px`;
    popup.style.top = `${top-area.top}px`;
  }

  function closeDetails(view, focus=false) {
    if (!view.anchor) return;
    view.root.querySelector('.jei-structure-popup').hidden=true;
    view.anchor.setAttribute('aria-expanded','false');
    if (focus) view.anchor.focus({preventScroll:true});
    view.anchor=null;
  }

  function portDetails(model, faceId) {
    const face = model.faces.find(face=>face.id===faceId);
    if (!face) return '';
    return face.options.map(option=>{
      const parts = /^(.*)（([^（）]+)）$/.exec(option);
      return `<div class="jei-structure-option"><span>${esc(parts?.[1]||option)}</span><span>${esc(parts?.[2]||'')}</span></div>`;
    }).join('');
  }

  function render(host,key) {
    const previous = views.get(host);
    if (previous?.key===key&&host.contains(previous.root)) return;
    const model = STRUCTURE_GUIDE.describe(key);
    if (!model) { host.replaceChildren();return; }
    const root = document.createElement('section');
    root.className = 'jei-structure-guide';
    const view = {host,root,key,model,settings:{},anchor:null};
    views.set(host,view);
    previous?.preview?.dispose();
    host.replaceChildren(root);
    fill(view,model);
    root.addEventListener('click',event=>{
      const button = event.target.closest('button');
      if (event.target.closest('.jei-structure-popup')) return;
      if (button?.dataset.structureFace) {
        openDetails(view,button,portDetails(view.model,button.dataset.structureFace));
      } else if (button?.dataset.structureSet) {
        const options = view.model.materialSets[button.dataset.structureSet] || [];
        const rows = options.map(row=>`<div class="jei-structure-option"><strong>${esc(row.label)}</strong><div class="jei-structure-materials">${row.items.map(part=>material(part,view.model)).join('')}</div></div>`);
        openDetails(view,button,rows.join(''));
      } else if (button?.dataset.structureChoice) {
        const part = view.model.variable.find(part=>part.key===button.dataset.structureChoice);
        const choices = (part?.choices||[]).map(key=>material({key,amount:part.amount},view.model));
        openDetails(view,button,`<div class="jei-structure-materials">${choices.join('')}</div>`);
      } else if (button?.hasAttribute('data-structure-reset')) {
        view.preview.reset();
      } else closeDetails(view);
    });
    root.addEventListener('change',event=>{
      const field = event.target.dataset.structureSize;
      if (!field) return;
      const settings = {...view.settings,[field]:Number(event.target.value)};
      const next = STRUCTURE_GUIDE.describe(key,settings);
      if (!next) return;
      closeDetails(view);
      view.settings=settings;
      view.model=next;
      const scroll = host.scrollTop;
      fill(view,next);
      host.scrollTop=scroll;
      Array.from(root.querySelectorAll('[data-structure-size]')).find(input=>input.dataset.structureSize===field)?.focus({preventScroll:true});
    });
    root.addEventListener('keydown',event=>{
      if (event.key==='Escape'&&view.anchor){event.stopPropagation();closeDetails(view,true);}
    });
    root.addEventListener('scroll',event=>{
      if (!event.target.closest('.jei-structure-popup')) closeDetails(view);
    },true);
  }

  window.JEI_STRUCTURE = {category,supports,render,onScroll:host=>{
    const view = views.get(host);
    if (view&&host.contains(view.root)) closeDetails(view);
  }};
})();
