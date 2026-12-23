import test from 'node:test';
import assert from 'node:assert/strict';
import {autoGearPlan,activeGearSets,command,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
const item=(uid,itemId,details={})=>({uid,itemId,refine:0,affixes:[],...details});
const setup=(job='thief',buildId='thief-assassin',level=50)=>{
 const s=createGame(41),c=s.characters[0];
 Object.assign(c,{job,level,buildId,gear:{}});
 s.inventory.gearItems=[];s.inventory.gear={};
 return {s,c};
};
const add=(s,...items)=>{s.inventory.gearItems.push(...items);for(const i of items)s.inventory.gear[i.itemId]=(s.inventory.gear[i.itemId]||0)+1;};
const apply=(s,c,key)=>command(s,{type:'gear-auto-apply',ids:[c.id],key});
const choice=(plan,slot)=>plan.changes.find(x=>x.slot===slot);

test('suitable refined Dagger ranks above stronger wrong-family gear; worn locks and cards stay',()=>{
 const {s,c}=setup();
 c.gear={head:item('g1','circlet',{saleLocked:true}),weapon:item('g2','knife'),armor:item('g3','mink_coat_2311',{cards:['pupa']})};
 add(s,item('g4','knife',{refine:7}),item('g5','bow',{refine:20}),item('g6','silk_robe'),item('g7','circlet',{refine:9}));
 const snapshot=JSON.stringify(s), plan=autoGearPlan(s,c);
 assert.equal(JSON.stringify(s),snapshot,'preview never mutates');
 assert.equal(choice(plan,'weapon').after.uid,'g4');
 assert.deepEqual(plan.locked.filter(x=>['armor','head'].includes(x.slot)),[{slot:'armor',reason:'Card slotted'},{slot:'head',reason:'Locked'}]);
 assert.equal(apply(s,c,plan.key),null);
 assert.equal(c.gear.weapon.uid,'g4');
 assert.deepEqual(c.gear.armor.cards,['pupa']);
 assert.equal(c.gear.head.uid,'g1');
 assert.ok(s.inventory.gearItems.some(i=>i.uid==='g2'));
});
test('distinct UID picks for same-accessory slots, no other-character items and no locked bag picks',()=>{
 const {s,c}=setup();
 const teammate=item('g2','knife',{refine:20});s.characters[1].gear.weapon=teammate;
 const restricted=item('g3','knife',{refine:18,saleLocked:true});
 add(s,item('g4','knife',{refine:4}),restricted,item('g5','clip',{cards:['pupa']}),item('g6','clip',{cards:['pupa']}),teammate);
 const plan=autoGearPlan(s,c);
 assert.equal(choice(plan,'weapon').after.uid,'g4');
 assert.notEqual(choice(plan,'accessory1').after.uid,choice(plan,'accessory2').after.uid);
 assert.equal(apply(s,c,plan.key),null);
 assert.equal(s.characters[1].gear.weapon,teammate);
 assert.ok(s.inventory.gearItems.includes(restricted));
});
test('GX dagger plan fills two legal hands, keeps a worn shield, and Katar never gains offhand',()=>{
 const {s,c}=setup('guillotineCross','gc-wound',150);
 add(s,item('g100','knife'),item('g101','knife',{refine:9}),item('g102','guard'),item('g103','armory_weapon_katar_150'));
 const preview=autoGearPlan(s,c);
 assert.equal(choice(preview,'weapon').after.uid,'g101');
 assert.equal(choice(preview,'offhand').after.uid,'g100');
 assert.equal(choice(preview,'shield'),undefined);
 c.gear.shield=item('g104','guard',{saleLocked:true});
 const shield=autoGearPlan(s,c);
 assert.equal(choice(shield,'offhand'),undefined);
 c.gear={};c.buildId='gc-ripper';
 const katar=autoGearPlan(s,c);
 assert.equal(choice(katar,'weapon').after.uid,'g103');
 assert.equal(choice(katar,'offhand'),undefined);
 assert.equal(choice(katar,'shield'),undefined);
});
test('unarmed preset remains without a weapon; two-handed build cannot fill a shield',()=>{
 const {s,c}=setup('taekwon','tk-kicks',140);
 add(s,item('g1','knife'),item('g2','silk_robe'),item('g3','armory_weapon_greatsword_140'),item('g4','guard'));
 const unarmed=autoGearPlan(s,c);
 assert.equal(choice(unarmed,'weapon'),undefined);
 assert.ok(unarmed.locked.some(x=>x.reason==='Unarmed build'));
 Object.assign(c,{job:'runeKnight',buildId:'rk-blade'});
 const blade=autoGearPlan(s,c);
 assert.equal(choice(blade,'weapon').after.itemId,'armory_weapon_greatsword_140');
 assert.equal(choice(blade,'shield'),undefined);
});
test('ordinary armor upgrades need no matching pieces, while active boss sets stay intact',()=>{
 const {s,c}=setup('swordsman','swordsman-vanguard',150);
 for(const [n,slot] of ['armor','garment','footwear'].entries()) {
   c.gear[slot]=item('g'+(10+n),'armory_set_140_strike_'+slot);
   add(s,item('g'+(50+n),'armory_set_150_strike_'+slot));
 }
 assert.deepEqual(activeGearSets(c),[]);
 assert.ok(autoGearPlan(s,c).changes.length>0);
 c.gear={armor:item('bossArmor','meteo_plate_armor_2364'),shield:item('bossShield','valkyrja_s_shield_2115')};
 assert.ok(activeGearSets(c).some(x=>x.boss==='orcLord'));
 const plan=autoGearPlan(s,c);
 assert.equal(choice(plan,'armor'),undefined);assert.equal(choice(plan,'shield'),undefined);
});
test('stale changes, forged keys and downed requests are rejected; deployed living adventurers can gear up',()=>{
 const {s,c}=setup();
 add(s,item('g20','knife',{refine:9}),item('g21','clip'));
 const key=autoGearPlan(s,c).key;
 s.inventory.gearItems[0].refine=8;
 const snapshot=JSON.stringify(s);
 assert.match(apply(s,c,key),/review them again/i);
 assert.match(apply(s,c,'forged'),/review them again/i);
 assert.equal(JSON.stringify(s),snapshot);
 const current=autoGearPlan(s,c).key;c.mapId='meadow';
 assert.equal(apply(s,c,current),null);
 c.status='down';c.hp=0;
 const downSnapshot=JSON.stringify(s);
 assert.match(apply(s,c,current),/revive/i);
 assert.equal(JSON.stringify(s),downSnapshot);
});
test('3,000-item save stays reversible and a second confirmation cannot repeat the old swaps',()=>{
 const {s,c}=setup();
 add(s,...Array.from({length:3000},(_,n)=>item('g'+(10000+n),'knife',{refine:n%11})));
 const saved=decodeSave(encodeSave(s)).state, unit=saved.characters[0];
 const plan=autoGearPlan(saved,unit);
 assert.equal(choice(plan,'weapon').after.refine,10);
 assert.equal(apply(saved,unit,plan.key),null);
 assert.match(apply(saved,unit,plan.key),/review them again/i);
 const loaded=decodeSave(encodeSave(saved)).state;
 assert.equal(loaded.characters[0].gear.weapon.uid,choice(plan,'weapon').after.uid);
 assert.equal(loaded.inventory.gearItems.length,2999);
 assert.equal(loaded.inventory.gear.knife,2999);
});

test('the same priest chooses different weapons for support, exorcist, and melee builds',()=>{
 const {s,c}=setup('priest','priest-support',150);
 add(s,item('g1','rod',{refine:5}),item('g2','armory_weapon_staff_150'),item('g3','armory_weapon_hybridmace_150'));
 const support=autoGearPlan(s,c);
 assert.equal(support.role,'Support');
 assert.equal(choice(support,'weapon').after.uid,'g1');
 c.buildId='priest-exorcist';
 const exorcist=autoGearPlan(s,c);
 assert.equal(exorcist.role,'Magic');
 assert.equal(choice(exorcist,'weapon').after.uid,'g2');
 c.buildId='priest-mace-battle';
 const melee=autoGearPlan(s,c);
 assert.equal(choice(melee,'weapon').after.uid,'g3');
});


test('Paladin Holy Vanguard recommends a MATK sword over the inherited spear preference',()=>{
 const {s,c}=setup('paladin','crusader-spear',99);
 add(s,item('g301','paradise_crusader_sword_500033'),item('g302','gungnir_1413'));
 assert.equal(choice(autoGearPlan(s,c),'weapon')?.after.itemId,'paradise_crusader_sword_500033');
});

test('auto gear resolves the current job’s weapon preference, including one-handed spears',()=>{
 for(const [job,build,id,wrong] of [
  ['royalGuard','rg-lancer','armory_weapon_spear_150','armory_weapon_sword_150'],
  ['knight','knight-dragon','armory_weapon_greatsword_150','armory_weapon_spear_150'],
  ['bard','bard-arrows','armory_weapon_instrument_150','armory_weapon_bow_150'],
  ['rogue','rogue-copy','armory_weapon_dagger_150','armory_weapon_bow_150'],
 ]){
  const {s,c}=setup(job,build,150);
  add(s,item('preferred',id),item('wrong',wrong,{refine:20}));
  assert.equal(choice(autoGearPlan(s,c),'weapon').after.itemId,id,job+': '+build);
 }
});

test('incompatible higher-ranked copies do not hide a set-preserving refined footwear upgrade',()=>{
 const {s,c}=setup('guillotineCross','gc-ripper',150);
 c.gear={footwear:item('wornShoes','tidal_shoes_2424'),garment:item('wornScarf','wool_scarf_2528')};
 const upgrade=item('refinedShoes','tidal_shoes_2424',{refine:10});
 add(s,upgrade,...Array.from({length:12},(_,i)=>item('boots'+i,'armory_field_150_footwear')));
 assert.deepEqual(activeGearSets(c).map(x=>x.id),['2424+2528']);
 const before=JSON.stringify(s),plan=autoGearPlan(s,c);
 assert.equal(JSON.stringify(s),before);
 assert.equal(choice(plan,'footwear')?.after.uid,upgrade.uid);
 assert.equal(apply(s,c,plan.key),null);
 assert.deepEqual(activeGearSets(c).map(x=>x.id),['2424+2528']);
 assert.equal(c.gear.footwear.uid,upgrade.uid);
 assert.equal(c.gear.garment.uid,'wornScarf');
 assert.equal(s.inventory.gearItems.length,13);
 assert.ok(s.inventory.gearItems.some(x=>x.uid==='wornShoes'));
 assert.match(apply(s,c,plan.key),/review them again/i);
});

test('the same legal upgrade remains visible among 2,653 pieces and survives save reload',()=>{
 const {s,c}=setup('guillotineCross','gc-ripper',150);
 c.gear={footwear:item('wornShoes','tidal_shoes_2424'),garment:item('wornScarf','wool_scarf_2528')};
 add(s,item('refinedShoes','tidal_shoes_2424',{refine:10}),...Array.from({length:2652},(_,i)=>item('boots'+i,'armory_field_150_footwear')));
 const saved=decodeSave(encodeSave(s)).state, unit=saved.characters[0];
 const plan=autoGearPlan(saved,unit);
 assert.equal(choice(plan,'footwear')?.after.uid,'refinedShoes');
 assert.equal(apply(saved,unit,plan.key),null);
 const loaded=decodeSave(encodeSave(saved)).state;
 assert.equal(loaded.characters[0].gear.footwear.uid,'refinedShoes');
 assert.equal(loaded.inventory.gearItems.length,2653);
 assert.deepEqual(activeGearSets(loaded.characters[0]).map(x=>x.id),['2424+2528']);
});

test('an intact boss set permits a refined copy even when many wrong armor copies score higher',()=>{
 const {s,c}=setup('swordsman','swordsman-vanguard',150);
 c.gear={armor:item('bossArmor','meteo_plate_armor_2364'),shield:item('bossShield','valkyrja_s_shield_2115')};
 add(s,item('betterArmor','meteo_plate_armor_2364',{refine:1}));
 const fixture=autoGearPlan(s,c);
 assert.equal(choice(fixture,'armor')?.after.uid,'betterArmor');
 add(s,...Array.from({length:12},(_,i)=>item('armor'+i,'armory_set_150_guard_armor',{refine:10})));
 const plan=autoGearPlan(s,c);
 assert.equal(choice(plan,'armor')?.after.uid,'betterArmor');
 assert.equal(apply(s,c,plan.key),null);
 assert.ok(activeGearSets(c).some(x=>x.boss==='orcLord'));
 assert.equal(c.gear.shield.uid,'bossShield');
});
