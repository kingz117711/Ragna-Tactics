import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS,gearKey,GEAR_ITEMS,refineCost} from '../src/data.js';
import {activeCardCombos,command,createGame,stats} from '../src/sim.js';
import {cardSignatureBonuses} from '../src/card-tuning.js';
import {ordinaryCardProfile,normalAttackFactor,normalIncomingFactor} from '../src/ordinary-card-effects.js';
import {cardBattleEffects,cardSpCost} from '../src/card-playstyles.js';
import {rankedCardDescription} from '../src/card-description.js';
import {cardUpgradeQuote,looseCardCount,looseCardStacks,CARD_STAR_MULTIPLIERS} from '../src/card-stars.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {savedProgressKey} from '../src/cloud-save-progress.js';

const upgrade = (s,stars,confirm=true,card='pupa') => command(s,{type:'card-upgrade',card,stars,confirm});
const copy = (itemId='knife',cards=[],cardStars) => ({uid:'g-fixture',itemId,refine:0,affixes:[],cards,...(cardStars?{cardStars}:{})});
const eq = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('only confirmed upgrades spend loose copies, rank by rank without changing the drop stock format', () => {
  const s = createGame(), inv = s.inventory, before = savedProgressKey(s);
  inv.cards.pupa=7;
  inv.cards.mantis=2;
  s.characters[0].gear.weapon=copy('knife',['pupa'],[2]);
  const beforeConfirm = savedProgressKey(s);
  assert.notEqual(before,beforeConfirm);
  assert.match(upgrade(s,0,false),/confirm/);
  assert.equal(savedProgressKey(s),beforeConfirm);
  assert.match(upgrade(s,1),/loose 1★/);
  assert.match(upgrade(s,'0'),/maximum/);
  assert.match(upgrade(s,0,true,'__proto__'),/Choose a card/);
  assert.equal(upgrade(s,0),null);
  assert.deepEqual(looseCardStacks(inv,'pupa'),[{stars:0,count:5},{stars:1,count:1}]);
  assert.equal(upgrade(s,1),null);
  assert.deepEqual(looseCardStacks(inv,'pupa'),[{stars:0,count:3},{stars:2,count:1}]);
  assert.equal(upgrade(s,2),null);
  assert.deepEqual(looseCardStacks(inv,'pupa'),[{stars:3,count:1}]);
  assert.equal(looseCardCount(inv,'mantis'),2);
  assert.equal(upgrade(s,3)?.includes('maximum'),true);
  assert.deepEqual(s.characters[0].gear.weapon.cardStars,[2]);
  assert.deepEqual(cardUpgradeQuote(inv,'mantis',0),{cost:1,available:1,ready:true,next:1});
});

test('old save keeps stock and original sockets; ranked gear and loose stacks survive save/reload and removal', () => {
  const s = createGame(), c = s.characters[0], inv = s.inventory;
  inv.cards.pupa=3;
  c.gear.weapon=copy('knife',['pupa']);
  const old = decodeSave(encodeSave(s),Date.now()).state;
  assert.equal(old.inventory.rankedCards,undefined);
  assert.equal(old.inventory.cards.pupa,3);
  assert.equal(old.characters[0].gear.weapon.cardStars,undefined);
  assert.equal(upgrade(s,0),null);
  const cmd = {type:'gear-card',ids:[c.id],uid:'g-fixture'};
  assert.match(command(s,{...cmd,card:'pupa',cardStars:2}),/loose card/);
  assert.equal(command(s,{...cmd,card:'pupa',cardStars:1}),null);
  assert.deepEqual(c.gear.weapon.cardStars,[0,1]);
  const restored = decodeSave(encodeSave(s),Date.now()).state;
  assert.equal(command(restored,{...cmd,card:null,index:0}),null);
  assert.deepEqual(restored.characters[0].gear.weapon.cardStars,[1]);
  assert.equal(command(restored,{...cmd,card:null,index:0}),null);
  assert.equal(restored.characters[0].gear.weapon.cardStars,undefined);
  assert.deepEqual(looseCardStacks(restored.inventory,'pupa'),[{stars:0,count:2},{stars:1,count:1}]);
});

test('legacy insignia exchange retains socket rank through stored equipment and a save', () => {
  const s = createGame(), c = s.characters[0], ids = [c.id];
  s.inventory.cards.pupa = 2; s.inventory.equipment.iron = 1;
  assert.equal(upgrade(s,0),null);
  assert.equal(command(s,{type:'equip',ids,item:'iron'}),null);
  assert.equal(command(s,{type:'socket',ids,card:'pupa',cardStars:1}),null);
  assert.equal(c.cardStars,1);
  const marker = savedProgressKey(s);
  assert.equal(command(s,{type:'equip',ids,item:'training'}),null);
  const key = gearKey('iron','pupa',0,1);
  assert.equal(s.inventory.socketed[key],undefined);
  assert.equal(s.inventory.rankedSocketed[key],1);
  assert.notEqual(savedProgressKey(s),marker);
  const state=decodeSave(encodeSave(s),Date.now()).state;
  assert.equal(command(state,{type:'equip',ids,item:'iron',card:'pupa',cardStars:1}),null);
  assert.equal(state.characters[0].cardStars,1);
  assert.equal(state.inventory.rankedSocketed,undefined);
  assert.equal(command(state,{type:'socket',ids,card:null}),null);
  assert.equal(looseCardCount(state.inventory,'pupa',1),1);
});

test('refinement failure preserves both ranked sockets without duplicating loose cards', () => {
  const item=copy('knife',['pupa','pupa'],[3,0]);
  item.refine=7;
  const {material,amount,zeny}=refineCost(GEAR_ITEMS.knife,item.refine);
  const failed=[2021,1892].map(seed=>{
    const s=createGame(seed),c=s.characters[0];
    c.gear.weapon=structuredClone(item);
    s.inventory.zeny=zeny;s.inventory.items[material]=amount;s.seed=seed;
    assert.equal(command(s,{type:'refine-gear',ids:[c.id],uid:item.uid}),null);
    return s;
  }).find(s=>s.characters[0].gear.weapon?.refine===6);
  assert.ok(failed,'one fixture must actually fail and drop a refine rank');
  const saved=decodeSave(encodeSave(failed)).state;
  assert.deepEqual(saved.characters[0].gear.weapon,{...item,refine:6});
  assert.deepEqual(looseCardStacks(saved.inventory,'pupa'),[]);
});

test('normal numeric magnitudes scale per copy, unique boss effects use their strongest rank, and hard caps stay put',()=>{
  const c=createGame().characters[0], noCard=stats(c);
  for (const [rank,multiplier] of CARD_STAR_MULTIPLIERS.entries()) {
    const withPupa=stats({...c,card:'pupa',cardStars:rank});
    assert.equal(withPupa.hp-noCard.hp,Math.round(154*multiplier));
    const both=stats({...c,card:'pupa',cardStars:rank,gear:{weapon:copy('knife',['pupa'],[0])}});
    assert.equal(both.hp-noCard.hp,Math.round(154*(multiplier+.85)));
    const ordinary=ordinaryCardProfile({...c,gear:{weapon:copy('bow',['abysmalKnight','abysmalKnight'],[rank,0])}});
    assert.equal(normalAttackFactor(ordinary,{boss:true}),1.35);
    assert.equal(normalAttackFactor(ordinary,{boss:true,magic:true}),1);
    const same=ordinaryCardProfile({...c,gear:{head:copy('hat',Array(4).fill('raydric'),Array(4).fill(rank))}});
    assert.ok(Math.abs(normalIncomingFactor(same,{element:'neutral'})-.45)<1e-10);
    const power=cardBattleEffects(['pharaohBoss','pharaohBoss'],new Map([['pharaohBoss',rank]]));
    assert.equal(cardSpCost(power,100),Math.ceil(100*(1-.3*multiplier)));
    assert.match(rankedCardDescription(CARDS.abysmalKnight,'abysmalKnight',rank),/up to \+35%/);
    assert.match(rankedCardDescription(CARDS.crab,'crab',rank),/against Aster/);
    const set={...c,gear:{weapon:copy('knife',['skeleton','scorpion'],[rank,0])}};
    assert.deepEqual(activeCardCombos(set).map(x=>x.id),['desert-hunt']);
  }
  const strongest=new Map([['mummy',3]]);
  assert.equal(cardSignatureBonuses(['mummy','mummy'],{bestStars:strongest}).hitScore,6.25);
});

test('selling stored gear cannot silently destroy a ranked socket', () => {
  const s=createGame();
  const instance=copy('knife',['pupa'],[2]);
  s.inventory.gearItems.push(instance);
  assert.match(command(s,{type:'gear-sell',uid:instance.uid}),/Confirm the sale/);
  assert.ok(s.inventory.gearItems.includes(instance));
  assert.equal(command(s,{type:'gear-sell',uid:instance.uid,confirmLoss:true}),null);
  assert.equal(s.inventory.gearItems.includes(instance),false);
});
test('malformed ranked save data cannot grant rank or duplicate stock', () => {
  for (const modify of [
    s => { s.inventory.rankedCards={pupa:{4:1}}; },
    s => { s.inventory.rankedCards={pupa:{2:-1}}; },
    s => { s.inventory.rankedCards={notACard:{2:1}}; },
    s => { s.inventory.socketed['iron/pupa/0/3']=1; },
    s => { s.inventory.rankedSocketed={'iron/pupa':1}; },
    s => { s.characters[0].gear.weapon=copy('knife',['pupa'],[3,1]); },
    s => { s.characters[0].cardStars=3; },
  ]) {
    const s=createGame(); modify(s);
    assert.throws(()=>decodeSave(encodeSave(s),Date.now()),/invalid/);
  }
});
