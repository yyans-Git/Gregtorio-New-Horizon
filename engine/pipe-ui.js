(function(root){
  'use strict';
  ENGINE.networks.enableItemPipeSamples();

  const names = ['上侧', '右侧', '下侧', '左侧'];
  const kinds = ['item', 'fluid', 'wire'];
  const labels = {item:'物品管道', fluid:'流体管道', wire:'线缆'};
  let current = null;

  function esc(value) {
    return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  }
  function name(key, kind) {
    return kind === 'fluid' ? FLUID_PRESENTATION.name(key) : GD.items[key] || CONTENT.item(key)?.name || key;
  }
  function button(text, attr) {
    return '<button type="button" class="btn" '+ attr +'>'+ esc(text) +'</button>';
  }
  function fluidChannels(pipe) {
    const {capacity, channels} = ENGINE.networks.def(pipe, 'fluid');
    const tanks = Array.isArray(pipe.tanks) ? pipe.tanks : [pipe];
    const slots = Array.from({length: channels || 1}, (_, index) => {
      const tank = tanks[index];
      return tank?.f && tank.mb > 0 ? tank : null;
    });
    return {capacity, slots};
  }
  function readings(pipe, warn) {
    const {capacity, slots} = fluidChannels(pipe);
    const limit = capacity.toLocaleString() + ' mB';
    return slots.map((tank, index) =>
      '<div class="pipe-fluid-row"><span class="pipe-fluid-icon">'+
      (tank ? FLUID_PRESENTATION.html(tank.f, 18) : '')+
      (index === 0 && warn ? '<span class="pipe-warning" tabindex="0" aria-label="'+esc(warn)+
        '" data-tip="'+esc(warn)+'">!</span>' : '')+'</span>'+
      '<span class="pipe-fluid-name">'+ (tank ? esc(name(tank.f, 'fluid')) : '') +'</span>'+
      '<span class="pipe-fluid-amount">'+ (tank?.mb || 0).toLocaleString() + ' / ' + limit +'</span></div>'
    ).join('');
  }

  function mount(host, cell, S, save, preferredKind, preferredSide) {
    const f = FACTORY.ensure(S);
    const boardId = BLUEPRINTS.active(S).id;
    const layers = kinds.filter(kind => f[kind][cell]);
    if (!layers.length) return;
    let kind = layers.includes(preferredKind) ? preferredKind : layers[0];
    let side = Number.isInteger(preferredSide) && preferredSide >= 0 && preferredSide < names.length ? preferredSide :
      Math.max(0, names.findIndex((_, d) => PIPE_CONNECTIONS.connected(f, kind, cell, d)));
    let controlsKey, readingKey;
    const box = host.closest('.pipe-window');
    box.toggleAttribute('data-wire-only', layers.length === 1 && kind === 'wire');
    const heading = box.querySelector('h3');
    const tabs = box.querySelector('.pipe-kind-tabs');
    tabs.hidden = layers.length < 2;
    if (!tabs.hidden) tabs.innerHTML = layers.map(layer => {
      const key = f[layer][cell].pipeKey;
      const title = name(key, 'item') || labels[layer];
      return '<button type="button" class="btn" data-pipe-kind="'+ layer +'" data-tip="'+ esc(title) +
        '" aria-label="'+ esc(title) +'">'+ iconOrText(key, 19) +'</button>';
    }).join('');

    host.innerHTML = `
      <div class="machine-io io-standard pipe-io">
        <div class="io-cross" role="group" aria-label="选择管线连接面">
          ${names.map((face, d) => '<button type="button" class="io-cover-slot io-side-'+ d +'" data-io-side="'+ d +
            '" aria-label="'+ face +'"><span class="io-cover-item"></span><i class="io-exit-mark" aria-hidden="true"></i></button>').join('')}
          <div class="io-machine-face"></div>
        </div>
        <div class="pipe-controls"></div>
      </div>
      <div class="pipe-readings" hidden></div>`;
    const faceButtons = Array.from(host.querySelectorAll('[data-io-side]'));
    const center = host.querySelector('.io-machine-face');
    const controls = host.querySelector('.pipe-controls');
    const readout = host.querySelector('.pipe-readings');
    function pipe() { return f[kind][cell]; }
    function changed(result) {
      if (!result?.ok) {
        if (typeof toast === 'function') toast(({TARGET:'此面没有可连接的接口', COVER:'这里不能安装这块覆盖板'})[result?.code] || '无法更改');
        return;
      }
      if (save) save();
      if (typeof markInv === 'function') markInv();
      update();
    }
    function updateFace(node, index, p, connected) {
      const cover = PIPE_COVERS.at(p, index);
      const wire = kind === 'wire';
      const title = names[index] + (connected ? '，已连接' : '，未连接') + (cover ? '，'+name(cover.k, 'item') : '');
      node.classList.toggle('selected', side === index);
      node.classList.toggle('outlet', connected);
      node.setAttribute('aria-pressed', String(side === index));
      node.setAttribute('aria-label', title);
      node.dataset.tip = title;
      node.querySelector('.io-exit-mark').hidden = !connected;
      if (wire) delete node.dataset.pipeCoverSlot;
      else node.dataset.pipeCoverSlot = kind;
      node.dataset.pipeCell = cell;
      node.dataset.pipeBoard = boardId;
      node.dataset.pipeSide = index;
      node.dataset.pipeMode = cover?.mode || 'import';
      const key = cover?.k || '';
      if (node.dataset.key !== key) {
        node.dataset.key = key;
        node.querySelector('.io-cover-item').innerHTML = key ? iconOrText(key, 26) : '<span class="io-direction" aria-hidden="true"></span>';
      }
      if (root.ITEM_DRAG && node.dataset.boundLayer !== kind) {
        node.dataset.boundLayer = kind;
        ITEM_DRAG.refresh(node);
      }
    }
    function updateControls(p, faces) {
      const cover = PIPE_COVERS.at(p, side);
      const connected = faces[side];
      const available = connected || PIPE_CONNECTIONS.target(f, kind, cell, side);
      const acceptsFluid = !((p.disabledInputs || 0) & 1 << side);
      const key = JSON.stringify([kind, side, connected, !!available, acceptsFluid, cover]);
      if (key === controlsKey) return;
      controlsKey = key;
      const toggle = (text, action, on, attr = '') => UI_KIT.toggle(text, on, ' data-pipe-action="'+action+'"'+attr);
      let html = toggle('连接', 'link', connected, available ? '' : ' disabled');
      if (kind === 'fluid') html += toggle('允许进液', 'input', acceptsFluid, ' data-tip="允许流体从此面进入"');
      if (cover?.type === 'plate') {
        const field = kind === 'item' ? 'passItems' : 'passFluids';
        html += toggle(kind === 'item' ? '允许物品通过' : '允许流体通过', field, cover[field]);
      } else if (cover) {
        const modeButton = (value, text) => button(text, 'data-pipe-mode-option="'+ value +
          '" aria-pressed="'+ (cover.mode === value) +'"');
        html += '<div class="pipe-cover-actions" role="group" aria-label="覆盖板方向">'+
          modeButton('import', '输入') + modeButton('export', '输出') +'</div>';
        html += toggle('允许反向通过', 'reverse', cover.allowOpposite);
      }
      UI_KIT.patch(controls, html);
    }
    function update() {
      const p = pipe();
      if (!p || !host.isConnected || BLUEPRINTS.active(S).id !== boardId) return;
      const maxHeight = Math.min(440, Math.max(100, Math.floor(root.innerHeight / uiZoom() - 62))) + 'px';
      if (box.style.maxHeight !== maxHeight) box.style.maxHeight = maxHeight;
      const title = name(p.pipeKey, 'item') || labels[kind];
      if (heading.textContent !== title) heading.textContent = title;
      for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.pipeKind === kind));
      if (center.dataset.key !== p.pipeKey) {
        center.dataset.key = p.pipeKey;
        center.innerHTML = iconOrText(p.pipeKey, 29);
      }
      const faces = names.map((_, index) => !!PIPE_CONNECTIONS.connected(f, kind, cell, index));
      faceButtons.forEach((node, d) => updateFace(node, d, p, faces[d]));
      updateControls(p, faces);
      const warnings = Object.entries(p.blockedFluids || {}).map(([key, reason]) => name(key, 'fluid')+'：'+reason).join('，');
      const nextReading = JSON.stringify([kind, p.pipeKey, p.tanks, p.f, p.mb, warnings]);
      if (nextReading !== readingKey) {
        readingKey = nextReading;
        readout.hidden = kind !== 'fluid';
        UI_KIT.patch(readout, kind === 'fluid' ? readings(p, warnings) : '');
      }
    }

    tabs.onclick = event => {
      const tab = event.target.closest('[data-pipe-kind]');
      if (!tab) return;
      kind = tab.dataset.pipeKind;
      update();
    };
    host.addEventListener('click', event => {
      const control = event.target.closest('[data-io-side],[data-pipe-action],[data-pipe-mode-option]');
      const p = pipe();
      if (!control || !p || BLUEPRINTS.active(S).id !== boardId) return;
      event.preventDefault();
      event.stopPropagation();
      const data = control.dataset;
      if (data.ioSide != null) {
        side = Number(data.ioSide);
        update();
        return;
      }
      if (data.pipeModeOption) return changed(PIPE_COVERS.configure(p, side, {mode:data.pipeModeOption}));
      if (data.pipeAction) {
        const cover = PIPE_COVERS.at(p, side);
        switch (data.pipeAction) {
          case 'link': return changed(PIPE_CONNECTIONS.set(S, kind, cell, side, !PIPE_CONNECTIONS.connected(f, kind, cell, side)));
          case 'input': return changed(PIPE_COVERS.setInput(p, side, !!((p.disabledInputs || 0) & 1 << side)));
          case 'reverse': return cover && changed(PIPE_COVERS.configure(p, side, {allowOpposite: !cover.allowOpposite}));
          case 'passItems':
          case 'passFluids': return cover && changed(PIPE_COVERS.configure(p, side, {[data.pipeAction]: !cover[data.pipeAction]}));
        }
        return;
      }
    });
    current = {host, update};
    update();
  }

 function inspect(parent,board,canShow,itemName){
  var box,timer=0,target=null,anchor,previous='';

  function clear(){
   if(!target)return;
   clearTimeout(timer);timer=0;target=null;previous='';if(box)box.hidden=true;
  }
  function refresh(){
   if(!canShow()||document.hidden){clear();return;}
   var item=board.item[target],fluid=board.fluid[target];
   if(!item&&!fluid){clear();return;}
   var sample=item&&ENGINE.networks.itemPipeSample(item);
   var lines=[];
   if(item)lines.push(itemName(item.pipeKey),sample?'最近通过：'+itemName(sample.key)+' ×'+sample.moved:'暂无通过记录');
   if(fluid){
    lines.push(itemName(fluid.pipeKey));
    var info=fluidChannels(fluid);
    info.slots.forEach(function(t){
     lines.push(t?name(t.f,'fluid')+' '+t.mb.toLocaleString()+' mB':info.slots.length===1?'空管道':'空');
    });
   }
   var label=lines.join('\n');
   if(label!==previous){
    if(!box){box=document.createElement('div');box.className='tip fx-pipe-tooltip';box.setAttribute('role','tooltip');parent.appendChild(box);}
    previous=label;box.hidden=false;
    UI_KIT.patch(box,lines.map(function(line){return '<div>'+esc(line)+'</div>';}).join(''));
    var z=uiZoom(),vw=window.innerWidth/z,vh=window.innerHeight/z;
    box.style.width=Math.min(205,Math.max(0,vw-12))+'px';
    var x=anchor.clientX/z,y=anchor.clientY/z,w=box.offsetWidth,h=box.offsetHeight;
    box.style.left=Math.max(4,x+w+16<=vw?x+12:x-w-12)+'px';
    box.style.top=Math.max(4,Math.min(y-h/2,vh-h-4))+'px';
   }
   timer=setTimeout(refresh,250);
  }
  function track(cell,point){
   if(cell===target)return;
   clear();if(!cell||(!board.item[cell]&&!board.fluid[cell])||!canShow())return;
   target=cell;anchor=point;timer=setTimeout(refresh,180);
  }
  return{track:track,clear:clear};
 }
 root.PIPE_UI={mount:mount,inspect:inspect,refresh:function(){if(current&&current.host.isConnected)current.update();else current=null;}};
 if(root.addEventListener)root.addEventListener('resize',function(){root.PIPE_UI.refresh();});
})(typeof window!=='undefined'?window:globalThis);
