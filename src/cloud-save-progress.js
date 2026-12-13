/** Native exit warning for meaningful progress not acknowledged by cloud storage.
 * Rendering time, autosave timestamps, and idle regeneration are not progress. */
export function createCloudSaveGuard(target) {
  let enabled=false, armed=false, revision=0, acknowledged=0;
  const beforeUnload=event=>{
    if (!enabled || revision<=acknowledged) return;
    event.preventDefault();
    event.returnValue=true; // Legacy Chromium compatibility; wording is browser-owned.
  };
  function refresh() {
    const needsWarning=enabled&&revision>acknowledged;
    if (needsWarning===armed) return;
    if (needsWarning) target.addEventListener('beforeunload',beforeUnload);
    else target.removeEventListener('beforeunload',beforeUnload);
    armed=needsWarning;
  }
  return {
    enable(value) { enabled=Boolean(value); refresh(); },
    change() { revision++; refresh(); },
    confirm(value) { acknowledged=Math.max(acknowledged,Math.min(revision,value)); refresh(); },
    get revision() { return revision; },
    get pending() { return revision>acknowledged; }
  };
}

// At most a few characters, with no map traversal or envelope serialization.
export function farmProgressKey(state) {
  const {characters,inventory,milestones}=state;
  return [milestones?.enemiesDefeated??0,milestones?.bossKills??0,milestones?.mvpKills??0,inventory?.zeny,inventory?.items?.red_potion,inventory?.items?.blue_potion,
    ...characters.map(c=>[c.id,c.mapId,c.level,c.exp,c.jobLevel,c.jobExp,JSON.stringify(c.jobCatchUp??null),c.potions,Object.values(c.supplies||{}).reduce((n,v)=>n+v,0),Object.values(c.travelPack||{}).reduce((n,v)=>n+v,0),c.hp<=0].join(':'))].join('|');
}

// Durable data for infrequent command/remote-save comparison; combat clocks,
// map geometry, animation, and volatile unit handles are intentionally excluded.
export function savedProgressKey(state) {
  return JSON.stringify([farmProgressKey(state),state.inventory,state.milestones,state.parties,
    state.bounties,state.achievements,state.guild,state.friends,state.collection,state.mvpRewards,
    state.characters.map(characterProgress),
    state.tavern ? [state.tavern.lastAdventurerNumber,state.tavern.guests.map(c=>[
      c.level,c.exp,c.jobLevel,c.jobExp,c.jobCatchUp,c.potions,characterProgress(c)
    ])] : null]);
}

const characterProgress=c=>[c.id,c.name,c.job,c.attributes,c.skills,c.skillPointCarry,c.techniques?.slots,c.techniques?.ranks,
  c.manualHotbar,c.activeSkills,c.autoBuffs,c.autoBuffEnabled,c.autoSkillTraining,c.buildId,c.skillTrainingPreset,c.element,c.assignment,c.tactics,
  c.autoBattle,c.supplies,c.travelPack,c.potionPriority,c.appearance,c.gear,c.equipment,c.card,c.cardStars,c.refine,c.pet,c.order,c.home,c.destination,c.farmCenter,c.farmRadius];
