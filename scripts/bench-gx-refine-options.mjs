// Repeatable isolated GX comparison. Shared armor/stats are held constant.
// The equal budget is the expected refine service fee, not item acquisition.
import {createGame,command,stats,tick,availablePoints,autoAllocationPlan} from '../src/sim.js';
import {GEAR_ITEMS,MAPS,STEP,refineCost,refineSuccessPercent} from '../src/data.js';
import {rankAfterRefineFailure} from '../src/refine-economy-proposal.js';
import assert from 'node:assert/strict';

const katar='armory_weapon_katar_150',dagger='armory_weapon_dagger_150';
const makeItem=(itemId,refine,uid,cards=[])=>({itemId,refine,uid,cards,affixes:[]});
const compareCards=process.env.RT_GX_COMPARE_CARDS==='1';
const cardPlans=[
 {name:'same two cards, one weapon',katar:['mobster','sedora'],main:['mobster','sedora'],off:[]},
 {name:'same two cards, one per dagger',katar:['mobster','sedora'],main:['mobster'],off:['sedora']},
 {name:'each weapon filled',katar:['mobster','sedora'],main:['mobster','sedora'],off:['mobster','sedora']},
];
function fees(id){
 const item=GEAR_ITEMS[id],rank=[{zeny:0,ore:{}}];
 for(let n=0;n<20;n++){
  const q=refineSuccessPercent(item,n)/100, bill=refineCost(item,n), old=rank[n], back=rank[rankAfterRefineFailure(n)];
  const cost=(now,prevBack,price)=>now+(price+(1-q)*(now-prevBack))/q;
  const ore=Object.fromEntries([...new Set([...Object.keys(old.ore),bill.material])].map(id=>
    [id,cost(old.ore[id]||0,back.ore[id]||0,id===bill.material?bill.amount:0)]));
  rank.push({zeny:cost(old.zeny,back.zeny,bill.zeny),ore});
 }
 return rank;
}
const katarCost=fees(katar),daggerCost=fees(dagger);
const combine=(a,b)=>({zeny:a.zeny+b.zeny,ore:Object.fromEntries(
 [...new Set([...Object.keys(a.ore),...Object.keys(b.ore)])].map(id=>[id,(a.ore[id]||0)+(b.ore[id]||0)])
)});
const roundTwo=x=>Math.round(x*100)/100;
const template=createGame(7).characters[0];
Object.assign(template,{job:'guillotineCross',level:150,buildId:'gc-sustain'});
template.attributes=autoAllocationPlan(template);
assert.ok(availablePoints(template)>=0);
const present=o=>({zeny:Math.round(o.zeny),ore:Object.fromEntries(Object.entries(o.ore).map(([k,v])=>[k,Math.round(v)]))});

function profile(c,main,off=null,mode='katar'){
 const skills=mode==='katar'?{rolling_cutter:5,sonic_blow:5}:{cross_impact:5,sonic_blow:5};
 const ids=Object.keys(skills);
 Object.assign(c,{job:'guillotineCross',level:150,jobLevel:70,buildId:'gc-sustain',attributes:{...template.attributes},skills,
  activeSkill:ids[0],activeSkills:ids,autoBuffs:[],autoBuffEnabled:false,
  gear:{weapon:main,...(off?{offhand:off}:{})}});
}
function candidate(budget){
 const c=createGame(1).characters[0],options=[];
 for(let main=0;main<=20;main++)for(let off=0;off<=main;off++){
  const bill=combine(daggerCost[main],daggerCost[off]);
  if(bill.zeny>budget)continue;
  profile(c,makeItem(dagger,main,'main'),makeItem(dagger,off,'off'),'daggers');
  options.push({main,off,bill,atk:stats(c).combatAtk});
 }
 return options.sort((a,b)=>b.atk-a.atk||a.bill.zeny-b.bill.zeny)[0];
}
function run(mode,main,off,seed,autoSkill,cards=null){
 const s=createGame(seed),c=s.characters[0];
 profile(c,makeItem(mode==='katar'?katar:dagger,main,'main',cards?.[mode==='katar'?'katar':'main']),off===null?null:makeItem(dagger,off,'off',cards?.off),mode);
 const mapId='meadow';
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 const st=stats(c);c.hp=st.hp;c.sp=st.sp;
 Object.assign(c.tactics,{autoSkill,potionAt:0,spPotionAt:0,retreatAt:0});
 const m=s.maps[mapId].monsters[0];
 Object.assign(m,{kind:'orcWarrior',hp:1e9,maxHp:1e9,x:c.x+1,y:c.y,timer:1e6,order:'hold',
  targetId:c.id,threatLock:1e6,home:{x:c.x+1,y:c.y}});
 s.maps[mapId].monsters=[m];
 assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
 s.seed=seed;
 for(let i=0;i<30/STEP;i++)tick(s,STEP,{idleMaps});
 return {dps:(1e9-m.hp)/30,sp:c.sp};
}
const seeds=[11,23,47,67,101,163];
const summarize=rows=>({range:rows.map(x=>Math.round(x.dps)).sort((a,b)=>a-b).filter((_,i)=>i===0||i===rows.length-1),
 mean:Math.round(rows.reduce((a,b)=>a+b.dps,0)/rows.length),avgRemainingSp:Math.round(rows.reduce((a,b)=>a+b.sp,0)/rows.length)});
const comparisons=[10,14,17].map(refine=>{
 const pair=candidate(katarCost[refine].zeny);
 return {katar:{refine,...present(katarCost[refine])},
  daggers:{refines:[pair.main,pair.off],...present(pair.bill),budgetUsePercent:roundTwo(pair.bill.zeny/katarCost[refine].zeny*100)},
  ...(compareCards?{cards:cardPlans.map(plan=>({name:plan.name, loadout:plan, rotation:{katar:summarize(seeds.map(s=>run('katar',refine,null,s,true,plan))),daggers:summarize(seeds.map(s=>run('daggers',pair.main,pair.off,s,true,plan)))}}))}:{}),
  basic:{katar:summarize(seeds.map(s=>run('katar',refine,null,s,false))),daggers:summarize(seeds.map(s=>run('daggers',pair.main,pair.off,s,false)))},
  rotation:{katar:summarize(seeds.map(s=>run('katar',refine,null,s,true))),daggers:summarize(seeds.map(s=>run('daggers',pair.main,pair.off,s,true)))}
 };
});
console.log(JSON.stringify({seeds,seconds:30,budget:'expected refine fee only; ore, drop acquisition, cards and armor excluded from matching; ore shown separately',attributes:template.attributes,target:'durable Orc Warrior fixture, melee and maps do not progress beyond test field',comparisons},null,2));
