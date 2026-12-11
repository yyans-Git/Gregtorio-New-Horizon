(function () {
  'use strict';
  const Station = CRAFTING_STATION;
  const panels = new WeakMap();

  function contents(entries) {
    return entries.map(({machine,items})=>'<div class="station-link-row"><header>'+
      iconHtml(machine.k,22)+'<strong>'+esc(nameOf(machine.k))+'</strong></header>'+
      '<div class="station-link-items">'+(items.length?items.slice(0,18).map(stack=>
        '<span class="station-link-item" data-tip="'+esc(nameOf(stack.k))+'">'+
        iconHtml(stack.k,22)+(GTTransactions.count(stack)>1?'<i>'+GTTransactions.count(stack)+'</i>':'')+
        '</span>').join(''):'空')+(items.length>18?'<span>+'+(items.length-18)+'</span>':'')+'</div></div>').join('');
  }

  function refresh(host, machine, immediate = false) {
    const panel = panels.get(host);
    if (!panel) return;
    const now = performance.now();
    if (!immediate && now-panel.checked<350) return;
    panel.checked=now;
    const grid = host.querySelector('[data-station-grid]');
    if (grid) {
      const stamp = JSON.stringify(machine.ins);
      if (grid._stamp!==stamp) {
        grid._stamp=stamp;
        UI_KIT.patch(grid,machine.ins.map((stack,index)=>{
          const ref = {type:'machine',uid:machine.uid,kind:'in',index};
          const label = stack?nameOf(stack.k):'暂存格 '+(index+1);
          return '<button type="button" class="line-storage-slot" aria-label="'+esc(label)+'" data-tip="'+esc(label)+
            '" data-transfer-ref="'+esc(JSON.stringify(ref))+'">'+(stack?iconHtml(stack.k,27)+
            (GTTransactions.count(stack)>1?'<b>'+GTTransactions.count(stack)+'</b>':''):'')+'</button>';
        }).join(''));
      }
    }
    const entries = CRAFTING_STATION_LINKS.dashboard(panel.state,machine);
    const stamp = JSON.stringify(entries.map(({machine,items})=>[machine.uid,items]));
    if (panel.stamp===stamp) return;
    panel.stamp=stamp;
    UI_KIT.patch(host.querySelector('[data-station-links]'),entries.length?contents(entries):'<p>未连接储物设备</p>');
  }

  function bind(host,machine,state) {
    panels.set(host,{state,checked:0});
    host.querySelector('[data-open-craft-page]')?.addEventListener('click',()=>window.openCraftTab(machine));
    refresh(host,machine,true);
  }

  LINE_STORAGE_UI.register(Station.behavior,{
    layout:'<section class="factory-crafting-station" data-uses-inventory>'+
      '<div class="station-links-heading"><span>合成站暂存</span><button type="button" class="btn" data-open-craft-page>前往合成页</button></div>'+
      '<div class="line-storage-grid" data-station-grid></div><div data-station-links></div></section>',
    bind,refresh,
  });
  LINE_STORAGE_UI.register(DRAWER_CONTROLLER.behavior,{
    layout:'<section class="factory-crafting-station"><div data-station-links></div></section>',
    bind,refresh,
  });
})();
