import test from 'node:test';
import assert from 'node:assert/strict';
import {activeFieldBuffs,command,createGame,stats,tick} from '../src/sim.js';
import {setSupportTimed} from '../src/support-ro-skills.js';
import {comboPlanner} from '../src/skills-ui.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
test('the field HUD reports only buffs that have a real remaining lifetime',()=>{
 const s=createGame(401), [c]=s.characters;
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 c.rangerUnlimit=.09;
 c.supplyBuffs={move:{item:'windstep',remaining:.5}};
 setSupportTimed(c,'blessing',{remaining:.15});
 setSupportTimed(c,'angelus',{remaining:0});
 c.autoBuffs=['blessing','angelus'];
 assert.deepEqual(activeFieldBuffs(c,s.time).map(x=>x.id).sort(),['blessing','unlimit','windstep']);
 c.rangerUnlimit=0;
 tick(s,.2);
 assert.deepEqual(activeFieldBuffs(c,s.time).map(x=>x.id),['windstep']);
 c.hp=0;
 assert.deepEqual(activeFieldBuffs(c,s.time),[]);
});
test('slot panels retain full names, distinguish passives and keep both toggles',()=>{
 const [c]=createGame().characters;
 Object.assign(c,{job:'sniper',jobLevel:50,skills:{improve_concentration:10},autoBuffs:['improve_concentration'],hp:stats(c).hp});
 const markup=comboPlanner(c);
 assert.match(markup,/rotation-workbench/);
 assert.match(markup,/Improve Concentration/);
 assert.match(markup,/Learned passives stay active without a slot/);
 assert.match(markup,/data-tactics-key="autoSkill"/);
 assert.match(markup,/data-buff-toggle/);
});

test('a surviving attack bonus without a saved source stays visible only until expiry',()=>{
 const initial=createGame(403), [c]=initial.characters;
 assert.equal(command(initial,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 c.buffTimer=.3;c.buffAtk=.15;
 const {state}=decodeSave(encodeSave(initial));
 const hero=state.characters[0];
 assert.deepEqual(activeFieldBuffs(hero,state.time),[{id:'attack-boost',kind:'generic',remaining:.3}]);
 tick(state,.4);
 assert.deepEqual(activeFieldBuffs(hero,state.time),[]);
});
