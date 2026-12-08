import {fieldEnchantDraw} from './field-enchant-dust.js';
import {enchantMaterialYield} from './gear-enchant-rules.js';

// Development-only sampler. Does not mint currency, change the simulation RNG,
// or add an event log to character saves.
const samples=new WeakMap();
export function sampleFieldEnchantDust(state){
  const tally={normal:{kills:0,dust:0},elite:{kills:0,dust:0},miniboss:{kills:0,dust:0}};
  samples.set(state,tally);
  return tally;
}
export function recordSampledFieldEnchantDust(state,monster){
  const sample=samples.get(state);
  if(!sample)return;
  const rank=monster.isMiniBoss?'miniboss':monster.isElite?'elite':'normal';
  sample[rank].kills++;
  sample[rank].dust+=enchantMaterialYield(rank,fieldEnchantDraw(state.seed,monster.id,0x71b8cca3));
}
