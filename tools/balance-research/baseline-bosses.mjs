import {createGame,command,advance,stats,autoAllocationPlan} from '../../src/sim.js';
for (let [map,lvl,jobs] of [['arena',20,['swordsman','archer']],['lair',26,['swordsman','archer']],['thanatos-tower',134,['runeKnight','ranger']],['biolabs-3f',146,['runeKnight','ranger']]]) for(let seed of [11,22,33]){
 const s=createGame(seed); for(let i=0;i<2;i++){const c=s.characters[i];c.level=lvl;c.job=jobs[i];c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;c.tactics.potionAt=0;c.potions=0;}
 command(s,{type:'party',ids:['c1','c2']});const err=command(s,{type:'deploy',ids:['c1','c2'],mapId:map});if(err)throw Error(err);
 let elapsed=0;while(elapsed<300 && !s.maps[map].bossDefeated && s.characters.some(c=>c.mapId===map)){advance(s,1,{effects:false});elapsed++}
 const boss=s.maps[map].monsters.find(m=>m.kind===s.maps[map].monsters[0].kind); console.log(JSON.stringify({map,lvl,seed,elapsed,defeated:s.maps[map].bossDefeated,bossHp:boss.hp,units:s.characters.map(c=>({hp:Math.round(c.hp),status:c.status}))}));
}
