import assert from 'node:assert/strict';
const dir=process.env.RT_LAB_SOURCE??'..';
const imp=n=>import(new URL(dir+'/src/'+n+'.js',import.meta.url));
const {createGame,command,stats,tick,manualSkillAim,canEquipGear,autoAllocationPlan}=await imp('sim');
const {JOBS,jobIsSelectable,classBuilds,GEAR_ITEMS,SKILLS,skillCatalog,isActiveSkill,isBuffSkill,MAPS,STEP}=await imp('data');
const {autoSkillPlan,setExpandedSkillTrainingAdmission}=await imp('skill-training');
const {onFloor,clearFloorLine}=await imp('dungeon-navigation');
setExpandedSkillTrainingAdmission(true);
const endpoint=new Set(['third','expandedThird','expandedSecond','expanded']);
const fightShapes=new Set(['strike','area','ground']);
const validJob=Object.entries(JOBS).filter(([id])=>jobIsSelectable(id));
const weaponTypes={knight:'Spear',crusader:'Spear',monk:'Knuckle',priest:'Rod',mage:'Rod',wizard:'Two-Handed Rod',sage:'Book',assassin:'Katar',thief:'Dagger',swordsman:'One-Handed Sword',alchemist:'Mace',merchant:'Mace',blacksmith:'One-Handed Axe',ninja:'Dagger',soulLinker:'Rod',superNovice:'Rod'};
const norm=k=>{k=(k||'').toLowerCase();return k.endsWith('spear')?'spear':k.endsWith('sword')?'sword':k;};
const gearRows=Object.entries(GEAR_ITEMS).filter(([,g])=>g.armoryTier);
const fightPlan=(c,b)=>[...new Set([...(b.skillIds??[]),...(!b.skillIds?b.skills??[]:[])].map(id=>SKILLS[id]?id:Object.keys(SKILLS).find(k=>SKILLS[k].name===id)).filter(id=>c.skills[id]>0))];
const gear=(c,slot,id,refine)=>c.gear[slot]={itemId:id,uid:'trial-'+slot,refine,cards:[],affixes:[]};
export function configure(s,job,b,level){
 const j=JOBS[job], c=s.characters[0], Job=j.jobLevelCap;
 Object.assign(c,{job,jobLevel:Job,level,buildId:b.id??null,attributes:{},skills:{},gear:{},travelPack:{red_potion:120,blue_potion:120},potions:0});
 c.attributes=autoAllocationPlan(c);
 const plan=autoSkillPlan(c);
 for(const row of plan?.rows??[])c.skills[row.id]=row.after;
 const unlocked=skillCatalog(job).map(([k,d])=>k).filter(k=>c.skills[k]>0&&isActiveSkill(k));
 const owned=fightPlan(c,b), fallback=unlocked.filter(k=>fightShapes.has(SKILLS[k].shape));
 const kinds=owned.flatMap(k=>[...(SKILLS[k].renewal?.weapon??[]),...SKILLS[k].weapons]);
 const preferred=b.gearWeaponKind??(kinds.length?kinds[0]:null)??weaponTypes[j.family]??(b.gearRole==='Magic'?'Rod':null);
 const legal=gearRows.filter(([id,x])=>x.slot==='weapon'&&canEquipGear(job,id,level));
 const exact=preferred?legal.filter(([,x])=>x.kind.toLowerCase()===preferred.toLowerCase()):[];
 const available=exact.length?exact:preferred?legal.filter(([,x])=>norm(x.kind)===norm(preferred)):[];
 const best=available.length?available:legal;
 const weapon=best.sort(([,a],[,b])=>b.armoryTier-a.armoryTier || ((b.matk??0)-(a.matk??0)))[0];
 const refine=level>=150?20:level>=100?10:level>=65?7:level>=30?4:0;
 if(weapon)gear(c,'weapon',weapon[0],refine);
 if(b.dualDaggers&&GEAR_ITEMS[weapon?.[0]]?.kind==='Dagger')gear(c,'offhand',weapon[0],refine);
 for(const slot of ['armor','footwear','garment','head',...(/guard|shield|tank/i.test(b.id+' '+b.gearRole)&&!['Bow','Katar','Two-Handed Sword','Two-Handed Rod'].includes(weapon?.[1]?.kind)?['shield']:[])]){
  const selected=gearRows.filter(([id,x])=>x.slot===slot&&/^armory_field/.test(id)&&canEquipGear(job,id,level)).sort(([,a],[,b])=>b.armoryTier-a.armoryTier)[0];
  if(selected)gear(c,slot,selected[0],refine);
 }
 const eligible=k=>{
  const d=SKILLS[k], wk=weapon?.[1]?.kind??'';
  return (!d.weapons?.length||d.weapons.includes(wk))&&(!d.renewal?.weapon?.length||d.renewal.weapon.includes(norm(wk)))&&(!d.renewal?.shield||c.gear.shield);
 };
 const ordered=[...new Set([...owned.filter(eligible),...fallback.filter(eligible)])];
 const main=owned.filter(eligible);
 const attack=ordered.filter(k=>fightShapes.has(SKILLS[k].shape));
 const active=(main.some(k=>fightShapes.has(SKILLS[k].shape))?main:[...main,...attack.slice(0,2)]).filter(k=>!isBuffSkill(k)).slice(0,6);
 const buffs=[...new Set([...(b.setup??[]).filter(k=>c.skills[k]>0),...main.filter(isBuffSkill)])].slice(0,4);
 Object.assign(c,{activeSkills:active,activeSkill:active[0]??null,autoBuffs:buffs,autoBuffEnabled:true,manualHotbar:[]});
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp});
 return {c,attack:attack.slice(0,Math.max(3,main.filter(k=>fightShapes.has(SKILLS[k].shape)).length)),weapon:weapon?.[0]??null,refine,planned:plan?.steps?.length??0};
}
const farms={10:'forest-bamboo',35:'ant-hell-2f',65:'orc-crypt',100:'magma-dungeon',150:'biolabs-arcane'};
const fieldTemplates=new Map();
const allmapBy=new Map();
export function newField(seed,map){
 const key=seed+':'+map;
 if(!fieldTemplates.has(key)){
  if(!allmapBy.has(seed))allmapBy.set(seed,createGame(seed));
  const x=allmapBy.get(seed);
  fieldTemplates.set(key,{...x,maps:{[map]:x.maps[map]}});
 }
 return structuredClone(fieldTemplates.get(key));
}
export function start(s,c,map,auto,spot,target){
 const deployError=command(s,{type:'deploy',ids:[c.id],mapId:map});
 assert.equal(deployError,null);
 Object.assign(c,{x:spot.x,y:spot.y,home:{...spot},order:auto?(target?'focus':'farm'):'hold',targetId:target?.id??null,
  autoBattle:{enabled:auto,standing:!!target,wholeMap:true,target:'all',radius:32},
  tactics:{...c.tactics,autoSkill:auto,potionAt:.60,spPotionAt:.50,retreatAt:0}});
}
const idle=id=>new Set(Object.keys(MAPS).filter(k=>k!==id));
export function makeProbe(job,b,level,seed,auto=false,boss=false){
 const map='meadow',s=createGame(seed,{soloMapId:map});
 const build=configure(s,job,b,level),{c}=build;
 const raw=newField(seed,map).maps[map].monsters.find(m=>m.kind==='poring'&&!m.isMiniBoss&&!m.isElite);
 const m={...raw,kind:level<60?'poring':'lavaGolem',x:-79.75,y:-36,home:{x:-79.75,y:-36},timer:200,hp:1e10,isMiniBoss:boss,statuses:{stun:{remaining:200,potency:0,sourceId:c.id}}};
 s.maps[map].monsters=[m];s.characters=[c];
 start(s,c,map,auto,{x:-81,y:-36},auto?m:null);
 return {s,m,map,...build};
}
const damagePackets=e=>['hit','critical','skill-hit','poison','dot'].includes(e.kind)&&Number(e.text)>0;
function trace(s,m,map,seconds,{stop,clear=false}={}){
 const init=m.hp, filter=idle(map), seen=new WeakSet(), perSkill={}, packets=[];
 for(let i=0;i<seconds/STEP;i++){
  const hp=m.hp;
  tick(s,STEP,{idleMaps:filter});
  const events=s.effects.filter(e=>!seen.has(e)); for(const e of events)seen.add(e);
  const actorEvents=events.filter(damagePackets);
  packets.push(...actorEvents.map(e=>Number(e.text)));
  const casts=events.filter(e=>e.castName&&e.catalogSound&&fightShapes.has(SKILLS[e.catalogSound]?.shape));
  if(casts.length===1&&hp>m.hp){const k=casts[0].catalogSound;perSkill[k]=Math.max(perSkill[k]??0,hp-m.hp);}
  if(stop?.())break;
 }
 return {total:init-m.hp,maxPacket:Math.max(0,...packets),perSkill};
}
export function manual(p,k){
 const {s,c,m,map}=p;
 c.attackTimer=999;
 const aim=manualSkillAim(c,k);
 if(!aim||aim==='ally'||!fightShapes.has(SKILLS[k].shape))return null;
 if(command(s,{type:'manual-hotbar-slot',skillId:k,slot:0,ids:[c.id]}))return null;
 const hp=m.hp;
 const e=command(s,{type:'manual-skill',skillId:k,ids:[c.id],mapId:map,...(aim==='ground'?{point:{x:m.x,y:m.y}}:aim==='enemy'?{targetId:m.id}:{})});
 if(e)return {error:e};
 const init=s.effects.filter(damagePackets).map(e=>Number(e.text));
 const more=trace(s,m,map,8);
 return {total:hp-m.hp,packet:Math.max(0,...init,more.maxPacket)};
}
function normal(p){
 const {s,c,m,map}=p;
 Object.assign(c,{order:'focus',targetId:m.id,autoBuffEnabled:false,autoBuffs:[],activeSkills:[],activeSkill:null});
 return trace(s,m,map,5,{stop:()=>c.attackTimer>0}).total;
}
function farm(job,b,level,seed,seconds){
 const map=farms[level], s=newField(seed,map), {c}=configure(s,job,b,level);
 const centre=MAPS[map].zones.find(p=>onFloor(map,p))??MAPS[map].zones[0];
 s.characters=[c];start(s,c,map,true,centre,null);
 const ids=idle(map);
 const init={level:c.level,jobLevel:c.jobLevel};
 let down=false;
 for(let i=0;i<seconds/STEP;i++){tick(s,STEP,{idleMaps:ids});if(c.hp<=0)down=true;}
 return {kills:c.kills,hpPots:120-c.travelPack.red_potion,spPots:120-c.travelPack.blue_potion,down,endLevel:c.level,endJob:c.jobLevel,...init};
}

export {trace};
