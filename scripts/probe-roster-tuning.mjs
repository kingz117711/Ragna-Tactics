import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const engine=resolve(process.env.RT_COMPARE_BASE??root);
process.env.RT_LAB_SOURCE=engine;
const imp=(n)=>import(pathToFileURL(join(engine,'src',n+'.js')));
const {configure,newField,start,manual,trace}=await import('./combat-tuning-fixtures.mjs');
const {stats,tick}=await imp('sim');
const {MAPS,SKILLS,JOBS,classBuilds,jobIsSelectable,STEP}=await imp('data');
const {onFloor,clearFloorLine,sameFloorRoom}=await imp('dungeon-navigation');
const {skillDamageRole}=await import('../src/combat-tuning.js');
let i=0;
const levels={novice:10,first:35,second:65,transcendent:100,third:150,expanded:65,expandedSecond:100,expandedThird:150};
const homes={10:'forest-bamboo',35:'ant-hell-2f',65:'orc-crypt',100:'magma-dungeon',150:'biolabs-crucible'};
const cases=Object.entries(JOBS).filter(([id])=>jobIsSelectable(id)).map(([job,j])=>[job,levels[j.tier]??150]);
cases.push(['ranger',100]);
const seed=12;
function probe(job,level,map,focus){
 const s=newField(seed,map),b=classBuilds(job)[0]??{id:null,name:'Default'},built=configure(s,job,b,level),c=built.c;
 const home=MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].deploy;
 const candidates=[1.1,1.35,.9].flatMap(r=>[0,1,2,3,4,5,6,7].map(i=>({x:home.x+r*Math.cos(i*Math.PI/4),y:home.y+r*Math.sin(i*Math.PI/4)})));
 const target=candidates.find(p=>onFloor(map,p)&&sameFloorRoom(map,home,p)&&clearFloorLine(map,home,p));
 if(!target)throw Error('No valid local probe point '+map);
 const m=s.maps[map].monsters.find(m=>!m.isFieldMvp&&!m.isMiniBoss&&!m.isElite);
 Object.assign(m,target,{hp:1e10,timer:999,home:{...target},statuses:{stun:{remaining:99,potency:0,sourceId:c.id}}});s.maps[map].monsters=[m];s.characters=[c];
 start(s,c,map,focus,home,focus?m:null);
 return {s,c,m,map,built};
}
for(const [job,level] of cases){
 if(i++%(+process.env.ROSTER_GROUPS||1)!==(+process.env.ROSTER_GROUP||0))continue;
 const map=homes[level], p=probe(job,level,map,true);
 Object.assign(p.c,{autoBuffEnabled:false,activeSkills:[],activeSkill:null,attackTimer:0});
 Object.assign(p.c.tactics,{autoSkill:false,spPotionAt:0,potionAt:0});
 const hp=p.m.hp;
 const idleMaps=new Set(Object.keys(MAPS).filter(k=>k!==map));
 for(let j=0;j<30&&p.m.hp===hp;j++)tick(p.s,STEP,{idleMaps});
 const basic=hp-p.m.hp;
 const list=[...new Set([...(job==='ranger'?['aimed_bolt','arrow_storm']:[]),...p.built.attack])].filter(id=>!['burst','utility'].includes(skillDamageRole(SKILLS[id]))).slice(0,5);
 const casts=Object.fromEntries(list.map(id=>[id,manual(probe(job,level,map,false),id)]));
 const q=probe(job,level,map,true);
 const damage=trace(q.s,q.m,map,30);
 console.log(JSON.stringify({job,level,map,kind:p.m.kind,weapon:p.built.weapon,refine:p.built.refine,basic,casts,dps:Math.round(damage.total/30),maxPacket:damage.maxPacket}));
}
