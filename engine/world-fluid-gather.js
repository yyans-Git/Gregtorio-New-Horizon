(function(root){
 'use strict';
 const fields=Object.freeze({get_water:'riverWater',get_lava:'caveLava',get_nether_lava:'netherLava'});
 const sources=Object.freeze(Object.keys(fields));
 const slotKinds=['input','output'];
 const supports=id=>Object.hasOwn(fields,id);
 const canUse=(S,id)=>supports(id)&&TRAVEL.can(S,ACTIVITIES.definitions[id].dim);
 const storage=(S,id)=>supports(id)?S[fields[id]]:undefined;
 const ref=(id,kind)=>supports(id)?{type:fields[id],kind}:null;
 let registry, containers;
 function indexContainers(){
  if(containers&&registry===GD.containerRegistry)return;
  registry=GD.containerRegistry;
  containers=new Map();
  for(const pair of registry||[]){
   if(!(pair.amount>0))continue;
   if(!containers.has(pair.fluid))containers.set(pair.fluid,{empty:new Map(),filled:new Set()});
   const {empty,filled}=containers.get(pair.fluid);
   const from=CONTENT.canonicalKey(pair.empty), to=CONTENT.canonicalKey(pair.filled);
   if(!empty.has(from))empty.set(from,to);
   filled.add(to);
  }
 }
 function pairs(id){indexContainers();return containers.get(ACTIVITIES.definitions[id]?.fluidSource);}
 function emptyKeys(id){var keys=Array.from(pairs(id)?.empty.keys()||[]),universal='IC2:itemFluidCell@0';return filledKey(id,universal)?Array.from(new Set(keys.concat(universal))):keys;}
 function filledKey(id,key){var fluid=ACTIVITIES.definitions[id]?.fluidSource;return pairs(id)?.empty.get(CONTENT.canonicalKey(key))||(fluid&&root.FLUID_CONTAINER_ITEMS?.gatherKey(key,fluid));}
 function isFilled(id,key){var info=root.FLUID_CONTAINER_ITEMS?.cell(key);return !!pairs(id)?.filled.has(CONTENT.canonicalKey(key))||!!info?.amount&&info.fluid===ACTIVITIES.definitions[id]?.fluidSource;}
 function accepts(id,stack){return !!stack&&!GTTransactions.isInstance(stack)&&!!filledKey(id,stack.k);}
 function owns(action){return action.type==='gather'&&supports(action.src)&&action[fields[action.src]]===true;}
 function pending(S,id){return (S.actionQueue||[]).find(a=>a.src===id&&owns(a));}
 function resume(S,id){
  const input=storage(S,id)?.input;
  if(!canUse(S,id)||!accepts(id,input)||pending(S,id))return false;
  ACTION_QUEUE.enqueue(S,{type:'gather',src:id,[fields[id]]:true,target:input.n,done:0,prog:0});
  return true;
 }
 function setInput(S,id,slots,value){
  const prior=slots.input;
  slots.input=value;
  const action=pending(S,id);
  if(action){
   if(!value){ACTION_QUEUE.cancel(S,action.queueId);return;}
   action.target=action.done+value.n;
   if(CONTENT.canonicalKey(prior?.k)!==CONTENT.canonicalKey(value.k))action.prog=0;
  }else if(value&&(value.n>(prior?.n||0)||prior?.k!==value.k)){
   resume(S,id);
  }
 }
 function step(S,action,dt,period){
  if(!canUse(S,action.src)){action.blocked='DIMENSION';return;}
  const slots=storage(S,action.src);
  const key=slots?.input&&filledKey(action.src,slots.input.k);
  if(!key){action.complete=true;return;}
  const cap=CORE.maxStack(key);
  const hasRoom=()=>!slots.output||slots.output.k===key&&slots.output.n<cap;
  if(!hasRoom()){action.blocked='BUFFER';return;}
  delete action.blocked;
  action.prog=GAME_TIME.elapsed(S,action.prog,period,dt);
  while(action.prog+1e-9>=period&&slots.input&&hasRoom()){
   if(--slots.input.n===0)slots.input=null;
   slots.output={k:key,n:(slots.output?.n||0)+1};
   action.done++;
   action.prog=Math.max(0,action.prog-period);
  }
 }
 for(const [id,field] of Object.entries(fields)){
  ITEM_TRANSFER.register(field,function(S,r){
   if(!slotKinds.includes(r.kind))return null;
   return {
    get:()=>storage(S,id)?.[r.kind]||null,
    set:value=>{
     const slots=S[field]||(S[field]={input:null,output:null});
     if(r.kind==='input')setInput(S,id,slots,value);else slots.output=value;
    },
    accepts:stack=>r.kind==='input'&&canUse(S,id)&&accepts(id,stack)
   };
  });
 }
 STATE_SCHEMA.register('world-fluid-gather',Object.values(fields));
 ITEM_STORES.registerState('world-fluid-gather',S=>sources.flatMap(id=>{
  const slots=storage(S,id);
  return slots?[ITEM_STORES.view('world:'+fields[id],slots,slotKinds.map(kind=>slots[kind]),{recover:false})]:[];
 }));
 root.WORLD_FLUID_GATHER={sources,supports,canUse,storage,ref,emptyKeys,isFilled,owns,pending,resume,step,accepts};
})(typeof window!=='undefined'?window:globalThis);
