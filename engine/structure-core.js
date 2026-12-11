/* Shared physical-material ledger. Geometry and interface rules stay in profiles. */
(function(root){
 'use strict';
 function counts(parts){var out=new Map();(parts||[]).forEach(function(p){if(!p||!CONTENT.item(p.k)||!Number.isSafeInteger(p.n)||p.n<0)throw Error('Invalid structure material');var k=CONTENT.canonicalKey(p.k);var n=(out.get(k)||0)+p.n;if(!Number.isSafeInteger(n))throw Error("Structure material count overflow");out.set(k,n);});return Array.from(out,function(v){return {k:v[0],n:v[1]};}).filter(function(p){return p.n>0;});}
 function delta(before,after){var old=new Map(counts(before).map(function(p){return[p.k,p.n];})),next=new Map(counts(after).map(function(p){return[p.k,p.n];})),consume=[],refund=[];new Set(Array.from(old.keys()).concat(Array.from(next.keys()))).forEach(function(k){var n=(next.get(k)||0)-(old.get(k)||0);if(n>0)consume.push({k:k,n:n});if(n<0)refund.push({k:k,n:-n});});return {consume:consume,refund:refund};}
 function missing(installed,required){var have=new Map(counts(installed).map(function(p){return[p.k,p.n];}));return counts(required).filter(function(p){return (have.get(p.k)||0)<p.n;}).map(function(p){return {k:p.k,n:p.n-(have.get(p.k)||0)};});}
 function constructionCost(S,consume,isFixedBlock){
  if(!isFixedBlock||!DEVELOPER_MODE.active(S))return consume;
  return consume.filter(function(p){return !isFixedBlock(p.k);});
 }
 function exchange(S,before,after,isFixedBlock){var d=delta(before,after);return COMMANDS.exchange(S,constructionCost(S,d.consume,isFixedBlock),d.refund,{drops:true});}
 var categories={missing:'缺少部件',excess:'数量超出',placement:'位置错误',configuration:'结构搭配'};
 function addIssue(out,category,text,legacy){
  if(out?.report)out.report(category,text,legacy||text);
  else if(out)out.push(legacy||text);
 }
 function collect(){
  var entries=new Map(),legacy=new Set(),count=0;
  function report(category,text,original){if(text){count++;entries.set(category+'\n'+text,{category:category,text:text});legacy.add(original||text);}}
  return {report:report,legacy:legacy,entries:entries,count:function(){return count;},sink:function(category){
   return {report:report,push:function(text){report(category,text);}};
  }};
 }
 function progress(have,limit){return '（'+have+' / '+limit+'）';}
 function minimum(out,name,have,limit,legacy){
  if(have>=limit)return true;
  if(out)addIssue(out,'missing','缺少'+name+progress(have,limit),legacy);
  return false;
 }
 function maximum(out,name,have,limit,legacy){
  out?.limit?.(name,'max',limit);
  if(have<=limit)return true;
  if(out)addIssue(out,'excess',name+'超出上限'+progress(have,limit),legacy);
  return false;
 }
 function reserve(out,name,available,required){
  if(required)out?.limit?.(name,'min',required);
  if(available>=required)return true;
  if(out)addIssue(out,'excess','预留'+name+'不足'+progress(available,required));
  return false;
 }
 function materials(out,installed,required,options){
  var have=new Map(counts(installed).map(function(p){return [p.k,p.n];}));
  var need=new Map(counts(required).map(function(p){return [p.k,p.n];}));
  var excess=[];
  need.forEach(function(n,k){
   var actual=have.get(k)||0,name=GD.items[k]||k;
   if(!minimum(out,name,actual,n,options?.hints?.get(k)||'缺少'+name+' ×'+(n-actual))&&options?.hints?.has(k))
    addIssue(out,'configuration',options.hints.get(k));
  });
  have.forEach(function(n,k){var max=need.get(k)||0;if(n>max)excess.push({name:GD.items[k]||k,have:n,max:max});});
  return excess;
 }
 function groups(out,excess){
  var rows=Array.from(out.entries.values());
  if(rows.length&&excess?.length){
   var extra=collect();excess.forEach(function(p){maximum(extra,p.name,p.have,p.max);});
   rows=rows.concat(Array.from(extra.entries.values()));
  }
  return Object.keys(categories).flatMap(function(id){
   var items=Array.from(new Set(rows.filter(function(row){return row.category===id;}).map(function(row){return row.text;})));
   return items.length?[{id:id,label:categories[id],items:items}]:[];
  });
 }
 function diagnostics(m,plan){
  if(root.MULTIBLOCKS?.live(m))return MULTIBLOCKS.validate(m)?.diagnostics||[];
  if(m.structure?.formed)return [];
  var out=collect(),p=plan||root.STRUCTURES?.plan(m);
  var excess=p?materials(out,m.structure?.installedParts,p.parts):[];
  if(!out.entries.size)addIssue(out,'configuration','需要组装结构');
  return groups(out,excess);
 }
 root.STRUCTURE_CORE={addIssue:addIssue,collect:collect,minimum:minimum,maximum:maximum,reserve:reserve,materials:materials,groups:groups,diagnostics:diagnostics,counts:counts,delta:delta,missing:missing,constructionCost:constructionCost,exchange:exchange};
})(typeof window!=='undefined'?window:globalThis);
