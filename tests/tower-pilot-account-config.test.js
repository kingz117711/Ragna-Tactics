import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountApiForHost,isTowerPilotPagesHost} from '../src/account-config.js';
test('only the exact Tower feature-test hostname uses isolated account credentials',()=>{
 assert.equal(accountApiForHost('tower-owner-pilot.ragna-t.pages.dev'),'https://ragna-tactics-tower-pilot.kingz117711.workers.dev');
 assert.equal(isTowerPilotPagesHost('Tower-Owner-Pilot.Ragna-T.Pages.Dev.'),true);
 assert.equal(accountApiForHost('ragna-t.pages.dev'),'https://ragna-tactics-api.kingz117711.workers.dev');
 assert.equal(accountApiForHost('random-preview.ragna-t.pages.dev'),'/api');
 assert.equal(accountApiForHost('tower-owner-pilot.ragna-t.pages.dev.example.test'),'/api');
});
