import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {createGame,populateFieldMvps} from '../src/sim.js';
import {onFloor,clearFloorLine,routeStep} from '../src/dungeon-navigation.js';
import fields from '../src/imported-map-data.json' with {type:'json'};

test('native Orc Village retains the opt-in Orc Lord encounter, away from arrival',()=>{
 const map=MAPS['orc-village'], game=createGame(42);
 assert.equal(FIELD_MVP_ENCOUNTERS.orcLord.mapId,map.id);
 assert.deepEqual(populateFieldMvps(game,map),[]);
 const [boss]=populateFieldMvps(game,map,{enabled:['orcLord']});
 assert.equal(boss.kind,FIELD_MVP_ENCOUNTERS.orcLord.kind);
 assert.equal(boss.mvpParticipants.length,0);
 const pocket=map.zones.at(-1);
 assert.ok(onFloor(map.id,boss));
 assert.ok(Math.hypot(pocket.x-boss.x,pocket.y-boss.y)<fields[map.id].step);
 assert.ok(Math.hypot(map.deploy.x-boss.x,map.deploy.y-boss.y)>50);
 const step=routeStep(map.id,map.deploy,boss);
 assert.notDeepEqual(step,map.deploy);
 assert.ok(clearFloorLine(map.id,map.deploy,step));
});

test('Orc Altar uses a distinct native section instead of duplicating Orc Dungeon',()=>{
 assert.equal(MAPS['orc-dungeon'].importedSource,'orcsdun02');
 assert.equal(MAPS['orc-altar'].importedSource,'orcsdun02');
 assert.ok(fields['orc-altar'].section);
 assert.notDeepEqual(fields['orc-altar'].walk,fields['orc-dungeon'].walk);
 assert.ok(onFloor('orc-altar',MAPS['orc-altar'].deploy));
});
