import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CARDS,MAPS,MONSTERS,PLACED_CARDS,STEP} from '../src/data.js';
import {cardBattleEffects,cardPhysicalEvasionFactor,mvpGroundFactor,cardSpCost,CARD_PLAYSTYLES} from '../src/card-playstyles.js';
import {cardForMonster,encounterCardRate,fieldCardDropRoll} from '../src/field-card-expansion.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {encodeSave, decodeSave} from '../src/persistence.js';
import {advance,command,createGame,createFieldMvpFixture,stats,tick,random} from '../src/sim.js';

test('the eight existing MVP cards have distinct signatures and future rewards remain unavailable',()=>{
 const boss=Object.entries(CARD_PLAYSTYLES).filter(([,x])=>x.mvp);
 assert.equal(boss.length,8);
 const encounters=new Set([...Object.entries(MONSTERS).filter(([,m])=>m.mvp).map(([id])=>id), ...Object.values(FIELD_MVP_ENCOUNTERS).map(e=>e.kind)]);
 for(const id of encounters){
   const card=cardForMonster(id);
   if(Object.hasOwn(CARDS,card))assert.ok(CARD_PLAYSTYLES[card]?.mvp,id);
 }
 assert.equal(cardForMonster('eddgaBoss'),'eddga');
 for(const id of ['baphomet','drake','eremesMvp','gloomUnderNight','ifrit','thanatos']){
   assert.equal(Object.hasOwn(CARDS,id),false,id);
   assert.equal(Object.hasOwn(CARD_PLAYSTYLES,id),false,id);
   assert.equal(PLACED_CARDS.includes(id),false,id);
 }
 assert.equal(CARDS.eremes.roId,4360);
 assert.equal(encounterCardRate({isDedicatedBoss:true}),.01);
 assert.equal(new Set(boss.map(([,x])=>x.role)).size,8);
 for(const [id,p] of boss){assert.ok(PLACED_CARDS.includes(id)&&CARDS[id].mvp&&CARDS[id].art&&CARDS[id].roId,id);assert.ok(CARDS[id].description.includes(p.effect));}
});
test('RO MVP adaptations have meaningful tradeoffs and duplicates do not stack',()=>{
 const p=cardBattleEffects(['phreeoni','phreeoni','pharaohBoss','goldenThiefBugBoss','detaleBoss']);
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

test('existing card IDs and native item IDs match the released registry exactly',()=>{
 const ids=Object.entries(CARDS).sort(([a],[b])=>a.localeCompare(b,'en')).map(([id,card])=>[id,card.roId]);
 // The original released registry is immutable. Later staged additions are
 // checked separately, rather than changing its historical digest.
 assert.deepEqual(ids.filter(([id])=>['ferus','uzhas'].includes(id)),[['ferus',4380],['uzhas',27159]]);
 const registry=createHash('sha256').update(JSON.stringify(ids.filter(([id])=>!['ferus','uzhas'].includes(id)))).digest('hex');
 assert.equal(registry,'6c9057fbfdb8a4cdf4481436bea7ec3ef780e055304f3b00b8fa6dae74f5707c');
 const s=createGame(7);
 s.inventory.cards=Object.fromEntries(ids.map(([id],i)=>[id,i+1]));
 assert.deepEqual(decodeSave(encodeSave(s,500),500).state.inventory.cards,s.inventory.cards);
});

test('Eddga field encounter grants exactly one already-known card on a winning roll',()=>{
 const {mapId,kind}=FIELD_MVP_ENCOUNTERS.eddga;
 const s=createGame(53),[c]=s.characters;
 Object.assign(c,{job:'swordsman',level:140,jobLevel:20,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash',attackTimer:100});
 c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
 const ids=[c.id];
 assert.equal(command(s,{type:'deploy',ids,mapId}),null,mapId);
 const m=createFieldMvpFixture(s,'eddga',{at:c});
 assert.equal(m.kind,kind);
 Object.assign(m,{x:c.x,y:c.y,hp:1,timer:99});s.maps[mapId].monsters=[m];
 assert.equal(command(s,{type:'focus',ids,targetId:m.id}),null,mapId);
 for(const drop of [false,true]){
  const copy=structuredClone(s);
  for(let seed=0;seed<20000;seed++){
   const state={seed};
   if(random(state)>.6)continue;
   if((fieldCardDropRoll(state.seed,m.id)<.01)!==drop)continue;
   copy.seed=seed;break;
  }
  assert.equal(command(copy,{type:'skill',ids}),null,kind);
  assert.equal(copy.maps[mapId].monsters[0].hp,0,kind);
  assert.equal(copy.inventory.cards.eddga||0,Number(drop),kind);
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

test('a triggered Dark Lord counter retains its remaining cooldown through save and background advancement',()=>{
 const s=createGame(42), c=s.characters[0], id='meadow';
 Object.assign(c,{job:'swordsman',level:60,equipment:'desert_emblem',card:'darkLord'});
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',home:{x:c.x,y:c.y},attackTimer:100,autoBuffEnabled:false});
 c.autoBattle.enabled=false;
 const m=s.maps[id].monsters.find(v=>v.kind==='poring'&&!v.isElite);
 assert.ok(m);
 s.maps[id].monsters=[m];
 Object.assign(m,{x:c.x,y:c.y,home:{x:c.x,y:c.y},targetId:c.id,hp:800});
 const idleMaps=new Set(Object.keys(MAPS).filter(map=>map!==id));
 const initialRoll={seed:0};
 do{initialRoll.seed++;const trial={seed:initialRoll.seed};
   if(random(trial)<.5&&random(trial)<.1)break;
 }while(initialRoll.seed<500);
 assert.ok(initialRoll.seed<500);
 function tryCounter(game){
  const [enemy]=game.maps[id].monsters;
  const unit=game.characters[0];
  Object.assign(enemy,{timer:0,attackFlash:0,targetId:unit.id});
  game.seed=initialRoll.seed;
  game.effects=[];
  tick(game,STEP,{idleMaps});
  return game.effects.some(e=>e.castName?.label==='Meteor Storm');
 }
 assert.equal(tryCounter(s),true);
 const reloaded=decodeSave(encodeSave(s,1),1).state;
 assert.equal(reloaded.characters[0].skillTimers['@card/proc'],8);
 assert.equal(tryCounter(reloaded),false);
 reloaded.maps[id].monsters[0].timer=30;
 reloaded.maps[id].monsters[0].attackFlash=0;
 const background=structuredClone(reloaded);
 advance(background,3,{effects:false,activeTabCatchup:true});
 assert.ok(background.characters[0].skillTimers['@card/proc']>4);
 assert.equal(tryCounter(background),false);
 background.maps[id].monsters[0].timer=30;
 advance(background,6,{effects:false,activeTabCatchup:true});
 assert.equal(background.characters[0].skillTimers['@card/proc'],undefined);
 assert.equal(tryCounter(background),true);
});

test('Orc Lord reflects melee monster damage without relying on an unset runtime range',()=>{
 const s=createGame(45), c=s.characters[0], id='meadow';
 Object.assign(c,{job:'swordsman',level:12,equipment:'frontier_emblem',card:'orcLordBoss'});
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',home:{x:c.x,y:c.y},attackTimer:100,autoBuffEnabled:false});
 c.autoBattle.enabled=false;
 const m=s.maps[id].monsters.find(v=>v.kind==='poring'&&!v.isElite), hp=c.hp;
 assert.ok(m && m.range===undefined);
 s.maps[id].monsters=[m];
 Object.assign(m,{x:c.x,y:c.y,home:{x:c.x,y:c.y},targetId:c.id,kind:'abysmalKnight',isElite:true,hp:800,timer:0,attackFlash:0});
 s.seed=1;
 tick(s,STEP,{idleMaps:new Set(Object.keys(MAPS).filter(map=>map!==id))});
 const hit=hp-c.hp;
 assert.ok(hit>=5,`incoming damage: ${hit}`);
 assert.equal(800-m.hp,Math.floor(hit*.2*.85));
});
