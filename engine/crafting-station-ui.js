(function(root){
 'use strict';
 const Station=CRAFTING_STATION, Links=root.CRAFTING_STATION_LINKS;
 function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function icon(k,size){return typeof iconHtml==='function'?iconHtml(k,size):'';}
 function count(arr){return (arr||[]).reduce((n,s)=>n+(s&&s.n!=null?s.n:1),0);}
 function row(entry){
  const stacks=(entry.arr||[]).filter(Boolean).slice(0,18);
  return '<div class="station-link-row"><header>'+icon(entry.machine?entry.machine.k:'minecraft:chest@0',22)+'<strong>'+esc(entry.label||'存储')+'</strong><b>'+count(entry.arr)+'</b></header>'+
   '<div class="station-link-items">'+(stacks.length?stacks.map(s=>'<span class="station-link-item" title="'+esc(typeof nameOf==='function'?nameOf(s.k):s.k)+'">'+icon(s.k,22)+(s.n>1?'<i>'+s.n+'</i>':'')+'</span>').join(''):'<span class="station-empty">空</span>')+'</div></div>';
 }
 function refresh(host,m){
  const S=root.ENGINE&&ENGINE.state;
  const entries=Links?Links.links(S,m):[];
  const sig=JSON.stringify(entries.map(entry=>[entry.label,entry.arr.filter(Boolean)]));
  const box=host.querySelector('.station-links');
  if(box&&box._sig!==sig){UI_KIT.patch(box,entries.length?entries.map(row).join(''):'<p class="station-empty">把箱子、抽屉或抽屉管理器放在合成站四个方向。</p>');box._sig=sig;}
  const grid=host.querySelector('[data-station-grid]'),ins=m.ins||[],insSig=JSON.stringify(ins);
  if(grid&&grid._sig!==insSig){
   UI_KIT.patch(grid,ins.map((stack,index)=>'<button class="line-storage-slot" aria-label="合成格 '+(index+1)+'" data-tip="'+esc(stack?(typeof nameOf==='function'?nameOf(stack.k):stack.k):'合成格 '+(index+1))+'" data-transfer-ref="'+esc(JSON.stringify({type:'machine',uid:m.uid,kind:'in',index}))+'">'+(stack?icon(stack.k,27)+(stack.n>1?'<b>'+stack.n+'</b>':''):'')+'</button>').join(''));
   grid._sig=insSig;
  }
 }
 function bind(host,m,S,save){
  const button=host.querySelector('[data-open-craft-page]');
  if(button)button.onclick=()=>{
   if(root.openCraftTab)return root.openCraftTab();
   const nav=document.querySelector('[data-nav="craft"]');
   if(nav&&!nav.disabled)nav.click();
  };
  refresh(host,m);
 }
 root.LINE_STORAGE_UI.register(Station.behavior,{
  layout:'<section class="factory-crafting-station" data-uses-inventory><div class="station-links-heading"><span>合成站暂存</span><button type="button" class="btn" data-open-craft-page>前往合成页签</button></div><div class="line-storage-grid station-grid" data-station-grid></div><div class="station-links-heading"><span>已链接存储</span></div><div class="station-links"></div></section>',
  bind,refresh,
 });
})(typeof window!=='undefined'?window:globalThis);
