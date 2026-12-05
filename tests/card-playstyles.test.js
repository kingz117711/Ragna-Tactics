import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS,MAPS,MONSTERS,PLACED_CARDS,STEP} from '../src/data.js';
import {cardBattleEffects,cardAttackFactor,cardPhysicalEvasionFactor,mvpGroundFactor,cardSpCost,CARD_PLAYSTYLES} from '../src/card-playstyles.js';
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
test('RO MVP adaptations have meaningful tradeoffs and duplicates do not stack',()=>{
 const p=cardBattleEffects(['drake','drake','phreeoni','phreeoni','pharaohBoss','goldenThiefBugBoss','detaleBoss']);
 assert.equal(cardAttackFactor(p,{magic:false}),1.12);
 assert.equal(cardAttackFactor(p,{magic:true}),1);
 assert.equal(cardPhysicalEvasionFactor(p,false),.25);
 assert.equal(cardPhysicalEvasionFactor(p,true),1);
 assert.equal(mvpGroundFactor(p,true),.6);
 assert.equal(mvpGroundFactor(p,false),1);
 assert.equal(cardSpCost(cardBattleEffects(['pharaohBoss']),20),14);
 assert.equal(cardSpCost(cardBattleEffects(['goldenThiefBugBoss']),20),30);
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

test('Drake raises real physical skill damage without raising magical skill damage',()=>{
 const physical={skillId:'bash',job:'swordsman',kind:'fabre'};
 const base=castWith(null,physical),drake=castWith('drake',physical);
 assert.ok(drake.damage/base.damage>1.09&&drake.damage/base.damage<1.17);
 assert.equal(drake.used,base.used);
 assert.deepEqual(castWith('drake'),castWith(null));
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

test('Osiris restores the complete bars only after a regular revive command',()=>{
 const s=createGame(51),c=s.characters[0];c.card='osirisBoss';
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 Object.assign(c,{hp:0,sp:1,status:'down'});
 assert.equal(command(s,{type:'revive',ids:[c.id]}),null);
 assert.equal(c.hp,stats(c).hp);assert.equal(c.sp,stats(c).sp);
});
test('Eddga trades 25% max HP for more field movement',()=>{
 const s=createGame(4),c=s.characters[0];
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 const a=stats(c);c.card='eddga';const b=stats(c);
 assert.ok(Math.abs(b.hp/a.hp-.75)<.01);assert.ok(b.speed>a.speed);
});
