import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startSoloFight,stepSoloFight} from '../cloudflare/solo-mvp/fight.js';
import {soloRoster} from '../cloudflare/solo-mvp/roster.js';
import {encodeSave} from '../src/persistence.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
test('dedicated replay preserves legacy retinue ID when it matches the generated boss',()=>{
 const kind='baphomet',roster=soloRoster(JSON.parse(encodeSave(soloTestPartySave(kind))),kind,'c1');
 const base=startSoloFight(roster,41);
 assert.ok(roster.retinue.length>0);
 roster.retinue[0].id=base.bossId;
 const replay=startSoloFight(roster,41);
 const ids=replay.s.maps[replay.mapId].monsters.map(m=>m.id);
 assert.notEqual(replay.bossId,base.bossId);
 assert.equal(ids[1],base.bossId);
 assert.equal(new Set(ids).size,ids.length);
 assert.equal(stepSoloFight(replay,1).done,false);
});
