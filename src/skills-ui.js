import {skillRefundProgress} from './skill-refund.js';
import {canEditFieldLoadout} from './field-loadout.js';
import {jobChain} from "./skillcore.js";
import {autoSkillPlan, firstJobTrainingGate, trainingError} from './skill-training.js';
// Pure markup helpers for the skill surfaces. Kept out of app.js so the copy,
// gate logic, tree layout and labels can be unit-tested without a DOM.
import {
  ELEMENTS, SKILLS, JOBS, skillCatalog, jobSkills, skillUnlockLevel, learnedRank,
  learnedSkillPower, activeSkillId, activeSlots, ACTIVE_SLOTS, BUFF_SLOTS, autoBuffSlots, skillMultiplier,
  skillFamily, skillPointsFor, prereqMet, missingPrereqs, skillSp, skillCooldown,
  jobTier, classBuilds, SKILL_BUILDS, STATUS, isActiveSkill, isBuffSkill, TACTIC_PRESETS,
} from './data.js';
import {playerBuildGuide} from './build-guides.js';
import SKILL_ICON_MAP from './skill-icons.json' with { type: 'json' };
import RENEWAL_ICON_REUSE from './renewal-icon-reuse.json' with { type: 'json' };

// Plain-language names for every flourish the renderer can draw.
export const FX_LABELS = {
  slash: 'Arc slash', pierce: 'Thrust line', burst: 'Blast ring', bolt: 'Bolt strike',
  holy: 'Holy sigil', heal: 'Mending motes', quake: 'Shockwave', gale: 'Wind spiral',
  venom: 'Venom spatter', frost: 'Frost shards', spark: 'Spark burst', guard: 'Ward hex',
  aura: 'Aura pulse',
  fireBolt: 'Fire bolt', iceBolt: 'Ice bolt', lightningBolt: 'Lightning bolt',
  fireBall: 'Fire ball', firePillar: 'Fire pillar', fireWall: 'Fire wall',
  frostDiver: 'Frost diver', frostNova: 'Frost nova', stormGust: 'Ice storm',
  meteor: 'Meteor fall', comet: 'Comet', jupitel: 'Thunder strike', vermilion: 'Violet storm',
  chainLightning: 'Chain lightning', holyLight: 'Holy lance', grandCross: 'Grand cross',
  magnus: 'Holy pillar', sanctuary: 'Sanctuary circle', judex: 'Judgement beam',
  blessing: 'Blessing rays', kyrie: 'Prayer shield', haste: 'Haste ring',
  gloria: 'Gloria chorus', aspersio: 'Holy water', devotion: 'Devotion link',
  gospel: 'Gospel field', assumptio: 'Assumptio wings', basilica: 'Basilica dome',
  coluceo: 'Chained heal', lexDivina: 'Judgement mark', arrowVolley: 'Arrow volley',
  arrowRain: 'Arrow rain', arrowStorm: 'Arrow storm', arrowRepel: 'Knockback arrow',
  focusedArrow: 'Focused shot', blitzBeat: 'Falcon dive', falconAssault: 'Falcon strike',
  wargStrike: 'Warg lunge', ankleSnare: 'Ankle snare', skidTrap: 'Skid trap',
  landMine: 'Land mine', claymoreTrap: 'Claymore blast', spearThrust: 'Spear thrust',
  spearSweep: 'Spear sweep', spearBrandish: 'Spear brandish', spiralPierce: 'Spiral thrust',
  bowlingBash: 'Bowling bash', headCrush: 'Head crush', jointBeat: 'Joint strike',
  berserkAura: 'Berserk aura', dragonBreath: 'Dragon breath', runeStrike: 'Rune burst',
  hundredSpear: 'Spear rain', ignitionBreak: 'Ignition break', shieldCharge: 'Shield charge',
  smite: 'Holy smite', sacrifice: 'Sacrifice burst', shieldBoomerang: 'Shield throw',
  earthDrive: 'Earth drive', hammerSmash: 'Hammer smash', hammerFall: 'Hammer fall',
  powerThrust: 'Power thrust', cartSweep: 'Cart sweep', cartTermination: 'Cart crash',
  coinStrike: 'Coin strike', meltDown: 'Melt down', maximize: 'Max power', adrenaline: 'Adrenaline',
  madoGear: 'Mado cannon', sonicBlow: 'Sonic blur', grimtooth: 'Grimtooth arc',
  meteorAssault: 'Meteor kick', meteorCross: 'Spinning assault', crossImpact: 'Cross impact',
  rollingCutter: 'Rolling cutter', deadlyPoison: 'Deadly poison', soulBreaker: 'Soul breaker',
  soulDrain: 'Soul drain', shadowCloak: 'Shadow cloak', sandThrow: 'Sand throw',
  backstab: 'Backstab', raid: 'Smoke raid', stripArmor: 'Strip armour', fullStrip: 'Full strip',
  triangleShot: 'Triangle shot', manhole: 'Manhole', feintBomb: 'Feint bomb',
  trifecta: 'Trifecta blows', chainCombo: 'Chain combo', investigate: 'Investigate',
  asura: 'Asura strike', furyAura: 'Spirit fury', tigerKnuckle: 'Tiger knuckle',
  gateOfHell: 'Gate of hell', palm: 'Palm strike', soundWave: 'Sound wave',
  braverySong: 'Bravery song', idunApple: 'Idun apple', tarot: 'Tarot card',
  uglyDance: 'Ugly dance', vigourDance: 'Vigour dance', rainstorm: 'Rainstorm',
  gypsyKiss: 'Gypsy kiss', sorrowDance: 'Sorrow dance', acidSpray: 'Acid spray',
  potionToss: 'Potion toss', acidDemonstration: 'Acid demo', acidBomb: 'Acid bomb',
  chemicalProtection: 'Chemical guard', cartCannon: 'Cart cannon', summonFlora: 'Summon flora',
  spellBreak: 'Spell break', endow: 'Endow blade', magneticEarth: 'Magnetic earth',
  dispell: 'Dispell', arcaneCircle: 'Arcane circle', psychicWave: 'Psychic wave',
  diamondDust: 'Diamond dust', ghostBlast: 'Ghost blast', soulBlast: 'Soul blast',
  napalmVulcan: 'Ghost burst', trueSight: 'True sight', windWalk: 'Wind walk',
  provoke: 'Provoke shout', concentration: 'Concentration', focus: 'Focus ring',
  hitMark: 'Hit mark', spinKick: 'Spin kick', tornadoKick: 'Tornado kick',
  roundhouse: 'Roundhouse', starMark: 'Star mark', solarWrath: 'Solar wrath',
  shuriken: 'Shuriken', kunai: 'Kunai', fireBlossom: 'Fire blossom', iceWeave: 'Ice weave',
  pistolShot: 'Pistol shot', rapidShot: 'Rapid fire', desperado: 'Desperado',
  beastBite: 'Beast bite', purringHeal: 'Purring heal', soulLink: 'Soul link',
  deathMark: 'Death mark', holyNova: 'Holy nova', bladeDance: 'Blade dance',
  impactRing: 'Impact ring', rune: 'Rune',
  holyAura: 'Holy aura', cartAura: 'Cart aura', venomStrike: 'Venom strike',
  highSanctuary: 'Grand sanctuary', ghostBurst: 'Ghost burst', enchantPoison: 'Poison enchant',
  arrowVulcan: 'Arrow Vulcan', slingingArrow: 'Slinging arrow', deadlyFocus: 'Deadly focus',
  accelStrike: 'Accel strike', bloodSpray: 'Blood spray', mirrorShield: 'Mirror shield',
  totemCall: 'Totem call', spiritOrb: 'Spirit orb', trapBurst: 'Trap burst',
};
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function fxLabel(id) { return FX_LABELS[SKILLS[id]?.fx] || SKILLS[id]?.fx || '—'; }
export function skillKindLabel(def) {
  if (def.shape === 'passive') return 'passive';
  return (def.shape === 'heal' || def.shape === 'revive') ? 'heal' : def.shape === 'buff' ? 'buff' : def.shape === 'area' ? 'area'
    : def.shape === 'ground' ? 'trap' : def.shape === 'taunt' ? 'taunt' : def.shape === 'summon' ? 'summon' : 'strike';
}

// What a trained skill needs before its next rank can be learned.
export function skillGate(c, id) {
  const def = SKILLS[id];
  if (!def) return { def: null, rank: 0, maxed: true, locked: true, canLearn: false, active: false };
  const rank = learnedRank(c, id), maxed = rank >= def.maxRank;
  const next = rank + 1, need = skillUnlockLevel(id, next);
  const first=firstJobTrainingGate(c,id);
  const missing = [...(first?[first.need+' trained '+first.label+' ranks ('+first.learned+'/'+first.need+')']:[]),...missingPrereqs(c.skills, def)];
  const points = skillPointsFor(c);
  const refund=skillRefundProgress(c);
  const locked = !maxed && (refund?.stage?.budget??c.jobLevel) < need;
  const refundReason=refund&&!maxed?trainingError(c,id):null;
  const active = activeSlots(c).includes(id);
  const canEdit = canEditFieldLoadout(c);
  return {
    def, rank, next, need, maxed, locked, active, canEdit, missing, points, refundReason,
    prereqOk: missing.length === 0,
    canLearn: c.status !== 'down' && !maxed && !locked && missing.length === 0 && points > 0 && !refundReason,
  };
}

// Skill icons are the original Ragnarok Online client icons, imported as PNGs
// by scripts/import_skill_icons.py and routed through src/skill-icons.json + index.json.
export const SKILL_ICON_ROUTES = {};
const reusedIcons=new Set();
export function setSkillIconRoutes(routes = SKILL_ICON_MAP) {
  for (const key of Object.keys(SKILL_ICON_ROUTES)) delete SKILL_ICON_ROUTES[key];
  reusedIcons.clear();
  const merged = { ...SKILL_ICON_MAP, ...(routes || {}) };
  for (const [id, file] of Object.entries(merged)) {
    if (SKILLS[id] && file) {
      SKILL_ICON_ROUTES[id] = file.startsWith('/') ? file : '/assets/skill-icons/' + file + '.png';
    }
  }
  // These are real client assets reused for new skills whose exact icons have
  // not been verified yet. An actual per-skill route always takes precedence.
  for(const [id,donor] of Object.entries(RENEWAL_ICON_REUSE)){
    if(SKILLS[id]&&!SKILL_ICON_ROUTES[id]&&SKILL_ICON_ROUTES[donor]){
      SKILL_ICON_ROUTES[id]=SKILL_ICON_ROUTES[donor];reusedIcons.add(id);
    }
  }
}
setSkillIconRoutes(SKILL_ICON_MAP);

export function skillIconPath(id) {
  return SKILL_ICON_ROUTES[id] || null;
}

export function skillIcon(id, { size = 'sm', className = '' } = {}) {
  const def = SKILLS[id];
  if (!def) return '';
  const fx = def.fx || 'slash';
  const art = SKILL_ICON_ROUTES[id];
  const tile = `<span class="skill-icon skill-icon-${esc(size)} ${className}" data-fx="${esc(fx)}" data-icon="${esc(def.icon)}" aria-hidden="true"></span>`;
  if (!art) return tile;
  return `<span class="skill-icon skill-icon-${esc(size)} skill-icon-art ${className}"${reusedIcons.has(id)?' data-icon-source="reused"':''} data-fx="${esc(fx)}" data-icon="${esc(def.icon)}" aria-hidden="true"><img src="${esc(art)}" alt="" width="24" height="24" loading="lazy" decoding="async"></span>`;
}

const pips = (rank, max) => `<span class="skill-pips" aria-label="${rank} of ${max}">${Array.from({ length: Math.min(max, 10) }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('')}${max > 10 ? `<b>${rank}/${max}</b>` : ''}</span>`;

function passiveSummary(def, rank) {
  if (!def?.passive) return 'Passive · always active';
  const r = Math.max(1, rank);
  const parts = Object.entries(def.passive).map(([k, v]) => {
    const val = v * r;
    if (['crit', 'hit', 'flee', 'speed'].includes(k)) return `+${Math.round(val * 1000) / 10}% ${k.toUpperCase()}`;
    return `+${Math.round(val * 10) / 10} ${k.toUpperCase()}`;
  });
  return `Passive · ${parts.join(' · ')}${rank > 0 ? ' (active)' : ' at Lv. 1'}`;
}

// Keep the trainable lineage and shared-job membership identical to the skill catalogue.
export function skillJobFilters(job, requested = 'all') {
  const catalog = skillCatalog(job);
  const ancestry = [...new Set(['novice', ...jobChain(job, JOBS).reverse()])];
  const groups = ancestry.map(id => ({
    id, name: JOBS[id]?.name || id,
    rows: catalog.filter(([, def]) => def.job === id || def.sharedJobs?.includes(id)),
  })).filter(group => group.rows.length);
  const options = [{ id: 'all', name: 'All jobs', rows: catalog }, ...groups];
  const active = options.find(option => option.id === requested) || options[0];
  return { options, active };
}

export function skillRow(c, id) {
  const { def, rank, next, need, maxed, locked, active, canLearn, canEdit, missing, points, refundReason } = skillGate(c, id);
  if (!def) return '';
  const isPassive = def.shape === 'passive';
  const isBuff = isBuffSkill(id);
  const current = skillMultiplier(def, Math.max(1, rank));
  const nextPower = skillMultiplier(def, next);
  const slots = activeSlots(c);
  const slotIndex = slots.indexOf(id);
  const slotted = slotIndex >= 0;
  const buffSlots = autoBuffSlots(c);
  const buffIndex = buffSlots.indexOf(id);
  const buffSlotted = buffIndex >= 0;
  const effects = [
    def.element ? esc(ELEMENTS[def.element]?.name || def.element) : '',
    def.status ? esc(STATUS[def.status]?.label || def.status) : '',
  ].filter(Boolean).join(' · ');
  const reason = refundReason ? esc(refundReason) : missing.length ? `Needs ${esc(missing.join(', '))}`
    : locked ? `Lv. ${next} at Job Lv. ${need}` : maxed ? 'Fully trained'
    : points <= 0 ? 'No skill points' : c.status === 'down' ? 'Recover before training' : '';
  return `<article class="workspace-item skill-row ${isPassive ? 'is-passive' : ''} ${active ? 'skill-active' : ''} ${slotted || buffSlotted ? 'is-slotted' : ''}" data-skill="${esc(id)}">
    ${skillIcon(id, { size: 'md' })}
    <div class="skill-row-body">
      <strong>${esc(def.name)} <span class="tiny muted">Lv. ${rank}/${def.maxRank}</span> ${isPassive ? '<span class="skill-badge is-passive">Passive</span>' : `${slotted ? `<span class="skill-badge is-slotted">Combo #${slotIndex + 1}</span>` : ''}${buffSlotted ? `<span class="skill-badge is-buff">Buff #${buffIndex + 1}</span>` : ''}${!slotted && !buffSlotted ? `<span class="skill-badge">${esc(skillKindLabel(def))}</span>` : ''}`}</strong>
      <p>${esc(def.desc)}</p>
      ${isPassive
        ? `<small>${esc(passiveSummary(def, rank))}</small>`
        : `<small>${skillSp(id, Math.max(1, rank))} SP · ${skillCooldown(id, Math.max(1, rank))}s CD · ${esc(skillKindLabel(def))}${effects ? ' · ' + effects : ''}${def.shape === 'revive' ? ' · 30% HP restored' : ` · power ${current.toFixed(2)}×${maxed ? '' : ` → ${nextPower.toFixed(2)}×`}`} · ${esc(fxLabel(id))}</small>`}
      <div class="skill-row-meta">${reason ? `<small class="skill-reason">${reason}</small>` : ''}</div>
    </div>
    <div class="skill-row-actions">
      <button type="button" class="skill-level-button" data-workspace-learn="${esc(id)}" aria-label="${maxed ? esc(def.name)+' is maxed' : 'Raise '+esc(def.name)+' to level '+next}" title="${reason || 'Spend one skill point'}" ${canLearn ? '' : 'disabled'}>${maxed ? 'Maxed' : '+'}</button>
      ${isPassive
        ? `<span class="skill-passive-state">${rank > 0 ? 'Always active' : 'Passive bonus'}</span>`
        : `<button data-workspace-active="${esc(id)}" ${canEdit && rank > 0 ? '' : 'disabled'}>${activeSkillId(c) === id ? 'Casting' : rank > 0 ? 'Cast first' : 'Not learned'}</button>
           ${isBuff ? `<button data-workspace-buff="${esc(id)}" ${canEdit && rank > 0 && (buffSlotted || buffSlots.length < BUFF_SLOTS) ? '' : 'disabled'} class="${buffSlotted ? 'is-on' : ''}">${buffSlotted ? 'Unbuff' : buffSlots.length >= BUFF_SLOTS ? 'Buffs full' : '+ Buff'}</button>` : ''}
           <button data-workspace-cast="${esc(id)}" ${canEdit && rank > 0 && (slotted || slots.length < ACTIVE_SLOTS) ? '' : 'disabled'} class="${slotted ? 'is-on' : ''}">${slotted ? 'Unslot' : slots.length >= ACTIVE_SLOTS ? 'Combo full' : '+ Combo'}</button>`}
    </div></article>`;
}

// The skill tree, grouped by job tier. Every node lists its prerequisites so a
// player can read the dependency chain the way the in-game RO tree shows it.
export function skillTree(c, {train=false}={}) {
  const catalog = skillCatalog(c.job);
  if (!catalog.length) return '<p>No skills are available on this line yet.</p>';
  const groups = new Map();
  for (const [id, def] of catalog) {
    const owner=def.sharedJobs?.includes(c.job)?c.job:def.job;
    const job = JOBS[owner]?.name || owner;
    const tier = jobTier(JOBS[owner]);
    const key = `${tier}|${owner}`;
    if (!groups.has(key)) groups.set(key, { tier, job, lines: [] });
    groups.get(key).lines.push([id, def]);
  }
  const ordered = [...groups.values()].sort((a, b) => a.tier - b.tier);
  return `<div class="skill-tree">${ordered.map(group => `
    <section class="skill-tier">
      <header><h3>${esc(group.job)}</h3><span class="tiny muted">${group.lines.reduce((n, [, d]) => n + d.maxRank, 0)} ranks</span></header>
      <div class="skill-nodes">${group.lines.map(([id, def]) => {
        const rank = learnedRank(c, id);
        const trainingProblem=train?trainingError(c,id):null;
        const trainControl=train?`<div class="sheet-skill-train">
          <span class="tiny muted">Lv. ${rank}/${def.maxRank}</span>
          <button type="button" data-workspace-learn="${esc(id)}"
            aria-label="${esc(rank>=def.maxRank?`${def.name} is maxed`:`Raise ${def.name} to level ${rank+1}`)}"
            title="${esc(trainingProblem||'Spend one skill point')}" ${trainingProblem?'disabled':''}>${rank>=def.maxRank?'Maxed':'+'}</button>
          ${trainingProblem&&rank<def.maxRank?`<small class="skill-reason">${esc(trainingProblem)}</small>`:''}
        </div>`:'';
        const foundation=firstJobTrainingGate(c,id);
        const terms=def.prereq.map(([pid,pr])=>`<span class="${(c.skills?.[pid]||0)>=pr?'met':'unmet'}">${esc(SKILLS[pid]?.name||pid)} ${pr}</span>`);
        if(foundation)terms.unshift(`<span class="unmet">${esc(foundation.label)} training ${foundation.learned}/${foundation.need}</span>`);
        if(def.prereqAny?.length){
          const anyMet=def.prereqAny.some(([pid,pr])=>(c.skills?.[pid]||0)>=pr);
          terms.push(`<span class="${anyMet?'met':'unmet'}">${esc(def.prereqAny.map(([pid,pr])=>(SKILLS[pid]?.name||pid)+' '+pr).join(' or '))}</span>`);
        }
        const prereq=`<div class="skill-prereqs">${terms.join('')||'<span class="met">no prerequisite</span>'}</div>`;
        return `<article class="skill-node ${rank ? 'learned' : ''} ${def.shape === 'passive' ? 'is-passive' : ''}" data-skill="${esc(id)}" title="${esc(def.desc)}">
          ${skillIcon(id, { size: 'md' })}
          <div class="skill-node-body">
            <strong>${esc(def.name)}</strong>
            <small>${esc(skillKindLabel(def))}${def.element ? ' · ' + esc(ELEMENTS[def.element]?.name || def.element) : ''} · Job Lv. ${skillUnlockLevel(id, 1)}</small>
            ${prereq}
            ${pips(rank, def.maxRank)}
            ${trainControl}
          </div>
        </article>`;
      }).join('')}</div>
    </section>`).join('')}</div>`;
}

// Build cards: the three Sniper builds (trap / auto-attack / falcon) and the
// equivalent presets for every other class family.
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
export function buildCards(job, activeOrChar = null) {
  const builds = buildsFor(job);
  if (!builds.length) return '';
  const slots = activeOrChar && typeof activeOrChar === 'object' ? activeSlots(activeOrChar) : [];
  const activeBuildId = typeof activeOrChar === 'string' ? activeOrChar : activeOrChar?.buildId || null;
  return `<div class="build-cards">${builds.map(build => {
    const known = (build.skills || []).filter(id => SKILLS[id]);
    const leadActive = known.find(id=>isActiveSkill(id)&&!isBuffSkill(id));
    const selected = activeBuildId && classBuilds(job).find(candidate => candidate.id === activeBuildId);
    const isCurrent = activeBuildId ? activeBuildId === build.id || selected?.name === build.name : leadActive && slots[0] === leadActive;
    const guide=playerBuildGuide(job,build);
    const character=activeOrChar?.job===job?activeOrChar:null;
    const match=character?matchTrainingBuild(job,build):null;
    const plan=guide&&match?autoSkillPlan({...character,buildId:match.id}):null;
    return `<div class="build-guide-card"><article class="build-card ${isCurrent ? 'is-selected' : ''}" data-build="${esc(build.id)}">
      <header><strong>${esc(build.name)}</strong><span class="tiny muted">${esc(build.style)}</span></header>
      <p>${esc(build.blurb || '')}</p>
      <div class="build-skills">${known.map(id => `<span class="build-skill-chip">${skillIcon(id)}<span>${esc(SKILLS[id].name)}</span></span>`).join('')}</div>
      ${build.lean ? `<small class="tiny muted">Lean · ${esc(build.lean)}</small>` : ''}
    </article>
    ${guide?buildGuideDetails(guide, plan, character&&!match, isCurrent):''}</div>`;
  }).join('')}</div>`;
}

function buildGuideDetails(guide, plan, rotationOnly, isCurrent) {
  const now=[];
  if(plan){
    const ranks=new Map(plan.rows.map(row=>[row.id,row.before]));
    for(const id of plan.steps){
      const before=ranks.get(id), after=before+1, previous=now.at(-1);
      if(previous?.id===id)previous.after=after;
      else now.push({id,before,after});
      ranks.set(id,after);
    }
  }
  const points=guide.training.map(({name,rank,unlock})=>`<li>${esc(name)} ${rank} <small>(Job Lv. ${unlock})</small></li>`).join('');
  return `<details class="build-guide-details">
    <summary>Player build guide</summary>
    <dl>
      <dt>Equipment</dt><dd>${esc(guide.gear)}</dd>
      ${guide.gearProgression?`<dt>Lv. 140 equipment</dt><dd>${esc(guide.gearProgression)}</dd>`: ''}
      ${guide.stats?`<dt>Stats</dt><dd>${esc(guide.stats)}</dd>`:''}
      <dt>Attack priority</dt><dd>${esc(guide.rotation.join(' → ')||'Basic attacks')}</dd>
      ${guide.manual?.length?`<dt>Manual hotbar</dt><dd>${esc(guide.manual.join(' · '))}</dd>`:''}
      ${guide.buffs.length?`<dt>Auto-Buff slots</dt><dd>${esc(guide.buffs.join(' · '))}</dd>`:''}
      ${guide.alternate.length?`<dt>Swap-ins</dt><dd>${esc(guide.alternate.join(' · '))}</dd>`:''}
      ${guide.passives.length?`<dt>Passives (no slot)</dt><dd>${esc(guide.passives.join(' · '))}</dd>`:''}
    </dl>
    ${guide.approach?`<p>${esc(guide.approach)}</p>`:''}
    <small>${guide.trainingPriorities?'Training priorities · not every rank fits at once. Review Auto Skill Allocation for the exact points this adventurer can spend.':'Starter training order · train, then assign the skills and buffs to their own bars. These are starter ranks, not a max-rank allocation.'}</small>
    ${guide.foundation?`<p>Second-job skills need ${guide.foundation.ranks} trained ${esc(guide.foundation.job)} ranks. Existing ranks count; the list includes starter options if you still need them.</p>`:''}
    ${plan?`<section aria-label="Train now"><strong>Train now</strong>${!isCurrent?`<p>Preview for ${esc(plan.build.name)}. Switch builds before using Auto Training for this plan.</p>`:''}<p>Use ${plan.steps.length} of ${plan.start} available points; ${plan.remaining} remain.</p>
      ${plan.steps.length?`<ol>${now.map(row=>`<li>${esc(SKILLS[row.id].name)} · Lv. ${row.before} → ${row.after}</li>`).join('')}</ol>`:'<p>No ranks can be added with the current points and unlocks.</p>'}</section>`:''}
    ${rotationOnly?'<p>This preset changes the skill rotation only. Auto Training still follows the selected build.</p>':''}
    <details><summary>Long-term skill priorities (not a spending plan)</summary><ol>${points}</ol></details>
  </details>`;
}

export function skillSummary(c) {
  const id = activeSkillId(c);
  if (!id) return { name: null, line: skillFamily(c.job), rows: skillCatalog(c.job), markup: '<p>Learn an active skill to give this adventurer a trained cast.</p>' };
  const def = SKILLS[id];
  return { id, name: def.name, fx: fxLabel(id), power: learnedSkillPower(c), rank: learnedRank(c, id), line: skillFamily(c.job), slots: activeSlots(c) };
}

// The rotation strip: the trained active casts, in priority order 1 -> 4.
export function rotationStrip(c) {
  const slots = activeSlots(c);
  const free = Math.max(0, ACTIVE_SLOTS - slots.length);
  return `<div class="rotation-strip">${slots.map((id, index) => `<span class="rotation-slot"><b>${index + 1}</b>${skillIcon(id)}<span>${esc(SKILLS[id].name)}</span></span>`).join('')}${Array.from({ length: free }, (_, i) => `<span class="rotation-slot empty"><b>${slots.length + i + 1}</b><span>empty</span></span>`).join('')}</div>`;
}

// Interactive 6-Slot Auto-Skill Hotbar + 4-Slot Auto-Buff Upkeep Bar.
export function comboPlanner(c, { autoId = 'workspace-auto', targetSlot = null, targetBuffSlot = null, selectedComboSlot = null, selectedBuffSlot = null } = {}) {
  const slots = activeSlots(c);
  const buffSlots = autoBuffSlots(c);
  const canEdit = canEditFieldLoadout(c);
  const preset = TACTIC_PRESETS[c.tactic] || TACTIC_PRESETS.safe;
  const autoOn = (c.tactics?.autoSkill ?? preset.autoSkill) !== false;
  const buffAutoOn = c.autoBuffEnabled !== false;
  const catalogIds = skillCatalog(c.job).map(([id]) => id);
  const learnedActives = catalogIds.filter(id => isActiveSkill(id) && learnedRank(c, id) > 0);
  const bench = learnedActives.filter(id => !slots.includes(id) && !isBuffSkill(id));
  const learnedBuffs = catalogIds.filter(id => isBuffSkill(id) && learnedRank(c, id) > 0);
  const buffBench = learnedBuffs.filter(id => !buffSlots.includes(id));
  const teachableBuffNames = catalogIds.filter(isBuffSkill).slice(0, 3).map(id => SKILLS[id].name);
  const resolvedSlot = targetSlot ?? selectedComboSlot;
  const resolvedBuffSlot = targetBuffSlot ?? selectedBuffSlot;
  const activeSlotSel = Number.isInteger(resolvedSlot) && resolvedSlot >= 0 && resolvedSlot < ACTIVE_SLOTS ? resolvedSlot : null;
  const activeBuffSel = Number.isInteger(resolvedBuffSlot) && resolvedBuffSlot >= 0 && resolvedBuffSlot < BUFF_SLOTS ? resolvedBuffSlot : null;

  const slotPickerMarkup = activeSlotSel !== null ? `<div class="slot-picker-tray">
    <div class="slot-picker-head">
      <strong>Assign to Combo Slot #${activeSlotSel + 1}</strong>
      <button type="button" class="text-button" data-select-combo-slot="">Close</button>
    </div>
    ${learnedActives.length ? `<div class="slot-picker-grid">${learnedActives.map(id => {
      const def = SKILLS[id], rank = learnedRank(c, id), curIdx = slots.indexOf(id);
      return `<button type="button" class="slot-picker-option ${curIdx === activeSlotSel ? 'is-current' : ''}" data-assign-combo-slot="${activeSlotSel}" data-skill="${esc(id)}" ${canEdit ? '' : 'disabled'}>
        ${skillIcon(id)}
        <span class="slot-picker-copy"><strong>${esc(def.name)} <em>Lv. ${rank}</em></strong><small>${skillSp(id, rank)} SP · ${skillCooldown(id, rank)}s${curIdx >= 0 ? ` · #${curIdx + 1}` : ''}</small></span>
      </button>`;
    }).join('')}</div>` : '<p class="tiny muted">Train an active skill below first.</p>'}
  </div>` : '';

  const buffPickerMarkup = activeBuffSel !== null ? `<div class="slot-picker-tray is-buff">
    <div class="slot-picker-head">
      <strong>Assign to Auto-Buff Slot B${activeBuffSel + 1}</strong>
      <button type="button" class="text-button" data-select-buff-slot="">Close</button>
    </div>
    ${learnedBuffs.length ? `<div class="slot-picker-grid">${learnedBuffs.map(id => {
      const def = SKILLS[id], rank = learnedRank(c, id), curIdx = buffSlots.indexOf(id);
      return `<button type="button" class="slot-picker-option ${curIdx === activeBuffSel ? 'is-current' : ''}" data-assign-buff-slot="${activeBuffSel}" data-skill="${esc(id)}" ${canEdit ? '' : 'disabled'}>
        ${skillIcon(id)}
        <span class="slot-picker-copy"><strong>${esc(def.name)} <em>Lv. ${rank}</em></strong><small>${skillSp(id, rank)} SP · ${skillCooldown(id, rank)}s${curIdx >= 0 ? ` · B${curIdx + 1}` : ''}</small></span>
      </button>`;
    }).join('')}</div>` : `<p class="tiny muted">Train a buff skill first${teachableBuffNames.length ? ` (${esc(teachableBuffNames.join(', '))})` : ''}.</p>`}
  </div>` : '';

  return `<section class="combo-planner rotation-workbench">
    <div class="combo-planner-head">
      <div>
        <strong>Auto-Cast Combo Priority</strong>
        <p class="tiny muted">Choose skills in the order you want them used. The first ready skill casts.${learnedRank(c, 'resurrection') > 0 ? ' Learned Resurrection takes priority even without a combo slot while Auto-Cast is on.' : ''}</p>
      </div>
      <div class="combo-planner-controls">
        <label class="combo-auto-toggle ${autoOn ? 'is-on' : ''}">
          <input type="checkbox" id="${esc(autoId)}" data-tactics-key="autoSkill" ${autoOn ? 'checked' : ''}>
          <span>Auto-Cast: ${autoOn ? 'ON' : 'OFF'}</span>
        </label>
        ${learnedActives.length > 0 ? `<button type="button" data-combo-preset="auto" ${canEdit ? '' : 'disabled'} title="Fill priority slots from learned active skills">Auto-Fill</button>` : ''}
        ${slots.length > 0 ? `<button type="button" data-combo-clear ${canEdit ? '' : 'disabled'} title="Clear active combo slots">Clear</button>` : ''}
      </div>
    </div>
    <div class="combo-slot-grid is-six">
      ${Array.from({ length: ACTIVE_SLOTS }, (_, index) => {
        const id = slots[index];
        const isSelected = activeSlotSel === index;
        if (!id) {
          return `<div class="combo-slot-card empty ${isSelected ? 'is-picking' : ''}" data-select-combo-slot="${index}" role="button" tabindex="0" aria-label="Choose skill for Combo Slot ${index + 1}">
            <span class="combo-step">#${index + 1}</span>
            <span class="combo-empty-plus" aria-hidden="true">+</span>
            <div class="combo-slot-info"><strong>Open slot</strong><small class="muted">${canEdit ? (learnedActives.length ? 'Click to pick' : 'Train skills') : 'Revive to edit'}</small></div>
          </div>`;
        }
        const def = SKILLS[id];
        const rank = learnedRank(c, id);
        return `<div class="combo-slot-card ${isSelected ? 'is-picking' : ''}" data-combo-skill="${esc(id)}">
          <button type="button" class="combo-slot-pick" data-select-combo-slot="${index}" title="Swap Combo Slot #${index + 1}" ${canEdit ? '' : 'disabled'}>
            <span class="combo-step">#${index + 1}</span>
            ${skillIcon(id, { size: 'sm' })}
            <span class="combo-slot-info">
              <strong>${esc(def.name)} <em>Lv. ${rank}</em></strong>
              <small>${skillSp(id, rank)} SP · ${skillCooldown(id, rank)}s</small>
            </span>
          </button>
          <div class="combo-slot-btns">
            <button type="button" class="icon-btn" data-combo-move="-1" data-skill="${esc(id)}" aria-label="Move ${esc(def.name)} earlier" ${canEdit && index > 0 ? '' : 'disabled'}>◀</button>
            <button type="button" class="icon-btn" data-combo-move="1" data-skill="${esc(id)}" aria-label="Move ${esc(def.name)} later" ${canEdit && index < slots.length - 1 ? '' : 'disabled'}>▶</button>
            <button type="button" class="icon-btn danger-btn" data-workspace-cast="${esc(id)}" aria-label="Remove ${esc(def.name)} from combo" ${canEdit ? '' : 'disabled'}>✕</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    ${slotPickerMarkup}
    ${bench.length && slots.length < ACTIVE_SLOTS && activeSlotSel === null ? `<div class="combo-bench"><span class="tiny muted">Tap to add:</span>${bench.map(id => `<button type="button" class="combo-bench-chip" data-workspace-cast="${esc(id)}" ${canEdit ? '' : 'disabled'}>${skillIcon(id)}<span>+ ${esc(SKILLS[id].name)}</span></button>`).join('')}</div>` : ''}
  </section>
  <section class="combo-planner buff-planner rotation-workbench">
    <div class="combo-planner-head">
      <div>
        <strong>Auto-Buff Upkeep</strong>
        <p class="tiny muted">Refreshes selected buffs and summons. Learned passives stay active without a slot.</p>
      </div>
      <div class="combo-planner-controls">
        <label class="combo-auto-toggle ${buffAutoOn ? 'is-on' : ''}">
          <input type="checkbox" id="${esc(autoId)}-buff" data-buff-toggle ${buffAutoOn ? 'checked' : ''}>
          <span>Auto-Buff: ${buffAutoOn ? 'ON' : 'OFF'}</span>
        </label>
        ${learnedBuffs.length > 0 ? `<button type="button" data-buff-preset="auto" ${canEdit ? '' : 'disabled'}>Auto-Fill</button>` : ''}
        ${buffSlots.length > 0 ? `<button type="button" data-buff-clear ${canEdit ? '' : 'disabled'}>Clear</button>` : ''}
      </div>
    </div>
    <div class="combo-slot-grid is-buff-grid">
      ${Array.from({ length: BUFF_SLOTS }, (_, index) => {
        const id = buffSlots[index];
        const isSelected = activeBuffSel === index;
        if (!id) {
          return `<div class="combo-slot-card empty ${isSelected ? 'is-picking' : ''}" data-select-buff-slot="${index}" role="button" tabindex="0" aria-label="Choose buff for Auto-Buff Slot ${index + 1}">
            <span class="combo-step is-buff">B${index + 1}</span>
            <span class="combo-empty-plus" aria-hidden="true">+</span>
            <div class="combo-slot-info"><strong>Open buff</strong><small class="muted">${learnedBuffs.length ? 'Click to pick' : 'No buff trained'}</small></div>
          </div>`;
        }
        const def = SKILLS[id];
        const rank = learnedRank(c, id);
        return `<div class="combo-slot-card is-buff-card ${isSelected ? 'is-picking' : ''}" data-buff-skill="${esc(id)}">
          <button type="button" class="combo-slot-pick" data-select-buff-slot="${index}" title="Swap Auto-Buff Slot B${index + 1}" ${canEdit ? '' : 'disabled'}>
            <span class="combo-step is-buff">B${index + 1}</span>
            ${skillIcon(id, { size: 'sm' })}
            <span class="combo-slot-info">
              <strong>${esc(def.name)} <em>Lv. ${rank}</em></strong>
              <small>${skillSp(id, rank)} SP · ${skillCooldown(id, rank)}s</small>
            </span>
          </button>
          <div class="combo-slot-btns">
            <button type="button" class="icon-btn" data-buff-move="-1" data-skill="${esc(id)}" aria-label="Move ${esc(def.name)} earlier" ${canEdit && index > 0 ? '' : 'disabled'}>◀</button>
            <button type="button" class="icon-btn" data-buff-move="1" data-skill="${esc(id)}" aria-label="Move ${esc(def.name)} later" ${canEdit && index < buffSlots.length - 1 ? '' : 'disabled'}>▶</button>
            <button type="button" class="icon-btn danger-btn" data-workspace-buff="${esc(id)}" aria-label="Remove ${esc(def.name)} from auto-buffs" ${canEdit ? '' : 'disabled'}>✕</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    ${buffPickerMarkup}
    ${buffBench.length && buffSlots.length < BUFF_SLOTS && activeBuffSel === null ? `<div class="combo-bench"><span class="tiny muted">Buffs ready:</span>${buffBench.map(id => `<button type="button" class="combo-bench-chip is-buff" data-workspace-buff="${esc(id)}" ${canEdit ? '' : 'disabled'}>${skillIcon(id)}<span>+ ${esc(SKILLS[id].name)}</span></button>`).join('')}</div>` : (!learnedBuffs.length ? `<p class="tiny muted buff-empty-hint">${teachableBuffNames.length ? `Available on this line: ${esc(teachableBuffNames.join(' · '))}.` : 'Advance your class to unlock party and stance buffs.'}</p>` : '')}
  </section>`;
}

// The short “learned skills” list shown on the Skills page.
export function learnedSkillRows(c) {
  return skillCatalog(c.job).filter(([id]) => learnedRank(c, id) > 0).map(([id, def]) => {
    const isPassive = def.shape === 'passive';
    const active = activeSkillId(c) === id;
    const canEdit = canEditFieldLoadout(c);
    return `<article class="workspace-item">${skillIcon(id)}<div><strong>${esc(def.name)} <span class="tiny muted">Lv. ${learnedRank(c, id)}/${def.maxRank}</span></strong><p>${esc(def.desc)}</p><small>${isPassive ? esc(passiveSummary(def, learnedRank(c, id))) : `${skillSp(id, learnedRank(c, id))} SP · ${skillCooldown(id, learnedRank(c, id))}s · ${esc(fxLabel(id))}`}</small></div>${isPassive ? '<span class="skill-passive-state">Always active</span>' : `<button data-workspace-active="${esc(id)}" ${canEdit && !active ? '' : 'disabled'}>${active ? 'Casting' : 'Cast this'}</button>`}</article>`;
  }).join('');
}
