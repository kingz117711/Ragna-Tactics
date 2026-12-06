import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GEAR_ITEMS,JOBS,SKILLS,jobChoices,jobIsSelectable,skillPointsFor,jobNeed,checkpointJobNeed} from '../src/data.js';
import {createGame,command} from '../src/sim.js';
import {encodeSave,decodeSave,loadGame,SAVE_KEY,BACKUP_KEY} from '../src/persistence.js';

const stamp=123456;
const oldWeapon={uid:'legacyUniqueFoxtail',itemId:'mysterious_foxtail_staff_1690',refine:7,
 affixes:[{id:'arcane',value:8}],cards:['skeleton'],cardStars:[2],saleLocked:true};
function legacy(){
 const s=createGame(31),[a,b]=s.characters;
 s.inventory.zeny=245889;s.inventory.materials.Jellopy=630;
 s.inventory.items.blue_potion=35;
 assert.equal(command(s,{type:'party',ids:[a.id,b.id]}),null);
 assert.equal(command(s,{type:'deploy',ids:[a.id,b.id],mapId:'meadow'}),null);
 Object.assign(a,{job:'doram',level:52,exp:1480,jobLevel:39,jobExp:10324,
  skills:{doram_heal:7,doram_bite:8,first_aid:1},activeSkills:['doram_bite'],activeSkill:'doram_bite',
  gear:{weapon:structuredClone(oldWeapon)},manualHotbar:['doram_bite',null,null,null,null,null,null,null]});
 Object.assign(b,{job:'spiritHandler',level:103,exp:7131,jobLevel:47,jobExp:58291,hp:0,status:'down',
  skills:{sh_mend:6,doram_heal:8},activeSkill:'sh_mend',activeSkills:['sh_mend']});
 return s;
}
test('retired class and skill definitions are absent from selection and the live catalogue',()=>{
 for(const job of ['doram','spiritHandler']){
  assert.equal(Object.hasOwn(JOBS,job),false);
  assert.equal(jobIsSelectable(job),false);
  assert.ok(!jobChoices('novice').some(([k])=>k===job));
 }
 for(const id of ['doram_bite','doram_heal','doram_tail','doram_silvervine','sh_beast','sh_mend'])assert.equal(Object.hasOwn(SKILLS,id),false);
});
test('old checkpoints keep currencies, progression, party, skills and exact items; conversion is idempotent',()=>{
 const old=legacy(),raw=encodeSave(old,stamp), before=JSON.parse(raw);
 const {state,warning}=decodeSave(raw,stamp);
 const [a,b]=state.characters;
 assert.match(warning,/retired jobs/);
 assert.deepEqual([a.job,b.job],['acolyte','priest']);
 assert.deepEqual(state.characters.map(c=>[c.id,c.name,c.level,c.jobLevel,c.exp,c.partyId]),
  old.characters.map(c=>[c.id,c.name,c.level,c.jobLevel,c.exp,c.partyId]));
 // Check the same share of the next level, not the raw XP units.
 for(const c of state.characters){
  const raw=before.state.characters.find(old=>old.id===c.id);
  assert.ok(Math.abs(c.jobExp/jobNeed(c.jobLevel,c.job)-raw.jobExp/checkpointJobNeed(c.jobLevel,c.job))<1e-9);
 }
 assert.equal(a.skills.first_aid,1);
 assert.equal(b.hp,0);assert.equal(b.status,'down');
 assert.ok(state.characters.every(c=>c.mapId===null&&c.cast===null&&c.activeSkill&&skillPointsFor(c)>0));
 assert.equal(a.gear.weapon,undefined);
 assert.deepEqual(state.inventory.gearItems.find(g=>g.uid===oldWeapon.uid),oldWeapon);
 assert.equal(state.inventory.gear[oldWeapon.itemId],1);
 assert.equal(state.inventory.zeny,old.inventory.zeny);
 assert.equal(state.inventory.materials.Jellopy,630);
 assert.equal(state.inventory.items.blue_potion,35);
 assert.equal(before.state.characters[0].job,'doram');
 const again=decodeSave(encodeSave(state,stamp+1),stamp+1);
 assert.equal(again.warning,undefined);
 assert.deepEqual(again.state.characters,state.characters);
 assert.deepEqual(again.state.inventory,state.inventory);
});
test('count-only legacy bag and equipped string items keep both counts after importing',()=>{
 const s=legacy();delete s.inventory.gearItems;
 s.inventory.gear[oldWeapon.itemId]=1;
 s.characters[0].gear.weapon=oldWeapon.itemId;
 const {state}=decodeSave(encodeSave(s,stamp),stamp);
 assert.equal(state.inventory.gear[oldWeapon.itemId],2);
 const items=state.inventory.gearItems.filter(g=>g.itemId===oldWeapon.itemId);
 assert.equal(items.length,2);
 assert.equal(new Set(items.map(g=>g.uid)).size,2);
});
test('malformed gear is not silently dropped and a failed import does not overwrite either checkpoint',()=>{
 const bad=legacy();
 bad.characters[0].gear.weapon.cards=['missing-card'];
 const raw=encodeSave(bad,stamp);
 const backup=encodeSave(createGame(92),stamp-10);
 const storage={getItem:key=>({[SAVE_KEY]:raw,[BACKUP_KEY]:backup})[key],setItem:()=>assert.fail('load may not write')};
 const imported=loadGame(storage,stamp);
 assert.match(imported.warning,/previous checkpoint/);
 assert.equal(storage.getItem(SAVE_KEY),raw);
});
test('ordinary checkpoints keep existing job and allocation data and do not show a migration notice',()=>{
 const s=createGame(37);
 Object.assign(s.characters[0],{job:'assassin',level:50,jobLevel:36,skills:{sonic_blow:10},activeSkill:'sonic_blow',activeSkills:['sonic_blow'],attributes:{agi:20,dex:12}});
 const {state,warning}=decodeSave(encodeSave(s,stamp),stamp);
 assert.equal(warning,undefined);
 assert.deepEqual(state.characters[0].attributes,s.characters[0].attributes);
 assert.deepEqual(state.characters[0].skills,s.characters[0].skills);
 assert.equal(state.characters[0].job,s.characters[0].job);
});
