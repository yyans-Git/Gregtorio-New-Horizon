(() => {
  'use strict';

  const formationNotes = {
    crop_industrial_farm: [
      '多安能源仓须单独安装，并配超频生长加速单元',
      '普通和超频生长加速单元不可混装',
      '升级单元须与苗床同级，总数不得超过苗床层数',
    ],
    ordered_distributor: ['每段各限一个物品出口和流体出口。输出总成同时占两个名额'],
    assemblyline: ['末段底部装输出总线时，末段可省略输入总线'],
  };
  const layoutRows = {
    assemblyline: [['输入总线','每段 1 个'],['输出总线','末段 1 个']],
    circuitassemblyline: [['输入总线','首段 1 个'],['输出总线','末段 1 个']],
    distillationtower: [['输出仓','底座上方每层 1 个']],
    oilcracker: [['裂化介质输入仓','中间 ≥ 1'],['原料输入仓','一端 ≥ 1'],['产物输出仓','另一端 ≥ 1']],
    extreme_heat_exchanger: [['热流体输入仓','指定入口'],['冷却流体输出仓','指定出口']],
    ordered_distributor: [['输出总线、输出仓或输出总成','≥ 1']],
  };
  const itemName = key => GD.items[key] || DEFS.of(key)?.cn || CONTENT.item(key)?.name || key;
  const normalName = name => name.replace(/\(([^)]+)\)/g,'（$1）');
  const alternativeHatchRoles = {
    input: ['itemIn','fluidIn'], output: ['itemOut','fluidOut'],
    steamInput: ['steamItemIn','fluidIn'], steamOutput: ['steamItemOut','fluidOut'],
  };

  function minimumEnergyTag(machine, profile, requirements) {
    const minimum=profile.minimumEnergyTier?.(machine);
    if (Number.isInteger(minimum)) return DEFS.tagOf(minimum);
    return /^([A-Za-z0-9]+) 或更高等级的/.exec(requirements.energy?.label||'')?.[1];
  }

  function tierText(admitted, known) {
    const set = [...admitted].filter(Number.isInteger).sort((a,b)=>a-b);
    const all = [...known].filter(Number.isInteger).sort((a,b)=>a-b);
    if (!set.length || set.length===all.length) return '无等级限制';
    const low=set[0], high=set.at(-1);
    if (low===high) return '= '+DEFS.tagOf(low);
    if (all.filter(n=>n>=low&&n<=high).length!==set.length) return set.map(n=>DEFS.tagOf(n)).join('、');
    if (high===all.at(-1)) return '≥ '+DEFS.tagOf(low);
    if (low===all[0]) return '≤ '+DEFS.tagOf(high);
    return DEFS.tagOf(low)+'–'+DEFS.tagOf(high);
  }
  function formationRows(machine, profile, rules, byName, materialSets) {
    const rows=[], written=new Set();
    function add(label,value='',signature=label+'\n'+value) {
      if (written.has(signature)) return;
      written.add(signature);
      rows.push({label,value});
    }
    const roleTier=role=>{
      const roles=alternativeHatchRoles[role]||[role];
      const tiers=[...new Set(roles.map(member=>byName.get(HATCH_RULES.name(member))).filter(Boolean))];
      return tiers.length===1 ? tiers[0] : tiers.length ? '等级见各仓位' : '无等级限制';
    };
    for(const [role,rule] of Object.entries(rules)) {
      const min=typeof rule==='number'?rule:rule.min||0;
      const max=rule.max;
      const label=normalName((rule.label||HATCH_RULES.name(role)).replace(/^[A-Za-z0-9]+ 或更高等级的/,''));
      if(max===0){add(label,'禁装');continue;}
      const amount=max==null?'≥ '+min:min===max?'× '+min:min>0?min+'–'+max:'≤ '+max;
      add(label+'（'+roleTier(role)+'）',amount,normalName(HATCH_RULES.name(role))+'\n'+amount);
      if(max!=null)written.add(normalName(HATCH_RULES.name(role))+'\n≤ '+max);
    }
    for(const [label,value] of layoutRows[profile.id]||[]) add(label,value);
    if (profile.maxPorts!=null) add('仓室总数','≤ '+profile.maxPorts,'仓室\n≤ '+profile.maxPorts);
    for (const {label,kind,value} of MULTIBLOCKS.formationLimits(machine)) {
      const name=({外壳位:'保留外壳方块',燃烧室位:'保留燃烧室方块',仓室:'仓室总数'})[label]||normalName(label);
      const amount=(kind==='min'?'≥ ':'≤ ')+value;
      const tier=byName.get(label);
      add(tier ? name+'（'+tier+'）' : name,amount,normalName(label)+'\n'+amount);
    }
    if (HATCH_FORMATION.singleExotic(profile.id)) add('多安能源仓须单独安装');
    if (profile.hatchTierCap) add(`装 ${DEFS.tagOf(profile.hatchTierCap.unlimitedAt)} ${profile.hatchTierCap.material}时，仓室不限等级`);
    for (const rule of formationNotes[profile.id]||[]) add(rule);
    if (profile.id==='steamsquasher' && materialSets.pressure)
      rows.push({label:'外壳、管道方块和金属块须同档',materialSet:'pressure'});
    return rows;
  }

  function supports(key) {
    return CONTENT_SCOPE.allowed(key) && !DEFS.of(key)?.unplaceable && STRUCTURE_PLACEMENT.supports(key);
  }

  function describe(key, settings={}) {
    key=CONTENT.canonicalKey(key);
    if (!supports(key)) return null;
    const plan=STRUCTURE_PLACEMENT.begin(key,'jei');
    const fields=STRUCTURE_PLACEMENT.fields(key).filter(field=>field.kind==='size');
    for (const field of fields) {
      if (Object.hasOwn(settings,field.key) && !STRUCTURE_PLACEMENT.change(plan,field.key,settings[field.key]).ok) return null;
    }
    const machine=STRUCTURE_PLACEMENT.candidate(plan,{x:0,y:0});
    const shape=MULTIBLOCKS.bounds(machine);
    const profile=STRUCTURES.profile(machine);
    const managed=MULTIBLOCKS.managed(machine);
    const planParts=STRUCTURES.plan(machine,{emptyPorts:true})?.parts||[];
    const variableKeys=new Set(profile.upgradableMaterialKeys||[]);
    const fixed=STRUCTURE_CORE.counts(planParts.filter(p=>!variableKeys.has(p.k))).map(p=>({key:p.k,amount:p.n}));
    const materialSets={};
    const variable=STRUCTURE_UPGRADES.groups(machine).flatMap(group=>{
      let index=0;
      if(group.amounts) {
        index=group.options.findLastIndex((_,i)=>i>0&&(!group.allows||group.allows(machine,i)));
        if(index<1)return [];
      }
      const parts=STRUCTURE_CORE.counts(group.parts(index,machine));
      const options=group.options.flatMap((label,i)=>group.allows&&!group.allows(machine,i) ? [] : [{
        label, parts:STRUCTURE_CORE.counts(group.parts(i,machine)),
      }]);
      const rows=parts.map((part,position)=>({key:part.k,amount:part.n,group:group.label,
        choices:[...new Set(options.map(option=>option.parts[position]?.k).filter(Boolean))],
      }));
      if(!group.amounts && rows.filter(part=>part.choices.length>1).length>1){
        materialSets[group.field]=options.map(({label,parts})=>({label,items:parts.map(({k,n})=>({key:k,amount:n}))}));
        for (const row of rows) row.set=group.field;
      }
      return rows;
    });
    const tank=RC_TANKS.type(machine);
    const surface=SURFACE_IO.supported(machine);
    const ids=tank?RC_TANKS.candidates(machine):managed||surface?MULTIBLOCKS.faces(machine).map(f=>f.id):[];
    const ports=managed?MULTIBLOCKS.portOptions(machine,true):null;
    const rules=HATCH_FORMATION.requirements(profile);
    const energyMinimum=minimumEnergyTag(machine,profile,rules);
    const formatTier=(name,tiers)=>{
      const casing=ports.casingLimits.get(name);
      if (casing?.limited) {
        const bound='≤ '+profile.hatchTierCap.material+'等级';
        return casing.limited===casing.total ? bound : '部分型号'+bound;
      }
      if (name===HATCH_RULES.name('energy')&&energyMinimum) return '≥ '+energyMinimum;
      return tierText(tiers,ports.knownTiers.get(name)||[]);
    };
    const faceTiers=new Map();
    const faces=ids.flatMap(id=>{
      const [x,y,side]=id.split(',').map(Number);
      const slotData=ports?.get(id);
      const hint=profile.faceHint?.(machine,{id,x,y,side});
      const options=(slotData?.available||[]).map(name=>{
        const group=slotData.tiers.get(name);
        if(!faceTiers.has(name))faceTiers.set(name,new Set());
        if(group)for(const level of group)faceTiers.get(name).add(level);
        return normalName(name)+'（'+formatTier(name,group||[])+'）';
      });
      if(managed&&!options.length)return [];
      return [{id,x,y,side,key:'',hint,options:tank?['阀门']:surface?['覆盖板']:options}];
    });
    const byName=new Map([...faceTiers].map(([name,set])=>[name,formatTier(name,set)]));
    const keys=new Set([key,...fixed.map(p=>p.key),...variable.flatMap(p=>[p.key,...p.choices])]);
    return {machine,shape:{width:shape.w,height:shape.h},faces,
      fixed,variable,materialSets,conditions:formationRows(machine,profile,rules,byName,materialSets),
      fields:fields.map(field=>({...field,value:plan.size[field.key]})),
      labels:Object.fromEntries([...keys].map(raw=>[raw,itemName(raw)]))};
  }

  globalThis.STRUCTURE_GUIDE = { supports, describe, itemName };
})();
