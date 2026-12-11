/* Shared hatch roles. Machine profiles own admission and structure requirements. */
(function(root){
 'use strict';
 function roles(spec){return spec.hatchRoles||[spec.type];}
 function has(spec,role){return roles(spec).includes(role);}
 function allows(spec,check){
  if(!spec.hatchRoles)return check(spec);
  return roles(spec).every(function(role){
   var view=Object.assign({},spec,{type:role});
   ['itemIn','itemOut','fluidIn','fluidOut'].forEach(function(k){view[k]=k===role;});
   return check(view);
  });
 }
 var names={energy:'能源仓',dynamo:'动力仓',itemIn:'输入总线',itemOut:'输出总线',
  fluidIn:'输入仓',fluidOut:'输出仓',steam:'蒸汽仓',data:'数据访问仓',dataOut:'数据库主接口',
  laserSource:'激光源仓',neutronAccelerator:'中子加速器',neutronSensor:'中子传感器',
  catalyst:'催化剂仓',milling:'研磨球仓',radiation:'放射仓',outputAssembly:'输出总成',
  input:'输入总线或输入仓',output:'输出总线或输出仓',
  steamItemIn:'输入总线(蒸汽)',steamItemOut:'输出总线(蒸汽)',
  steamInput:'输入总线(蒸汽)或输入仓',steamOutput:'输出总线(蒸汽)或输出仓'};
 var formationRoles={
  input:s=>has(s,'itemIn')||has(s,'fluidIn'),
  output:s=>has(s,'itemOut')||has(s,'fluidOut'),
  steamItemIn:s=>s.steamComponent&&has(s,'itemIn'),
  steamItemOut:s=>s.steamComponent&&has(s,'itemOut'),
  steamInput:s=>formationRoles.steamItemIn(s)||has(s,'fluidIn'),
  steamOutput:s=>formationRoles.steamItemOut(s)||has(s,'fluidOut')
 };
 var ordinary=['energy','itemIn','itemOut','fluidIn','fluidOut'];
 var reasons={energyHatchLimit:'能源仓数量超过上限'};
 function isOrdinary(s){return ordinary.includes(s.type);}
 function takesPower(s){return s.type==='energy'||s.powerInput===true;}
 function label(s,itemName){
  if(s.type==='feedthrough')return s.diode?'线缆二极管':'机器外壳';
  if(s.steamComponent&&(s.type==='itemIn'||s.type==='itemOut'))return names[s.type]+'(蒸汽)';
  if(s.dataReceiver||s.dual)return itemName;
  return names[s.type]||itemName;
 }
 function check(ports,requirements,errors){
  var specs=ports.map(function(p){return MULTIBLOCKS.spec(p.k);});
  Object.keys(requirements).forEach(function(role){
   var rule=requirements[role],min=typeof rule==='number'?rule:rule.min||0;
   var label=rule.label||names[role]||role,match=formationRoles[role];
   var count=specs.filter(function(s){return s&&(match?match(s):has(s,role))&&(!rule.matches||rule.matches(s));}).length;
   STRUCTURE_CORE.minimum(errors,label||role,count,min,'缺少'+(label||role)+(min-count>1?' ×'+(min-count):''));
   if(rule.max!=null)STRUCTURE_CORE.maximum(errors,label,count,rule.max,role==='energy'?reasons.energyHatchLimit:label+'多装了 '+(count-rule.max)+' 个');
  });
 }
 function checkExoticEnergy(ports,errors){
  if(ports.length<2||!ports.some(p=>MULTIBLOCKS.spec(p.k).multiAmp))return;
  STRUCTURE_CORE.maximum(errors,'使用多安能源仓时的能源仓数量',ports.length,1);
 }
 function maximum(ports,role,max,errors,label){
  var count=ports.filter(function(p){var s=MULTIBLOCKS.spec(p.k);return s&&has(s,role);}).length;
  return STRUCTURE_CORE.maximum(errors,label||names[role],count,max,role==='energy'?reasons.energyHatchLimit:undefined);
 }
 root.HATCH_RULES={maximum:maximum,roles:roles,has:has,allows:allows,check:check,checkExoticEnergy:checkExoticEnergy,label:label,name:role=>names[role]||role,isOrdinary:isOrdinary,takesPower:takesPower};
})(typeof window!=='undefined'?window:globalThis);
