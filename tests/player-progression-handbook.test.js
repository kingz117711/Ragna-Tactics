import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS,mapLevels} from '../src/data.js';
import {MERCHANT_EQUIP_MAX,progressionLootPool} from '../src/progression-loot.js';
import {fieldTierForMap} from '../src/field-loot-policy.js';
import {playerHelpMarkup} from '../src/player-help.js';

test('progression links point to real fields that drop each tier',()=>{
 const html=playerHelpMarkup({progression:true});
 assert.match(html,/<details data-help-progression open>/);
 assert.match(html,new RegExp('up to Base Lv\\. '+MERCHANT_EQUIP_MAX));
 for(const [tier,id] of [[10,'prontera-culvert'],[30,'byalan-dungeon'],[50,'pyramid-1f'],[80,'clock-belfry'],[100,'juno-field'],[120,'thor-volcano'],[140,'biolabs-arcane'],[150,'biolabs-crucible']]){
  assert.ok(!MAPS[id].boss && fieldTierForMap(id)===tier && progressionLootPool(tier).length);
  assert.ok(html.includes(`Equip at Lv. ${tier}:`));
  assert.ok(html.includes(`data-guide-map="${id}">View ${MAPS[id].name}`));
 }
 assert.ok(html.includes('data-hub-tab="merchant"'));
 assert.doesNotMatch(html,/<form|data-deploy|data-order=|data-gear-buy=/);
});

test('first-run handbook keeps its default first chapter and walkthrough',()=>{
 const html=playerHelpMarkup();
 assert.match(html,/<details open><summary>First expedition/);
 assert.match(html,/<details data-help-progression>/);
 assert.match(html,/data-tour-action="open"/);
});
