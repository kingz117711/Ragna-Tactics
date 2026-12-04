import { JOBS, MONSTERS } from './data.js';
import { PET_GRADES, PET_GRADE_INFO, EGG_HATCH, PET_MERGE_COUNT, nextPetGrade } from './pets.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const number = value => Number(value).toLocaleString();
// Grade-only icons are original UI marks. A species-specific egg sprite would
// imply a guaranteed species, but every Incubator roll is randomized.
const EGG_ART = {
  common: ['Ivory speckles','#e8c397'],
  rare: ['Teal bands','#86d4c5'],
  epic: ['Violet crystal','#c8a7f6'],
  legendary: ['Gold star','#f4ca76'],
};
const PETS_PER_PAGE = 8;
const PANELS = [['companions','Companions'],['kennel','Kennel'],['incubator','Incubator'],['fusion','Fusion']];
const options = (entries, selected) => entries.map(([value,label]) =>
  `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');
const speciesName = pet => MONSTERS[pet.species].name;
export const petName = pet => `${PET_GRADE_INFO[pet.grade].name} ${speciesName(pet)}`;

function bonuses(grade) {
  const { atk, def, hp } = PET_GRADE_INFO[grade];
  return `<div class="sanctuary-bonuses" aria-label="Equipped bonuses"><span>+${atk} ATK</span><span>+${def} DEF</span><span>+${hp} HP</span></div>`;
}

export function petSanctuaryMarkup(state, sprites, selection) {
  const { characters, inventory: { pets, eggs } } = state;
  const panel = PANELS.some(([id]) => id === selection.panel) ? selection.panel : 'companions';
  const grade = PET_GRADES.includes(selection.grade) ? selection.grade : 'all';
  const atCamp = characters.filter(c => !c.mapId);
  const owner = atCamp.find(c => c.id === selection.owner) || atCamp[0];
  const eligible = pets.filter(p => grade === 'all' || p.grade === grade);
  const pageCount = Math.max(1, Math.ceil(eligible.length / PETS_PER_PAGE));
  const page = Math.min(pageCount - 1, Math.max(0, Math.trunc(Number(selection.page)) || 0));
  const visible = eligible.slice(page * PETS_PER_PAGE, (page + 1) * PETS_PER_PAGE);
  const selected = visible.find(p => p.uid === selection.pet) || visible[0];
  const bonded = characters.filter(c => c.pet);
  const totalEggs = PET_GRADES.reduce((acc,g) => acc + (eggs[g] || 0),0);
  const art = (pet, opts='') => `<img src="${esc(sprites.monsterPortrait(pet.species))}" alt="" ${opts}>`;
  const roster = () => `<section aria-label="Bonded companions" class="pet-companion-grid">${characters.map(c => `
    <article class="pet-companion-card ${c.pet ? 'has-pet' : ''}">
      <div class="pet-duo-avatars"><img src="${esc(sprites.portrait(c))}" alt="">
        ${c.pet ? art(c.pet) : '<span class="pet-empty-avatar" aria-hidden="true">◇</span>'}</div>
      <div class="pet-companion-copy">
        <small class="sanctuary-location"><span aria-hidden="true">${c.mapId ? '◈' : '◇'}</span> ${c.mapId ? 'In field' : 'At camp'}</small>
        <strong>${esc(c.name)}</strong>
        <small>${c.pet ? esc(petName(c.pet)) : 'No companion bonded'}</small>
        ${c.pet ? bonuses(c.pet.grade) : ''}
      </div>
      ${c.pet && !c.mapId ? `<button type="button" data-pet-unequip="${esc(c.id)}" aria-label="Put away ${esc(petName(c.pet))} for ${esc(c.name)}">Put away</button>` : ''}
      ${c.pet && c.mapId ? '<small class="sanctuary-lock">Swap at camp</small>' : ''}
    </article>`).join('')}</section>`;

  const kennel = () => `<section aria-label="Sanctuary kennel">
    <div class="sanctuary-filter"><label for="pet-grade-filter">Filter by grade</label>
      <select id="pet-grade-filter">${options([['all','All grades'],...PET_GRADES.map(g=>[g,PET_GRADE_INFO[g].name])],grade)}</select>
      <span class="tiny muted">${number(eligible.length)} / ${number(pets.length)} in kennel</span>
    </div>
    ${pets.length ? (eligible.length ? `<div class="sanctuary-kennel-layout">
      <div class="sanctuary-kennel-collection"><div class="sanctuary-pet-list" role="group" aria-label="Stored companions">${visible.map(pet=>`
        <button type="button" class="sanctuary-pet-option" data-pet-preview="${esc(pet.uid)}" aria-pressed="${pet===selected}">
          ${art(pet,'loading="lazy"')}
          <span><strong>${esc(speciesName(pet))}</strong><small>${esc(PET_GRADE_INFO[pet.grade].name)}</small></span>
        </button>`).join('')}</div>
        ${pageCount > 1 ? `<nav class="sanctuary-pager" aria-label="Kennel pages">
          <button type="button" data-pet-page="${page - 1}" ${page === 0 ? 'disabled' : ''} aria-label="Previous kennel page">‹</button>
          <span>Page ${page + 1} of ${pageCount}</span>
          <button type="button" data-pet-page="${page + 1}" ${page === pageCount - 1 ? 'disabled' : ''} aria-label="Next kennel page">›</button>
        </nav>` : ''}
      </div>
      <article class="sanctuary-pet-preview" aria-label="Selected companion">
        <div class="sanctuary-preview-art">${art(selected)}</div>
        <h4>${esc(petName(selected))}</h4>
        ${bonuses(selected.grade)}
        ${owner ? `
          <label for="pet-owner">Bond to an adventurer at camp</label>
          <select id="pet-owner">${options(atCamp.map(c=>[c.id,`${c.name} · ${JOBS[c.job].name} Lv. ${c.level}`]),owner.id)}</select>
          <p>${owner.pet ? `Replaces ${esc(petName(owner.pet))}, who returns safely to the kennel.` : 'Takes this adventurer’s empty companion slot.'}</p>
          <button type="button" class="primary" data-pet-equip="${esc(selected.uid)}">${owner.pet ? 'Swap companion' : 'Bond companion'}</button>`
        : '<p class="camp-notice">Return an adventurer to camp to bond a companion.</p>'}
      </article>
    </div>` : '<p class="camp-notice">No companions match this grade. Choose another filter.</p>')
      : '<p class="camp-notice">The kennel is empty. Hatch an egg in the Incubator to meet a companion.</p>'}
  </section>`;

  const incubator = () => `<section aria-label="Egg incubator">
    <p>Hatch one egg to get a random species. The egg’s grade changes the odds of each companion grade.</p>
    <div class="pet-egg-grid">${PET_GRADES.map(g=>{
      const count = eggs[g] || 0, label=PET_GRADE_INFO[g].name;
      const [shell,ink] = EGG_ART[g];
      return `<article class="pet-egg-card ${count ? 'has-stock' : ''}" style="--egg-ink:${ink}" data-egg-grade="${g}">
        <header class="sanctuary-egg-heading">
          <div class="pet-egg-art"><img src="/assets/camp-icons/egg-${g}.svg" width="48" height="48" alt=""></div>
          <div><h4>${label} egg</h4><small class="sanctuary-egg-shell">${shell}</small></div>
          <span class="pet-egg-stock">${number(count)} carried</span>
        </header>
        <ul class="sanctuary-odds" aria-label="${label} egg hatch odds">${Object.entries(EGG_HATCH[g]).map(([out,chance])=>
          `<li><span>${PET_GRADE_INFO[out].name}</span><strong>${chance}%</strong></li>`).join('')}</ul>
        <button type="button" data-egg-hatch="${g}" aria-label="Hatch 1 ${label} egg" ${count ? '' : 'disabled'}>Hatch 1 egg</button>
      </article>`;
    }).join('')}</div>
  </section>`;

  const fusion = () => `<section aria-label="Companion fusion">
    <p>Fuse three unbonded companions of the same grade for one random species of the next grade. The three shown are consumed. Bonded companions are protected.</p>
    <div class="pet-merge-grid">${PET_GRADES.flatMap(g=>{
      const next=nextPetGrade(g);
      if (!next) return [];
      const matching=pets.filter(p=>p.grade===g);
      const ready=matching.length>=PET_MERGE_COUNT;
      const gradeName=PET_GRADE_INFO[g].name, nextName=PET_GRADE_INFO[next].name;
      return [`<article class="pet-merge-card ${ready ? 'is-ready' : ''}">
        <span class="eyebrow">${PET_MERGE_COUNT} TO 1</span>
        <strong>${gradeName} → ${nextName}</strong>
        <small>${number(matching.length)} / ${PET_MERGE_COUNT} in kennel</small>
        ${ready ? `<details class="sanctuary-fusion-detail">
          <summary>Review companions</summary>
          <ol>${matching.slice(0,PET_MERGE_COUNT).map(p=>`<li>${esc(speciesName(p))}</li>`).join('')}</ol>
          <p>Returns one ${nextName} companion of a random species.</p>
          ${bonuses(next)}
          <button type="button" data-pet-merge="${g}">Fuse ${PET_MERGE_COUNT} ${gradeName} pets</button>
        </details>` : `<button type="button" disabled>Need ${PET_MERGE_COUNT-matching.length} more</button>`}
      </article>`];
    }).join('')}</div>
    <p class="tiny muted">Legendary companions cannot be fused further.</p>
  </section>`;

  return `<div class="pet-sanctuary">
    <div class="sanctuary-hero">
      <div class="sanctuary-hero-art">${art(bonded[0]?.pet || {species:'poring'})}</div>
      <div><span class="eyebrow">COMPANION SANCTUARY</span>
      <h3>${bonded.length ? `${bonded.length} of ${characters.length} adventurers bonded` : 'Find your first companion'}</h3>
      <p>${bonded[0] ? `${esc(petName(bonded[0].pet))} accompanies ${esc(bonded[0].name)}${bonded[0].mapId ? ' in the field' : ' at camp'}.` : 'Hatch eggs and bond a monster to any adventurer at camp.'}</p>
      <div class="sanctuary-counts"><span>${number(pets.length)} in kennel</span><span>${number(totalEggs)} ${totalEggs === 1 ? 'egg' : 'eggs'}</span><span>${atCamp.length} at camp</span></div></div>
    </div>
    <nav class="sanctuary-panels" aria-label="Companion sections">${PANELS.map(([id,label]) => `
      <button type="button" data-pet-panel="${id}" aria-pressed="${id===panel}">${label}</button>`).join('')}
    </nav>
    ${{companions:roster,kennel,incubator,fusion}[panel]()}
  </div>`;
}
