import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('Promotion gives a skill spending hint without spending anything at '+width,async({page})=>{
 await page.setViewportSize({width,height:860});
 const state=createGame(63),c=state.characters[0];
 c.jobLevel=10;
 await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(state)});
 await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
  body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden();
 await page.locator('#job-notice').click();
 await expect(page.locator('#modal')).toContainText('Spend your 9 remaining skill points in Skills before advancing.');
 await expect(page.locator('#job-form button[type=submit]')).toBeEnabled();
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].skills,SAVE_KEY);
 expect(saved.basic_skill??0).toBe(0);
});
