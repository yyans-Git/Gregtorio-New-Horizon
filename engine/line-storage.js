(function(root){
 'use strict';
 var specs=Object.create(null),hopper='minecraft:hopper@0';
 var outletArt={1:'modicons/face/minecraft_hopper_right.png',3:'modicons/face/minecraft_hopper_left.png'};
 var rows=[['minecraft:chest@0',27],['minecraft:trapped_chest@0',27],['IronChest:BlockIronChest@0',54],['IronChest:BlockIronChest@1',81],['IronChest:BlockIronChest@2',108],['IronChest:BlockIronChest@3',45],['IronChest:BlockIronChest@4',72],['IronChest:BlockIronChest@5',108],['IronChest:BlockIronChest@6',108],['IronChest:BlockIronChest@7',1,'minecraft:dirt@0'],['IronChest:BlockIronChest@9',135],['dreamcraft:BabyChest@0',1],['ExtraUtilities:chestMini@0',1],['appliedenergistics2:tile.BlockSkyChest@0',36],['appliedenergistics2:tile.BlockSkyChest@1',36],['avaritiaddons:CompressedChest@0',243],[hopper,5]];
 rows.forEach(function(row){var k=row[0],item=CONTENT.item(k);if(!item||!GD.items[k]||!CONTENT_SCOPE.allowed(k))return;var name=GD.items[k],id='line_container_'+Object.keys(specs).length,slots={in:row[1],out:0,fluid:0};specs[k]={slots:row[1],only:row[2],hopper:k===hopper};
  GD.extraMachineDefinitions.push(Object.assign({key:k,cat:id,cn:name,entityName:name,tag:k===hopper?'漏斗':'箱子',tier:0,volt:0,behavior:'item_container',recipeMap:'none:storage',slots:slots,storage:true,preserveItemSlots:true,fluidInputTanks:[],fluidOutputTanks:[],energyCapacity:0,startEnergy:0,amperage:0,autoItems:false,autoFluids:false,noFaceSettings:true,supportsCovers:false,runSwitch:false,controlCircuit:false,resetOnDismantle:true,windowWidth:380},k===hopper?{noFaceSettings:false,storageItemOutlet:true,fixedItemInputFace:0,outputFaces:[1,2,3],defaultOutputFace:2}:{}));
  GD.machines.cats.push({id:id,cn:name,slots:slots,tiers:[{t:0,k:k,name:name,tag:k===hopper?'漏斗':'箱子'}]});
 });DEFS.rebuild();
 function spec(m){return m&&specs[CONTENT.canonicalKey(m.k)];}
 function accepts(m,k){var s=spec(m);return!!s&&(!s.only||CONTENT.canonicalKey(k)===s.only);}
 function ensure(m){
  var s=spec(m);if(!s)return;
  var arr=m.ins||(m.ins=[]);while(arr.length<s.slots)arr.push(null);
  m.autoItems=m.autoFluids=m.auto=false;
  if(!s.hopper)return;
  var d=DEFS.of(m.k);
  // Old hoppers always pushed down. Their saved generic face and output flag were unused.
  if(typeof m.hopperAutoOutput!=='boolean'){m.hopperAutoOutput=true;m.outFace=d.defaultOutputFace;}
  m.outFace=DEFS.outputFace(d,m.outFace);
  m.allowInputFromOutputSide=false;
  m.hopperCooldown=Math.max(0,Math.min(8,Math.floor(m.hopperCooldown||0)));
 }
 function face(m){return spec(m)?.hopper?outletArt[m.outFace]:undefined;}
 function setOutlet(S,m,side){
  var d=DEFS.of(m.k);
  if(!spec(m)?.hopper||!DEFS.canSetOutputAt(d,side))return false;
  ensure(m);
  if(m.outFace===side)return true;
  m.outFace=side;
  if(S.fx?.autoConnect&&ENTITIES.isGrid(m)){
   var board=BLUEPRINTS.active(S);
   if(board.id===m.location?.blueprintId){
    var cell=TRANSPORT_PORTS.near(m.x+','+m.y,side);
    if(board.item[cell])PIPE_CONNECTIONS.set(S,'item',cell,(side+2)%4,true);
   }
  }
  return true;
 }
 function handle(m,s){return TRANSPORT_PORTS.itemHandler(m.ins,CORE.slotBox(m.ins),m,function(direction){if(s.hopper&&direction==='import')m.hopperCooldown=8;});}
 TRANSPORT_PORTS.register({
  supports:function(c){
   var m=c.index[c.cell],s=spec(m);
   if(!s)return undefined;
   if(c.kind!=='item')return false;
   if(!s.hopper)return true;
   var outlet=typeof m.hopperAutoOutput==='boolean'?m.outFace:2;
   return c.side===0||c.side===outlet;
  },
  resolve:function(c){
   var m=c.index[c.cell],s=spec(m);
   if(!s)return undefined;
   if(c.kind!=='item'||!TRANSPORT_PORTS.coverAllows(m,c.side,'item',c.direction))return null;
   var input=c.direction==='import';
   if(input&&(!c.payload||!accepts(m,c.payload.k)))return null;
   ensure(m);
   if(s.hopper&&c.side!==(input?0:m.outFace))return null;
   return handle(m,s);
  }
 });
 function transfer(N,b,idx,fromCell,fromSide,toCell,toSide,tick,budgets){
  var from=N.port(b,idx,fromCell,fromSide,'item','export');if(!from||!from.box)return 0;
  for(var i=0;i<from.box.arr.length;i++){var item=from.box.arr[i];if(!item)continue;var to=N.port(b,idx,toCell,toSide,'item','import',item);if(!to||to.route!=null&&!PIPE_CONNECTIONS.connected(b,'item',toCell,toSide,idx))continue;var n=N.sendItem(b,tick,idx,budgets,from,i,to,null,1);if(n)return n;}return 0;
 }
 function tick(f,tick){
  var boards=f.blueprints?BLUEPRINTS.networkViews(f):[f],N=ENGINE.networks,moved=0;
  boards.forEach(function(b){var list=(b.machines||[]).filter(function(m){return ENTITIES.isGrid(m)&&spec(m)&&spec(m).hopper;});if(!list.length)return;
   list.forEach(function(m){ensure(m);if(m.hopperCooldown>0)m.hopperCooldown--;});
   var ready=list.filter(function(m){return!m.hopperCooldown;});if(!ready.length)return;var idx=N.grid(b),budgets=N.itemBudgets(b,tick);
   ready.sort(function(a,b){return b.y-a.y||a.x-b.x;}).forEach(function(m){
    if(m.hopperCooldown)return;
    var cell=m.x+','+m.y,side=m.outFace,n=0;
    if(m.hopperAutoOutput)n=transfer(N,b,idx,cell,side,TRANSPORT_PORTS.near(cell,side),(side+2)%4,tick,budgets);
    n+=transfer(N,b,idx,TRANSPORT_PORTS.near(cell,0),2,cell,0,tick,budgets);
    if(n){m.hopperCooldown=8;moved+=n;}
   });
  });return moved;
 }
 ENGINE.registerBehavior('item_container',{
  slotAccepts:function(m,i,s){return LINE_STORAGE.accepts(m,s.k);},ensure:ensure,tick:function(m){m.status={code:'STORAGE',text:'储存物品'};return false;},acceptsItem:accepts});
 root.LINE_STORAGE={spec:spec,ensure:ensure,face:face,setOutlet:setOutlet,keys:Object.keys(specs),accepts:accepts,tick:tick};
})(typeof window!=='undefined'?window:globalThis);
