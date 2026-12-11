(function (root) {
  'use strict';
  function mount(host,S,onSelect,save) {
    const strip=host.querySelector('.fx-board-strip'),add=host.querySelector('[data-farm-create]');
    function reveal(node) {
      const start=node.offsetLeft-2,end=node.offsetLeft+node.offsetWidth+2;
      if(start<strip.scrollLeft||end-start>strip.clientWidth)strip.scrollLeft=start;
      else if(end>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=end-strip.clientWidth;
    }
    function edit(button,field) {
      const input=document.createElement('input');
      input.className='fx-blueprint-name';
      input.value=field.name;
      input.maxLength=48;
      input.setAttribute('aria-label','田地名称');
      input.style.width=button.offsetWidth+'px';
      function finish(cancel,focus) {
        if(!input.isConnected)return;
        input.onblur=null;
        if(!cancel&&FARM_FIELDS.rename(S,field.id,input.value))save?.();
        button.textContent=field.name;
        button.dataset.tip='重命名';
        input.replaceWith(button);
        if(focus){
          button.focus({preventScroll:true});
          reveal(button);
        }
      }
      input.onblur=()=>finish(false,false);
      input.onkeydown=e=>{
        if(e.isComposing||!['Enter','Escape'].includes(e.key))return;
        e.preventDefault();
        e.stopPropagation();
        finish(e.key==='Escape',true);
      };
      button.replaceWith(input);
      reveal(input);
      input.focus({preventScroll:true});
      input.select();
    }
    function render() {
      const active=FARM_FIELDS.active(S),offset=strip.scrollLeft;
      const buttons=FARM_FIELDS.list(S).map(field=>{
        const button=document.createElement('button'),selected=field===active;
        button.type='button';
        button.className='fx-tool'+(selected?' on':'');
        button.textContent=field.name;
        if(selected)button.dataset.tip='重命名';
        button.dataset.farmField=field.id;
        button.setAttribute('aria-pressed',String(selected));
        button.onclick=()=>{
          if(!ITEM_DRAG.returnHeld())return;
          if(selected){edit(button,field);return;}
          onSelect(FARM_FIELDS.select(S,field.id));
          save?.();
          render();
        };
        return button;
      });
      const remove=document.createElement('button');
      remove.type='button';
      remove.className='fx-tool';
      remove.textContent='删除';
      remove.setAttribute('aria-label','删除当前田地');
      remove.disabled=buttons.length===1;
      remove.onclick=()=>confirmBox('删除「'+active.name+'」',
        '<p>删除此田地，会导致所有作物都被清，是否继续？</p>','删除',()=>{
          if(!ITEM_DRAG.returnHeld())return;
          const result=FARM_FIELDS.remove(S,active.id);
          if(result.ok){onSelect(FARM_FIELDS.active(S));save?.();render();}
          toastAt(null,result.text);
        },'取消');
      buttons.splice(buttons.findIndex(button=>button.dataset.farmField===active.id),0,remove);
      strip.replaceChildren(...buttons);
      strip.scrollLeft=offset;
      reveal(remove);
    }
    strip.addEventListener('wheel',e=>{
      const delta=e.deltaX||e.deltaY;
      if(!delta||e.ctrlKey||strip.scrollWidth<=strip.clientWidth)return;
      e.preventDefault();
      strip.scrollLeft+=delta*(e.deltaMode===1?24:e.deltaMode===2?strip.clientWidth:1);
    },{passive:false});
    add.onclick=()=>{
      if(!ITEM_DRAG.returnHeld())return;
      const input=document.createElement('input');
      input.maxLength=48;
      input.setAttribute('aria-label','新田地名称');
      input.value=FARM_FIELDS.defaultName(S);
      UI_KIT.createForm(host,add,[input],()=>{
        if(!ITEM_DRAG.returnHeld())return false;
        onSelect(FARM_FIELDS.create(S,input.value));
        save?.();
        render();
      });
    };
    render();
  }
  root.FARM_FIELD_BAR={mount};
})(typeof window!=='undefined'?window:globalThis);
