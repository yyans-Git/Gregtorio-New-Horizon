(function(root){
 'use strict';
 var TX=root.GTTransactions,MAX_STEPS=4000,MAX_DEPTH=96,MAX_COUNT=64;
 function canonical(k){return root.CONTENT.canonicalKey(k);}
 function count(arr,k){var n=0;for(var i=0;i<arr.length;i++){var s=arr[i];if(s&&s.k&&canonical(s.k)===k)n+=s.n==null?1:s.n;}return n;}
 function total(storages,k){var n=0;storages.forEach(function(arr){n+=count(arr,k);});return n;}
 function cloneState(storages,tools){return {storages:storages.map(TX.clone),tools:TX.clone(tools||{})};}
 function bookmarkIndex(recipes){
  var index=new Map();
  (recipes||[]).forEach(function(r){
   if(!r||!r.out||root.MANUAL_WORKBENCH&&!MANUAL_WORKBENCH.acceptsRecipe(r))return;
   var k=canonical(r.out),list=index.get(k);if(!list)index.set(k,list=[]);if(!list.some(function(x){return x.id===r.id;}))list.push(r);
  });
  return index;
 }
 function plan(S,target,options){
  options=options||{};var processor=options.processor;
  if(!processor||!target||!target.slots)return{ok:false,code:'RECIPE'};
  var state=options.state,storages=state?state.storages:(options.storages||[]).map(TX.clone),tools=state?state.tools:TX.clone(options.tools||{});
  var outBoxes=options.outputBoxes||storages.map(function(_,i){return i;}),retBoxes=options.returnBoxes||outBoxes,index=bookmarkIndex(options.bookmarks),steps=[],missing=[],stepCount=0;
  function snapshot(){return{storages:storages.map(TX.clone),tools:TX.clone(tools),steps:steps.slice(),missing:missing.slice()};}
  function restore(s){storages=s.storages;tools=s.tools;steps=s.steps;missing=s.missing;}
  function have(k){return total(storages,k);}
  function matched(alt){
   for(var a=0;a<storages.length;a++)for(var i=0;i<storages[a].length;i++){var s=storages[a][i];if(s&&s.k&&root.CONTENT.matches(alt,s.k)&&(s.n==null?1:s.n)>0)return canonical(s.k);}
   return null;
  }
  function choose(slot,chain){
   for(var i=0;i<slot.length;i++){var hit=matched(slot[i]);if(hit)return hit;}
   for(var j=0;j<slot.length;j++){var k=slot[j];if(index.has(canonical(k))&&ensure(k,1,chain))return k;}
   return null;
  }
  function craft(recipe,chain){
   if(stepCount++>=MAX_STEPS||chain.length>=MAX_DEPTH)return false;
   var i,slot,kind,needs=new Map(),slots=recipe.slots||[];
   for(i=0;i<slots.length;i++){
    slot=slots[i];kind=processor.slotKind(slot);
    if(kind.tool||kind.retained||(recipe.flags&&recipe.flags.nonConsumedSlots||[]).indexOf(i)>=0)continue;
    var alt=choose(slot,chain);
    if(!alt)return false;
    var k=canonical(alt);needs.set(k,(needs.get(k)||0)+1);
   }
   var ok=true;
   needs.forEach(function(n,k){if(!ensure(k,n,chain))ok=false;});
   if(!ok)return false;
   var planned=processor.plan(recipe,storages,tools,{state:S,bench:!!options.bench,toolOnlyBoxes:options.toolOnlyBoxes||[1],outputBoxes:outBoxes,returnBoxes:retBoxes,requireOutputSpace:true});
   if(!planned.ok)return false;
   processor.commit(planned,storages,tools);steps.push({recipe:recipe,id:recipe.id});return true;
  }
  function ensure(k,n,chain){
   var current=have(k);if(current>=n)return true;
   if(chain.indexOf(k)>=0){missing.push({k:k,n:n-current});return false;}
   var choices=index.get(k)||[];
   if(!choices.length){missing.push({k:k,n:n-current});return false;}
   for(var i=0;i<choices.length;i++){
    var snap=snapshot(),recipe=choices[i],batches=Math.ceil((n-current)/Math.max(1,recipe.n||1)),good=true;
    for(var b=0;b<batches&&good;b++)good=craft(recipe,chain.concat(k));
    if(good&&have(k)>=n)return true;
    restore(snap);
   }
   return false;
  }
  var ok=craft(target,[]);
  if(!ok)return{ok:false,code:missing.length?'MISSING':'INPUT',missing:missing.slice(0,16)};
  if(state){state.storages=storages;state.tools=tools;}
  return{ok:true,steps:steps,missing:[]};
 }
 function estimate(S,target,options){
  options=options||{};var max=Math.max(1,Math.min(MAX_COUNT,options.max||MAX_COUNT)),state=cloneState(options.storages||[],options.tools||{}),made=0;
  for(var i=0;i<max;i++){var result=plan(S,target,Object.assign({},options,{state:state}));if(!result.ok)break;made++;}
  return made;
 }
 function material(S,key,options){
  options=options||{};var processor=options.processor,k=canonical(key);
  if(!processor)return 0;
  var recipes=(options.bookmarks||[]).filter(function(r){return r&&canonical(r.out)===k&&(!root.MANUAL_WORKBENCH||MANUAL_WORKBENCH.acceptsRecipe(r));});
  if(!recipes.length)return 0;
  var max=Math.max(1,Math.min(MAX_COUNT,options.max||MAX_COUNT)),best=0;
  var initial=cloneState(options.storages||[],options.tools||{});
  recipes.forEach(function(recipe){
   var state=cloneState(initial.storages,initial.tools),made=0;
   for(var i=0;i<max;i++){
    var result=plan(S,recipe,Object.assign({},options,{state:state,bookmarks:options.bookmarks}));
    if(!result.ok)break;
    made+=recipe.n||1;
   }
   if(made>best)best=made;
  });
  return best;
 }
 function execute(S,plan,options){
  options=options||{};var processor=options.processor,storages=options.storages||[],tools=options.tools||{},made=0,produced=[];
  if(!processor||!plan||!plan.ok||!Array.isArray(plan.steps))return{ok:false,code:'PLAN',made:0,produced:[]};
  var outBoxes=options.outputBoxes||storages.map(function(_,i){return i;}),retBoxes=options.returnBoxes||outBoxes;
  for(var i=0;i<plan.steps.length;i++){
   var planned=processor.plan(plan.steps[i].recipe,storages,tools,{state:S,bench:!!options.bench,toolOnlyBoxes:options.toolOnlyBoxes||[1],outputBoxes:outBoxes,returnBoxes:retBoxes,requireOutputSpace:true});
   if(!planned.ok)return{ok:false,code:planned.code||'INPUT',made:made,produced:produced};
   processor.commit(planned,storages,tools);produced=produced.concat(planned.produced||[]);made++;
   if(options.afterCommit)options.afterCommit(S);
  }
  return{ok:true,made:made,produced:produced};
 }
 root.CRAFTING_CHAIN={plan:plan,estimate:estimate,material:material,execute:execute,MAX_COUNT:MAX_COUNT};
})(typeof window!=='undefined'?window:globalThis);
