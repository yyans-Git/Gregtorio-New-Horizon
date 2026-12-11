(function(root){'use strict';
 var layouts={"blastfurnace":{"id":"ebf","rows":["sss","ccc","ccc","sCs"]},"vacuumfreezer":{"id":"vacuum","rows":["sss","sCs","sss"]},"implosioncompressor":{"id":"implosion","rows":["sss","sCs","sss"]},"pyrolyseoven":{"id":"pyro","rows":["sssss","scccs","scccs","ssCss"]},"industrialmultismelter":{"id":"multismelter","rows":["sss","ccc","sCs"]},"industrialsifter":{"id":"sifter","rows":["sssss","sqqqs","ssCss"]},"primitiveblastfurnace":{"id":"primitive","rows":["sss","sss","sCs","sss"]},"industrialextractor":{"id":"extractor","rows":["sssss","gpppg","ssCss"]},"steamgrinder":{"id":"steamgrinder","rows":["sss","srs","sCs"]},"steamsquasher":{"id":"steamsquasher","rows":["sss","shs","shs","sCs"]},"steamcentrifuge":{"id":"steamcentrifuge","rows":["sssss","srrrs","ssCss"]},"steamwasher":{"id":"steamwasher","rows":["sssss","sgggs","sgggs","ssCss"]},"steamhammer":{"id":"steamhammer","rows":["sssss","shhhs","sfffs","ssCss"]},"steammixer":{"id":"steammixer","rows":["sssss","sgpgs","sgpgs","ssCss"]},"steamfuser":{"id":"steamfuser","rows":["sss","sgs","sgs","sCs"]},"steampump":{"id":"steampump","rows":["fff","fpf","fpf","sCs"]},"distillationtower":{"id":"tower","rows":["sss","sss","sss","sss","sss","sss","sss","sss","sss","sss","sss","sCs"]},"largechemicalreactor":{"id":"lcr","rows":["sss","sCs","sss"]},"oilcracker":{"id":"cracker","rows":["scscs","scCcs","scscs"]},"chemicalplant":{"id":"chemicalplant","rows":["sssss","scccs","sppps","smmms","ssCss"]},"biovat":{"id":"biovat","rows":["sssss","sgggs","sgggs","ssCss"]},"brewery":{"id":"brewery","rows":["sss","sgs","sgs","sgs","sCs"]},"industrialcanner":{"id":"canner","rows":["sssss","sppps","ssCss"]},"largeboiler_bronze":{"id":"gtboiler","rows":["sss","sps","sps","sps","bCb"]},"rcboiler":{"id":"rcboiler","rows":["sss","sss","sss","sss","bFb"]},"railcraft_cokeoven":{"id":"coke","rows":["sss","sFs","sss"]},"advancedcoke":{"id":"advancedcoke","rows":["sss","sss","sFs","sss"]},"rcoven":{"id":"rcoven","rows":["ss","Fs"]},"turbine":{"id":"turbine","rows":["sssss","Cuuus","sssss"]},"oilrig":{"id":"oilrig","rows":["fff","fpf","fpf","sss","sCs"]},"algae":{"id":"algae","rows":["sssss","saaas","saaas","saaas","ssCss"]},"rctank":{"id":"rctank","rows":["sssss","sgggv","vgggs","sgggs","sssss"]},"railcraft_water_collector":{"id":"watercollector","rows":["sss","sss","sss"]},"cleanroom":{"id":"cleanroom","rows":["sssCsss","s.....s","s.....s","s.....s","s.....s","s.....s","sssssss"]},"smeltery":{"id":"smeltery","rows":["sssss..","sgggdJB","sgggdJT","ssCts.."]},"megaebf":{"id":"megaebf","rows":["sssssss","sgggggs","sgcccgs","sgcccgs","sgggggs","sssCsss"]},"megafreezer":{"id":"megafreezer","rows":["sssss","sssss","ssCss","sssss","sssss"]},"megatower":{"id":"megatower","rows":["sssss","sssss","sssss","sssss","sssss","sssss","sssss","sssss","sssss","sssss","sssss","ssCss"]},"largeboiler_steel":{"id":"gtboiler","rows":["sss","sps","sps","sps","bCb"]}};
 function layout(m){var p=STRUCTURES.profile(m);return (!p?.native29&&layouts[DEFS.of(m.k).structureProfile])||(p&&p.visualPattern?{id:p.visualId||p.id,rows:typeof p.visualPattern==='function'?p.visualPattern(m):p.visualPattern}:null);}
 function selfDrawn(k){return !!((root.GD&&GD.selfDrawnMultiblocks)||[]).some(function(x){return x===k;});}
 function missing(m){var d=DEFS.of(m.k),p=STRUCTURES.profile(m);return !!(d&&d.multiblock&&!selfDrawn(m.k)&&!layouts[d.structureProfile]&&!(p&&p.visualPattern));}
 function cell(m,c){if(c.lx!=null)c=Object.assign({},c,{dx:c.lx,dy:c.ly});var l=layout(m),s=MULTIBLOCKS.shape(m);if(!l)return null;if(s.room)return c.dx===s.cx&&c.dy===s.cy?'C':'s';if(DEFS.of(m.k).layeredOutputs)return c.dy===s.h-1&&c.dx===s.cx?'C':'s';return l.rows[c.dy]&&l.rows[c.dy][c.dx]||'s';}
 // Special painted faces present in modicons/phase84. Other roles use their actual block material.
 var paintedFaces={
  B:new Set('smeltery'.split(' ')),
  F:new Set('advancedcoke coke rcboiler rcoven'.split(' ')),
  J:new Set('smeltery'.split(' ')),
  a:new Set('algae'.split(' ')),
  b:new Set('gtboiler rcboiler'.split(' ')),
  d:new Set('smeltery'.split(' ')),
  f:new Set('oilrig steamhammer steampump'.split(' ')),
  g:new Set('biovat brewery extractor megaebf rctank smeltery steamfuser steammixer steamwasher'.split(' ')),
  h:new Set('steamhammer steamsquasher'.split(' ')),
  m:new Set('chemicalplant'.split(' ')),
  p:new Set('canner chemicalplant extractor gtboiler oilrig steammixer steampump'.split(' ')),
  q:new Set('sifter'.split(' ')),
  r:new Set('steamcentrifuge steamgrinder'.split(' ')),
  s:new Set('advancedcoke algae biovat brewery canner chemicalplant cleanroom coke cracker ebf extractor extremeentitycrusher gtboiler implosion industrialautoclave industrialcentrifuge industrialcuttingmachine industrialmacerator industrialmaterialpress industriawashplant lapotronicsupercapacitor largecombustionengine largegasturbine largeheatexchanger lcr megaebf megafreezer megatower multismelter oilrig oredrillingplant primitive pyro rcboiler rcoven rctank sifter smeltery steamcentrifuge steamfuser steamgrinder steamhammer steammixer steampump steamsquasher steamwasher tower turbine vacuum watercollector'.split(' ')),
  t:new Set('smeltery'.split(' ')),
  u:new Set('turbine'.split(' ')),
  v:new Set('rctank'.split(' '))
 };
 function tile(m,c){var l=layout(m);if(!l)return null;var ch=cell(m,c),v=m.structure&&m.structure.variant||m.buildPlan||{},id=DEFS.of(m.k).structureProfile;
  var s=MULTIBLOCKS.shape(m);
  if((c.lx??c.dx)===s.cx&&(c.ly??c.dy)===s.cy)return controller(m);
  var material=materialKey(m,c),native29=STRUCTURES.profile(m)?.native29&&root.GT29_STRUCTURES.icons[material];if(native29)return 'asset:'+native29;if(material&&(material.indexOf('asset:')===0||texture(material)||STRUCTURES.profile(m)?.renderWithItemIcons||ch==='s'||ch==='c'))return material;
  if(ch==='c')return 'gregtech:gt.blockcasings5@'+(v.coil||0);
  if(ch==='s'&&v.pressure===1)return 'gregtech:gt.blockcasings2@0';
  if(ch==='p'&&v.pressure===1)return 'asset:modicons/phase84/steel-pipe.png';
  if(ch==='r'&&v.pressure===1)return 'asset:modicons/phase84/steel-gearbox.png';
  if(id==='largeboiler_steel'&&ch==='s')return 'gregtech:gt.blockcasings2@0';
  if(paintedFaces[ch]?.has(l.id))return 'asset:modicons/phase84/'+l.id+'-'+ch+'.png';
  return material||STRUCTURES.plan(m)?.parts?.[0]?.k||null;
 }
 function materialKey(m,c){if(c.lx!=null)c=Object.assign({},c,{dx:c.lx,dy:c.ly,lx:undefined,ly:undefined});var l=layout(m);if(!l)return null;var ch=cell(m,c),v=m.structure&&m.structure.variant||m.buildPlan||{},p=STRUCTURES.profile(m),id=DEFS.of(m.k).structureProfile;
  if(p.materialKey){var native=p.materialKey(m,c,ch);if(native)return native;}
  if(ch==='c')return 'gregtech:gt.blockcasings5@'+(v.coil||0);
  if(ch==='s')return p.build(v).parts[0].k;
  if(id==='industrialextractor'&&ch==='p')return 'gregtech:gt.blockcasings11@'+(v.pipe||0);
  if(id==='industrialsifter'&&ch==='q')return 'miscutils:gtplusplus.blockcasings.2@6';
  if(ch==='p')return 'gregtech:gt.blockcasings2@'+(l.id.indexOf('steam')===0&&v.pressure!==1||id==='largeboiler_bronze'?12:13);
  if(ch==='b')return 'gregtech:gt.blockcasings3@'+(v.pressure===1||id==='largeboiler_steel'?14:13);
  if(ch==='r')return 'gregtech:gt.blockcasings2@'+(v.pressure===1?3:2);
  if(ch==='g'){var glass=p.build(v).parts.find(function(a){return a.k==='minecraft:glass@0'||/Glas|glass/i.test(a.k);});return glass?glass.k:null;}return null;
 }
 function texture(k){if(GD.nativeBlockFaces&&GD.nativeBlockFaces[k])return GD.nativeBlockFaces[k];var match=/^gregtech:gt.blockcasings11@([0-7])$/.exec(k);if(match)return 'modicons/phase84/item-pipe-'+match[1]+'.png';var files={'miscutils:gtplusplus.blockcasings.2@5':'sifter-s','gregtech:gt.blockcasings2@12':'bronze-pipe','gregtech:gt.blockcasings2@13':'steel-pipe','gregtech:gt.blockcasings3@13':'bronze-firebox','gregtech:gt.blockcasings3@14':'steel-firebox'};return files[k]?'modicons/phase84/'+files[k]+'.png':null;}
 function controller(m){if(root.MACHINE_VISUALS){var nativeFace=MACHINE_VISUALS.front(m,MACHINE_VISUALS.active(m),true);if(nativeFace)return 'asset:'+nativeFace;}var p0=STRUCTURES.profile(m);if(p0&&p0.controllerIcon)return 'asset:'+p0.controllerIcon;if(p0?.renderWithItemIcons)return m.k;if(DEFS.of(m.k).structureProfile==='cleanroom')return 'asset:'+GD.gridFaceIcons[m.k];var native=GD.steamControllerFaces&&GD.steamControllerFaces[m.k],variant=m.structure&&m.structure.variant||m.buildPlan||{};if(native)return 'asset:'+native[variant.pressure===1?'steel':'bronze'];if(DEFS.of(m.k).structureProfile==='blastfurnace')return 'asset:modicons/presentation/faces/gt_1000_front.png';if(DEFS.of(m.k).structureProfile==='railcraft_cokeoven')return m.k;var l=layout(m);if(!l)return null;var hasController=l.rows.some(function(row){return row.includes('C');});if(!hasController)return 'asset:modicons/phase84/'+l.id+'-s.png';if(DEFS.of(m.k).structureProfile==='largeboiler_steel')return 'asset:modicons/phase84/gtboiler-C-steel.png';return 'asset:modicons/phase84/'+l.id+'-C'+(l.id.indexOf('steam')===0&&m.structure&&m.structure.variant.pressure===1?'-steel':'')+'.png';}
 function portFace(key){
  var spec=MULTIBLOCKS.spec(key);
  return spec?.type==='feedthrough'?'asset:modicons/feedthrough/'+DEFS.tagOf(spec.tier)+'.png':undefined;
 }
 function feedthroughs(m){
  var cells=new Map();
  for(var port of MULTIBLOCKS.ports(m)){
   var art=portFace(port.k);
   if(art)cells.set(port.face.split(',').slice(0,2).join(','),{key:port.k,art:art});
  }
  return cells;
 }
 root.MULTIBLOCK_VISUALS={portFace:portFace,feedthroughs:feedthroughs,missing:missing,tile:tile,controller:controller,materialKey:materialKey,texture:texture};
})(typeof window!=='undefined'?window:globalThis);
