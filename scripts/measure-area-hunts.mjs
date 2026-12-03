import {MAPS,baseNeed,mapLevels,STEP} from '../src/data.js';
import {command,createGame,stats,tick} from '../src/sim.js';
import {onFloor} from '../src/dungeon-navigation.js';

const ids=(process.env.MAPS??'meadow,morroc-mesa,pyramid-1f,payon-sanctum,labyrinth-outer,orc-stronghold,clock-tower,glast-churchyard,juno-field,biolabs-1f').split(',');
const seeds=[41,5095,20261203];
for(const id of ids){
  const map=MAPS[id],band=mapLevels(id),level=Math.round((band[0]+band[1])/2);
  const results={id,level,before:[],after:[]};
  for(const seed of seeds)for(const label of ['before','after']){
    const s=createGame(seed),party=s.characters,field=s.maps[id];
    if(label==='before'){
      for(const f of Object.values(s.maps)){
        const old=f.monsters.length;
        f.monsters=f.monsters.filter(m=>!m.areaMob);
        s.nextId-=old-f.monsters.length;
      }
    }
    const ids=party.map(c=>c.id);
    for(const [i,c] of party.entries()){
      c.level=level;c.job=level<10?'novice':level<40?['swordsman','acolyte'][i]:level<99?['knight','priest'][i]:['lordKnight','highPriest'][i];
      c.attributes={str:Math.min(75,Math.round(level*.48)),vit:Math.min(80,Math.round(level*.58)),dex:Math.min(65,Math.round(level*.32))};
      c.hp=stats(c).hp;c.sp=stats(c).sp;
    }
    const err=command(s,{type:'deploy',ids,mapId:id});
    if(err)throw Error(err);
    const perf=[],units=field.monsters.length;
    let offFloor=0;
    for(let t=0;t<120/STEP;t++){
      const start=performance.now();
      tick(s,STEP,{effects:false});
      perf.push(performance.now()-start);
      if(t%10===0)offFloor+=party.filter(c=>c.mapId===id&&!onFloor(id,c)).length;
    }
    const xp=party.reduce((xp,c)=>{
      for(let prev=level;prev<c.level;prev++)xp+=baseNeed(prev);
      return xp+c.exp;
    },0);
    const p95=perf.sort((a,b)=>a-b)[Math.floor(perf.length*.95)];
    results[label].push({seed,units,xp:Math.round(xp),zeny:s.inventory.zeny-150,survived:party.filter(c=>c.hp>0).length,offFloor,p95:+p95.toFixed(2)});
  }
  console.log(JSON.stringify(results));
}
