import assert from 'node:assert/strict';
import {createGame,command,settleOffline,stats,activeGearSets} from '../src/sim.js';
import {skillPointsFor,SKILLS,GEAR_ITEMS,MAPS} from '../src/data.js';
import {setCarriedSupply,carriedSupply} from '../src/travel-supplies.js';

const profiles=[
 {job:'guillotineCross',buildId:'gc-sustain',weapon:'dagger',offhand:true,role:'critical',
  attributes:{str:60,agi:80,dex:40,luk:60},
  skillRanks:{gc_dark_claw:5,cross_impact:5,gx_poisoning_weapon:5,edp:5,gc_hallucination_walk:5},
  attacks:['gc_dark_claw','cross_impact'],buffs:['gx_poisoning_weapon','edp','gc_hallucination_walk']},
 {job:'warlock',buildId:'wl-frost-pair',weapon:'staff',role:'arcane',
  attributes:{int:105,dex:75,vit:45},
  skillRanks:{wl_frost_misty:5,wl_jack_frost:5,wl_soul_expansion:10,wl_crimson_rock:5},
  attacks:['wl_frost_misty','wl_jack_frost','wl_soul_expansion','wl_crimson_rock'],buffs:[]},
];
const duration=600;
for(const seed of [240,586])for(const mapId of ['biolabs-arcane','biolabs-vanguard','magma-2f'])for(const f of profiles){
 // The armory ladder at Lv. 150 is the endgame loadout; the two trinket slots
 // are the universal pair, which is the only accessory set the ladder has.
 const s=createGame(seed),c=s.characters[0],ids=[c.id],tier=150;
 const weapon=`armory_weapon_${f.weapon}_${tier}`;
 const items={weapon,armor:`armory_set_${tier}_${f.role}_armor`,garment:`armory_set_${tier}_${f.role}_garment`,
  footwear:`armory_set_${tier}_${f.role}_footwear`,
  accessory1:`armory_trinket_${tier}_trinket1`,accessory2:`armory_trinket_${tier}_trinket2`,
  ...(f.offhand?{offhand:weapon}:{})};
 const skills=Object.fromEntries(Object.entries(f.skillRanks).map(([id,r])=>[id,Math.min(r,SKILLS[id].maxRank)]));
 Object.assign(c,{job:f.job,level:150,jobLevel:70,buildId:f.buildId,attributes:f.attributes,skills,
  activeSkills:f.attacks,activeSkill:f.attacks[0],autoBuffs:f.buffs,
  gear:Object.fromEntries(Object.entries(items).map(([slot,itemId])=>{
   assert(GEAR_ITEMS[itemId],itemId);
   return [slot,{uid:c.id+slot,itemId,refine:GEAR_ITEMS[itemId].refineable?(['weapon','offhand'].includes(slot)?17:10):0,affixes:[],cards:[]}];
  }))});
 assert(skillPointsFor(c)>=0);
 const model=stats(c);
 assert.equal(activeGearSets(c).length,2);
 const before=s.inventory.zeny;
 Object.assign(c.tactics,{autoSkill:true,potionAt:.4,spPotionAt:.35,retreatAt:0});
 c.hp=model.hp;c.sp=model.sp;
 for(const [type,qty] of [['white_potion',100],['concentrated_sp',250]])setCarriedSupply(c,type,qty,{expanded:true});
 const issue=(type,opts={})=>assert.equal(command(s,{type,ids,mapId,...opts}),null,JSON.stringify({type,mapId,opts}));
 issue('deploy');
 issue('assignment',{assignment:'materials'});
 issue('auto-battle',{enabled:true,target:'all',radius:10,wholeMap:true});
 const r=settleOffline(s,duration);
 const materials=r.loot.filter(x=>x.name).sort((a,b)=>b.count-a.count).slice(0,4);
 console.log(JSON.stringify({seed,mapId,map:MAPS[mapId].name,job:f.job,loadout:'armory-150',kills:r.kills,zeny:s.inventory.zeny-before,materials,
  hpUsed:100-carriedSupply(c,'white_potion'),spUsed:250-carriedSupply(c,'concentrated_sp'),status:c.status,finalHp:Math.round(100*c.hp/model.hp),
  stats:{hp:model.hp,skillCrit:model.skillCritChance,matk:model.matk,aspd:model.aspd}}));
}
