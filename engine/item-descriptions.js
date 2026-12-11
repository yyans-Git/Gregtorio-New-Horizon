(function(root){
 var providers=new Map();
 'use strict';var formulas=new Map(),custom=new Map(),prefixes=['ingotHot','dustTiny','dustSmall','dustImpure','dustPure','crushedCentrifuged','crushedPurified','crushed','plateDense','plateDouble','plateTriple','plateQuadruple','plateQuintuple','stickLong','gearGtSmall','gemExquisite','gemFlawless','gemFlawed','gemChipped','springSmall','dust','ingot','plate','foil','bolt','screw','ring','stick','gearGt','gem','nugget','block','lens','cellMolten','cellPlasma','cell','wireFine','wireGt01','wireGt02','wireGt04','wireGt08','wireGt12','wireGt16','cableGt01','cableGt02','cableGt04','cableGt08','cableGt12','cableGt16','itemCasing','rotor','spring','round'];
 Object.keys(CONTENT.data.ore).forEach(function(tag){var prefix=prefixes.find(function(p){return tag.startsWith(p)&&GD.materialInfo[tag.slice(p.length)];});if(!prefix)return;var value=GD.materialInfo[tag.slice(prefix.length)].formula;if(!value)return;CONTENT.data.ore[tag].forEach(function(i){formulas.set(CONTENT.canonicalKey(CONTENT.data.items[i].k),value);});});
 Object.keys(GD.logisticsDefinitions).forEach(function(k){var d=GD.logisticsDefinitions[k],info=GD.materialInfo[d.material];if(info&&info.color)d.color=info.color;});
 function hatchCapacity(k,installed){
  var s=root.MULTIBLOCKS?.spec(k);
  if(!s||s.stocking||s.type==='feedthrough'&&!installed)return '';
  var lines=[],format=function(n){return n.toLocaleString('zh-CN');};
  if(s.patternSlots)lines.push(format(s.patternSlots)+' 格'+(s.slots?' + '+format(s.slots)+' 格':''));
  else if(s.slots>0)lines.push(format(s.slots)+' 格');
  if(s.capacity>0)lines.push((s.fluidSlots>1?s.fluidSlots+' × ':'')+format(s.capacity)+' mB');
  if(s.energyCapacity>0)lines.push(format(s.energyCapacity)+' EU');
  return lines.join('\n');
 }
 function transport(k){
  var d=GD.logisticsDefinitions[CONTENT.canonicalKey(k)];
  if(!d)return '';
  var format=function(n){return n.toLocaleString('zh-CN');};
  if(d.kind==='wire')return ['电压 '+format(d.voltage)+' EU/t','电流 '+d.amperage+' A','线损 '+d.loss+' EU/格'].join('\n');
  if(d.kind==='item')return ['每次 '+d.slots+' 组',
   '输送速度 '+format(d.slots*GAME_TIME.TPS/d.period)+' 组/s'].join('\n');
  if(d.kind==='fluid'){
   var rate=d.rate*GAME_TIME.TPS/SIMULATION.LOGISTICS_INTERVAL_TICKS;
   return ['容量 '+(d.channels>1?d.channels+' × ':'')+format(d.capacity)+' mB',
     '输送速度 '+format(rate)+' mB/s'+(d.channels>1?'（每通道）':'')].join('\n');
  }
  return '';
 }
 function description(k,installed){
  k=CONTENT.canonicalKey(k);
  if(custom.has(k))return custom.get(k);
  var lines=[],specs=transport(k);
  if(specs)lines.push(specs);
  var cell=root.FLUID_CONTAINER_ITEMS?.cellText(k);if(cell)lines.push(cell);
  var capacity=hatchCapacity(k,installed);if(capacity)lines.push(capacity);
  var formula=formulas.get(k);if(formula)lines.push(formula);
  return lines.join('\n');
 }
 (GD.veins||[]).forEach(function(v){if(/[A-Za-z]/.test(v.name)){var name=GD.items[v.ores[0].key];if(name)v.name=name.replace(/矿石$/,'')+'矿脉';}});
 providers.set('reactor-fuel',function(stack){return root.REACTOR?.fuelLife(stack);});
 root.ITEM_DESCRIPTIONS={get:description,transport:transport,set:function(k,text){custom.set(CONTENT.canonicalKey(k),String(text));},formula:function(k){return formulas.get(CONTENT.canonicalKey(k))||'';},register:function(id,provider){if(providers.has(id)||typeof provider!=='function')throw Error('Invalid item description provider');providers.set(id,provider);},stack:function(stack){if(!stack)return'';return Array.from(providers.values()).map(function(fn){return fn(stack);}).filter(Boolean).join('\n');}};
})(typeof window!=='undefined'?window:globalThis);
