// Isolated stress test only: transiently change in-memory monster defs, never src data.
import {createGame,command,advance,settleOffline,stats,autoAllocationPlan,canEquipGear} from '../../src/sim.js';
import {MONSTERS,defaultSkills} from '../../src/data.js';
const original=structuredClone(MONSTERS);
const cases=[
 {level:50,map:'pyramid-dungeon',jobs:['knight','hunter','wizard']},
 {level:80,map:'clock-tower',jobs:['knight','hunter','wizard']},
 {level:100,map:'juno-field',jobs:['runeKnight','ranger','warlock']},
 {level:125,map:'abyss-sanctum',jobs:['runeKnight','ranger','warlock']},
 {level:145,map:'biolabs-crucible',jobs:['runeKnight','ranger','warlock']},
];
const seconds=Number(process.env.SECONDS||120);
const wanted=new Set((process.env.LEVELS||'50,80,100,125,145').split(',').map(Number));
const seeds=Number(process.env.SEEDS||4);
for(const mode of (process.env.MODES||'current,candidate').split(',')){
 for(const [id,m] of Object.entries(MONSTERS)){
  Object.assign(m,original[id]);
  if(mode==='candidate'&&!m.mvp){const l=m.level||1; const h=l>=120?5:l>=80?4:l>=40?3:1;const a=l>=120?2.2:l>=80?2:l>=40?1.5:1;m.hp=Math.round(m.hp*h);m.atk=Math.round(m.atk*a);}
  // Freeze progression so every trial uses its starting level; rewards not measured.
  m.exp=0;m.jobExp=0;
 }
 for(const {level,map,jobs} of cases.filter(x=>wanted.has(x.level)))for(const job of jobs)for(const profile of (process.env.PROFILES||'starter+0,mid+4,stress+20').split(','))for(let seed=11;seed<11+seeds;seed++){
  const s=createGame(seed), c=s.characters[0];c.level=level;c.job=job;c.attributes=autoAllocationPlan(c);
  Object.assign(c,defaultSkills(job));c.tactics.autoSkill=true;c.tactics.potionAt=.45;c.tactics.retreatAt=0;c.potions=10;
  const ranged=['hunter','ranger'].includes(job),magic=['wizard','warlock'].includes(job);
  let weapon=ranged?'bow':magic?'rod':'sword';
  if(profile!=='starter+0')weapon=ranged&&level>=80?'glorious_hunter_bow_1743':magic&&level>=100?'illusion_wizardry_staff_2039':!magic&&!ranged?'flamberge_1129':weapon;
  const ref=profile==='stress+20'?20:profile==='mid+4'?4:0;c.gear={};
  for(const [slot,itemId] of Object.entries({weapon,armor:'cotton_shirt',shield:'guard',garment:'hood',footwear:'sandal'})){
   if(canEquipGear(job,itemId,level))c.gear[slot]={itemId,refine:ref,cards:[],affixes:[]};
  }
  // A deliberately sustained synthetic attack buff; not evidence this build can maintain it.
  if(profile==='stress+20'){c.buffAtk=.3;c.buffTimer=999;}
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  const err=command(s,{type:'deploy',ids:[c.id],mapId:map});if(err)throw Error(err);
  if(process.env.OFFLINE==='1')settleOffline(s,seconds);else advance(s,seconds,{effects:false});
  console.log(JSON.stringify({mode,level,map,job,profile,seed,seconds,offline:process.env.OFFLINE==='1',kills:c.kills,killsPerMinute:c.kills/(seconds/60),down:c.status==='down',atCamp:!c.mapId,hp:Math.round(c.hp),maxHp:stats(c).hp,potions:c.potions,atk:stats(c).atk,def:stats(c).def,weapon}));
 }
}
