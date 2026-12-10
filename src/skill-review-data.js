import {JOBS,SKILLS,FX_IDS,jobSkills,skillCatalog} from './data.js';
import {NATIVE_SKILLS,nativeSkill} from './ro-skill-vfx.js';
import * as audioRoutes from './ro-combat-audio.js';
import soundRoutes from './ro-combat-audio-catalog.json' with {type:'json'};
import {customSkillFx} from './custom-skill-fx.js';
import {customCombatAudioCatalog} from './custom-combat-audio.js';

const fallbackVisuals=new Set(FX_IDS);
const companionVisuals=new Set(['blitz_beat','falcon_assault','warg_strike']);
const sourceNotes={
  song_of_bravery:'This attack song borrows Bragi’s original sound; Magic Strings is a different Ragnarok skill.',
  high_sanctuary:'This party sanctuary borrows the client High Heal sound, not an original High Sanctuary recording.',
  tiger_knuckle:'The earlier Fury clip was not verified as Tiger Knuckle Fist. This is a Ragna Tactics synthesized contact cue.',
  arrow_shower:'Uses the checked client shared EF1 hit clip, once when the volley lands.',
  spear_stab:'Uses the original client’s shared EF150 contact clip; it is not a unique Spear Stab recording.',
  comet:'Existing original-component impact art. The separate caster-release glow and underfoot circle are Ragna Tactics vector adaptations, not original client textures.',
  diamond_dust:'Existing original-component impact art, with new Ragna Tactics crystal effects at the caster on release.',
  psychic_wave:'Existing original-component impact art, with new Ragna Tactics wave rings at the caster on release.',
  focused_arrow_strike:'Original client arrow and shared hit art. The caster-side violet preparation ring is new procedural art based on the reference, not its original texture.',
  tk_counter:'New procedural floor flare and two-height heel slashes, adapted to the pinned native strike timing. No original animation or bitmap is distributed.',
  cart_remodeling:'Passive: strengthens Cart Tornado and Cart Cannon. No active effect or simulated cargo capacity.',
  cart_tornado:'Three strikes around the Genetic. The ground arcs and upper wind are custom artwork, not the Ragnarok client’s animations.',
  cart_boost:'Only the Genetic gains movement speed. The underfoot wind is custom, not original client art.',
  echo_song:'An original blue note-and-ring cue marks the party’s defense buff. The reference has no standalone visual; this preview uses a synthesized cue, not the original recording.',
  swing_dance:'Pink and white rises and an actor pulse are a Ragna Tactics vector adaptation of the reference, not the original texture. This preview uses a synthesized cue, not the original recording.',
  ninja_kagebunshin:'The Ragnarok skill is an actor shadow state; this Ragna variant has its own presentation.',
  cloaking:'The client reference changes actor state and plays the original Cloaking sound.',
  blitz_beat:'Combat replay shows the original falcon diving through the target and flying back.',
  falcon_assault:'Combat replay shows the falcon on its out-and-back flight. Compare its Ranger variant under the Ranger class.',
  warg_strike:'Use the combat replay to see the Warg itself run to the target and attack.',
  true_sight:'The client reference changes actor pose and plays an original sound.',
  hiding:'The replay shows the actual Hiding cast and the partly transparent caster.',
  envenom:'The original poison sample plays with a weapon-hidden strike.',
  th_throw_stone:'A short-range throw, farther than a dagger swing. Original stone sprite and 200 ms flight; Ragna Tactics synthesized throw sound.',
  sand_attack:'The original Blind cue plays only if the real hit newly inflicts Blind. The sand burst is original Ragna Tactics artwork.',
  edp:'The client reference shows the caster blink, not a dedicated attack pose. The preview uses a soft opacity pulse.',
  sight:'Uses the original five-frame sprite, orbiting and following the caster.',
  charge_arrow:'The checked Ragnarok reference shows a release flash and an impact. There is no separate flying arrow.',
  arrow_repel:'This shares the Charge Arrow release and impact in the checked reference, without a projectile between them.',
  dark_illusion:'The real cast closes a clear ground gap, then strikes once. The landing slash is original Ragna Tactics artwork, not the client animation.',
  venom_impression:'The real cast applies Poison Vulnerable without weapon damage. The poison-mark flourish is original Ragna Tactics artwork.',
  cross_ripper_slasher:'Combat replay starts with a Rolling Cutter charge. The traveling blade reuses the current slash art while the original effect is still being sourced.',
  frost_nova:'Eight ice shards rise around the caster, reconstructed from the original ice texture.',
  judex:'Rising white rings play with the separate holy hit at the target.',
  grimtooth:'The ground teeth travel from the caster to the target and finish with a closing bite. Reverse aim to check the other direction.',
  meteor_assault:'This is the Ragna Tactics-only flying knee. For the classic circular slashes, choose Assassin Cross → Meteor Assault.',
  meteor_assault_cross:'The classic Meteor Assault sends slashes outward around the Assassin Cross, not just at the target.',
  soul_destroyer:'The slash wave leaves the caster and travels toward the target. Reverse aim to compare both directions.',
  spiral_pierce:'The reference uses an actor flash before casting. Its original sound is routed.',
  creator_acid:'The reference uses a quake. Acid Terror’s bottle is not the same effect.',
};
export const AUXILIARY_JOB='runtime-cues';
export const reviewJobs=[
  ...Object.entries(JOBS).map(([id,j])=>({id,name:j.name})),
  {id:AUXILIARY_JOB,name:'Other runtime cues'},
];
const auxiliary=[...new Set([...Object.keys(NATIVE_SKILLS),...Object.keys(soundRoutes),...Object.keys(customCombatAudioCatalog),'normal-attack'])]
  .filter(id=>!Object.hasOwn(SKILLS,id)&&!['novice_sword','novice_guard','play_dead'].includes(id)).sort((a,b)=>a.localeCompare(b));
export function reviewSkill(id,definition=SKILLS[id]) {
  const native=nativeSkill(id), custom=customSkillFx(id), passive=definition?.shape==='passive';
  const visual=id==='edp'?'state':companionVisuals.has(id)?'companion':id==='cross_ripper_slasher'?'reuse':['swing_dance','tk_counter'].includes(id)?'adapted':native?'native':custom?'custom':passive?'intrinsic':fallbackVisuals.has(definition?.fx)?'fallback':'missing';
  const reuse=audioRoutes.classLineCombatAudioRoute?.(id);
  const audio=audioRoutes.hasBorrowedCombatAudio?.(id)?'borrowed':audioRoutes.hasCapturedCombatAudio(id)?'captured':audioRoutes.hasOriginalCombatAudio(id)?'native':Object.hasOwn(customCombatAudioCatalog,id)?'custom':audioRoutes.hasSynthesizedCombatAudio(id)?'synthesized':id==='sand_attack'?'contextual':passive?'intrinsic':'missing';
  return {id,name:definition?.name||native?.label||soundRoutes[id]?.name||(id==='normal-attack'?'Normal attack':id.replaceAll('_',' ')),
    owner:definition?[definition.job,...(definition.sharedJobs??[])].map(job=>JOBS[job]?.name||job).join(' / '):null,definition,native,custom,visual,audio,reusedClassSound:reuse ? {name:SKILLS[reuse.donor]?.name||reuse.donor,job:JOBS[reuse.donorJob]?.name||reuse.donorJob,source:reuse.source}:null,note:sourceNotes[id]??null,
    gap:visual==='fallback'||visual==='missing'||audio==='missing'};
}
export function reviewSkillsForJob(job,inherited=false) {
  if(job===AUXILIARY_JOB)return auxiliary.map(id=>reviewSkill(id));
  if(!Object.hasOwn(JOBS,job))return [];
  const own=jobSkills(job);
  return (inherited||!own.length?skillCatalog(job):own).map(([id,skill])=>reviewSkill(id,skill));
}
export const coverageLabels={
  visual:{state:'Actor state · soft pulse adaptation',companion:'Companion actor · combat replay',reuse:'Reused source art · not the dedicated animation',adapted:'Custom actor and effect adaptation',native:'Original art · routed',custom:'Custom art · routed',fallback:'Game fallback · no dedicated art',intrinsic:'Passive · no standalone visual',missing:'Missing · no routed visual'},
  audio:{native:'Original sound · routed',captured:'Recorded client effect · not a source WAV',borrowed:'Borrowed original-client sound · not this skill’s own',custom:'Custom sound · routed',synthesized:'Synthesized for Ragna Tactics · not original RO audio',contextual:'Original Blind sound · only on fresh Blind',intrinsic:'Passive · no standalone sound',missing:'Missing · no routed sound'},
};
