import {JOBS,SKILLS,FX_IDS,jobSkills,skillCatalog} from './data.js';
import {NATIVE_SKILLS,nativeSkill} from './ro-skill-vfx.js';
import {hasOriginalCombatAudio} from './ro-combat-audio.js';
import soundRoutes from './ro-combat-audio-catalog.json' with {type:'json'};
import {customSkillFx} from './custom-skill-fx.js';
import {customCombatAudioCatalog} from './custom-combat-audio.js';

const fallbackVisuals=new Set(FX_IDS);
const sourceNotes={
  play_dead:'The client reference uses the character’s lying pose, not a separate cast sheet.',
  ninja_kagebunshin:'The Ragnarok skill is an actor shadow state; this Ragna variant has its own presentation.',
  cloaking:'The client reference changes actor state and plays the original Cloaking sound.',
  true_sight:'The client reference changes actor pose and plays an original sound.',
  hiding:'The client reference triggers shared effects on entering and leaving hiding.',
  sight:'The original orbiting Sight sprite has not been recovered.',
  spiral_pierce:'The reference uses an actor flash before casting. Its original sound is routed.',
  creator_acid:'The reference uses a quake. Acid Terror’s bottle is not the same effect.',
};
export const AUXILIARY_JOB='runtime-cues';
export const reviewJobs=[
  ...Object.entries(JOBS).map(([id,j])=>({id,name:j.name})),
  {id:AUXILIARY_JOB,name:'Other runtime cues'},
];
const auxiliary=[...new Set([...Object.keys(NATIVE_SKILLS),...Object.keys(soundRoutes),...Object.keys(customCombatAudioCatalog),'normal-attack'])]
  .filter(id=>!Object.hasOwn(SKILLS,id)).sort((a,b)=>a.localeCompare(b));
export function reviewSkill(id,definition=SKILLS[id]) {
  const native=nativeSkill(id), custom=customSkillFx(id), passive=definition?.shape==='passive';
  const visual=native?'native':custom?'custom':passive?'intrinsic':fallbackVisuals.has(definition?.fx)?'fallback':'missing';
  const audio=hasOriginalCombatAudio(id)?'native':Object.hasOwn(customCombatAudioCatalog,id)?'custom':passive?'intrinsic':'missing';
  return {id,name:definition?.name||native?.label||soundRoutes[id]?.name||(id==='normal-attack'?'Normal attack':id.replaceAll('_',' ')),
    owner:definition?JOBS[definition.job]?.name||definition.job:null,definition,native,custom,visual,audio,note:sourceNotes[id]??null,
    gap:visual==='fallback'||visual==='missing'||audio==='missing'};
}
export function reviewSkillsForJob(job,inherited=false) {
  if(job===AUXILIARY_JOB)return auxiliary.map(id=>reviewSkill(id));
  if(!Object.hasOwn(JOBS,job))return [];
  const own=jobSkills(job);
  return (inherited||!own.length?skillCatalog(job):own).map(([id,skill])=>reviewSkill(id,skill));
}
export const coverageLabels={
  visual:{native:'Original art · routed',custom:'Custom art · routed',fallback:'Game fallback · no dedicated art',intrinsic:'Passive · no standalone visual',missing:'Missing · no routed visual'},
  audio:{native:'Original sound · routed',custom:'Custom sound · routed',intrinsic:'Passive · no standalone sound',missing:'Missing · no routed sound'},
};
