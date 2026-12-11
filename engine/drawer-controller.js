(function (root) {
  'use strict';
  const key = 'StorageDrawers:controller@0';
  const behavior = 'drawer_controller';
  const range = 4;
  const supported = machine=>machine?.k===key;

  function drawers(controller, index) {
    const found = new Set();
    for (let y=controller.y-range;y<=controller.y+range;y++) {
      for (let x=controller.x-range;x<=controller.x+range;x++) {
        const machine = index[x+','+y];
        if (WAREHOUSE_DRAWERS.isDrawer(machine) && machine.x===x && machine.y===y) found.add(machine);
      }
    }
    return [...found];
  }

  const item = CONTENT.item(key);
  if (item && CONTENT_SCOPE.allowed(key)) {
    const definition = {key,cn:item.name,cat:behavior,behavior,recipeMap:'none:storage',tier:0,volt:0,
      energyCapacity:0,startEnergy:0,amperage:0,slots:{in:0,out:0,fluid:0},manualLogistics:true,
      noFaceSettings:true,supportsCovers:false,runSwitch:false,controlCircuit:false,
      autoItems:false,autoFluids:false,resetOnDismantle:true,windowWidth:420};
    if (!GD.extraMachineDefinitions.some(d=>d.key===key)) GD.extraMachineDefinitions.push(definition);
    DEFS.register(definition);
    if (!GD.machines.cats.some(c=>c.id===behavior)) {
      GD.machines.cats.push({id:behavior,cn:item.name,slots:definition.slots,tiers:[{t:0,k:key,name:item.name}]});
    }
    ENGINE.registerBehavior(behavior,{gridTick:false});
    TRANSPORT_PORTS.register({
      supports:c=>supported(c.index[c.cell])?false:undefined,
      resolve:c=>supported(c.index[c.cell])?null:undefined,
    });
  }
  root.DRAWER_CONTROLLER = {key,behavior,supported,drawers};
})(globalThis);
