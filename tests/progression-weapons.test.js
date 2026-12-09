// The armory ladder: one genuine Ragnarok Online weapon per class family per
// tier, a real power step between rungs, and a legal buy/loot/equip route for
// every build the game ships.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JOBS,classBuilds,gearIconPath,GEAR_ITEMS,GEAR_SHOP,SKILLS,jobChoices,jobIsSelectable} from '../src/data.js';
import {addGearToBag,canEquipGear,command,createGame,shopPrice,stats} from '../src/sim.js';
import {Sprites,attackRoute,weaponFamily} from '../src/sprites.js';
import {buildsFor,buildCards} from '../src/skills-ui.js';
import {playerBuildGuide} from '../src/build-guides.js';
import {
  ARMORY, ARMORY_TIER_LEVELS, ARMORY_PRESET_FAMILIES as PRESETS,
  armoryFamilyFor, armoryWeaponPreference, armoryTierForChallenge, armoryTierForMap,
} from '../src/armory.js';

const TOP=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];
const reachable = new Set(['novice']);
for (const job of reachable) for (const [next] of jobChoices(job)) reachable.add(next);
const key = (family,level) => `armory_weapon_${family}_${level}`;
const actor = (job,level) => {
  const s = createGame();
  const c = s.characters[0];
  Object.assign(c,{job,level,mapId:null});
  return [s,c];
};
const buy = (s,c,item) => command(s,{type:'gear-buy',id:c.id,item});
const equip = (s,c,item) => command(s,{type:'gear-equip',ids:[c.id],slot:'weapon',item});

test('every reachable weapon-using preset can equip its intended weapon at every tier',()=>{
  assert.equal(reachable.size,Object.keys(JOBS).filter(jobIsSelectable).length);
  let count=0,fists=0;
  for(const job of reachable) for(const preset of (classBuilds(job).length?classBuilds(job):[{id:job}])) {
    const family=armoryFamilyFor(preset);
    // Taekwon and Star Emperor preset routes fight unarmed by design.
    if(!family){assert.ok(['taekwon','starEmperor','starGladiator'].includes(job),`${job}: ${preset.id}`);fists++;continue;}
    const kind=armoryWeaponPreference(preset);
    for(const level of ARMORY_TIER_LEVELS){
      const itemId=key(family,level),item=GEAR_ITEMS[itemId];
      assert.ok(item,itemId);
      if(kind)assert.equal(item.kind,kind,`${job}/${preset.id}/${level}`);
      const [s,c]=actor(job,level);
      const before=stats(c);
      assert.ok(!canEquipGear(job,itemId,level-1),`${preset.id} unlocks only at ${level}`);
      s.inventory.zeny=shopPrice(itemId);
      if(level>80)assert.match(buy(s,c,itemId),/drops in combat/);
      assert.ok(addGearToBag(s,itemId));
      assert.equal(equip(s,c,itemId),null,`${job}/${preset.id}/${level}`);
      assert.equal(c.gear.weapon.itemId,itemId);
      assert.ok(stats(c).atk>before.atk||stats(c).matk>before.matk,itemId);
      assert.ok(weaponFamily(item.kind),item.kind);
    }
    count++;
  }
  assert.ok(count>40,`checked ${count} builds`);
});

test('each rung is a different real item with its own icon and a ~45% power step',()=>{
  const families=new Set(Object.values(ARMORY).filter(item=>item.progressionFamily).map(item=>item.progressionFamily));
  assert.ok(families.size>=20,`${families.size} weapon families`);
  for(const family of families){
    let previous=null;
    for(const level of ARMORY_TIER_LEVELS){
      const item=GEAR_ITEMS[key(family,level)];
      assert.equal(item.equipLevel,level);
      assert.equal(item.progressionFamily,family);
      assert.match(gearIconPath(item),/^\/assets\/equipment-icons\/\d+\.png$/);
      assert.equal(readFileSync(new URL(`../public${gearIconPath(item)}`,import.meta.url)).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.ok(item.refineable&&item.slots>0&&item.weight>0);
      const power=(item.atk||0)+(item.matk||0);
      if(previous){
        assert.notEqual(item.name,previous.name,`${family} ${level} repeats a name`);
        assert.notEqual(item.iconRoId,previous.iconRoId,`${family} ${level} repeats an icon`);
        const step=power/((previous.atk||0)+(previous.matk||0));
        assert.ok(step>1.30&&step<1.65,`${family} ${level} step is ${step.toFixed(2)}x, not ~1.45x`);
      }
      previous=item;
    }
  }
});

test('the top tier is the biggest single step, so the endgame reward reads as one',()=>{
  for(const family of ['sword','bow','rod','gatling']){
    const last=GEAR_ITEMS[key(family,ARMORY_TIER_LEVELS.at(-1))];
    const prior=GEAR_ITEMS[key(family,ARMORY_TIER_LEVELS.at(-2))];
    assert.ok(last.atk+200>=prior.atk+prior.atk*0.40,`${family} endgame step`);
  }
});

test('the merchant gate matches the ladder: sold through Lv.80, farmed above it',()=>{
  for(const [id,item] of Object.entries(ARMORY)){
    const sold=GEAR_SHOP.includes(id);
    if((item.sources||[]).includes('merchant')){
      assert.ok(item.equipLevel<=80,`${id} is merchant stock above Lv.80`);
      assert.equal(sold,item.equipLevel<=80,id);
      assert.equal(item.buy,shopPrice(id),id);
    }else{
      assert.ok(!sold,`${id} is farm-only but stocked`);
    }
  }
});

test('prices climb with the tier but stay inside the game economy',()=>{
  let previous=0;
  for(const level of ARMORY_TIER_LEVELS){
    const price=shopPrice(key('sword',level));
    assert.ok(price>previous,`tier ${level} costs more than ${previous}`);
    assert.ok(price<=80000,`tier ${level} price ${price}`);
    previous=price;
  }
});

test('gated firearm, Huuma, spear and Katar paths keep their real family, not a substitute',()=>{
  for(const [skill,family,kind] of [
    ['rl_fire_dance','revolver','Revolver'],
    ['rl_mass_spiral','rifle','Rifle'],
    ['gun_fullbuster','shotgun','Shotgun'],
    ['ko_swirling_petal','huuma','Huuma Shuriken'],
    ['rg_cannon_spear','spear','Spear'],
    ['cross_ripper_slasher','katar','Katar'],
  ]){
    const def=SKILLS[skill];assert.ok(def,skill);
    const item=GEAR_ITEMS[key(family,TOP)];
    assert.equal(item.kind,kind);
    assert.ok((def.weapons?.length ? def.weapons : def.renewal.weapon).some(w=>w.toLowerCase()===item.kind.toLowerCase()),skill);
  }
  assert.ok(!canEquipGear('wizard',key('rifle',TOP),150));
  assert.ok(!canEquipGear('hunter',key('instrument',TOP),150));
  assert.ok(!canEquipGear('bard',key('whip',TOP),150));
  for (const [job,family] of [['bard','instrument'],['dancer','whip']]) {
    const [s,c]=actor(job,TOP);
    const item=key(family,TOP);s.inventory.zeny=shopPrice(item);
    assert.ok(addGearToBag(s,item));assert.equal(equip(s,c,item),null);
    assert.equal(stats(c).isRangedAtk,true,`${family} derives ranged DEX attack, not melee STR`);
  }
});

test('Bard, Clown and Minstrel use their matched male instrument frames; unsupported performers never borrow a bow',()=>{
  const index=JSON.parse(readFileSync(new URL('../public/assets/index.json',import.meta.url)));
  const renderer=new Sprites();
  renderer.weaponRecords=new Map(Object.entries(index.classWardrobe));
  for(const job of ['bard','clown','minstrel','dancer','gypsy','wanderer']){
    const id=JOBS[job].native;
    const family=['bard','clown','minstrel'].includes(job)?'instrument':'whip';
    for(const sex of ['m','f']){
      const actual=renderer.weaponChoice({job,sex,gear:{weapon:{itemId:key(family,TOP)}}},id);
      const expected=family==='whip' && sex==='f'?'whip':['bard','clown','minstrel'].includes(job)&&sex==='m'?'instrument':null;
      assert.equal(actual,expected,`${job}/${sex}`);
    }
  }
});

test('Super Novice swords and rods select their exact native attack in both bodies',()=>{
  const index=JSON.parse(readFileSync(new URL('../public/assets/index.json',import.meta.url)));
  const renderer=new Sprites();
  renderer.weaponRecords=new Map(Object.entries(index.classWardrobe));
  for(const sex of ['m','f']){
    const bodyEntry=index.classWardrobe[`base-23-${sex}`];
    const body={metadata:JSON.parse(readFileSync(new URL(`../public/assets/wardrobe/classes/${bodyEntry.meta}`,import.meta.url)))};
    for(const family of ['sword','rod']){
      const itemId=key(family,TOP), kind=GEAR_ITEMS[itemId].kind;
      assert.equal(renderer.weaponChoice({job:'superNovice',sex,gear:{weapon:{itemId}}},23),family);
      for(let direction=0;direction<8;direction++)
        assert.equal(attackRoute(body,'attack',direction,kind,family,23,sex),(sex==='m'?'aimed':'swing')+direction);
    }
  }
});

test('Warlock artillery and visible Ranger Storm guides resolve the real top-tier loot weapon',()=>{
  for(const [job,id,family] of [
    ['warlock','wl-comet','staff'],
    ['warlock','wl-artillery','staff'],
    ['ranger','ranger-storm','bow'],
  ]){
    const card=buildsFor(job).find(build=>build.id===id);
    assert.ok(card,id);
    assert.equal(PRESETS[id],family);
    assert.ok(canEquipGear(job,key(family,TOP),TOP));
    assert.ok(!GEAR_SHOP.includes(key(family,TOP)));
    const title=GEAR_ITEMS[key(family,TOP)].name;
    assert.ok(playerBuildGuide(job,card).gearProgression.includes(title),id);
    const cards=buildCards(job);
    const pos=cards.indexOf(`data-build="${id}"`);
    assert.ok(pos>=0 && cards.slice(pos).split('</details>',1)[0].includes(title),id);
  }
});

test('the drop tier follows the field band, with the two approved endgame overrides',()=>{
  assert.equal(armoryTierForChallenge(0),10);
  assert.equal(armoryTierForChallenge(15),10);
  assert.equal(armoryTierForChallenge(31),30);
  assert.equal(armoryTierForChallenge(52),50);
  assert.equal(armoryTierForChallenge(83),80);
  assert.equal(armoryTierForChallenge(102),100);
  assert.equal(armoryTierForChallenge(124),120);
  assert.equal(armoryTierForChallenge(148),140);
  assert.equal(armoryTierForChallenge(149),140);
  assert.equal(armoryTierForChallenge(150),150);
  // Crucible Ring's ordinary monsters stay below Lv.150 but the map is endgame.
  assert.equal(armoryTierForMap('biolabs-crucible',148),150);
  assert.equal(armoryTierForMap('biolabs-3f',150),150);
  assert.equal(armoryTierForMap('clock-tower',83),80);
});
