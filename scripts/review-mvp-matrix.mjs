import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const target=resolve(process.env.RT_COMPARE_BASE??'.');
const imp=x=>import(pathToFileURL(join(target,x)));
const {startSoloFight,soloOrder,stepSoloFight,normalizeSoloFight}=await imp('cloudflare/solo-mvp/fight.js');
const {soloRoster}=await imp('cloudflare/solo-mvp/roster.js');
const {thanatosSoulSealStatus}=await imp('src/sim.js');
const {encodeSave}=await imp('src/persistence.js');
const {soloTestPartySave}=await imp('tests/fixtures/mvp-native-replay.mjs');
const {endgameDriver}=await imp('tests/fixtures/mvp-endgame-driver.mjs');
const cases=[
 ...[41,83,157].flatMap(seed=>[
  ['thanatos','balanced-GX',seed,{}],
  ['thanatos','balanced-Sura',seed,{tag:'sura'}],
  ['thanatos','no-Royal-Guard',seed,{tag:'rk',balanced:false}],
 ]),
 ...(process.env.RT_EREMES_EXTENDED==='1'
  ? [41,83,157].flatMap(seed=>[['eremesMvp','balanced-GX',seed,{}],['eremesMvp','balanced-Sura',seed,{tag:'sura'}]])
  : [['eremesMvp','balanced-GX',83,{}]]),
 ['baphomet','Lv. 55',83,{level:55,tag:'rk',quality:'midref'}],
 ['drake','Lv. 65 field',83,{level:65,tag:'rk',quality:'midref'}],
 ['thanatos','retreat',41,{}],
 ['thanatos','no-healing-wipe',41,{}],
];
const already=new Set((process.env.RT_RESUME_FILES??'').split(',').filter(Boolean).flatMap(file=>readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)).filter(r=>!r.error).map(r=>[r.kind,r.lineup,r.seed].join('/'))));
let n=0;
for(const [kind,lineup,seed,opts] of cases){
 if(process.env.RT_BOSS_ONLY&&!process.env.RT_BOSS_ONLY.split(',').includes(kind))continue;
 if(n++%(+process.env.RT_BOSS_GROUPS||1)!==(+process.env.RT_BOSS_GROUP||0)||already.has([kind,lineup,seed].join('/')))continue;
 try{
   const roster=soloRoster(JSON.parse(encodeSave(soloTestPartySave(kind,seed,opts))),kind,'c1');
   let f=startSoloFight(roster,seed);
   const drive=endgameDriver(f.mapId,{retrySeals:true});
   const initial=f.s.maps[f.mapId].monsters.find(m=>m.id===f.bossId).hp;
   let result,maxOccupied=0,broken=false,firstShieldAt=null,periods=0,last=null,downAt=null;
   if(lineup==='retreat')assert.equal(soloOrder(f,{type:'retreat',ids:f.crewIds}),null);
   if(lineup==='no-healing-wipe'){
    for(const c of f.s.characters){
      c.tactics={...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0};
      c.autoBuffs=[];c.autoBuffEnabled=false;
    }
   }
   for(let k=0;k<1150;k++){
     const field=f.s.maps[f.mapId],tele=field.telegraph;
     if(tele){const stamp=[tele.x,tele.y,tele.cleaveTarget,tele.radius].join(':');if(last!==stamp)periods++;last=stamp;}else last=null;
     if(lineup!=='retreat'&&lineup!=='no-healing-wipe'){
      const seals=thanatosSoulSealStatus(f.s)??f.runtime?.seals;
      maxOccupied=Math.max(maxOccupied,seals?.occupied??0);
      broken||=seals?.phase==='broken';
      if(firstShieldAt===null&&seals?.phase==='shielded')firstShieldAt=f.steps/10;
      if(kind==='thanatos'||kind==='eremesMvp')for(const order of drive({seconds:f.steps/10,s:f.s,bossId:f.bossId,runtime:{seals}}))soloOrder(f,order);
     }
     result=stepSoloFight(f,10);f=normalizeSoloFight(f);
     if(downAt===null&&f.s.characters.some(c=>c.hp<=0))downAt=f.steps/10;
     if(result.done)break;
   }
   const ending=thanatosSoulSealStatus(f.s)??f.runtime?.seals;
   console.log(JSON.stringify({kind,lineup,seed,initial,seconds:f.steps/10,done:Boolean(result?.done),clear:Boolean(result?.result?.clear),rewards:Boolean(f.finalHit),lastHP:result?.result?.remainingHp,firstShieldAt,maxOccupied:Math.max(maxOccupied,ending?.occupied??0),sealsBroken:broken||ending?.phase==='broken',firstDown:downAt,allRetreated:f.s.characters.every(c=>c.mapId===null),patterns:periods}));
 }catch(e){console.log(JSON.stringify({kind,lineup,seed,error:e.message}));}
}
