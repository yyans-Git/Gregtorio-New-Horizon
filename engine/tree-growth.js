(function(root){
 'use strict';
 const controller='gregtech:gt.blockmachines@836';
 const casing='miscutils:gtplusplus.blockcasings.2@15';
 const map='gtpp.recipe.treefarm';
 const species=[
  {key:'minecraft:sapling@0',label:'橡木',log:'minecraft:log@0',leaf:'minecraft:leaves@0',fruit:'minecraft:apple@0'},
  {key:'IC2:blockRubSapling@0',label:'橡胶木',log:'IC2:blockRubWood@0',leaf:'IC2:blockRubLeaves@0',fruit:'IC2:itemHarz@0'},
  {key:'GalaxySpace:barnardaCsapling@0',label:'巴纳德 C 树木',log:'GalaxySpace:barnardaClog@0',leaf:'GalaxySpace:barnardaCleaves@0'},
  {key:'miscutils:blockPineSapling@0',label:'GT++ 松木',log:'miscutils:blockPineLogLog@0',leaf:'miscutils:blockPineLeaves@0',fruit:'miscutils:item.BasicAgrichemItem@24'}
 ];
 const byKey=new Map(species.map(tree=>[tree.key,tree]));
 const toolModes=[
  {output:'log',amount:5,tools:{saw:1},gt:{10:1,110:4,112:4,114:4,140:2,142:2,144:2,180:1,188:1}},
  {output:'key',amount:5,tools:{branchcutter:1},gt:{30:1,180:1,182:1},exact:{'Forestry:grafter@0':4,'Forestry:grafterProven@0':4}},
  {output:'leaf',amount:2,tools:{wirecutter:2},gt:{26:2,180:1,192:2},exact:{'minecraft:shears@0':1}},
  {output:'fruit',amount:1,tools:{knife:1},gt:{34:1,180:1,186:1}}
 ];
 const portTypes=['energy','itemIn','itemOut'];
 const name='原木拟生场';

 function toolMultiplier(key,mode){
  const base=CONTENT.baseKey(key);
  const tool='gregtech:gt.metatool.01@';
  return mode.exact?.[base] || (base.startsWith(tool) && mode.gt[base.slice(tool.length)]) ||
   mode.tools[CRAFT_TOOLS.type(key)] || 0;
 }

 function canUse(key){
  return toolModes.some(mode=>toolMultiplier(key,mode)>0);
 }

 function select(machine,key){
  if (machine.k!==controller || !byKey.has(key)) return false;
  machine.treeSpecies=key;
  return true;
 }

 function choices(machine,tree){
  const tools=MULTIBLOCKS.ports(machine)
    .filter(port=>MULTIBLOCKS.spec(port.k)?.type==='itemIn')
    .flatMap(port=>port.items||[])
    .filter(CRAFT_TOOLS.usable);
  return toolModes.flatMap(mode=>{
   const output=tree[mode.output];
   if (!output) return [];
   const multiplier=tools.reduce((best,stack)=>Math.max(best,toolMultiplier(stack.k,mode)),0);
   return multiplier ? [{k:CONTENT.canonicalKey(output),n:mode.amount*multiplier}] : [];
  });
 }

 function proposal(machine,tree,outputs){
  const voltage=STRUCTURES.instance(machine).volt;
  const tier=Math.max(1,DEFS.recipeTier(voltage));
  const factor=2*tier*tier-2*tier+5;
  return {id:'tree-growth:'+tree.key,map:map,enabled:true,fake:false,
   durationTicks:100,eut:Math.floor(voltage*0.9375),
   in:[],fin:[],req:[],out:outputs.map(stack=>({k:stack.k,n:stack.n*factor})),fout:[]};
 }

 GD.items[controller]=name;
 (GD.recipeMapLabels ||= {})[map]=name;
 MULTIBLOCK_CATALOG.basic({
  id:'tree_growth_simulator',name:name,meta:836,map:map,pattern:['sss','sCs','sss'],
  parts:()=>[{k:casing,n:25}],materialKey:()=>casing,minCasing:8,muffler:true,
  defaultPorts:[71,81],portRequirements:{energy:1,itemIn:1,itemOut:1},
  allowed:(_machine,_face,spec)=>!spec.steamComponent&&portTypes.includes(spec.type),
  definition:{behavior:'tree_growth_simulator',tier:1,volt:DEFS.voltOf(1),noOverclock:true,
   controllerCircuit:false,uiPanels:['tree_growth']}
 });
 ENGINE.registerBehavior('tree_growth_simulator',{
  acceptsItem:(_machine,key)=>canUse(key),
  acceptsFluid:()=>false,
  tick:function(machine,context){
   if (!machine.structure?.formed) return false;
   if (!machine.job){
    const tree=byKey.get(machine.treeSpecies);
    if (!tree){
     machine.status={code:'SOURCE',text:'请选择树种'};
     return false;
    }
    const outputs=choices(machine,tree);
    if (!outputs.length){
     machine.status={code:'ITEM_INPUT',text:'需要采伐工具'};
     return false;
    }
    if (!ENGINE.batch.start(machine,proposal(machine,tree,outputs),context.world,{parallelCount:1,skipBatch:true})) return false;
   }
   return ENGINE.batch.tick(machine,context.world);
  }
 });
 const idle='modicons/front/tree_growth_simulator.png';
 const active='modicons/front/tree_growth_simulator_active.png';
 (GD.faceIcons ||= {})[controller]=idle;
 (GD.gridFaceIcons ||= {})[controller]=idle;
 (GD.workingFaces ||= {})[controller]={idle:idle,active:active};
 (GD.nativeBlockFaces ||= {})[casing]='modicons/front/tree_growth_casing.png';
 GD.gridFaceIcons[casing]=GD.nativeBlockFaces[casing];
 DEFS.rebuild();

 RESOURCE_UI.registerPanel('tree_growth',function(host,machine,_state,save){
  const label=document.createElement('label');
  const picker=document.createElement('select');
  picker.setAttribute('aria-label','树种');
  picker.append(new Option('选择树种',''));
  picker.options[0].disabled=true;
  species.forEach(tree=>picker.append(new Option(tree.label,tree.key)));
  picker.value=byKey.has(machine.treeSpecies)?machine.treeSpecies:'';
  picker.onchange=function(){
   if (select(machine,picker.value) && save) save();
  };
  label.append('树种 ',picker);
  host.append(label);
 });
 root.TREE_GROWTH={species:species,select:select};
})(typeof window!=='undefined'?window:globalThis);
