(function(root) {
  'use strict';
  const panels = new Map();
  let opened = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  }

  function panelOf(m) {
    return m && panels.get(DEFS.of(m.k)?.behavior);
  }

  function supports(m) {
    return !!(panelOf(m) || LINE_STORAGE.spec(m));
  }

  function canvasTooltipFor(m) {
    const panel = panelOf(m);
    if (panel?.canvasTooltip) return panel.canvasTooltip;
    const spec = LINE_STORAGE.spec(m);
    if (spec && !spec.hopper) return null;
  }

  function slot(ref,s,label) {
    return '<button class="line-storage-slot" data-transfer-ref="'+esc(JSON.stringify(ref))+'"'+
      (s||label?' data-tip="'+esc(s?nameOf(s.k):label)+'"':' aria-label="储物槽"')+
      (s?' data-lookup-key="'+esc(s.k)+'"':'')+'>'+(s?iconHtml(s.k,28)+'<b>'+((s.n||1)>1?s.n:'')+'</b>':'')+'</button>';
  }

  function open(uid,S,save) {
    const m = ENTITIES.get(S,uid);
    if (!supports(m)) return;
    const popup = document.getElementById('popup');
    if (opened?.uid === uid && !popup.hidden && popup.querySelector('.line-storage-window')) {
      refresh();
      return;
    }
    const panel = panelOf(m), spec = LINE_STORAGE.spec(m);
    FACTORY.close();
    opened = { uid, S, save };
    const chest = spec && !spec.hopper;
    const stockId = ' data-item-controls data-storage-uid="'+esc(uid)+'"';
    const sort = chest ? '<button type="button" class="btn line-storage-sort"'+stockId+
      ' data-storage-action="sort" aria-label="整理箱子" data-tip="整理箱子">'+UI_KIT.glyph('sort')+'</button>' : '';
    const actions = chest ? '<button type="button" class="btn"'+stockId+' data-storage-action="restock">堆叠放入</button>'+
      '<button type="button" class="btn"'+stockId+' data-storage-action="stow">存入仓库</button>' : '';
    popup.hidden = false;
    popup.classList.add('noback');
    popup.innerHTML = '<div class="box mxwin machine-window line-storage-window"><h3 class="machine-heading">'+
      iconHtml(m.k,28)+'<span>'+esc(nameOf(m.k))+'</span>'+sort+'</h3>'+
      '<div class="machine-body">'+(panel?panel.layout:'<div class="line-storage-grid"></div>'+(spec?.hopper?'<div class="machine-io-host"></div>':''))+'</div>'+
      '<div class="foot">'+actions+'<button class="btn" data-popclose="1">关闭</button></div></div>';
    FACTORY.mountMove(popup.querySelector('.foot'),m,S,save);
    if (panel?.bind) panel.bind(popup.querySelector('.machine-body'),m,S,save,refresh);
    refresh();
  }

  function refresh() {
    if (!opened) return;
    const popup = document.getElementById('popup');
    const box = popup && !popup.hidden && popup.querySelector('.line-storage-window');
    if (!box) { opened = null; return; }
    const m = ENTITIES.get(opened.S,opened.uid);
    if (!m || !ENTITIES.isGrid(m)) {
      FACTORY.close();
      opened = null;
      return;
    }
    const panel = panelOf(m);
    FACTORY.positionWindow(m,popup,DEFS.of(m.k));
    if (panel) {
      panel.refresh(box.querySelector('.machine-body'),m);
      return;
    }
    LINE_STORAGE.ensure(m);
    MACHINE_COVERS.ensure(m);
    const spec = LINE_STORAGE.spec(m), grid = box.querySelector('.line-storage-grid');
    grid.style.setProperty('--storage-columns',Math.min(9,spec.slots));
    if (spec.hopper) MACHINE_IO.mount(box.querySelector('.machine-io-host'),m,opened.S,opened.save);
    const stamp = JSON.stringify(m.ins);
    if (grid._sig === stamp) return;
    UI_KIT.patch(grid,m.ins.map((item,index)=>slot({type:'machine',uid:m.uid,kind:'in',index},item,spec.only?'放入泥土':'')).join(''));
    grid._sig = stamp;
    if (!spec.hopper) {
      const empty = !m.ins.some(Boolean);
      box.querySelectorAll('[data-storage-action]').forEach(button => { button.disabled = empty; });
    }
  }

  function register(behavior,panel) {
    if (panels.has(behavior)) throw Error('Storage panel already registered: '+behavior);
    panels.set(behavior,panel);
  }

  root.LINE_STORAGE_UI = { supports, open, refresh, register, canvasTooltipFor };
})(typeof window !== 'undefined' ? window : globalThis);
