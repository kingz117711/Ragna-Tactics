import {SKILLS, SKILL_BUILDS, canLearnSkill, classBuilds, skillFamily} from './data.js';

// Shared by the UI and the training/save commands. Some older guide cards are
// not combat-stat profiles. Keep their training/rotation selectable without
// putting a new combat build ID into a save that an older reader must reopen.
export function buildsFor(job) {
  const family = skillFamily(job);
  const own = (SKILL_BUILDS[job] || []).map(build=>{
    const canonicalId=job==='highWizard'&&build.id==='hw-area'?'wizard-storm':
      job==='champion'?{'champ-combo':'monk-combo','champ-asura':'monk-asura'}[build.id]:null;
    if(!canonicalId)return build;
    const route=classBuilds(job).find(candidate=>candidate.id===canonicalId);
    return route?{...build,id:route.id,name:route.name,skills:route.skillIds,blurb:route.blurb}:build;
  });
  const inherited = family === job ? [] : (SKILL_BUILDS[family] || []);
  const extraId=job==='warlock'?'wizard-storm':job==='sorcerer'?'sage-elemental':null;
  const route=extraId&&classBuilds(job).find(build=>build.id===extraId);
  const primary=route?[{...route,skills:route.skillIds}]:[];
  const seen = new Set();
  return [...primary,...own,...inherited].filter(build => (seen.has(build.id) ? false : seen.add(build.id)));
}
export function matchTrainingBuild(job,preset){
  const available=classBuilds(job);
  return available.find(build=>build.id===preset.id)??available.find(build=>build.name===preset.name);
}
export function legacyTrainingPreset(job,id){
  if(typeof id!=='string')return null;
  const card=buildsFor(job).find(preset=>preset.id===id);
  if(!card||matchTrainingBuild(job,card))return null;
  const keys=[...new Set((card.skills??[]).filter(key=>Object.hasOwn(SKILLS,key)&&canLearnSkill(job,key)))];
  if(!keys.length)return null;
  return {...card,skills:keys.map(key=>SKILLS[key].name),skillIds:keys,trainingOnly:true};
}

export function trainingSelectionForCard(job,card){
  const combat=matchTrainingBuild(job,card);
  if(combat)return {buildId:combat.id,skillTrainingPreset:null};
  return legacyTrainingPreset(job,card.id)?{skillTrainingPreset:card.id}:null;
}

export function matchingCardId(c,job){
  if(!c)return null;
  const preset=legacyTrainingPreset(job,c.skillTrainingPreset);
  if(preset)return preset.id;
  const active=classBuilds(job).find(p=>p.id===c.buildId)??classBuilds(job)[0];
  const cards=buildsFor(job);
  return cards.find(p=>p.id===active?.id)?.id??cards.find(p=>p.name===active?.name)?.id??null;
}
