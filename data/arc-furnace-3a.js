/* Personal patch: every single-block arc furnace tier is a 3A machine.
 * Mark the whole family before DEFS.build() runs; engine/definitions.js reads
 * cat.amps/t.amps and gives multi-amp machines a voltage * amps recipe cap.
 * Kept separate so the imported data/machines.js stays untouched. */
(function(root){
 'use strict';
 var machines=root.GD&&root.GD.machines;
 if(!machines)return;
 (machines.cats||[]).forEach(function(cat){
  if(cat.id==='arcfurnace')cat.amps=3;
 });
})(typeof window!=='undefined'?window:globalThis);
