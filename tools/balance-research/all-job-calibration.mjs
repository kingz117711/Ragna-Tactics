import assert from 'node:assert/strict';
import {JOBS,GEAR_ITEMS,MAPS,SKILLS,STEP,classBuilds,monsterMaxHp,monsterAtk,skillCatalog,canLearnSkill,ACTIVE_SLOTS,BUFF_SLOTS,isActiveSkill,isBuffSkill} from '../../src/data.js';
import {autoAllocationPlan,canEquipGear,command,createGame,prepareFieldMvpRollout,stats,tick} from '../../src/sim.js';
import {buildsFor} from '../../src/skills-ui.js';
import {playerBuildGuide} from '../../src/build-guides.js';
import {fieldMvpTelegraphContains,FIELD_MVP_ENCOUNTERS} from '../../src/field-mvp.js';
import {snapToFloor} from '../../src/dungeon-navigation.js';

const seeds=(process.env.SEEDS||'23,77,95').split(',').map(Number);
const jobs=process.env.JOBS?.split(',');
const scenarios=(process.env.SCENARIOS||'farm,mvp').split(',');
const endgame=new Set(['third','expandedThird']);
const count=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
const apply=(s,c,type,args={})=>assert.equal(command(s,{type,ids:[c.id],...args}),null,`${c.job} ${type} ${JSON.stringify(args)}`);
const itemKinds=def=>[...(def?.renewal?.weapon||[]),...(def?.weapons||[])];
const secondsFor=mode=>Number(process.env.SECONDS||process.env[(mode==='mvp'?'MVP':'FARM')+'_SECONDS']||(mode==='mvp'?150:90));
const ignores=['first_aid','play_dead'];
function load(s,c,job,build,level) {
  Object.assign(c,{job,level,jobLevel:JOBS[job].jobLevelCap,skills:{},activeSkills:[],activeSkill:null,autoBuffs:[],autoBuffEnabled:true});
  const catalog=skillCatalog(job).map(([id])=>id);
  const matchingCard=build&&buildsFor(job).find(b=>b.id===build.id);
  const runtime=build&&classBuilds(job).find(b=>b.id===build.id);
  const setup=runtime?.setup||build?.setup||[];
  const buildCore=(runtime?.skillIds||matchingCard?.skills||build?.skills||[]).map(id=>SKILLS[id]?id:catalog.find(key=>SKILLS[key].name===id)).filter(id=>id&&canLearnSkill(job,id));
  const fallback=job==='novice'?['novice_sword','first_aid']:catalog.filter(id=>isActiveSkill(id)&&!isBuffSkill(id)&&!ignores.includes(id)).slice(0,2);
  const ids=buildCore.length?buildCore:fallback;
  const extras=build?.id==='sorc-fist'?['fire_bolt','cold_bolt','lightning_bolt']:[];
  const guide=playerBuildGuide(job,{id:'fixture',skills:[...setup,...ids,...extras]});
  assert.ok(guide,job);
  for(const {id,rank} of guide.training)for(let j=c.skills[id]||0;j<rank;j++)apply(s,c,'skill-learn',{skillId:id});
  for(const id of [...ids,...extras]) {
    if(!c.skills[id])continue;
    const target=Math.min(SKILLS[id].maxRank,['wl_tetra_vortex','ranger_arrow_storm','arrow_storm'].includes(id)?7:5);
    for(let j=c.skills[id];j<target;j++) {
      const blocked=command(s,{type:'skill-learn',ids:[c.id],skillId:id});
      if(blocked) { assert.match(blocked,/No skill points|Job Lv/); break; }
    }
  }
  if(build&&classBuilds(job).some(b=>b.id===build.id))apply(s,c,'build',{buildId:build.id});
  const core=ids.filter(id=>c.skills[id]>0);
  const buffs=[...new Set([...setup,...core.filter(isBuffSkill)])].filter(id=>c.skills[id]>0);
  const attacks=core.filter(id=>isActiveSkill(id)&&!isBuffSkill(id));
  c.activeSkills=[];c.activeSkill=null;c.autoBuffs=[];
  for(const id of attacks.slice(0,ACTIVE_SLOTS))apply(s,c,'skill-slot',{skillId:id});
  for(const id of buffs.slice(0,BUFF_SLOTS))apply(s,c,'skill-buff-slot',{skillId:id});
  const legal=Object.entries(GEAR_ITEMS).filter(([id,d])=>d.slot==='weapon'&&canEquipGear(job,id,level));
  // Predictable starter/Eden loadout plus low-tier expanded weapon types.
  // No GM replicas, rare lucky drops, high-end gear, refinements or cards.
  const gearPool=/^(knife|sword|bow|rod|mace)$|^eden_|^novice_(rifle|shotgun|revolver)_|^wind_spear_petal_booster_huuma_shuriken_/;
  const ordinary=legal.filter(([id])=>gearPool.test(id));
  const correctWeapon=build?.id==='sorc-fist'?'dagger':build?.id==='oboro-blade'?'huuma shuriken':
    /katar|ripper/.test(build?.id||'')?'katar':/mech-axe/.test(build?.id||'')?'two-handed axe':
    /rifle/.test(build?.id||'')?'rifle':/shotgun/.test(build?.id||'')?'shotgun':
    /pistol|desperado/.test(build?.id||'')?'revolver':
    /bow|ranger|sniper|falcon/.test(build?.id||'')||['archer','hunter','bard','dancer'].includes(JOBS[job].family)?'bow':null;
  const preferred=[...core.flatMap(id=>itemKinds(SKILLS[id])).map(x=>x.toLowerCase()),...(correctWeapon?Array(6).fill(correctWeapon):[])];
  const magic=['mage','wizard','sage','priest','acolyte','soulLinker','soul_linker'].includes(JOBS[job].family)&&!(/mace|duple|fist/.test(build?.id||''))||/^(wl-|sorc-poison|sl-|sr-|ninja-element)/.test(build?.id||'');
  function score([id,row]) {
    const k=row.kind?.toLowerCase()||'';
    const affinity=preferred.filter(x=>k===x).length;
    return affinity*100+(magic?(row.matk||0)*.45:(row.atk||0)*.45)+(/eden.*_i_/.test(id)?18:0)-Math.max(0,(row.equipLevel||1)-65)*3;
  }
  const weapon=ordinary.sort((a,b)=>score(b)-score(a))[0]?.[0];
  c.gear={...(weapon?{weapon}:{}),armor:level<30?'adventurer_suit':'silk_robe',...(level>=40?{garment:'hood',footwear:'boots'}:{})};
  if((/shield|bastion|guard/.test(build?.id||'')||core.some(id=>SKILLS[id]?.renewal?.shield))&&canEquipGear(job,'guard',level))c.gear.shield='guard';
  if(!canEquipGear(job,c.gear.armor,level))c.gear.armor='adventurer_suit';
  c.attributes=autoAllocationPlan(c);
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  c.tactics={...c.tactics,autoSkill:true,potionAt:0,spPotionAt:0,retreatAt:0};
  return {weapon,learned:core.map(id=>[id,c.skills[id]]),attacks:[...c.activeSkills],buffs:[...c.autoBuffs]};
}
function run(job,build,seed,mode) {
  const s=createGame(seed),[c,support]=s.characters;
  const tier=JOBS[job].tier;
  const level=tier==='novice'?7:tier==='first'?25:tier==='second'||tier==='expanded'?59:tier==='transcendent'||tier==='expandedSecond'?88:120;
  const encounter=FIELD_MVP_ENCOUNTERS[level<75?'goldenThiefBug':'orcLord'];
  const mapId=mode==='mvp'?encounter.mapId:level<10?'meadow':level<30?'payon-sanctum':level<70?'pyramid-1f':level<100?'clock-belfry':'abyss-lake';
  const setup=load(s,c,job,build,level);
  const withAlly=mode==='mvp'||build?.style==='support'||/healer|covenant|support/.test(build?.id||'');
  const plainSupport=withAlly?load(s,support,'priest',{id:'mvp-healing-partner',skills:['heal','blessing_priest','kyrie_eleison','holy_light']},Math.max(level,40)):null;
  const party=withAlly?[c,support]:[c], ids=party.map(u=>u.id);
  if(withAlly)assert.equal(command(s,{type:'party',ids}),null);
  assert.equal(command(s,{type:'deploy',mapId,ids}),null);
  const field=s.maps[mapId],idleMaps=new Set(Object.keys(MAPS).filter(m=>m!==mapId));
  const gate={enabled:[encounter.id]};
  if(mode==='mvp')prepareFieldMvpRollout(s,false,gate);
  const boss=mode==='mvp'?field.monsters.find(m=>m.isFieldMvp):null;
  if(mode==='mvp'){assert.ok(boss);assert.equal(command(s,{type:'focus',ids,targetId:boss.id}),null);}
  const beforeHp=boss?monsterMaxHp(boss):null;
  const sample=boss||field.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
  const landed={basic:0,skill:0,max:0};
  const loot=()=>({cards:count(s.inventory.cards),gear:s.inventory.gearItems.length,materials:count(s.inventory.materials),zeny:s.inventory.zeny});
  const beforeLoot=loot(), castCounts={}; let minHp=1,minSp=1,elapsed=0,down=false,warning,beat,guard=false;
  const limit=secondsFor(mode), initialHp=stats(c).hp, initialSp=stats(c).sp;
  while(elapsed<limit&&c.hp>0&&(!boss||boss.hp>0)&&c.mapId===mapId) {
    const oldEffects=new Set(s.effects);
    tick(s,STEP,{idleMaps}); elapsed+=STEP;
    minHp=Math.min(minHp,c.hp/initialHp);minSp=Math.min(minSp,c.sp/initialSp);down||=c.hp<=0;
    for(const e of s.effects)if(!oldEffects.has(e)) {
      if(e.castName?.casterId===c.id&&!e.suppressText) {
        const name=e.castName.label;castCounts[name]=(castCounts[name]||0)+1;
      }
      // Solo visible hit sample only; party floats are not individually
      // attributed. Do not treat the sum as HP removed (overkill/delayed ticks).
      if(!withAlly&&['hit','critical','skill-hit'].includes(e.kind)) {
        const amount=Number(e.text);
        if(!Number.isFinite(amount)||amount<=0)continue;
        landed[e.kind==='skill-hit'?'skill':'basic']++;
        landed.max=Math.max(landed.max,amount);
      }
    }
    const tele=boss?field.telegraph:null;
    if(tele?.mvpId===boss?.id&&tele&&(tele!==warning||tele.mvpBeat!==beat)&&(!tele.mvpMarkIds||tele.remaining<=1.2)) {
      warning=tele;beat=tele.mvpBeat;
      if(tele.mvpGuarded){command(s,{type:'mvp-hold',mapId});guard=true;continue;}
      for(const u of party.filter(u=>u.hp>0&&fieldMvpTelegraphContains(tele,u))) {
        const options=[3,5,8,tele.radius+2].flatMap(d=>Array.from({length:12},(_,i)=>snapToFloor(mapId,{x:u.x+d*Math.cos(i*Math.PI/6),y:u.y+d*Math.sin(i*Math.PI/6)}))).filter(p=>!fieldMvpTelegraphContains(tele,p));
        options.sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y));
        if(options.length)command(s,{type:'move',ids:[u.id],point:options[0]});
      }
    }
    if(!tele&&warning) {for(const u of party.filter(u=>u.hp>0))command(s,{type:'focus',ids:[u.id],targetId:boss.id});warning=null;}
  }
  const gains=Object.fromEntries(Object.entries(loot()).map(([k,v])=>[k,v-beforeLoot[k]]));
  return {job,build:build?.id||'novice',seed,mode,mapId,level,setup,party:plainSupport?2:1,
    sample:sample?{kind:sample.kind,spawnHp:monsterMaxHp(sample),atk:monsterAtk(sample)}:null,landed:withAlly?null:landed,
    seconds:Math.round(elapsed),kills:s.milestones.enemiesDefeated||0,down,minHp:Math.round(minHp*100),minSp:Math.round(minSp*100),
    bossPct:boss?Math.round(100*(1-boss.hp/beforeHp)):null,cleared:boss?boss.hp<=0:null,guard,casts:castCounts,gains};
}

for(const [job,def] of Object.entries(JOBS)) {
  if(jobs&&!jobs.includes(job))continue;
  const list=classBuilds(job);
  const cards=buildsFor(job);
  const options=[...cards.filter(b=>b.skills.some(id=>SKILLS[id]&&canLearnSkill(job,id))),...list.filter(b=>!cards.some(card=>card.id===b.id))];
  if(!options.length)options.push(null);
  // Every job has a representative. On endgame jobs also compare their own
  // new gameplay routes, without duplicating every inherited build.
  const chosen=process.env.ALL_BUILDS==='1'?options:!endgame.has(def.tier)?options.slice(0,1):
    options.filter((b,i)=>i===0||list.some(p=>p.id===b.id&&p.skillIds&&!classBuilds(def.parent).some(x=>x.id===b.id)));
  for(const b of chosen)for(const seed of seeds)for(const mode of scenarios)if(!process.env.BUILDS||process.env.BUILDS.split(',').includes(b?.id||'novice')){console.log(JSON.stringify(run(job,b,seed,mode)));global.gc?.();}
}
