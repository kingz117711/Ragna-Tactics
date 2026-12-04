// Production MVP baseline probe: synthetic parties, no player commands or dodging.
// Defaults to one seed and the in-game boss values; override MAPS, SIZES, SEEDS, FIGHT_LIMIT.
import {createGame,character,command,advance,stats,autoAllocationPlan,canEquipGear} from '../../src/sim.js';
import {MONSTERS,MAPS,defaultSkills,monsterMaxHp,monsterAtk} from '../../src/data.js';
const specs=[
 {map:'arena',level:60,hp:80000,atk:85,jobs:['knight','hunter','priest','wizard','crusader']},
 {map:'lair',level:75,hp:130000,atk:115,jobs:['knight','hunter','priest','wizard','crusader']},
 {map:'thanatos-tower',level:145,hp:350000,atk:270,jobs:['runeKnight','ranger','archBishop','warlock','royalGuard']},
 {map:'biolabs-3f',level:150,hp:500000,atk:310,jobs:['runeKnight','ranger','archBishop','warlock','royalGuard']},
];
const original=structuredClone(MONSTERS);
for(const mode of ['current']) for(const spec of specs.filter(x=>!process.env.MAPS||process.env.MAPS.split(',').includes(x.map)))for(const n of (process.env.SIZES||'3,5').split(',').map(Number))for(const seed of (process.env.SEEDS||'11').split(',').map(Number)){
 for(const [id,m] of Object.entries(MONSTERS)){Object.assign(m,original[id]);m.exp=0;m.jobExp=0;}
 const boss=MONSTERS[MAPS[spec.map].monster];if(mode==='candidate'){boss.hp=Math.round(spec.hp*Number(process.env.HP_SCALE||1));boss.atk=Math.round(spec.atk*Number(process.env.ATK_SCALE||1));}
 const s=createGame(seed);while(s.characters.length<n)s.characters.push(character('c'+(s.characters.length+1),'Test'));
 for(let i=0;i<n;i++){
  let c=s.characters[i],job=spec.jobs[i];c.level=spec.level;c.job=job;c.jobLevel=50;c.attributes=autoAllocationPlan(c);Object.assign(c,defaultSkills(job));
  if(job==='priest'||job==='archBishop'){c.skills={heal:5,blessing:5,holy_light:1};c.activeSkill=process.env.NO_HEAL==='1'?'holy_light':'heal';c.activeSkills=process.env.NO_HEAL==='1'?['holy_light']:['heal','holy_light'];c.autoBuffs=['blessing'];}
  c.tactics.autoSkill=true;c.tactics.potionAt=.45;c.tactics.retreatAt=0;c.potions=10;
  let weapon=['hunter','ranger'].includes(job)?(spec.level>=80?'glorious_hunter_bow_1743':'bow'):['wizard','warlock','priest','archBishop'].includes(job)?(spec.level>=100&&job==='warlock'?'illusion_wizardry_staff_2039':'rod'):'flamberge_1129';
  c.gear={};for(const [slot,itemId] of Object.entries({weapon,armor:'cotton_shirt',shield:'guard',garment:'hood',footwear:'sandal'}))if(canEquipGear(job,itemId,spec.level))c.gear[slot]={itemId,refine:4,cards:[],affixes:[]};c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 const ids=s.characters.map(c=>c.id);let err=command(s,{type:'party',ids});if(err)throw Error(err);err=command(s,{type:'deploy',ids,mapId:spec.map});if(err)throw Error(err);
 const unit=s.maps[spec.map].monsters.find(m=>m.kind===MAPS[spec.map].monster);
 const hp=monsterMaxHp(unit), atk=monsterAtk(unit);
 let elapsed=0,firstHit=null;while(elapsed<Number(process.env.FIGHT_LIMIT||240)&&!s.maps[spec.map].bossDefeated&&s.characters.some(c=>c.mapId===spec.map && c.hp>0)){
  advance(s,1,{effects:false});elapsed++;let b=s.maps[spec.map].monsters.find(m=>m.kind===MAPS[spec.map].monster);if(firstHit===null&&b&&b.hp<hp)firstHit=elapsed;
 }
 const b=s.maps[spec.map].monsters.find(m=>m.kind===MAPS[spec.map].monster);
 console.log(JSON.stringify({mode,map:spec.map,level:spec.level,n,seed,hp,atk,elapsed,firstHit,fromFirstHit:firstHit===null?null:elapsed-firstHit,defeated:s.maps[spec.map].bossDefeated,bossHp:Math.max(0,b?.hp??0),down:s.characters.filter(c=>c.status==='down').length,survivors:s.characters.filter(c=>c.hp>0).length}));
}
