/* GTNH 2.9.0 physical hatch checks and the placement game's own installations. */
(function (root) {
  'use strict';
  const exactlyOne = { min: 1, max: 1 };
  const buses = { energy: 1, itemIn: 1, itemOut: 1 };
  const anyIO = { energy: 1, input: 1, output: 1 };
  const steamBuses = { steam: exactlyOne, steamItemIn: 1, steamItemOut: 1 };
  const turbine = { dynamo: exactlyOne, fluidIn: 1, fluidOut: 1 };
  const engine = { dynamo: exactlyOne, fluidIn: 1 };
  const normalFusion = { fluidIn: 1 };
  const native = {};
  function assign(ids, requirements) {
    for (const id of ids.split(' ')) native[id] = requirements;
  }

  // An input or output may be an item bus or a process-fluid hatch.
  assign('blastfurnace vacuumfreezer largechemicalreactor pyrolyseoven industrialsifter industrialcanner industrialcentrifuge industrialautoclave chemicalplant industrialmixer industrialelectrolyzer industrialdehydrator digester dissolutiontank industrialcokeoven industrialarcfurnace', anyIO);
  assign('implosioncompressor industrialextruder industrialmultismelter industrialthermalcentrifuge industrialextractor industrialmacerator industrialmaterialpress isamill industrialalloysmelter industrialelectriccompressor largescaleautocrafter largemoleculartransformer preciseassembler hipcompressor industrialformingpress29', buses);
  assign('industrialcuttingmachine industriawashplant', { ...buses, fluidIn: 1 });
  assign('industrialchemicalbath29', { energy: 1, fluidIn: 1, output: 1 });
  assign('industrialbrewery', { energy: 1, itemIn: 1, fluidIn: 1, fluidOut: 1 });
  assign('flotationcell', { energy: 1, itemIn: 1, fluidIn: 1, fluidOut: 1 });
  assign('alloyblastsmelter', { energy: 1, itemIn: 1, fluidOut: 1 });
  assign('industrialrockbreaker', { energy: 1, itemOut: 1 });
  assign('extremeentitycrusher', { energy: 1, output: 1 });
  assign('industriallaserengraver', { ...anyIO, laserSource: 1 });
  assign('biovat', { energy: 1, fluidIn: 1, fluidOut: exactlyOne });
  assign('distillationtower', { energy: 1, fluidIn: 1 }); // Outputs are checked by layer.
  assign('assemblyline oilcracker', { energy: 1 }); // Dedicated I/O positions are checked by the profile.
  assign('circuitassemblyline', { energy: exactlyOne }); // The line checks its end bus and first input.
  assign('cleanroom', { energy: exactlyOne });

  // Steam used for energy never satisfies a process-fluid input constraint.
  assign('steamgrinder steamsquasher steamhammer steamfuser', steamBuses);
  assign('steamwasher', { ...steamBuses, fluidIn: 1 });
  assign('steamcentrifuge', { steam: exactlyOne, steamItemIn: 1, steamOutput: 1 });
  assign('steammixer', { steam: exactlyOne, steamInput: 1, steamOutput: 1 });
  assign('steampump', { steam: exactlyOne, fluidOut: exactlyOne });
  assign('largeboiler_bronze largeboiler_steel', {
    fluidIn: { min: 1, label: '供水输入仓' }, fluidOut: { min: 1, label: '蒸汽输出仓' }
  });

  assign('largesteamturbine largehpsteamturbine supercriticalsteamturbine largeplasmaturbine', turbine);
  assign('largegasturbine largecombustionengine largesemifluidgenerator extremecombustionengine universal_chemical_engine', engine);
  assign('xl_gas_turbine', { turbineRotor: { min: 12, max: 12, label: '转子仓' }, fluidIn: 1, dynamo: 1 });
  assign('largeheatexchanger extreme_heat_exchanger', { fluidIn: 2, fluidOut: 2 });
  assign('lapotronicsupercapacitor', {});
  assign('deep_earth_pump', { energy: { min: 1, label: 'HV 或更高等级的能源仓' }, fluidIn: 1, fluidOut: 1 });
  assign('gas_siphon_14002', { itemIn: exactlyOne, fluidIn: { max: 0 }, fluidOut: exactlyOne, itemOut: { max: 0 } });
  assign('fluid_drill_1157 fluid_drill_141 fluid_drill_142 fluid_drill_149', {});
  assign('fusionmki fusionmkii fusionmkiii fusionmkiv fusionmkv', normalFusion);
  assign('compressedfusionmki compressedfusionmkii compressedfusionmkiii compressedfusionmkiv compressedfusionmkv', {});

  assign('algae', { energy: exactlyOne, itemOut: 1 });
  assign('crop_industrial_farm', { energy: 1, fluidIn: 1, itemOut: 1 });
  assign('solar_factory', { ...buses, fluidIn: 1 });
  assign('databank', { energy: 1 });
  assign('purificationplant', { energy: 1 });
  assign('purificationclarifier', { itemIn: 1, fluidIn: 1, fluidOut: 1 });
  assign('purificationozone', { fluidIn: 1, fluidOut: 1 });
  assign('purificationflocculation', { fluidIn: { min: 1, max: 3 }, fluidOut: { min: 1, max: 3 } });
  assign('neutronactivator', { neutronAccelerator: 1, input: 1, output: 1 });

  // These installations use the placement game's own mechanics. EX miners
  // generate ore without feedstock. Tree tools still use a physical input bus.
  const game = {
    exvoidminer1: { energy: 1, itemOut: 1 },
    exvoidminer2: { energy: 1, itemOut: 1 },
    exvoidminer3: { energy: 1, itemOut: 1 },
    tree_growth_simulator: buses
  };

  // Preserve profile-owned voltage labels and genuinely shared specialist
  // constraints, replacing the standard I/O set for the audited machines.
  const specialised = new Set(['databank', 'gas_siphon_14002', 'fluid_drill_1157', 'fluid_drill_141',
    'fluid_drill_142', 'fluid_drill_149', 'fusionmki', 'fusionmkii', 'fusionmkiii', 'fusionmkiv',
    'fusionmkv', 'compressedfusionmki', 'compressedfusionmkii', 'compressedfusionmkiii',
    'compressedfusionmkiv', 'compressedfusionmkv']);
  const exotic = new Set(['industrialcuttingmachine', 'industrialmixer', 'industrialcokeoven', 'industriallaserengraver']);
  const anyEnergy = new Set(['industrialarcfurnace', 'preciseassembler', 'crop_industrial_farm', 'databank', 'purificationplant']);
  function requirements(profile) {
    if (specialised.has(profile.id)) return { ...profile.portRequirements, ...native[profile.id] };
    return native[profile.id] || game[profile.id] || profile.portRequirements || {};
  }
  root.HATCH_FORMATION = {
    requirements,
    singleExotic: id => exotic.has(id),
    allowsExotic: id => exotic.has(id) || anyEnergy.has(id)
  };
})(typeof window !== 'undefined' ? window : globalThis);
