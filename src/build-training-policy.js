import {stageBuildRoute} from './class-stage-routes.js';
import {JOBS,SKILLS,canLearnSkill,jobChoices,skillCatalog,skillUnlockLevel} from './data.js';

const normalized=name=>String(name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
// Explicit equivalents for older display-label presets; never treat similarity
// of two names as proof of equivalent skills. Existing exact IDs always win.
const aliases={
  dispel:'dispell', bombcluster:'cluster_bomb',
  gatesofhell:'gate_of_hell', tripleattack:'raging_trifecta',
  shieldchain:'shield_chain'
};
const authoredCores={
  'crusader-shield':[['shield_charge',5],['smite',5],['faith',3]],
  'ninja-magic':[['ninja_fire',5],['nj_ice_spear',5],['nj_wind_blade',3]],
  'supernovice-mix':[['sn_bolt',5],['sn_heal',5],['sn_magnum',3]],
  'sage-enchanter':[['endow_blade',5],['dispell',5],['magnetic_earth',3]],
  'wl-tetra':[['wl_tetra_vortex',1],['wl_crimson_rock',3],['wl_soul_expansion',1]],
  'wl-frost-pair':[['wl_frost_misty',3],['wl_jack_frost',5],['wl_soul_expansion',3]],
  'knight-spear':[['pierce',5],['brandish_spear',5],['spiral_pierce',3],['hundred_spear',5]],
  'sura-asura':[['asura_strike',5],['fury',5],['sr_knuckle_arrow',5]],
  'sura-dragon':[['sr_tiger_cannon',5],['sr_rising_dragon',5],['sr_rampage_blaster',3]],
  'sura-tank':[['sr_rising_dragon',5],['gate_of_hell',3],['tiger_knuckle',3]],
  'archer-volley':[['double_strafe',5],['arrow_shower',5],['improve_concentration',3]],
  'swordsman-vanguard':[['bash',5],['provoke',5],['endure',3]],
  'swordsman-guard':[['provoke',5],['endure',5],['bash',3]],
  'priest-support':[['heal',5],['blessing',5],['increase_agi',5],['kyrie_eleison',5],['praefatio',3]],
};
const cap=(job,id,value)=>{
  const level=JOBS[job]?.jobLevelCap??50;
  for(let rank=Math.min(value,SKILLS[id].maxRank);rank>0;rank--)if(skillUnlockLevel(id,rank)<=level)return rank;
  return 0;
};
function reachableJobs(job){
  const result=[job];
  for(const current of result)for(const [id] of jobChoices(current))if(!result.includes(id))result.push(id);
  return result;
}
function matching(id,name,index){
  const key=normalized(name);
  if(id&&Object.hasOwn(SKILLS,id))return id;
  if(index.has(key))return index.get(key);
  if(Object.hasOwn(aliases,key)&&Object.hasOwn(SKILLS,aliases[key]))return aliases[key];
  return null;
}
const cached=new Map();
export function presetTrainingPolicy(job,preset){
  const key=job+'|'+preset.id;
  if(cached.has(key))return cached.get(key);
  const result=resolvePreset(job,preset);
  cached.set(key,result);return result;
}
function resolvePreset(job,preset){
  const known=skillCatalog(job);
  const current=new Map(known.map(([id,d])=>[normalized(d.name),id]));
  const all=new Map(Object.entries(SKILLS).map(([id,d])=>[normalized(d.name),id]));
  const futureJobs=reachableJobs(job).slice(1);
  const candidates=[],unavailable=[];
  for(const [i,name] of (preset.skills??[]).entries()){
    const id=matching(preset.skillIds?.[i],name,current)??matching(preset.skillIds?.[i],name,all);
    if(id&&canLearnSkill(job,id)){candidates.push(id);continue;}
    const future=id?futureJobs.find(j=>canLearnSkill(j,id)):null;
    unavailable.push({name,stage:future?JOBS[future].name:null});
  }
  for(const id of preset.skillIds??[])if(canLearnSkill(job,id))candidates.push(id);
  const setup=[...new Set(preset.setup??[])].filter(id=>canLearnSkill(job,id));
  const stage=stageBuildRoute(job,preset.id);
  const mapped=(stage?.goals??authoredCores[preset.id]??[]).filter(([id])=>canLearnSkill(job,id));
  const eligible=[...new Set([...candidates,...mapped.map(([id])=>id)])];
  if(!setup.length&&!eligible.length)return {setup,eligible,goals:[],optional:[],unavailable};
  const defaultCore=eligible.slice(0,preset.trainingOnly?eligible.length:3).map((id,i)=>[id,i===0?5:3]);
  const core=new Map([...setup.map(id=>[id,1]),...(mapped.length?mapped:defaultCore)]);
  const goals=[...core].map(([id,rank])=>({id,rank:cap(job,id,rank),core:true,setup:setup.includes(id),priority:stage?.prioritySkills?.includes(id)===true})).filter(x=>x.rank>0);
  const optional=eligible.filter(id=>!core.has(id)).map(id=>({id,name:SKILLS[id].name}));
  return {setup,eligible,goals,optional,unavailable,fullBudget:stage?.fullBudget===true,ancestralFallback:stage?.ancestralFallback===true};
}
