(function (root) {
  'use strict';
  const empty = Object.freeze([]);
  let context = null, store = null, lastPoll = -Infinity;

  function enter(S,machine) {
    context=CRAFTING_STATION_LINKS.link(S,machine);
    store=null;
    lastPoll=-Infinity;
    return Boolean(context);
  }

  function leave() {
    context=store=null;
  }

  function refresh(S,changed,force = false) {
    const banner = document.querySelector('[data-craft-station-banner]');
    if (context && (force || performance.now()-lastPoll>=350)) {
      lastPoll=performance.now();
      const current=CRAFTING_STATION_LINKS.available(S,context);
      const stamp=current&&JSON.stringify(current);
      if (store?.stamp!==stamp) {
        if (current) store={...current,stamp};
        else leave();
        changed();
      }
    }
    banner.hidden=!context;
    if (context) {
      const label='合成站（连接 '+(store?.count||0)+' 个储物设备）';
      const title=banner.querySelector('span');
      if (title.textContent!==label) title.textContent=label;
    }
  }

  function bookmarks(S,byId) {
    return [...new Set((S.jei?.bookmarks||[]).map(b=>byId.get(b.recipeId)).filter(Boolean))];
  }

  function capture(S) {
    return CRAFTING_STATION_LINKS.capture(S,context);
  }

  function command(S,recipe,{processor,byId,operation,batches=1,preferMaterials=false}) {
    const tx=capture(S);
    if (!tx) return {ok:false,code:'SOURCE_CHANGED'};
    if (operation==='fill') {
      const [inv,slots,linked]=tx.stock.storages;
      const tools=tx.stock.tools;
      const draft={inv,tools,bench:S.bench,workbench:{slots}};
      const result=MANUAL_WORKBENCH.fill(draft,recipe,[linked],preferMaterials?MANUAL_WORKBENCH.planPreferred:undefined);
      if (!result.ok) return result;
      return tx.commit({storages:[inv,slots,linked],tools})?result:{ok:false,code:'SOURCE_CHANGED'};
    }
    const config={processor,bench:!!context||S.bench>0,batches};
    const selected=operation==='make'?empty:bookmarks(S,byId);
    if (operation==='count') {
      config.batches=CRAFTING_CHAIN.MAX_BATCHES;
      const current=CRAFTING_CHAIN.plan(S,recipe,tx.stock,config);
      const automatic=selected.length?CRAFTING_CHAIN.plan(S,recipe,tx.stock,{...config,bookmarks:selected}):current;
      return {ok:true,current:current.made||0,automatic:automatic.made||0,
        limited:[current,automatic].some(result=>result.code==='LIMIT'||result.stopped==='LIMIT')};
    }
    const result=CRAFTING_CHAIN.plan(S,recipe,tx.stock,{...config,bookmarks:selected,reportShortages:operation==='auto'});
    if (!result.ok) return result;
    return tx.commit(result)?result:{ok:false,code:'SOURCE_CHANGED'};
  }

  root.CRAFTING_AUTO_UI = {enter,leave,refresh,active:()=>Boolean(context),linked:()=>store?.items||empty,
    command,shortageGroups:CRAFTING_CHAIN.shortageGroups};
})(globalThis);
