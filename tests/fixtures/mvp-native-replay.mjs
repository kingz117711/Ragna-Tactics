// Disposable test fixture adapted from the Ragna Tactics benchmark. No remote route is created.
import {createGame,command,stats,tick,canEquipGear,autoAllocationPlan,availablePoints,character,createFieldMvpFixture} from '../../src/sim.js';
import {MAPS,GEAR_ITEMS,CARDS,PLACED_CARDS,JOBS,SKILLS,STEP,classBuilds,canLearnSkill,monsterMaxHp} from '../../src/data.js';
import {addLooseCard} from '../../src/card-stars.js';
import {soloSources} from '../../cloudflare/solo-mvp/sources.js';
const assert={ok:(v,msg)=>{if(!v)throw Error(msg);}};
const check=(s,o)=>{const err=command(s,o);if(err)throw Error(JSON.stringify([o,err]));};
const plans={
 sura:['monk','champion','sura','sura-asura','knuckle',['asura_strike','sr_knuckle_arrow','investigate','raging_trifecta','fury']],
 gxKatar:['assassin','assassinCross','guillotineCross','gc-sustain','katar',['cross_impact','rolling_cutter','sonic_blow','edp','gc_dark_claw']],
 gxDaggers:['assassin','assassinCross','guillotineCross','gc-sustain','dagger',['cross_impact','sonic_blow','edp','gc_dark_claw']],
 guard:['crusader','paladin','royalGuard','rg-bastion','spear',['provoke','rg_prestige','rg_shield_press','earth_drive']],
 rk:['knight','lordKnight','runeKnight','knight-spear','spear',['hundred_spear','spiral_pierce','pierce','rune_mastery']],
 ranged:['hunter','sniper','ranger','','bow',['arrow_storm','double_strafe','focused_arrow_strike']],
 caster:['wizard','highWizard','warlock','wl-tetra','staff',['wl_crimson_rock','fire_bolt','jupitel_thunder']],
 heal:['priest','highPriest','archBishop','','staff',['heal','judex','holy_light']]
};
const off=s=>s==='gxDaggers';
const rosterOverride=0;
const isPvp=false;

const fixtures=(seed,tag,level,quality,mapId,party,{balanced=false}={})=>{
 const s=createGame(seed);
 let tags=MAPS[mapId].boss&&!party?[tag,'heal']:party?[tag,'heal','ranged','caster',tag==='rk'?'gxKatar':'rk']:[tag];
 if(balanced)tags=[tag,'heal','ranged','guard','caster'];
 if(rosterOverride){
  const teamFull=[tag,'heal','ranged','caster',tag==='rk'?'gxKatar':'rk'];
  const selected=[];
  tags=selected.length?selected.map(i=>teamFull[i]):teamFull.slice(0,rosterOverride);
 }
 if(tags.length>2){s.milestones.legacyRosterLimit=5;for(let i=2;i<tags.length;i++)s.characters.push(character('c'+(i+1),'Lab '+(i+1)));}
 const crew=s.characters.slice(0,tags.length);
 for(const [i,c] of crew.entries()){
  const t=tags[i],p=plans[t],job=p[level>=110?2:level>=99?1:0];
  Object.assign(c,{level,job,jobLevel:JOBS[job].jobLevelCap||50,buildId:classBuilds(job).find(b=>b.id===p[3])?.id||classBuilds(job)[0]?.id||null,attributes:{},skills:{},activeSkills:[],activeSkill:null,autoBuffs:[],autoBuffEnabled:false});
  if(t==='sura'&&level>=110){
   const raise=quality==='max'?{str:110,int:67,dex:37,luk:23,vit:23}:{str:76,int:51,dex:40,luk:15,vit:25};
   if(level<150&&quality==='max')Object.assign(raise,{str:91,int:55});
   c.attributes=raise;
   if(availablePoints(c)<0)c.attributes={};
  }
  for(const [id,v] of Object.entries(autoAllocationPlan(c)))c.attributes[id]=(c.attributes[id]||0)+v;
  const add=(key,desired)=>{
   if(!SKILLS[key]||!canLearnSkill(job,key))return false;
   const def=SKILLS[key], unlockLevel=def.job===job?c.jobLevel:JOBS[def.job].jobLevelCap||50;
   const n=Math.min(desired,def.maxRank,def.unlock.filter(l=>l<=unlockLevel).length);
   if(!n||def.prereq.some(([key,min])=>!add(key,min)||c.skills[key]<min))return false;
   c.skills[key]=Math.max(c.skills[key]||0,n);return true;
  };
  const fallback={sura:['chain_combo','investigate'],gxKatar:['sonic_blow'],gxDaggers:['sonic_blow'],rk:['pierce','bowling_bash']};
  const entries=[...p[5],...(fallback[t]||[])];
  if(t==='heal') add('resurrection',4);
  const main=[...new Set(entries)].filter(k=>add(k,5));
  check(s,{type:'skill-preset',ids:[c.id],skills:main.filter(id=>!['fury','edp','rune_mastery','raging_trifecta'].includes(id)).slice(0,4)});
  const catalog=Object.entries(GEAR_ITEMS).filter(([id,g])=>id.startsWith('progression_')&&g.slot==='weapon'&&g.kind.toLowerCase()===p[4]&&canEquipGear(job,id,level));
  const fallbackWeapons=Object.entries(GEAR_ITEMS).filter(([id,g])=>g.slot==='weapon'&&(g.kind?.toLowerCase()===p[4] || (t==='heal'&&g.kind?.toLowerCase()==='mace'))&&canEquipGear(job,id,level)).sort((a,b)=>(a[1].atk||0)+(a[1].matk||0)-(b[1].atk||0)-(b[1].matk||0));
  const setWeapons=level<60?{rk:'gungnir_1413',heal:'rod',ranged:'bow',caster:'arc_wand_1610'}:
   {rk:'progression_spear_55',heal:'progression_hybridmace_60',ranged:'progression_bow_55',caster:'survivor_s_rod_int_1619'};
  const tier=level>=115?115:level>=90?90:0;
  const modernWeapon=tier?{rk:'spear',heal:'rod',caster:'staff',ranged:'bow',gxKatar:'katar'}[t]:null;
  const preferred=modernWeapon?'progression_'+modernWeapon+'_'+tier:null;
  const weapon=(preferred&&canEquipGear(job,preferred,level)?preferred:null)||(level>=100?catalog.at(-1)?.[0]:null)||(canEquipGear(job,setWeapons[t],level)?setWeapons[t]:null)||fallbackWeapons.find(g=>g[1].refineable&&g[1].atk<250&&(!g[1].matk||g[1].matk<250))?.[0];
  assert.ok(canEquipGear(job,weapon,level),JSON.stringify([job,weapon,p[4],level]));
  const item=(id,slot,refine)=>({uid:'lab-'+c.id+'-'+slot,itemId:id,refine,affixes:[],cards:[]});
  c.gear={weapon:item(weapon,'weapon',quality==='max'?17:quality==='midref'?14:level>=99?10:4)};
  if(off(t)&&canEquipGear(job,weapon,level,'offhand'))c.gear.offhand=item(weapon,'offhand',quality==='max'?17:quality==='midref'?14:level>=99?10:4);
 
  const role=t==='rk'||t==='guard'?'guard':t==='heal'?'support':t==='caster'?'arcane':t==='ranged'?'ranged':'strike';
  for(const [slot,base] of Object.entries({armor:'cotton_shirt',garment:'hood',footwear:'sandal'})){
   const id=[140,115,90].filter(l=>l<=level).map(l=>'progression_'+l+'_'+role+'_'+slot).find(id=>GEAR_ITEMS[id]&&canEquipGear(job,id,level))||base;
   c.gear[slot]=item(id,slot,(quality==='max'||quality==='midref')?10:4);
  }
  const rank=level>=99?10:4;
  if(t==='rk'||t==='guard'){
    const id=tier?'progression_'+tier+'_shield':'guard_2102';
    if(canEquipGear(job,id,level))c.gear.shield=item(id,'shield',rank);
  }
  if(tier){
    const band={guard:'brooch',rk:'brooch',gxDaggers:'keenstrike_ring',heal:'rosary',ranged:'quickstep_ring',caster:'spellburst_ring',gxKatar:'keenstrike_ring'}[t];
    for(const slot of ['accessory1','accessory2']){
      const id='progression_'+tier+'_'+band;
      if(canEquipGear(job,id,level))c.gear[slot]=item(id,slot,rank);
    }
  }
  if(true){
    const loadout={armor:'peco',garment:'raydric',footwear:'sohee',...(t==='caster'?{accessory1:'fireImp'}:['rk','guard','ranged','gxKatar','gxDaggers'].includes(t)&&level>=90?{weapon:'abysmalKnight'}:{})};
    for(const [slot,card] of Object.entries(loadout)){
      const g=c.gear[slot];
      if(!g||!GEAR_ITEMS[g.itemId].slots||!CARDS[card]||!PLACED_CARDS.includes(card))continue;
      addLooseCard(s.inventory,card,0);
      check(s,{type:'gear-card',ids:[c.id],uid:g.uid,card});
    }
  }
  c.hp=stats(c).hp;c.sp=stats(c).sp;c.potions=level<70?45:40;c.supplies=level<50?{blue_potion:60}:level<100?{concentrated_sp:60}:{greater_sp:70};
 }
 const ids=crew.map(c=>c.id);
 if(crew.length>1)check(s,{type:'party',ids,leaderId:ids[0]});
 check(s,{type:'deploy',ids,mapId});
 for(const c of crew)check(s,{type:'field-potion-settings',ids:[c.id],mapId,hp:.45,sp:.25});
 return {s,crew};
};

export function soloTestPartySave(kind,seed=41,opts={}) {
 const {mapId,field}=soloSources[kind];
 const balanced=opts.balanced??['eremesMvp','thanatos'].includes(kind);
 const {s,crew}=fixtures(seed,opts.tag??(balanced?'gxDaggers':'gxKatar'),opts.level??150,opts.quality??'max',mapId,true,{balanced});
 const map=MAPS[mapId], pos=field?(map.zones||[]).at(-1):map.bossSpawn||map.importedBossSeat;
 if(pos)for(const c of crew)Object.assign(c,{x:pos.x,y:pos.y,home:{x:pos.x,y:pos.y}});
 // Fit legal carry stock for the strict solo admission path.
 for(const c of crew){
  c.potions=30;
  for(const item of Object.values(c.gear)){
   const def=GEAR_ITEMS[item.itemId];
   if(!def.refineable)item.refine=0;
   if(!Number.isFinite(def.slots))delete item.cards;
  }
  c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 return s;
}
