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
 add(s,item('g4','knife',{refine:4}),restricted,item('g5','clip'),item('g6','clip'),teammate);
 const plan=autoGearPlan(s,c);
 assert.equal(choice(plan,'weapon').after.uid,'g4');
 assert.notEqual(choice(plan,'accessory1').after.uid,choice(plan,'accessory2').after.uid);
 assert.equal(apply(s,c,plan.key),null);
 assert.equal(s.characters[1].gear.weapon,teammate);
 assert.ok(s.inventory.gearItems.includes(restricted));
});
test('GX dagger plan fills two legal hands, keeps a worn shield, and Katar never gains offhand',()=>{
 const {s,c}=setup('guillotineCross','gc-wound',150);
 add(s,item('g100','knife'),item('g101','knife',{refine:9}),item('g102','guard'),item('g103','progression_katar_140'));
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
 add(s,item('g1','knife'),item('g2','silk_robe'),item('g3','progression_greatsword_140'),item('g4','guard'));
 const unarmed=autoGearPlan(s,c);
 assert.equal(choice(unarmed,'weapon'),undefined);
 assert.ok(unarmed.locked.some(x=>x.reason==='Unarmed build'));
 Object.assign(c,{job:'runeKnight',buildId:'rk-blade'});
 const blade=autoGearPlan(s,c);
 assert.equal(choice(blade,'weapon').after.itemId,'progression_greatsword_140');
 assert.equal(choice(blade,'shield'),undefined);
});
test('a completed set is never broken by higher item level',()=>{
 const {s,c}=setup('swordsman','swordsman-vanguard',150);
 for(const [n,slot] of ['armor','garment','footwear'].entries()) {
   c.gear[slot]=item('g'+(10+n),'progression_90_strike_'+slot);
   add(s,item('g'+(50+n),'progression_140_strike_'+slot));
 }
 const plan=autoGearPlan(s,c);
 assert.ok(activeGearSets(c).some(x=>x.id==='progression_90_strike'));
 assert.equal(plan.changes.length,0);
 assert.equal(plan.locked.filter(row=>row.reason==='Keeps active set').length,3);
});
test('Auto Gear evaluates a complete set as a unit instead of keeping isolated Elite sidegrades',()=>{
 const {s,c}=setup('warlock','warlock-magic',150);
 for(const slot of ['armor','garment','footwear']){
   add(s,item('set-'+slot,`progression_90_arcane_${slot}`),item('elite-'+slot,`progression_100_arcane_${slot}_elite`));
 }
 const plan=autoGearPlan(s,c);
 assert.deepEqual(plan.changes.map(row=>[row.slot,row.after.itemId]).sort(),['armor','garment','footwear'].map(slot=>[slot,`progression_90_arcane_${slot}`]).sort());
 assert.ok(plan.changes.filter(row=>row.slot!=='armor').every(row=>row.reason==='Completes Vanguard Spellweave'));
 assert.equal(apply(s,c,plan.key),null);
 assert.deepEqual(activeGearSets(c).map(set=>set.id),['progression_90_arcane']);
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
 add(s,item('g1','rod',{refine:5}),item('g2','progression_staff_140'),item('g3','progression_hybridmace_140'));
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
  ['royalGuard','rg-lancer','progression_spear_140','progression_sword_140'],
  ['knight','knight-dragon','progression_greatsword_140','progression_spear_140'],
  ['bard','bard-arrows','progression_lute_140','progression_bow_140'],
  ['rogue','rogue-copy','progression_dagger_140','progression_bow_140'],
 ]){
  const {s,c}=setup(job,build,150);
  add(s,item('preferred',id),item('wrong',wrong,{refine:20}));
  assert.equal(choice(autoGearPlan(s,c),'weapon').after.itemId,id,job+': '+build);
 }
});
