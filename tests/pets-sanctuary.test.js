import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/sim.js';
import { PET_SPECIES, PET_GRADES, EGG_HATCH } from '../src/pets.js';
import { petSanctuaryMarkup } from '../src/pets-ui.js';
const sprites = {portrait:theHero=>'/hero/'+theHero.id,monsterPortrait:kind=>'/pet/'+kind};

test('each live companion species has an original sprite available in the asset index', async () => {
  const { MONSTERS } = await import('../src/data.js');
  const { readFileSync } = await import('node:fs');
  const index = JSON.parse(readFileSync(new URL('../public/assets/index.json', import.meta.url)));
  for (const species of PET_SPECIES) {
    assert.ok(index.monsters[MONSTERS[species].sprite], species);
  }
});

test('incubator previews exact live odds, includes all grades, and marks empty stock', () => {
  const state=createGame();
  state.inventory.eggs.common=1;
  const html=petSanctuaryMarkup(state,sprites,{panel:'incubator'});
  for(const grade of PET_GRADES) {
    const start=html.indexOf(`--egg-ink:${{common:'var(--text-secondary)',rare:'var(--green)',epic:'var(--accent)',legendary:'var(--zeny-ink)'}[grade]}`);
    assert(start>=0);
    const section=html.slice(start,html.indexOf('</article>',start));
    for(const chance of Object.values(EGG_HATCH[grade])) assert.match(section,new RegExp(`>${chance}%<`));
    assert.match(section,new RegExp(`data-egg-hatch="${grade}"`));
    if(grade!=='common') assert.match(section,/disabled/);
  }
  assert.doesNotMatch(html,/data-pet-equip|data-pet-merge/);
});

test('kennel safely previews replacement and fusion names the three that will be consumed', () => {
  const state=createGame();
  state.characters[0].name='<guildmate>';
  state.characters[0].pet={uid:'bonded',species:'skeleton',grade:'common'};
  state.inventory.pets=['poring','fabre','willow','peco'].map((species,i)=>({uid:'p'+i,species,grade:'common'}));
  const roster=petSanctuaryMarkup(state,sprites,{panel:'kennel',pet:'p1'});
  assert.match(roster,/Common Fabre/);
  assert.match(roster,/Replaces Common Archer Skeleton, who returns safely to the kennel/);
  assert.match(roster,/data-pet-equip="p1"/);
  assert.doesNotMatch(roster,/<guildmate>/);
  const fusion=petSanctuaryMarkup(state,sprites,{panel:'fusion'});
  assert.match(fusion,/<ol><li>Poring<\/li><li>Fabre<\/li><li>Willow<\/li><\/ol>/);
  assert.doesNotMatch(fusion,/<li>Peco Peco|<li>Archer Skeleton/);
  assert.match(fusion,/<details[^>]*>[\s\S]*data-pet-merge="common"/);
});
