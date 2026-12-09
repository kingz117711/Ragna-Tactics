import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JOBS,classBuilds,gearIconPath,GEAR_ITEMS,GEAR_SHOP,SKILLS,jobChoices,jobIsSelectable} from '../src/data.js';
import {addGearToBag,canEquipGear,command,createGame,shopPrice,stats} from '../src/sim.js';
import {Sprites,attackRoute,weaponFamily} from '../src/sprites.js';
import {buildsFor,buildCards} from '../src/skills-ui.js';
import {playerBuildGuide} from '../src/build-guides.js';
import {PROGRESSION_WEAPONS,PROGRESSION_WEAPON_PRESET_FAMILIES as PRESETS,progressionWeaponFamilyFor,progressionWeaponPreference} from '../src/progression-weapons.js';

const reachable = new Set(['novice']);
for (const job of reachable) for (const [next] of jobChoices(job)) reachable.add(next);
const stages = [90,115,140];
const key = (family,level) => `progression_${family}_${level}`;
const actor = (job,level) => {
  const s = createGame();
  const c = s.characters[0];
  Object.assign(c,{job,level,mapId:null});
  return [s,c];
};
const buy = (s,c,item) => command(s,{type:'gear-buy',id:c.id,item});
const equip = (s,c,item) => command(s,{type:'gear-equip',ids:[c.id],slot:'weapon',item});

test('every reachable weapon-using preset can loot and equip its intended weapon at each late tier',()=>{
  assert.equal(reachable.size,Object.keys(JOBS).filter(jobIsSelectable).length);
  let count=0, fists=0;
  for(const job of reachable) for(const preset of (classBuilds(job).length?classBuilds(job):[{id:job}])) {
    const family=progressionWeaponFamilyFor(preset);
    assert.ok(family,`${job}: ${preset.id}`);
    if(family==='unarmed'){assert.equal(job,'taekwon'); fists++; continue;}
    for(const level of stages){
      const itemId=key(family,level), item=GEAR_ITEMS[itemId];
      if(progressionWeaponPreference(preset))assert.equal(item.kind,progressionWeaponPreference(preset),job+"/"+preset.id);
      const [s,c]=actor(job,level);
      const before=stats(c);
      assert.ok(!canEquipGear(job,itemId,level-1), `${preset.id} unlocks only at ${level}`);
      s.inventory.zeny=shopPrice(itemId);
      assert.match(buy(s,c,itemId),/drops in combat/);
      assert.equal(s.inventory.zeny,shopPrice(itemId));
      assert.ok(addGearToBag(s,itemId));
      assert.equal(equip(s,c,itemId),null, `${job}/${preset.id}/${level}`);
      assert.equal(c.gear.weapon.itemId,itemId);
      assert.ok(stats(c).atk>before.atk || stats(c).matk>before.matk, itemId);
      assert.ok(weaponFamily(item.kind),item.kind);
    }
    count++;
  }
  assert.equal(count+fists,[...reachable].reduce((n,job)=>n+Math.max(1,classBuilds(job).length),0));
  assert.equal(fists,3);
});

test('every reachable weapon-using preset can buy its basic merchant weapon at 10/30/50/80',()=>{
 let count=0,fists=0;
 for(const job of reachable)for(const preset of (classBuilds(job).length?classBuilds(job):[{id:job}])){
   const family=progressionWeaponFamilyFor(preset);
   if(family==='unarmed'){fists++;continue;}
   for(const level of [10,30,50,80]){
     const itemId=`progression_${level}_${family}_standard`,[s,c]=actor(job,level);
     assert.ok(GEAR_SHOP.includes(itemId),`${job}/${preset.id}/${level}`);
     assert.ok(canEquipGear(job,itemId,level),`${job}/${preset.id}/${level}`);
     s.inventory.zeny=shopPrice(itemId);
     assert.equal(buy(s,c,itemId),null,`${job}/${preset.id}/${level}`);
     assert.equal(equip(s,c,itemId),null,`${job}/${preset.id}/${level}`);
   }
   count++;
 }
 assert.ok(count>0&&fists>0);
});

test('new weapons use real client icons with consistent affordability and upgrade steps',()=>{
  assert.equal(Object.keys(PROGRESSION_WEAPONS).length,578);
  for(const [id,item] of Object.entries(PROGRESSION_WEAPONS)){
    assert.equal(GEAR_SHOP.includes(id),[1,10,30,50,80].includes(item.equipLevel)&&(!item.grade||item.grade==='standard'));
    const icon=gearIconPath(item);
    assert.match(icon,/^\/assets\/equipment-icons\/\d+.png$/);
    assert.equal(readFileSync(new URL(`../public${icon}`,import.meta.url)).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.ok(item.refineable && (item.slots>=0) && item.weight>0);
    assert.equal(item.buy,shopPrice(id));
    if(item.tier)assert.equal(shopPrice(id),item.buy);
    else if(item.equipLevel<90) assert.ok(shopPrice(id) <= 4700);
    else assert.equal(shopPrice(id),{90:9000,115:17000,140:30000}[item.equipLevel]);
    const previous=PROGRESSION_WEAPONS[key(item.progressionFamily,{115:90,140:115}[item.equipLevel])];
    // Field Standard intentionally sits below equivalent set/Elite base stats.
    if(previous&&!item.tier) {
      assert.ok(item.atk>previous.atk,id);
      if(previous.matk) assert.ok(item.matk>previous.matk,id);
    }
  }
});

test('gated firearm, Huuma, spear and Katar paths have their real family, not generic attack substitutes',()=>{
  for(const [skill,family,kind] of [
    ['rl_fire_dance','revolver','Revolver'],
    ['rl_mass_spiral','rifle','Rifle'],
    ['gun_fullbuster','shotgun','Shotgun'],
    ['ko_swirling_petal','huuma','Huuma Shuriken'],
    ['rg_cannon_spear','spear','Spear'],
    ['cross_ripper_slasher','katar','Katar'],
  ]){
    const def=SKILLS[skill];assert.ok(def,skill);
    const item=GEAR_ITEMS[key(family,140)];
    assert.equal(item.kind,kind);
    assert.ok((def.weapons?.length ? def.weapons : def.renewal.weapon).some(w=>w.toLowerCase()===item.kind.toLowerCase()),skill);
  }
  assert.ok(!canEquipGear('wizard',key('rifle',140),150));
  assert.ok(!canEquipGear('hunter',key('lute',140),150));
  assert.ok(!canEquipGear('bard',key('whip',140),150));
  assert.ok(!canEquipGear('taekwon',key('starbook',140),150));
  for (const [job,family] of [['bard','lute'],['dancer','whip']]) {
    const [s,c]=actor(job,140);
    const item=key(family,140);s.inventory.zeny=shopPrice(item);
    assert.ok(addGearToBag(s,item));assert.equal(equip(s,c,item),null);
    assert.equal(stats(c).isRangedAtk,true,kindLabel(family));
  }
});
const kindLabel=family=>`${family} derives ranged DEX attack, not melee STR`;

test('Bard, Clown and Minstrel use their matched male instrument frames; unsupported performers never borrow a bow',()=>{
  const index=JSON.parse(readFileSync(new URL('../public/assets/index.json',import.meta.url)));
  const renderer=new Sprites();
  renderer.weaponRecords=new Map(Object.entries(index.classWardrobe));
  for(const job of ['bard','clown','minstrel','dancer','gypsy','wanderer']){
    const id=JOBS[job].native;
    const family=['bard','clown','minstrel'].includes(job)?'lute':'whip';
    for(const sex of ['m','f']){
      const actual=renderer.weaponChoice({job,sex,gear:{weapon:{itemId:key(family,140)}}},id);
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
      const itemId=key(family,140), kind=GEAR_ITEMS[itemId].kind;
      assert.equal(renderer.weaponChoice({job:'superNovice',sex,gear:{weapon:{itemId}}},23),family);
      for(let direction=0;direction<8;direction++)
        assert.equal(attackRoute(body,'attack',direction,kind,family,23,sex),(sex==='m'?'aimed':'swing')+direction);
    }
  }
});

test('Warlock artillery and visible Ranger Storm guides resolve appropriate loot weapons',()=>{
  for(const [job,id,family,title] of [
    ['warlock','wl-comet','staff','Invocation Staff'],
    ['warlock','wl-artillery','staff','Invocation Staff'],
    ['ranger','ranger-storm','bow','Field Bow'],
  ]){
    const card=buildsFor(job).find(build=>build.id===id);
    assert.ok(card,id);
    assert.equal(PRESETS[id],family);
    assert.ok(canEquipGear(job,key(family,140),140));
    assert.ok(!GEAR_SHOP.includes(key(family,140)));
    assert.ok(playerBuildGuide(job,card).gearProgression.includes(title),id);
    const cards=buildCards(job);
    const pos=cards.indexOf(`data-build="${id}"`);
    assert.ok(pos>=0 && cards.slice(pos).split('</details>',1)[0].includes(title),id);
  }
});
