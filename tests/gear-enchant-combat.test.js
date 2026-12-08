import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,STEP} from '../src/data.js';
import {command,createGame,stats,tick} from '../src/sim.js';
import {enchantOptions} from '../src/gear-enchant-rules.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const record=(id,special=null)=>({version:1,sequence:1,misses:special?0:1,pending:null,applied:{
  normal:enchantOptions(GEAR_ITEMS[id]).map(({id,range})=>({id,value:range[0]})),special
}});
const setup=(job,id,slot='accessory2')=>{
  const s=createGame(76), [c]=s.characters;
  Object.assign(c,{job,level:140,jobLevel:35,skills:{},attributes:{dex:70,int:80,luk:60}});
  const gear={uid:'enchantfixture',itemId:id,refine:0,affixes:[],cards:[]};
  s.inventory.gearItems.push(gear);
  assert.equal(command(s,{type:'gear-equip',item:id,slot,ids:[c.id]}),null);
  return [s,c,c.gear[slot]];
};
test('pending, invalid and legacy rolls do not affect combat; accepted stats persist at either accessory slot',()=>{
  const id='progression_140_keenstrike_ring', [s,c,gear]=setup('swordsman',id);
  const bare=stats(c), value=record(id,{id:'razor_focus',rank:4});
  gear.enchant={...value,applied:null,pending:{sequence:1,guaranteed:false,result:value.applied}};
  assert.deepEqual(stats(c),bare);
  gear.enchant=value;
  assert.ok(stats(c).hp>bare.hp && stats(c).sp>bare.sp);
  assert.equal(stats(c).equipMatk-bare.equipMatk,18);
  assert.ok(Math.abs(stats(c).crit-bare.crit-.04)<1e-9);
  assert.ok(Math.abs(stats(c).criticalHitMultiplier-bare.criticalHitMultiplier-.06)<1e-9);
  const saved=decodeSave(encodeSave(s,1000),1000).state;
  assert.equal(stats(saved.characters[0]).criticalHitMultiplier,stats(c).criticalHitMultiplier);
  c.gear.accessory1=gear;delete c.gear.accessory2;
  assert.ok(stats(c).crit>bare.crit);
  gear.enchant.applied.special.rank=5;
  assert.deepEqual(stats(c),bare);
  gear.enchant.applied.special.rank=4;
  gear.affixes=[{id:'force',value:1}];
  assert.equal(stats(c).crit,bare.crit);
});
test('Iron Force, Farshot and Aether Surge keep distinct damage roles',()=>{
  const ring='progression_140_keenstrike_ring';
  for(const [job,id,pct,magic] of [
    ['swordsman','iron_force',4,1],['swordsman','farshot',0,1],['archer','farshot',4,1],
    ['archer','iron_force',0,1],['mage','aether_surge',0,1.04],
  ]){
    const [,c,g]=setup(job,ring);
    g.enchant=record(ring,{id,rank:4});
    assert.equal(stats(c).enchantPhysicalDamagePct,pct);
    assert.equal(stats(c).magicDamageMultiplier,magic);
  }
});
test('Lifebloom improves incoming healing, not outgoing healing, and Stoneguard raises HP and defense',()=>{
  const id='progression_140_critical_armor', [,c,g]=setup('priest',id,'armor');
  const bare=stats(c);
  g.enchant=record(id,{id:'lifebloom',rank:4});
  assert.equal(stats(c).healingMultiplier,bare.healingMultiplier);
  assert.equal(stats(c).healingReceivedMultiplier,1.04);
  assert.ok(stats(c).hp>bare.hp);
  const normalDef=stats(c).def;
  g.enchant=record(id,{id:'stoneguard',rank:4});
  assert.ok(stats(c).def>normalDef);
});
function hit(fixture,skill,seed,elite=false){
  const s=structuredClone(fixture),[c]=s.characters,mapId='meadow';
  Object.assign(c,{skills:{[skill]:1},activeSkills:[skill],activeSkill:skill});
  assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:skill}),null);
  assert.equal(command(s,{type:'deploy',mapId,ids:[c.id]}),null);
  Object.assign(c,{order:'hold',home:{x:c.x,y:c.y},sp:stats(c).sp,attackTimer:60,autoBuffEnabled:false,
    tactics:{...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0},
    autoBattle:{...c.autoBattle,enabled:false}});
  const enemy=s.maps[mapId].monsters[0];
  s.maps[mapId].monsters=[enemy];
  Object.assign(enemy,{isElite:elite,x:c.x+1,y:c.y,hp:100000,timer:60,home:{x:c.x+1,y:c.y}});
  s.seed=Math.imul(seed,2654435761)>>>0;
  assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId:skill,targetId:enemy.id}),null);
  const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!==mapId));
  for(let i=0;c.cast&&i<120;i++)tick(s,STEP,{idleMaps});
  return 100000-enemy.hp;
}
test('accepted enchants change real physical and spell damage, previews and the wrong damage type do not',()=>{
  const ring='progression_140_keenstrike_ring';
  for(const [job,skill,matching,wrong] of [['swordsman','bash','iron_force','aether_surge'],['mage','fire_bolt','aether_surge','iron_force']]){
    const [s,,g]=setup(job,ring);
    g.enchant=record(ring);
    const base=structuredClone(s);
    const match=record(ring,{id:matching,rank:4}),unmatched=record(ring,{id:wrong,rank:4});
    g.enchant={...g.enchant,pending:{sequence:1,guaranteed:false,result:match.applied},misses:0};
    for(const elite of [false,true]){
      const seed=Array.from({length:12},(_,i)=>i+1).find(seed=>hit(base,skill,seed,elite)>0);
      assert.ok(seed);
      const normal=hit(base,skill,seed,elite);
      assert.equal(hit(s,skill,seed,elite),normal);
      g.enchant=unmatched;
      assert.equal(hit(s,skill,seed,elite),normal);
      g.enchant=match;
      assert.ok(hit(s,skill,seed,elite)>normal);
      g.enchant={...base.characters[0].gear.accessory2.enchant,pending:{sequence:1,guaranteed:false,result:match.applied},misses:0};
    }
  }
});

test('Focus Deadly and an accepted Razor Focus add their separate critical bonuses',async()=>{
  const {setSupportTimed}=await import('../src/support-ro-skills.js');
  const id='progression_140_keenstrike_ring', [,c,gear]=setup('swordsman',id);
  const baseline=stats(c);
  gear.enchant=record(id,{id:'razor_focus',rank:4});
  setSupportTimed(c,'focus_deadly',{remaining:12,bonus:.114});
  const after=stats(c);
  assert.ok(Math.abs(after.crit-baseline.crit-.154)<1e-10);
  assert.equal(after.skillCritChance,baseline.skillCritChance);
});
