// Local lifecycle fixtures, not difficulty or reward balancing. Only the
// positioning and remaining HP are arranged; the encounter runs its normal
// combat, seal gate, payout, and respawn commands.
import assert from 'node:assert/strict';
import {command,stats,thanatosSoulSealStatus,tick} from '../../src/sim.js';
import {MAPS,monsterMaxHp} from '../../src/data.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../../src/dungeon-navigation.js';

export function buildLifecycleRoster(s,id) {
  if(id==='thanatos-tower'){
    // Legacy test roster entitlement lets us recruit the four required bodies.
    s.milestones.legacyRosterLimit=4;
    // Hiring beyond the free first recruit costs Zeny; the fixture only needs bodies.
    s.inventory.zeny=Math.max(s.inventory.zeny,100000);
    for(let i=s.characters.length;i<4;i++)assert.equal(command(s,{type:'recruit',name:'Raid test '+(i+1)}),null);
    assert.equal(command(s,{type:'party',ids:s.characters.map(c=>c.id)}),null);
  }
  return s.characters.map(c=>c.id);
}

export function finishLifecycleBoss(s,id) {
  const boss=s.maps[id].monsters.find(m=>m.kind===MAPS[id].monster);
  assert.ok(boss);
  const party=s.characters.filter(c=>c.mapId===id);
  // The warning itself was checked by the caller; isolate the win path.
  s.maps[id].telegraph=null;s.maps[id].bossTimer=60;boss.timer=100;
  for(const c of party){c.autoBuffEnabled=false;c.tactics.autoSkill=false;c.order='hold';c.attackTimer=60;c.autoBattle={...c.autoBattle,standing:true,enabled:false};}
  if(id==='thanatos-tower'){
    assert.ok(party.length>=4);
    boss.hp=Math.ceil(monsterMaxHp(boss)/2);
    tick(s);
    const seals=thanatosSoulSealStatus(s);
    assert.equal(seals?.phase,'shielded');
    assert.equal(seals.required,4);
    assert.ok(seals.points.length>=seals.required);
    for(const [n,p] of seals.points.slice(0,seals.required).entries()){
      const c=party[n];
      assert.ok(onFloor(id,p));
      Object.assign(c,{x:p.x,y:p.y,hp:stats(c).hp,order:'hold',home:{x:p.x,y:p.y}});
    }
    for(let i=0;i<80&&thanatosSoulSealStatus(s)?.phase!=='broken';i++)tick(s);
    assert.equal(thanatosSoulSealStatus(s)?.phase,'broken');
  }
  boss.hp=1;
  const p=Array.from({length:8},(_,i)=>({x:boss.x+.5*Math.cos(i*Math.PI/4),y:boss.y+.5*Math.sin(i*Math.PI/4)}))
    .find(p=>onFloor(id,p)&&sameFloorRoom(id,p,boss)&&clearFloorLine(id,p,boss));
  assert.ok(p);
  for(const c of party)Object.assign(c,{x:p.x,y:p.y,hp:stats(c).hp,sp:stats(c).sp,attackTimer:0,attackFlash:0,cast:null});
  assert.equal(command(s,{type:'focus',ids:party.map(c=>c.id),targetId:boss.id}),null);
  for(let i=0;i<60&&!s.maps[id].bossDefeated;i++)tick(s);
  assert.ok(s.maps[id].bossDefeated);
  assert.equal(boss.hp,0);
}
