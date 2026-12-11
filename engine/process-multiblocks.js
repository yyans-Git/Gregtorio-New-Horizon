/* Machine-specific requirements on the common physical multiblock/batch model. */
(function(root){
 'use strict';var B=MULTIBLOCK_CATALOG,C=CONTENT,TX=GTTransactions,raw=GD.nativeMultiblocks;
 function part(k,n){return {k:k,n:n};}function grade(m,k){return m.structure&&m.structure.variant[k]||0;}function error(code,text,required,available){return {ok:false,code:code,text:text,required:required,available:available};}
 function copy(v){return TX.clone(v);}function random(seed,n){seed.value=(Math.imul(seed.value||1234567,1664525)+1013904223)>>>0;return seed.value%n;}
 function stable(v){if(!v||typeof v!=='object')return JSON.stringify(v);return Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+':'+stable(v[k]);}).join(',')+'}';}
 var glassKeys=[0,1,2,3,4,5].map(function(i){return 'bartworks:BW_GlasBlocks@'+i;});
 function glasses(n,ordinary){var keys=(ordinary?['minecraft:glass@0']:[]).concat(glassKeys);return B.variants('glass','玻璃',keys.map(function(k,i){return (ordinary&&i===0?'普通玻璃':DEFS.tagOf(i+(ordinary?2:3))+'，'+(GD.items[k]||k));}),function(i){return [part(keys[i],n)];});}
 function breweryGlass(m){var n=typeof m==='number'?m:grade(m,'glass');return n?glassKeys[Math.min(5,n-1)]:'minecraft:glass@0';}
 var brewery=B.basic({id:'industrialbrewery',name:'大型啤酒酿造室',meta:3011,map:'gt.recipe.brewer',pattern:['sss','sgs','sgs','sgs','sCs'],parts:function(v){return [part('gregtech:gt.blockcasings10@15',27),part(breweryGlass(v.glass||0),6),part('gregtech:gt.blockframes@305',4)];},defaultPorts:[71,81,51,61],minCasing:14,upgrades:[glasses(6,true)],definition:{durationMultiplier:1/1.5},capability:function(m,c){c.definition={maxParallel:Math.max(1,4*DEFS.recipeTier(c.voltage))};}});brewery.visualId='brewery';brewery.materialKey=function(m,c,ch){return ch==='g'?breweryGlass(m):null;};
 var catalystKeys=new Set(Array.from({length:7},function(_,i){return 'miscutils:item.BasicGenericChemItem@'+i;}).concat(Array.from({length:16},function(_,i){return 'miscutils:item.BasicGenericChemItem@'+(i+13);}),Array.from({length:5},function(_,i){return 'miscutils:item.BasicGenericChemItem@'+(i+31);}),['miscutils:item.BasicAgrichemItem@14']).filter(function(k){return !!C.item(k);}));
 var radioMaterials={};Object.keys(raw.radioOres).forEach(function(tag){(C.data.ore[tag]||[]).forEach(function(i){radioMaterials[C.canonicalKey(C.data.items[i].k)]=raw.radioOres[tag];});});Object.keys(raw.radioRods).forEach(function(k){if(C.item(k))radioMaterials[C.canonicalKey(k)]=raw.radioRods[k];});
 MULTIBLOCKS.registerPort(B.key(31030),{type:'catalyst',aux:'catalyst',slots:16});MULTIBLOCKS.registerPort(B.key(12713),{type:'radiation',aux:'radiation',slots:1});
 var shells=['miscutils:gtplusplus.blockspecialcasings.2@0','gregtech:gt.blockcasings2@0','miscutils:gtplusplus.blockspecialcasings.2@1','gregtech:gt.blockcasings4@1','gregtech:gt.blockcasings4@2','gregtech:gt.blockcasings4@0','miscutils:gtplusplus.blockspecialcasings.2@2','miscutils:gtplusplus.blockspecialcasings.2@3'];
 var plantHatchTier={material:'机械方块',unlimitedAt:9,grade:m=>grade(m,'machine'),applies:s=>!s.aux&&Number.isInteger(s.tier)};
 var plant=B.basic({id:'chemicalplant',name:'埃克森美孚化工厂',meta:998,map:'gtpp.recipe.fluidchemicaleactor',pattern:['sssss','scccs','sppps','smmms','ssCss'],parts:function(v){return [part(shells[Math.min(7,v.shell||0)],92),part('gregtech:gt.blockcasings@'+Math.min(9,v.machine||0),57),part('gregtech:gt.blockcasings5@'+Math.min(4,v.coil||0),27),part('gregtech:gt.blockcasings2@'+(12+Math.min(3,v.pipe||0)),18)];},minCasing:70,defaultPorts:[71,81,51,61,31030],
  upgrades:[B.variants('shell','主机壳',shells.map(function(k){return GD.items[k]||k;}),function(i){return [part(shells[i],85)];}),B.variants('machine',plantHatchTier.material,Array.from({length:10},function(_,i){return DEFS.tagOf(i);}),function(i){return [part('gregtech:gt.blockcasings@'+i,57)];}),B.coilUpgrade(27),B.variants('pipe','工艺管道',['青铜','钢','钛','钨钢'],function(i){return [part('gregtech:gt.blockcasings2@'+(12+i),18)];})],
  allowed:function(m,f,s){return !s.steamComponent&&['energy','itemIn','itemOut','fluidIn','fluidOut','catalyst'].includes(s.type);},limits:function(m,list,plan,issues){return HATCH_RULES.maximum(list,'catalyst',1,issues);},
  capability:function(m,c,errors){var limit=plantHatchTier.grade(m),port,tier=limit;
   if(limit<plantHatchTier.unlimitedAt)for(var installed of MULTIBLOCKS.ports(m)){
    var spec=MULTIBLOCKS.spec(installed.k);
    if(plantHatchTier.applies(spec)&&spec.tier>tier){port=installed;tier=spec.tier;}
   }
   if(port)errors.push((GD.items[port.k]||port.k)+'需要 '+DEFS.tagOf(Math.min(plantHatchTier.unlimitedAt,tier))+' 或更高等级的'+plantHatchTier.material);c.definition={maxParallel:2*(1+grade(m,'pipe'))};c.durationMultiplier=2/(1+grade(m,'coil'));}
 });
 plant.hatchTierCap=plantHatchTier;
 plant.materialKey=function(m,c,ch){return ch==='m'?'gregtech:gt.blockcasings@'+grade(m,'machine'):ch==='p'?'gregtech:gt.blockcasings2@'+(12+grade(m,'pipe')):null;};
 plant.recipeRequirements=[{label:'主机壳等级',code:'CAPABILITY',required:function(r){return r.extra&&r.extra.metadata&&r.extra.metadata.chemplant_casing_tier||0;},available:function(m){return grade(m,'shell');}}];
 var catalystLifetime=50;
 function catalyst(m,k){for(var p of B.counted(m,'catalyst'))for(var i=0;i<p.items.length;i++){var s=p.items[i];if(s&&C.baseKey(s.k)===C.baseKey(k)&&(s.dmg||0)<catalystLifetime)return {p:p,index:i,stack:s};}return null;}
 plant.prepareRecipe=function(m,r,options){var required=(r.req||[]).find(function(p){return catalystKeys.has(C.baseKey(p.k));});if(!required)return r;var at=catalyst(m,required.k);if(!at)return error('CATALYST','催化剂仓内缺少所需催化剂');var next=copy(r),s=copy(at.stack),seed={value:m.catalystRandomState||1234567},chance=1-.2*grade(m,'pipe'),broken=false;
   for(var n=0;n<(options.recipeCopies||options.parallel);n++)if(random(seed,10000000)<chance*10000000){s.dmg=(s.dmg||0)+1;if(s.dmg>=catalystLifetime){broken=true;break;}}
  next.req=next.req.filter(function(p){return !catalystKeys.has(C.baseKey(p.k));});next.nativeCatalyst={portUid:at.p.uid,index:at.index,stack:broken?null:s,seed:seed.value};if(broken){next.out=next.out.concat([part('miscutils:item.BasicAgrichemItem@13',1)]);next.nativeSpentHardware=[part('miscutils:item.BasicAgrichemItem@13',1)];}return next;
 };
 plant.commitBatch=function(m,r,j){var p=r.nativeCatalyst;if(!p)return;MULTIBLOCKS.byUid(m,p.portUid).items[p.index]=copy(p.stack);m.catalystRandomState=p.seed;if(r.nativeSpentHardware)j.spentHardware=copy(r.nativeSpentHardware);};
 var cracker=B.basic({id:'oilcracker',name:'石油裂化机',meta:1160,map:'gt.recipe.craker',pattern:['scscs','scCcs','scscs'],parts:function(v){return [part('gregtech:gt.blockcasings4@1',25),part('gregtech:gt.blockcasings5@'+Math.min(4,v.coil||0),16)];},minCasing:18,defaultPorts:[71,51,51,61],upgrades:[B.coilUpgrade(16)],definition:{inputIsolationFixed:false},
  allowed:function(m,f,s){if(s.steamComponent)return false;if(s.type==='energy')return true;if(s.type==='itemIn')return f.x===2;if(s.type==='fluidIn')return [0,2,4].includes(f.x);if(s.type==='fluidOut')return [0,4].includes(f.x);return false;},
  capability:function(m,c){c.definition={powerMultiplier:1-Math.min(.1*(grade(m,'coil')+1),.5)};}
 });
 cracker.checkPortLayout=function(m,ports,errors){
  var column=function(p){return Number(p.face.split(',')[0]);};
  var inputs=ports.filter(function(p){return MULTIBLOCKS.spec(p.k).fluidIn;}),outputs=ports.filter(function(p){return MULTIBLOCKS.spec(p.k).fluidOut;});
  var feed=inputs.filter(function(p){return column(p)!==2;});
  if(!inputs.some(function(p){return column(p)===2;}))STRUCTURE_CORE.addIssue(errors,'missing','中间缺少裂化介质输入仓');
  if(!feed.length)STRUCTURE_CORE.addIssue(errors,'missing','一端缺少原料输入仓');
  if(!outputs.length)STRUCTURE_CORE.addIssue(errors,'missing','另一端缺少产物输出仓');
  if(feed.some(function(p){return outputs.some(function(out){return column(p)===column(out);});}))errors.push('原料输入仓和产物输出仓需要分装在两端');
 };
 cracker.portChoices=function(m,k,choices){var spec=MULTIBLOCKS.spec(k),inputs=B.counted(m,'fluidIn'),end=inputs.find(function(p){return +p.face.split(',')[0]!==2;});if(spec.type==='fluidIn'){var wanted=end?2:0;return choices.slice().sort(function(a,b){return Number(b.x===wanted)-Number(a.x===wanted);});}if(spec.type==='fluidOut'&&end){var wanted=4-(+end.face.split(',')[0]);return choices.slice().sort(function(a,b){return Number(b.x===wanted)-Number(a.x===wanted);});}return choices;};
 cracker.fluidPlan=function(m,needs){var next=copy(m.tanksIn),consumed=[];for(var i=0;i<needs.length;i++){var p=needs[i],left=p.mb;for(var t=0;t<next.length&&left;t++){var owner=MULTIBLOCKS.members(m,'tanksIn')[t];if(!owner)continue;var middle=+owner.face.split(',')[0]===2;if(middle!==(i===1))continue;var tank=next[t];if(!tank||tank.f!==p.f)continue;var n=Math.min(left,tank.mb);left-=n;tank.mb-=n;if(!tank.mb)next[t]=null;}if(left)return null;consumed.push(copy(p));}return {tanks:next,consumed:consumed};};
 var vat=B.basic({id:'biovat',name:'细菌培养缸',meta:12712,map:'bw.recipe.BacteriaVat',pattern:['sssss','sgggs','sgggs','ssCss'],parts:function(v){return [part('gregtech:gt.blockcasings4@1',49),part(glassKeys[Math.min(5,v.glass||0)],32)];},minCasing:19,defaultPorts:[71,81,51,61],upgrades:[glasses(32)],definition:{behavior:'biovat_processor',maxParallel:1,inputIsolationFixed:false,instanceSlots:{culture:{ids:['bartworks:BioLabParts'],policy:'bio_culture',label:'菌种培养皿'}},uiPanels:['biovat_culture']},
  allowed:function(m,f,s){return !s.steamComponent&&['energy','itemIn','itemOut','fluidIn','fluidOut','radiation'].includes(s.type);},limits:function(m,list,plan,issues){
   var output=HATCH_RULES.maximum(list,'fluidOut',1,issues),radiation=HATCH_RULES.maximum(list,'radiation',1,issues);
   return output&&radiation;
  },
  portRequirements:{fluidOut:{min:1,max:1}}
 });
 vat.materialKey=function(m,c,ch){return ch==='g'?glassKeys[grade(m,'glass')]:null;};
 function cultureMatches(s,special){if(!special)return !s;var item=s&&C.item(s.k);return !!item&&!!special&&item.id===special.id&&item.meta===(special.damage||0)&&stable(SNBT.tryParse(item.nbt)||null)===stable(SNBT.tryParse(special.nbt)||null);}
 function sievert(m){var p=B.counted(m,'radiation')[0];return p&&p.radioMass>0?Math.max(0,(p.radioSv||0)-Math.ceil((p.radioSv||0)*(p.coverage||0)/100)):0;}
 vat.checkRecipe=function(m,r){var meta=r.extra&&r.extra.metadata||{},g=meta.GLASS||0;if(grade(m,'glass')+3<g)return error('CAPABILITY','培养缸玻璃等级不足',g,grade(m,'glass')+3);if(!cultureMatches(m.installedItems&&m.installedItems.culture,r.extra&&r.extra.specialItems))return error('CULTURE','菌种培养皿与配方不符');var data=meta.SIEVERT||{},sv=data['Sievert.sievert']||0,exact=!!data['Sievert.isExact'],current=sievert(m);if(exact?current!==sv:current<sv)return error('RADIATION',exact?'辐射强度必须精确匹配':'辐射强度不足',sv,current);return null;};
 vat.prepareRecipe=function(m,r){if(!r.fin.length||!r.fout.length)return r;var out=m.tanksOut[0],cap=(STRUCTURES.instance(m).fluidOutputTanks[0]||1),x=out&&out.f===r.fout[0].f?out.mb:0,y=cap/2,z=1000,bonus=out&&out.f===r.fout[0].f?1+Math.max(1,Math.min(z,Math.ceil((-1/y*(x-y)*(x-y)+y)/y*z))):1;
  var available=m.tanksIn.reduce(function(n,t){return n+(t&&t.f===r.fin[0].f?t.mb:0);},0),mult=Math.max(1,Math.min(bonus,Math.floor(available/r.fin[0].mb))),next=copy(r);next.fin[0].mb*=mult;next.fout[0].mb*=mult;next.nativeVatMultiplier=mult;return next;
 };
 MECHANISMS.registerInstancePolicy('bio_culture',{prepare:function(s){var item=C.item(s.k),nbt=item&&SNBT.tryParse(item.nbt);return item&&item.id==='bartworks:BioLabParts'&&item.meta===0&&nbt&&nbt.DNA?{ok:true,item:Object.assign({},s,{n:1})}:error('ITEM','需要实际菌种培养皿');}});
 function decayTicks(sv){return sv===43?5000:sv===61?4500:sv<=100?Math.ceil((8000*Math.tanh(-sv/20)+8000)*1000):Math.ceil(8000*Math.tanh(-sv/65)+8000);}
 function tickRadiation(m){B.counted(m,'radiation').forEach(function(p){p.radioTimer=(p.radioTimer||0)+1;if(p.radioMass>0&&p.radioTimer>=p.radioDecay){p.radioTimer=0;p.radioMass--;if(!p.radioMass)p.radioSv=0;}if(!(p.radioMass>0)){var s=p.items[0],data=s&&radioMaterials[C.canonicalKey(s.k)];if(data){p.radioSv=data[0];p.radioMass=data[1];p.radioDecay=Math.max(1,decayTicks(data[0]));p.radioTimer=0;s.n--;if(!s.n)p.items[0]=null;}}});}
 ENGINE.registerBehavior('biovat_processor',{passiveTick:tickRadiation,tick:function(m,ctx){return ENGINE.batch.tick(m,ctx.world);}});
 RESOURCE_UI.registerPanel('biovat_culture',function(host,m){var p=document.createElement('p');p.className='dim';host.appendChild(p);host._refresh=function(){p.textContent='实际辐射 '+sievert(m)+' Sv；菌种、玻璃等级与配方辐射要求分别校验。保持唯一输出仓接近半满可提高原生流体增益，增加的产物仍消耗相应原料。';};host._refresh();});
 AUX_INVENTORIES.register('catalyst',{accepts:function(s){return catalystKeys.has(C.baseKey(s.k));},capacity:function(){return 1;},locked:function(m){return !!m.job;},label:function(s){return catalystLifetime-(s.dmg||0);},prepare:function(v,S){if(v&&!v.instanceUid){S.itemInstanceSeq=(S.itemInstanceSeq||0)+1;return Object.assign({},v,{n:1,instanceUid:'catalyst:'+S.itemInstanceSeq});}return v;}});
 AUX_INVENTORIES.register('radiation',{accepts:function(s){return !!radioMaterials[C.canonicalKey(s.k)];},extraHtml:function(m,p){return '<label class="mb-radiation-shield">屏蔽 <input type="number" min="0" max="100" step="1" data-mb-shield="'+p.uid+'" value="'+(p.coverage||0)+'"> %</label><p>当前 '+sievert(m)+' Sv，剩余质量 '+(p.radioMass||0)+'</p>';}});
 function auxAccepts(kind,s,index){return AUX_INVENTORIES.accepts(kind,s,index);}
 function auxHtml(m,p){return AUX_INVENTORIES.html(m,p);}
 root.PROCESS_MULTIBLOCKS={auxAccepts:auxAccepts,auxHtml:auxHtml,catalystKeys:catalystKeys,radioMaterials:radioMaterials,sievert:sievert,decayTicks:decayTicks,cultureMatches:cultureMatches};DEFS.rebuild();
})(typeof window!=='undefined'?window:globalThis);
