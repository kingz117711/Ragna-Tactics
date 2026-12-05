import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS,MAPS,MONSTERS,PLACED_CARDS,STEP} from '../src/data.js';
import {cardBattleEffects,cardAttackFactor,cardPhysicalEvasionFactor,cardHealFactor,cardIncomingFactor,cardSpCost,cardDefenseFactor,CARD_PLAYSTYLES} from '../src/card-playstyles.js';
import {cardForMonster,encounterCardRate,fieldCardDropRoll} from '../src/field-card-expansion.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {command,createGame,createFieldMvpFixture,stats,tick,random} from '../src/sim.js';

test('all 14 MVP cards each have a distinct visible signature with authentic card IDs preserved',()=>{
 const boss=Object.entries(CARD_PLAYSTYLES).filter(([,x])=>x.mvp);
 assert.equal(boss.length,14);
 const encounters=new Set([...Object.entries(MONSTERS).filter(([,m])=>m.mvp).map(([id])=>id), ...Object.values(FIELD_MVP_ENCOUNTERS).map(e=>e.kind)]);
 for(const id of encounters)assert.ok(CARD_PLAYSTYLES[cardForMonster(id)]?.mvp,id);
 assert.equal(cardForMonster('eddgaBoss'),'eddga');
 assert.notEqual(CARDS.eremes.roId,CARDS.eremesMvp.roId);
 assert.equal(encounterCardRate({isDedicatedBoss:true}),.01);
 assert.equal(new Set(boss.map(([,x])=>x.role)).size,14);
 for(const [id,p] of boss){assert.ok(PLACED_CARDS.includes(id)&&CARDS[id].mvp&&CARDS[id].art&&CARDS[id].roId,id);assert.ok(CARDS[id].description.includes(p.effect));}
});
test('conditional effects cannot be multiplied by repeated copies, do not buff basic attacks, and respect caps',()=>{
 const p=cardBattleEffects(['phreeoni','phreeoni','osirisBoss','orcLordBoss','skeletonWorker','pharaohBoss','detaleBoss','obeaune','goldenThiefBugBoss']);
 const crit={magic:false,enemyHp:20,maxEnemyHp:100,actorHp:40,maxActorHp:100,statuses:{}};
 assert.equal(cardAttackFactor(p,{...crit,skill:false}),1);
 assert.equal(cardAttackFactor(p,{...crit,skill:true}),1.22);
 assert.equal(cardPhysicalEvasionFactor(p,true,false),.4);
 assert.equal(cardPhysicalEvasionFactor(p,true,true),1);
 assert.equal(cardHealFactor(p,false,34,100),1.24);
 assert.equal(cardHealFactor(p,true,34,100),1);
 assert.equal(cardIncomingFactor(p,{remaining:1,kind:'retreat'}),1);
 assert.equal(cardIncomingFactor(p,{remaining:1,kind:'manual-skill'}),.82);
 assert.equal(cardSpCost(p,20),17);
 assert.equal(cardSpCost(p,0),0);
});
function castWith(card,{skillId='fire_bolt',mobs=1,job='mage',kind='poring',status}={}){
 const s=createGame(42),[c]=s.characters, mapId='meadow';
 Object.assign(c,{job,level:35,jobLevel:24,skills:{[skillId]:1},activeSkills:[skillId],activeSkill:skillId,
   attributes:{dex:35,int:20},gear:{weapon:{uid:'test-weapon',itemId:job==='swordsman'?'sword':'rod',refine:2,affixes:[],cards:card?[card]:[]}}});
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';c.home={x:c.x,y:c.y};
 c.tactics={...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
 c.autoBattle={...c.autoBattle,enabled:false};c.autoBuffEnabled=false;
 const targets=s.maps[mapId].monsters.filter(v=>!v.isMiniBoss&&!v.isFieldMvp).slice(0,mobs),m=targets[0];
 s.maps[mapId].monsters=targets;for(const [i,v] of targets.entries())Object.assign(v,{kind,hp:3000,timer:80,x:c.x+1,y:c.y+i*.25,statuses:status?{[status]:{remaining:80}}:{}});
 assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId}),null);
 const initial=c.sp;
 assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId,targetId:m.id}),null);
 const idleMaps=new Set(Object.keys(MAPS).filter(x=>x!==mapId));
 for(let i=0;i<150&&c.cast?.kind==='manual-skill';i++)tick(s,STEP,{idleMaps});
 assert.ok(!c.cast&&m.hp<3000);
 return {used:initial-c.sp,damage:3000-m.hp};
}
test('real manual casts use Pharaoh SP discount and Elder Willow raises mage damage',()=>{
 const base=castWith(null),pharaoh=castWith('pharaohBoss'),willow=castWith('elderWillow');
 assert.ok(pharaoh.used<base.used);
 assert.ok(willow.damage>base.damage);
});

test('new MVP routes favor different loadouts, not stronger basic attacks',()=>{
 const physical={skill:true,magic:false,areaCount:3,element:'neutral',targetElement:'earth',statuses:{}};
 const caster={...physical,magic:true,areaCount:1,element:'water'};
 assert.equal(cardAttackFactor(cardBattleEffects(['baphomet']),physical),1.10);
 assert.equal(cardAttackFactor(cardBattleEffects(['baphomet']),caster),1);
 assert.equal(cardAttackFactor(cardBattleEffects(['drake']),caster),1.15);
 assert.equal(cardAttackFactor(cardBattleEffects(['drake']),{...caster,targetElement:'water'}),1);
 assert.equal(cardAttackFactor(cardBattleEffects(['eremesMvp']),{...physical,statuses:{poison:{remaining:1}}}),1.12);
 assert.equal(cardAttackFactor(cardBattleEffects(['gloomUnderNight']),{...caster,targetElement:'shadow'}),1.13);
 assert.equal(cardDefenseFactor(cardBattleEffects(['thanatos']),true,false),.65);
 assert.equal(cardDefenseFactor(cardBattleEffects(['thanatos']),true,true),1);
 assert.equal(cardIncomingFactor(cardBattleEffects(['eddga']),null,75,100),.88);
});
test('real caster loadouts distinguish Ifrit fire efficiency from Drake water damage',()=>{
 const fb=castWith(null), ifrit=castWith('ifrit'), drakeFire=castWith('drake');
 const cfg={skillId:'cold_bolt',kind:'fabre'};
 const water=castWith(null,cfg),drake=castWith('drake',cfg),ifritWater=castWith('ifrit',cfg);
 assert.ok(ifrit.used<fb.used);
 assert.equal(drakeFire.damage,fb.damage);
 assert.ok(drake.damage>water.damage);
 assert.equal(ifritWater.used,water.used);
});

test('all seven new MVP sources grant exactly one card on a winning eligible roll',()=>{
 const variants=['eddga','drake','ifrit','gloomUnderNight',
   {kind:'baphomet',mapId:'arena'},{kind:'thanatos',mapId:'thanatos-tower'},{kind:'eremesMvp',mapId:'biolabs-3f'}];
 for(const v of variants){
  const enc=typeof v==='string'?FIELD_MVP_ENCOUNTERS[v]:v;
  const s=createGame(53),[c,ally]=s.characters,{mapId,kind}=enc;
  Object.assign(c,{job:'swordsman',level:140,jobLevel:20,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash',attackTimer:100});
  c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
  let ids=[c.id];
  if(typeof v!=='string'){
   Object.assign(ally,{job:'swordsman',level:140,jobLevel:20,hp:stats(c).hp,sp:stats(c).sp});
   ids=[c.id,ally.id];assert.equal(command(s,{type:'party',ids}),null,mapId);
  }
  assert.equal(command(s,{type:'deploy',ids,mapId}),null,mapId);
  const field=s.maps[mapId],m=typeof v==='string'?createFieldMvpFixture(s,v,{at:c}):field.monsters.find(x=>x.kind===kind);
  assert.equal(m.kind,kind);
  Object.assign(m,{x:c.x,y:c.y,hp:1,timer:99});field.monsters=[m];
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null,mapId);
  const id=cardForMonster(kind);
  for(const drop of [false,true]){
   const copy=structuredClone(s);
   for(let seed=0;seed<20000;seed++){
    const state={seed};
    if(random(state)>.6)continue;
    if(typeof v!=='string'){
      random(state); // Legacy dedicated-boss respawn draw.
      if(random(state)<.035)random(state); // Existing equipment path.
    }
    if((fieldCardDropRoll(state.seed,m.id)<.01)!==drop)continue;
    copy.seed=seed;break;
   }
   assert.equal(command(copy,{type:'skill',ids:[c.id]}),null,kind);
   assert.equal(copy.maps[mapId].monsters[0].hp,0,kind);
   assert.equal(copy.inventory.cards[id]||0,Number(drop),kind);
  }
 }
});

test('equally geared physical loadouts distinguish pack damage from spell efficiency',()=>{
 const cfg={skillId:'magnum_break',job:'swordsman',mobs:3,kind:'fabre'};
 const base=castWith(null,cfg), pack=castWith('baphomet',cfg), fire=castWith('ifrit',cfg);
 assert.ok(pack.damage>base.damage);assert.equal(pack.used,base.used);
 assert.equal(fire.damage,base.damage);assert.ok(fire.used<base.used);
});
function healWith(card,health){
 const s=createGame(55),[c,ally]=s.characters,mapId='meadow',skillId='heal';
 Object.assign(c,{job:'priest',level:35,jobLevel:24,skills:{heal:1},activeSkills:[skillId],activeSkill:skillId,
  gear:{weapon:{uid:'heal-rod',itemId:'rod',refine:2,affixes:[],cards:card?[card]:[]}}});
 ally.level=140;ally.attributes={vit:80};
 assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
 assert.equal(command(s,{type:'deploy',ids:[c.id,ally.id],mapId}),null);
 Object.assign(ally,{x:c.x,y:c.y,hp:Math.floor(stats(ally).hp*health)});
 c.sp=stats(c).sp;
 const before=ally.hp;
 assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId}),null);
 assert.equal(command(s,{type:'manual-skill',ids:[c.id],mapId,skillId,allyId:ally.id}),null);
 return ally.hp-before;
}
test('equally geared support chooses Obeaune for routine heals or Detardeurus for critical allies',()=>{
 assert.ok(healWith('obeaune',.45)>healWith('detaleBoss',.45));
 assert.ok(healWith('detaleBoss',.2)>healWith('obeaune',.2));
});
