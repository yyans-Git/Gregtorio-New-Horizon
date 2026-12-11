(function (root) {
  'use strict';
  const rack = 'cropsnh:cropSticks@0';
  const limit = FARM_FIELDS.cells.length;
  const revisions = new WeakMap();
  const growth = CROP_GROWTH;
  const soilKeys = new Set(Object.values(growth.soils).flat());
  const bottomKeys = new Set(Object.values(growth.crops).flatMap(crop=>crop.bottom?.flat()||[]));
  const preparation = {
    water:{input:'minecraft:water_bucket@0',points:100,maximum:200},
    fertilizer:{input:'cropsnh:fertilizer@0',points:100,maximum:100}
  };
  const handWater=new Set([preparation.water.input,'IC2:itemCellEmpty@1','IguanaTweaksTConstruct:clayBucketWater@0']);
  const emptyWaterContainers=new Map(GD.containerRegistry
    .filter(pair=>pair.fluid==='water'&&pair.amount===1000&&handWater.has(pair.filled))
    .map(pair=>[CONTENT.canonicalKey(pair.filled),CONTENT.canonicalKey(pair.empty)]));
  const ensure=FARM_FIELDS.active;
  function plotAt(S,pos) {
    return ensure(S).plots[pos];
  }
  function validPosition(pos) {
    return Number.isInteger(pos)&&pos>=0&&pos<limit;
  }
  function revision(S,farm=ensure(S)) {
    return revisions.get(farm)||0;
  }
  function changed(farm) {
    revisions.set(farm,(revisions.get(farm)||0)+1);
  }
  function newPlot(soil=null,bottom=null) {
    return {rack:0,soil,bottom,seed:null,points:0,water:0,fertilizer:0};
  }
  function randomFrom(farm) {
    let value=farm.random;
    return {
      roll:function (max) {
        value=(Math.imul(value,1664525)+1013904223)>>>0;
        return Math.floor(value/4294967296*max);
      },
      commit:function () { farm.random=value; }
    };
  }
  function canAddRack(plot) {
    return !plot?.seed&&(plot?.rack||0)<2;
  }
  function setRackCount(farm,pos,count) {
    const plot=farm.plots[pos]||newPlot();
    const next=plot.rack&&count?plot:newPlot(plot.soil,plot.bottom);
    next.rack=count;
    farm.plots[pos]=count||next.soil||next.bottom?next:null;
  }
  function changeRack(S,pos,count,exchange) {
    if (!validPosition(pos)) return {ok:false,code:'PLOT'};
    const farm=ensure(S), plot=farm.plots[pos], before=plot?.rack||0;
    if (![0,1,2].includes(count)||plot?.seed||count===before) {
      return {ok:false,code:'RACK'};
    }
    const result=exchange(count-before);
    if (result.ok) {
      setRackCount(farm,pos,count);
      changed(farm);
    }
    return result;
  }
  function place(S,pos,layer,key,source) {
    if (!validPosition(pos)) return {ok:false,code:'PLOT'};
    const farm=ensure(S), plot=farm.plots[pos]||newPlot();
    key=CONTENT.canonicalKey(key);
    if (layer==='soil'||layer==='bottom') {
      const allowed=layer==='soil'?soilKeys:bottomKeys;
      if (key&&!allowed.has(key)||layer==='soil'&&plot.seed&&!growth.soilFits(plot.seed,key)) return {ok:false,code:'SOIL'};
      const selected=key||null;
      if (plot[layer]===selected) return {ok:true};
      plot[layer]=selected;
      farm.plots[pos]=plot.rack||plot.soil||plot.bottom?plot:null;
      changed(farm);
      return {ok:true};
    }
    if (layer!=='rack') return {ok:false,code:'PLOT'};
    if (key ? key!==rack||!canAddRack(plot) : plot.seed||!plot.rack) return {ok:false,code:'RACK'};
    const consume=key?[{k:rack,n:1}]:[],refund=key?[]:[{k:rack,n:1}];
    return changeRack(S,pos,plot.rack+(key?1:-1),()=>COMMANDS.exchange(S,consume,refund,{source,requireOutputSpace:true}));
  }
  function plant(S,pos,key,source) {
    if (!validPosition(pos)) return {ok:false,code:'PLOT'};
    const seed=CROP_SEEDS.fromItem(key);
    if (!seed) return {ok:false,code:'PLANT_ITEM'};
    const crop=growth.crops[seed.species],farm=ensure(S),p=farm.plots[pos];
    if (crop.bedTier) return {ok:false,code:'FARM'};
    if (p?.seed) return {ok:false,code:'PLANT_OCCUPIED'};
    if (p?.rack!==1) return {ok:false,code:'PLANT_RACK'};
    const soil=growth.soilFits(seed,p.soil)?null:growth.soils[crop.soil];
    const bottom=growth.bottomFits(crop.bottom,p.bottom)?null:crop.bottom;
    if (soil||bottom) return {ok:false,code:'SOIL',soil,bottom};
    const result=COMMANDS.exchange(S,[{k:key,n:1}],[],{source});
    if (result.ok) {
      p.seed=seed;
      p.points=0;
      changed(farm);
    }
    return result;
  }
  function canHarvest(p) {
    return !!p?.seed&&growth.progress(p)>=1&&growth.bottomFits(growth.crops[p.seed.species].bottom,p.bottom);
  }
  function seedDropCount(resistance,roll,{remove,spade},ready) {
    if (remove) return resistance>roll(31)?1:0;
    if (!spade||!ready) return 0;
    return Math.floor(resistance/10)+(roll(10)<resistance%10?1:0);
  }
  function harvestTo(S,pos,receive,options={}) {
    const farm=options.farm||ensure(S),p=farm.plots[pos];
    if (!p?.seed) return {ok:false,code:'SEED'};
    const crop=growth.crops[p.seed.species];
    const ready=canHarvest(p);
    if (!ready&&!options.remove) return {ok:false,code:'GROWTH'};
    const rng=randomFrom(farm);
    const items=ready?growth.harvest(p.seed,rng.roll,options.multiplier):[];
    const seeds=seedDropCount(p.seed.resistance,rng.roll,options,ready);
    if (seeds) items.push({k:CROP_SEEDS.encode(p.seed),n:seeds});
    const result=receive(items);
    if (result.ok) {
      rng.commit();
      if (options.remove) {p.seed=null;p.points=0;}
      else {
        p.points=Math.floor(crop.regrowth*crop.duration);
      }
      changed(farm);
    }
    return result;
  }
  function hasAccessory(S,slot) {
    const {key}=PLAYER_TOOLS.accessories[slot];
    return !!PLAYER_TOOLS.equipped(S,[slot])||COMMANDS.owned(S,k=>k===key).length>0;
  }
  function harvest(S,pos,remove) {
    const spade=!remove&&hasAccessory(S,'spade');
    return harvestTo(S,pos,items=>COMMANDS.exchange(S,[],items,{drops:true}),{remove,spade});
  }
  function treat(farm,p,field,value) {
    p[field]=value;
    changed(farm);
  }
  function careInput(field,key) {
    return field==='water'?emptyWaterContainers.has(key):field==='fertilizer'&&key===preparation.fertilizer.input;
  }
  function careIssue(plot,field) {
    const rule=preparation[field];
    if (!rule) return 'PLOT';
    if (!plot?.rack) return 'CARE_RACK';
    if ((plot[field]||0)>=rule.maximum) return field==='water'?'WATER_FULL':'FERTILIZER_FULL';
    return null;
  }
  function tend(S,pos,field,options={}) {
    const farm=ensure(S),p=farm.plots[pos],rule=preparation[field];
    const issue=careIssue(p,field);
    if (issue) return {ok:false,code:issue};
    const current=p[field]||0;
    let result={ok:true};
    const usingCan=field==='water'&&options.useEquippedCan&&PLAYER_TOOLS.equipped(S,['wateringCan']);
    if (!usingCan) {
      const input=options.input||rule.input,empty=field==='water'&&emptyWaterContainers.get(input);
      if (field==='water'&&!empty) return {ok:false,code:'PLANT_ITEM'};
      result=COMMANDS.exchange(S,[{k:input,n:1}],empty?[{k:empty,n:1}]:[],
        {source:options.source,requireOutputSpace:true});
    }
    if (result.ok) treat(farm,p,field,Math.min(rule.maximum,current+rule.points));
    return result;
  }
  function water(S,pos) {
    return tend(S,pos,'water',{useEquippedCan:true});
  }
  function useItem(S,pos,key,source) {
    const item=CONTENT.canonicalKey(key);
    if (item===rack) return place(S,pos,'rack',item,source);
    if (emptyWaterContainers.has(item)) return tend(S,pos,'water',{input:item,source});
    if (item===preparation.fertilizer.input) return tend(S,pos,'fertilizer',{source});
    return plant(S,pos,key,source);
  }
  function formatAt(S,pos) {
    const p=plotAt(S,pos);
    return {soil:p?.soil||null,bottom:p?.bottom||null,rack:p?.rack||0};
  }
  function exchangeRacks(S,delta) {
    return COMMANDS.exchange(S,delta>0?[{k:rack,n:delta}]:[],delta<0?[{k:rack,n:-delta}]:[],
      {requireOutputSpace:true});
  }
  function formatPlots(S,fieldId,positions,format,exchange=delta=>exchangeRacks(S,delta)) {
    const farm=ensure(S);
    if (farm.id!==fieldId||!format||!Number.isInteger(format.rack)||format.rack<0||format.rack>2||
        format.soil!==null&&!soilKeys.has(format.soil)||format.bottom!==null&&!bottomKeys.has(format.bottom)) {
      return {ok:false,code:'PLOT'};
    }
    const settings={soil:format.soil,bottom:format.bottom,rack:format.rack};
    let applied=0,shortage=false,full=false,inventoryChanged=false;
    for (const pos of new Set(positions)) {
      if (!validPosition(pos)||farm.plots[pos]?.seed) continue;
      const current=farm.plots[pos]||newPlot();
      const delta=format.rack-current.rack;
      if (!delta&&format.soil===current.soil&&format.bottom===current.bottom) continue;
      if (delta) {
        const result=exchange(delta);
        if (!result.ok) {
          shortage ||= result.code==='INPUT';
          full ||= result.code==='OUTPUT';
          continue;
        }
        inventoryChanged=true;
      }
      const next=Object.assign(delta<0&&!format.rack?newPlot():current,settings);
      farm.plots[pos]=next.rack||next.soil||next.bottom?next:null;
      applied++;
    }
    if (applied) changed(farm);
    const note=[shortage?'作物架不足':'',full?'放不下收回的作物架':''].filter(Boolean).join('，');
    return {ok:true,applied,inventoryChanged,warehouseChanged:inventoryChanged,text:note||undefined};
  }
  function stockedSource(sources,predicate) {
    let entry=null;
    return ()=>{
      while (true) {
        const item=entry?.endpoint?.get();
        if (item&&!item.entityUid&&!item.instanceUid&&predicate(CONTENT.canonicalKey(item.k))) return {item,source:entry};
        const next=sources.next();
        if (next.done) return null;
        entry=next.value;
      }
    };
  }
  function* careSources(S,kind) {
    for (const [box,slots] of ENTITIES.storage(S).entries()) {
      for (const [index,item] of slots.entries()) {
        if (!item||item.entityUid||!careInput(kind,CONTENT.canonicalKey(item.k))) continue;
        const ref=box?{type:'chest',box:box-1,index}:{type:'bag',index};
        yield {endpoint:ITEM_TRANSFER.endpoint(S,ref),n:1,warehouse:box>0};
      }
    }
  }
  function carePlots(S,kind,positions=FARM_FIELDS.cells.keys(),sources=careSources(S,kind),single=false) {
    const farm=ensure(S),watering=kind==='water';
    const title=watering?'浇水':'施肥';
    const wateringCan=watering&&PLAYER_TOOLS.equipped(S,['wateringCan']);
    const take=stockedSource(sources,key=>careInput(kind,key));
    let treated=0,problem,inventoryChanged=false,warehouseChanged=false;
    for (const pos of positions) {
      if (!validPosition(pos)) continue;
      const issue=careIssue(farm.plots[pos],kind);
      if (issue&&single) return {ok:false,code:issue};
      if (issue) continue;
      const supply=wateringCan?null:take();
      if (!wateringCan&&!supply) {
        problem={ok:false,code:'INPUT',text:watering?'水不够':'肥料不足'};
        break;
      }
      const result=wateringCan?water(S,pos):tend(S,pos,kind,{input:CONTENT.canonicalKey(supply.item.k),source:supply.source});
      if (!result.ok) {
        problem=result.code==='OUTPUT'?{...result,text:'放不下空容器'}:result;
        break;
      }
      if (supply) {
        inventoryChanged=true;
        warehouseChanged ||= watering||!!supply.source.warehouse;
      }
      treated++;
    }
    if (!treated) return problem||{ok:false,code:'PLOT',text:'没有需要'+title+'的地块'};
    const text=single?'已'+title:'已'+title+' '+treated+' 块'+(problem?.text?'，'+problem.text:'');
    return {ok:true,text,treated,inventoryChanged,warehouseChanged};
  }
  function rackPlots(S,fieldId,positions,sources) {
    const farm=ensure(S);
    if (farm.id!==fieldId) return {ok:false,code:'PLOT'};
    const targets=Array.from(new Set(positions)).filter(pos=>validPosition(pos)&&canAddRack(farm.plots[pos]));
    if (!targets.length) return {ok:false,code:'RACK',text:'没有可放置作物架的地块'};
    const take=stockedSource(sources,key=>key===rack);
    let placed=0,problem=null,warehouseChanged=false;
    while (placed<targets.length) {
      const supply=take();
      if (!supply) {problem={ok:false,code:'INPUT',text:'作物架不足'};break;}
      const n=Math.min(targets.length-placed,ITEM_TRANSFER.count(supply.item));
      const paid=COMMANDS.exchange(S,[{k:rack,n}],[],{source:{...supply.source,n}});
      if (!paid.ok) {problem=paid;break;}
      const end=placed+n;
      while (placed<end) {
        const pos=targets[placed++];
        setRackCount(farm,pos,(farm.plots[pos]?.rack||0)+1);
      }
      warehouseChanged ||= !!supply.source.warehouse;
    }
    if (!placed) return problem;
    changed(farm);
    return {ok:true,placed,inventoryChanged:true,warehouseChanged,
      text:'已放置 '+placed+' 个作物架'+(problem?.code==='INPUT'?'，作物架不足':'')};
  }
  function plantPlots(S,fieldId,positions,key,sources) {
    if (ensure(S).id!==fieldId||!CROP_SEEDS.fromItem(key)) return {ok:false,code:'PLANT_ITEM'};
    const take=stockedSource(sources,candidate=>candidate===CONTENT.canonicalKey(key));
    let planted=0,issue=null,warehouseChanged=false;
    for (const pos of new Set(positions)) {
      if (!validPosition(pos)) continue;
      const supply=take();
      if (!supply) {issue={ok:false,code:'INPUT',text:'种子不足'};break;}
      const result=plant(S,pos,supply.item.k,supply.source);
      if (!result.ok) {issue=result;continue;}
      planted++;
      warehouseChanged ||= !!supply.source.warehouse;
    }
    if (!planted) return issue||{ok:false,code:'PLOT'};
    return {ok:true,planted,inventoryChanged:true,warehouseChanged,
      text:'已种植 '+planted+' 块'+(issue?.code==='INPUT'?'，种子不足':'')};
  }
  function analyze(S,pos) {
    const p=plotAt(S,pos);
    if (!p?.seed||p.seed.scanned) return {ok:false,code:'SEED'};
    if (!hasAccessory(S,'plantLens')) return {ok:false,code:'LENS'};
    p.seed.scanned=true;
    changed(ensure(S));
    return {ok:true};
  }
  function tickField(S,farm,fast) {
    if (!fast && ++farm.cycle<256) return;
    farm.cycle=0;
    const rng=randomFrom(farm),children=[];
    let updated=false;
    farm.plots.forEach(function (p,i) {
      if (p?.rack===2&&!p.seed) {
        const child=growth.breed(farm,i,rng.roll);
        if (child) children.push({p,child});
      }
    });
    farm.plots.forEach(function (p) {
      if (!p?.rack) return;
      if (p.seed) {
        const crop=growth.crops[p.seed.species];
        if (growth.bottomFits(crop.bottom,p.bottom)&&growth.soilFits(p.seed,p.soil)&&growth.lightFits(crop,S)) {
          const points=Math.min(crop.duration,p.points+(fast?crop.duration:growth.rate(p.seed,p.water,p.fertilizer)));
          if (points!==p.points) {p.points=points;updated=true;}
        }
      }
      if (p.water===preparation.water.maximum||p.fertilizer===preparation.fertilizer.maximum) updated=true;
      if (p.water>0) p.water--;
      if (p.fertilizer>0) p.fertilizer--;
    });
    for (const {p,child} of children) {
      p.seed=child;
      p.rack=1;
      p.points=0;
    }
    rng.commit();
    if (updated||children.length) changed(farm);
  }
  function tick(S) {
    const fast=GAME_TIME.oneTick(S);
    for(const farm of FARM_FIELDS.list(S)) tickField(S,farm,fast);
  }
  root.FARMING={ensure,plotAt,revision,rack,limit,soilKeys,bottomKeys,place,plant,useItem,canHarvest,harvest,harvestTo,
    treat,tend,water,analyze,tick,careInput,careIssue,formatAt,formatPlots,carePlots,plantPlots,canAddRack,changeRack,rackPlots};
})(typeof window !== 'undefined' ? window : globalThis);
