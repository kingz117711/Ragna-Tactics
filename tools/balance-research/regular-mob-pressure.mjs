import {pathToFileURL} from 'node:url';
const src=pathToFileURL(process.cwd()+'/src/');
const {MAPS,skillCatalog,SKILLS,monsterMaxHp,monsterAtk,STEP,baseNeed}=await import(new URL('data.js',src));
const {createGame,command,tick,stats,autoAllocationPlan}=await import(new URL('sim.js',src));
const defaultMaps=[
 [4,'meadow'],[4,'meadow-west'],[10,'prontera-culvert-2f'],[23,'payon-sanctum'],
 [42,'pyramid-1f'],[61,'orc-village'],[76,'clock-belfry'],[95,'juno-field'],
 [120,'abyss-lake'],[145,'biolabs-crucible']
];
const secs=Number(process.env.SECONDS_TOTAL||120);
const seeds=(process.env.SEEDS??'41,5095').split(',').map(Number);
const style=process.env.MAPS?.split(',');
const reportXp=process.env.PROGRESSION_XP==='1';
const reportDrops=process.env.DROP_METRICS==='1';
const matchedLevel=Number(process.env.MATCHED_LEVEL);
const maps=style&&Number.isInteger(matchedLevel)&&matchedLevel>=1&&matchedLevel<=150
 ?style.map(id=>[matchedLevel,id]):defaultMaps;
const lifetimeXp=c=>Array.from({length:c.level-1},(_,i)=>baseNeed(i+1)).reduce((a,b)=>a+b,0)+c.exp;
const lightGear=process.env.LIGHT_GEAR==='1';
const round=n=>Math.round(n*100)/100;
const jobOf=(l,b)=>l<10?'novice':l<40?(b?'acolyte':'swordsman'):l<99?(b?'priest':'knight'):(b?'archBishop':'runeKnight');
function load(c,l,support){
 c.level=l;c.job=jobOf(l,support);
 c.jobLevel=l<10?7:l<40?Math.min(28,l):l<99?38:45;
 c.attributes=autoAllocationPlan(c);
 const pieces={weapon:support?'rod':l>=10?'sword':'knife',armor:l>=55&&!support&&!lightGear?'full_plate':'cotton_shirt'};
 if(l>=20&&!lightGear)pieces.shield='guard';
 if(l>=40&&!lightGear)Object.assign(pieces,{garment:'muffler',footwear:'boots'});
 c.gear=Object.fromEntries(Object.entries(pieces).map(([slot,itemId])=>[slot,{uid:'probe_'+slot,itemId,refine:l>=75&&!lightGear?3:0,affixes:[],cards:[]}]));
 const available=new Set(skillCatalog(c.job).map(([id])=>id));
 const untrained=stats(c).atk;
 const known=Object.fromEntries([...available].filter(id=>SKILLS[id]?.shape==='passive').map(id=>[id,Math.min(SKILLS[id].maxRank,l<10?1:4)]));
 const buffs=(support?['blessing','angelus','kyrie_eleison','gloria']:['endure','two_hand_quicken','concentration_knight'])
   .filter(id=>available.has(id));
 for(const id of buffs)known[id]=Math.min(SKILLS[id].maxRank,3);
 const primary=(support?['heal']:l<10?['first_aid']:l<40?['bash']:l<99?['bowling_bash','pierce','bash']:['ignition_break','bowling_bash','bash']).find(id=>available.has(id));
 if(primary)known[primary]=Math.min(SKILLS[primary].maxRank,5);
 c.skills=known;c.activeSkills=primary?[primary]:[];c.activeSkill=primary??null;
 c.autoBuffs=buffs;c.autoBuffEnabled=true;
 const st=stats(c);c.hp=st.hp;c.sp=st.sp;
 return {atk:st.atk,def:st.def,maxHp:st.hp,untrained,buffs:buffs.length,passives:Object.keys(known).length-buffs.length-Number(!!primary)};
}
for(const [level,id] of maps){
 if(style&&!style.includes(id))continue;
 const output={level,id,sample:null,runs:[]};
 for(const seed of seeds)for(const mode of ['solo','duo']){
  const state=createGame(seed),party=state.characters.slice(0,mode==='solo'?1:2);
  const setups=party.map((c,i)=>load(c,level,i>0)),ids=party.map(c=>c.id);
  const map=state.maps[id],potions=party.reduce((n,c)=>n+c.potions,0);
  const regular=map.monsters.find(m=>!m.isMiniBoss&&!m.isElite&&!m.isFieldMvp);
  output.sample={kind:regular.kind,population:map.monsters.length,hp:monsterMaxHp(regular),atk:monsterAtk(regular)};
  if(mode==='duo'){const e=command(state,{type:'party',ids});if(e)throw Error(e);}
  const e=command(state,{type:'deploy',ids,mapId:id});if(e)throw Error(e);
  const lootBefore=reportDrops?structuredClone(state.inventory):null;
  const xpBefore=reportXp?party.map(lifetimeXp):null;
  const idleMaps=new Set(Object.keys(MAPS).filter(key=>key!==id&&state.maps[key].monsters.every(m=>!m.isFieldMvp)));
  let min=1; const knockedOut=new Set();
  for(let t=0;t<Math.ceil(secs/STEP);t++){
   tick(state,STEP,{effects:false,idleMaps});
   for(const c of party)if(c.hp<=0)knockedOut.add(c.id);
   if(t%5===0)for(const c of party)min=Math.min(min,c.hp/stats(c).hp);
  }
  const delta=(a,b)=>Object.fromEntries(Object.entries(a||{}).map(([k,v])=>[k,v-(b?.[k]||0)]).filter(([,v])=>v>0));
  const loot=lootBefore?{cards:delta(state.inventory.cards,lootBefore.cards),materials:delta(state.inventory.materials,lootBefore.materials),newGear:(state.inventory.gearItems||[]).length-(lootBefore.gearItems||[]).length,legacyGear:delta(state.inventory.equipment,lootBefore.equipment),items:delta(state.inventory.items,lootBefore.items)}:null;
  output.runs.push({seed,mode,...(loot?{loot}:{}),...(xpBefore?{xpPerChar:party.map((c,i)=>lifetimeXp(c)-xpBefore[i])}:{}),kills:state.milestones.enemiesDefeated??0,
    down:knockedOut.size,minHpPct:round(100*min),
    used:potions-party.reduce((n,c)=>n+c.potions,0),setups});
 }
 console.log(JSON.stringify(output));
}
