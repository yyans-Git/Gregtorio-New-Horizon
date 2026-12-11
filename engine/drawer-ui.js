(function(root) {
  'use strict';
  const drawers = WAREHOUSE_DRAWERS;
  const format = n => n.toLocaleString();

  function contents(m) {
    const stack = drawers.stored(m);
    const name = stack ? nameOf(stack.k) : '空抽屉';
    const count = stack ? format(stack.n)+' / '+format(drawers.capacity(m,stack)) : '';
    const tip = stack ? name+'\n'+count : name;
    const ref = esc(JSON.stringify(drawers.reference(m)));
    return '<button type="button" class="warehouse-drawer-slot" data-warehouse-drawer="'+esc(m.uid)+
      '" data-transfer-ref="'+ref+'" aria-label="'+esc(name)+'" data-tip="'+esc(tip)+'">'+
      (stack?iconHtml(stack.k,32)+'<span class="cnt">'+format(stack.n)+'</span>':'')+'</button>';
  }

  function action(m, id, label, glyph) {
    const stored = drawers.stored(m);
    const disabled = id === 'collect' ? !stored || !drawers.available(m,stored) : id === 'empty' && !stored;
    return '<button type="button" class="btn" data-item-controls data-storage-uid="'+esc(m.uid)+
      '" data-storage-action="'+id+'" aria-label="'+label+'" data-tip="'+label+'"'+(disabled?' disabled':'')+'>'+
      (glyph === 'take' ? '<span aria-hidden="true">↓</span>' : glyph ? UI_KIT.glyph(glyph) : label)+'</button>';
  }

  function card(m) {
    return '<div class="warehouse-drawer-card" data-ui-key="drawer-'+esc(m.uid)+'">'+contents(m)+
      '<div class="drawer-card-actions">'+action(m,'collect','收纳','item')+
      action(m,'empty','清空到仓库','store')+action(m,'remove','取下抽屉','take')+'</div></div>';
  }

  LINE_STORAGE_UI.register('bulk_drawer', {
    canvasTooltip(m) {
      const stack = drawers.stored(m);
      return stack ? nameOf(stack.k)+' ×'+format(stack.n) : '空';
    },
    layout: '<div class="drawer-panel"><div class="drawer-panel-stock"></div>'+
      '<div class="drawer-settings"><div class="drawer-setting"><span>容量上限</span>'+
      '<div class="drawer-capacity" role="group" aria-label="容量上限">'+
      '<button type="button" class="btn" data-item-controls data-drawer-setting="oneStack" data-enabled="true">1 组</button>'+
      '<button type="button" class="btn" data-item-controls data-drawer-setting="oneStack" data-enabled="false">'+drawers.stackCount+' 组</button></div></div>'+
      '<button type="button" class="io-toggle drawer-setting" role="switch" data-item-controls data-drawer-setting="overflow">'+
      '<span>溢出销毁</span><i class="io-switch-track" aria-hidden="true"></i></button></div></div>'+
      '<div class="drawer-panel-actions"></div>',
    bind(body,m,S,save,refresh) {
      body.addEventListener('click',e=>{
        const button = e.target.closest('[data-drawer-setting]');
        if (!button) return;
        const setting = button.dataset.drawerSetting;
        const enabled = setting === 'overflow' ? !m.voidOverflow : button.dataset.enabled === 'true';
        const error = drawers.configure(m,setting,enabled);
        if (error === 'CONTENTS') toastAt(null,'先取出超过一组的物品');
        if (error) return;
        save();
        refresh();
      });
    },
    refresh(body,m) {
      const stock = body.querySelector('.drawer-panel-stock');
      const stack = drawers.stored(m);
      const signature = JSON.stringify([stack,m.drawerOneStack]);
      if (stock._stamp !== signature) {
        UI_KIT.patch(stock,contents(m));
        UI_KIT.patch(body.querySelector('.drawer-panel-actions'),action(m,'collect','收纳')+action(m,'remove','取下抽屉'));
        stock._stamp = signature;
      }
      body.querySelectorAll('[data-drawer-setting="oneStack"]').forEach(button=>{
        const active = (button.dataset.enabled === 'true') === !!m.drawerOneStack;
        button.setAttribute('aria-pressed',String(active));
      });
      body.querySelector('[data-drawer-setting="overflow"]').setAttribute('aria-checked',String(!!m.voidOverflow));
    }
  });
  function contentsIcon(key, size) {
    return key ? '<span class="drawer-content-icon" aria-hidden="true">'+iconOrText(key,size)+'</span>' : '';
  }
  function refreshFace(node,m) {
    const key=drawers.contentsKey(m);
    if(node._drawerContents===key)return;
    const overlay=node.querySelector('.drawer-canvas-contents');
    if(!overlay)return;
    node._drawerContents=key;
    UI_KIT.patch(overlay,contentsIcon(key,38));
  }
  root.DRAWER_UI = { card, contentsIcon, refreshFace };
})(typeof window !== 'undefined' ? window : globalThis);
