import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
import {carriedSupply} from '../../src/travel-supplies.js';

for(const width of [1440,390,320])test(`Field HUD preview at ${width}px`,async({page})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width,height:width===1440?900:844});
 const state=createGame(23), [c,other]=state.characters;
 state.inventory.items.blue_potion=12;
 state.inventory.zeny=4000;
 c.tactics.spPotionAt=0;
 c.autoBattle.enabled=false;
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 c.sp=0;
 state.maps.meadow.monsters=[];
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1'){
   await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
     body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 }
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 const nav=page.locator('#field-hud-nav');
 const labels=await nav.locator('button:visible').evaluateAll(nodes=>nodes.map(n=>n.lastChild.textContent));
 expect(labels).toEqual(width===1440?['World','Party','Bag','Camp','Quests','Guild','Supplies','Merchant']:['World','Party','Bag','More','Supplies','Merchant']);
 for(const b of await nav.locator('button:visible').all()){
   const box=await b.boundingBox();
   expect(box.x).toBeGreaterThanOrEqual(0);
   expect(box.x+box.width).toBeLessThanOrEqual(width+1);
 }
 if(width<1000){
   await nav.getByRole('button',{name:'More'}).click();
   await expect(page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Camp'})).toBeVisible();
   await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Guild'}).click();
 }else await nav.getByRole('button',{name:'Guild'}).click();
 await expect(page.locator('#modal-title')).toHaveText('Guild');
 await expect(page.getByText('Sign in to manage a player guild.')).toBeVisible();
 await page.locator('#modal-close').click();
 await expect(page.locator('#modal')).not.toBeVisible();
 await nav.getByRole('button',{name:'World'}).click();
 const worldTabs=page.getByRole('navigation',{name:'World sections'});
 await expect(worldTabs.getByRole('button',{name:'Overview'})).toHaveAttribute('aria-current','page');
 await expect(worldTabs.getByRole('button',{name:'Atlas'})).toBeVisible();
 await expect(worldTabs.getByRole('button',{name:'Pets'})).toHaveCount(0);
 await page.locator('#modal-close').click();
 await expect(page.locator('#modal')).not.toBeVisible();
 await page.locator(`#roster [data-character="${other.id}"]`).click();
 const badge=page.getByRole('button',{name:`Low SP on ${c.name}: open potion restock`});
 await expect(badge).toBeVisible();
 if(process.env.RT_HUD_SHOTS)await page.screenshot({animations:'disabled',path:`${process.env.RT_HUD_SHOTS}/hud-${width}.png`});
 await badge.click();
 const quote=page.locator('#potion-restock-form');
 await expect(page.locator('#modal-eyebrow')).toContainText(c.name);
 // The low-SP shortcut opens the combined basket. Keep HP unchanged in this
 // SP-only test; the combined HP+SP purchase has a separate field journey.
 await quote.getByRole('group',{name:'HP potion'}).getByRole('combobox').selectOption('');
 await quote.getByRole('group',{name:'SP potion'}).getByRole('spinbutton').fill('20');
 await expect(quote).toContainText('Pack 12 from shared stock · Buy 8 for 800 Zeny');
 await expect(quote.getByRole('button',{name:'Return & restock'})).toBeEnabled();
 if(process.env.RT_HUD_SHOTS)await page.screenshot({animations:'disabled',path:`${process.env.RT_HUD_SHOTS}/quote-${width}.png`});
 await quote.getByRole('button',{name:'Return & restock'}).click();
 await expect(quote).toContainText('Restocked.');
 await quote.getByRole('button',{name:'Resume this hunt'}).click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
 await expect.poll(async()=>{
   const s=await saved();
   return [s.characters[0].mapId,s.characters[1].mapId,s.characters[0].supplies.blue_potion,s.inventory.zeny];
 }).toEqual(['meadow',null,20,3200]);
});

test('review link has disposable progress without changing the normal HUD',async({page})=>{
 test.setTimeout(60000);
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.route('https://**',r=>r.abort());
 await page.goto('/?hud-preview=1&hud-demo=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.getByRole('button',{name:/Low SP on/})).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.locator('#field-hud-nav [data-hub-tab="world"]').click();
 await page.getByRole('navigation',{name:'World sections'}).getByRole('button',{name:'Field Guide'}).click();
 await expect(page.locator('#modal')).toBeVisible();
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#world-button')).toBeVisible();
 await expect(page.locator('#field-hud-nav')).toBeHidden();
});

test('the production hostname defaults to the reviewed toolbar without entering preview',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'webdriver',{get:()=>false}));
 await page.route('https://**',route=>route.abort());
 // Keep every request local. Supply the canonical hostname just to the layout decision.
 await page.route('**/src/app.js',route=>{
   const original=readFileSync(new URL('../../src/app.js',import.meta.url),'utf8');
   const body=original.replace('isProductionPagesHost(location.hostname)',"isProductionPagesHost('ragna-t.pages.dev')");
   expect(body).not.toBe(original);
   return route.fulfill({contentType:'text/javascript',body});
 });
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-hud-preview','true');
 await expect(page.locator('#login-screen')).toBeVisible();
 await expect(page.locator('#field-hud-nav .hud-shop-cluster button')).toHaveText(['Supplies','Merchant']);
 await page.goto('/?hud-preview=0');
 await expect(page.locator('#login-screen')).toBeVisible();
 await expect(page.locator('html')).not.toHaveAttribute('data-hud-preview','true');
});

test('promoted Job panel shows legal next choices and keeps the Novice layout',async({page})=>{
 const state=createGame(23),[promoted,novice]=state.characters;
 promoted.job='assassin';promoted.level=90;promoted.jobLevel=40;
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};Sprites.prototype.monster=function(){return null;};Sprites.prototype.portrait=function(){return '';};Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(`[data-open-sheet="${promoted.id}"]`).click();
 await page.getByRole('button',{name:'Job',exact:true}).click();
 const tree=page.locator('.job-tree');
 await expect(tree).toContainText('Assassin Cross');
 await expect(tree).not.toContainText(/Rogue|Stalker|Shadow Chaser|Guillotine Cross/);
 await page.keyboard.press('Escape');
 await page.locator(`[data-open-sheet="${novice.id}"]`).click();
 await page.getByRole('button',{name:'Job',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Classic First Callings'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Special & Expanded Callings'})).toBeVisible();
});

test('login reports real progress from the farming worker before entering the game',async({page})=>{
 const state=createGame(305),[c]=state.characters;
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.addInitScript(raw=>{
   localStorage.setItem('ragna-tactics:save:v1',raw);
   window.replayPercents=[];
   new MutationObserver(()=>{
     const text=document.querySelector('#loading-text')?.textContent??'';
     const percent=Number(text.match(/(\d+)% replayed/)?.[1]);
     if(percent&&window.replayPercents.at(-1)!==percent)window.replayPercents.push(percent);
   }).observe(document,{subtree:true,childList:true,characterData:true});
 },encodeSave(state,Date.now()-120_000));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 const progress=await page.evaluate(()=>window.replayPercents);
 expect(progress.length).toBeGreaterThan(1);
 expect(progress.every((p,i)=>p>0&&p<100&&(!i||p>progress[i-1]))).toBe(true);
});

test('field supplies return once and restock HP and SP together',async({page})=>{
 const state=createGame(23),[c]=state.characters;
 state.inventory.items.blue_potion=12;
 state.inventory.items.red_potion=5;
 state.inventory.zeny=4000;
 c.tactics.spPotionAt=0;c.tactics.potionAt=0;c.autoBattle.enabled=false;
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 c.sp=0;state.maps.meadow.monsters=[];
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.getByRole('button',{name:/Low SP on/}).click();
 await page.locator('[name=target0]').fill('20');
 await page.locator('[name=target1]').fill('20');
 await expect(page.locator('[data-restock-summary]')).toContainText('Total: 900 Zeny');
 await page.getByRole('button',{name:'Return & restock',exact:true}).click();
 await expect(page.getByText('Restocked.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Resume this hunt'}).click();
 await expect.poll(async()=>{
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
   const c=saved.characters[0];
   return [c.mapId,carriedSupply(c,'red_potion'),carriedSupply(c,'blue_potion'),saved.inventory.zeny];
 }).toEqual(['meadow',20,20,3100]);
});

test('narrow Skills panel fits full names and the field HUD removes expired buffs',async({page})=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));

 const state=createGame(23),[c]=state.characters;
 Object.assign(c,{job:'sniper',level:90,jobLevel:50,skills:{improve_concentration:10},autoBuffs:['improve_concentration'],autoBuffEnabled:false});
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 c.supplyBuffs={move:{item:'windstep',remaining:5}};
 c.buffTimer=5;c.buffAtk=.15;
 c.autoBattle.enabled=false;state.maps.meadow.monsters=[];
 await page.setViewportSize({width:390,height:844});
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 const buff=page.locator(`#field-buffs-${c.id} [title*="Movement Speed Potion"]`);
 await expect(buff).toBeVisible();
 const restoredBuff=page.locator(`#field-buffs-${c.id} [title*="Attack boost"]`);
 await expect(restoredBuff).toBeVisible();
 await expect(buff).toHaveAttribute('title',/\ds left/);
 await page.locator(`[data-open-sheet="${c.id}"]`).click();
 await page.getByRole('button',{name:'Skills',exact:true}).click();
 const card=page.locator('[data-buff-skill="improve_concentration"] .combo-slot-info strong');
 await expect(card).toContainText('Improve Concentration');
 const layout=await card.evaluate(el=>({whiteSpace:getComputedStyle(el).whiteSpace,fit:el.scrollWidth<=el.clientWidth+1}));
 expect(layout).toEqual({whiteSpace:'normal',fit:true});
 await expect(page.getByText(/Learned passives stay active/)).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(buff).toHaveCount(0,{timeout:12000});
 await expect(restoredBuff).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('stat reset shows the exact refund and changes nothing until confirmed',async({page})=>{
 const state=createGame(23),[c]=state.characters;
 c.level=60;c.attributes={str:11,vit:14};
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(`[data-open-sheet="${c.id}"]`).click();
 await page.getByRole('button',{name:'Stats',exact:true}).click();
 await page.getByRole('button',{name:'Reset trained stats'}).click();
 const review=page.getByRole('region',{name:'Stat reset preview'});
 await expect(review).toContainText('status points back');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].attributes);
 expect(await saved()).toEqual({str:11,vit:14});
 await page.getByRole('button',{name:'Confirm stat reset'}).click();
 await expect.poll(saved).toEqual({});
});

test('first-job skill reset keeps Novice ranks and only writes after confirmation',async({page})=>{
 const state=createGame(23),[c]=state.characters;
 Object.assign(c,{job:'archer',level:90,jobLevel:50,buildId:null,skillPointCarry:4,
   skills:{basic_skill:4,improve_concentration:4},autoBuffs:['improve_concentration']});
 await page.route('https://**',r=>r.abort());
 if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(`[data-open-sheet="${c.id}"]`).click();
 await page.getByRole('button',{name:'Skills',exact:true}).click();
 await page.getByRole('button',{name:'Reset skills',exact:true}).click();
 const reset=page.getByRole('region',{name:'Confirm full skill reset'});
 await expect(reset).toContainText('50 skill points');
 await expect(reset).toContainText('Basic Novice training stays');
 const stored=()=>page.evaluate(()=>{
   const c=JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0];
   return {skills:c.skills,carry:c.skillPointCarry,buffs:c.autoBuffs};
 });
 expect(await stored()).toEqual({skills:{basic_skill:4,improve_concentration:4},carry:4,buffs:['improve_concentration']});
 await reset.getByRole('button',{name:'Reset skills',exact:true}).click();
 await expect.poll(stored).toEqual({skills:{basic_skill:4},carry:4,buffs:[]});
});

for(const width of [1440,390])test(`Stand Still preserves the no-chase setting at ${width}px`,async({page})=>{
  const state=createGame(47),[c]=state.characters;
  expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  state.maps.meadow.monsters=[];
  await page.setViewportSize({width,height:900});
  await page.route('https://**',r=>r.abort());
  if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
    body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:{},skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
`}));
  await page.addInitScript(raw=>{if(!sessionStorage.getItem('standing-seeded')){
    localStorage.setItem('ragna-tactics:save:v1',raw);sessionStorage.setItem('standing-seeded','1');
  }},encodeSave(state,Date.now()));
  await page.goto('/?skip-login=1&hud-preview=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.locator(`#roster [data-character="${c.id}"]`).click();
  await page.locator('#auto-battle').click();
  const toggle=page.getByRole('button',{name:'Stand still'});
  await expect(toggle).toHaveAccessibleDescription('Attack or cast in range without chasing');
  await toggle.click();
  await page.getByRole('button',{name:'Apply',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].autoBattle.standing)).toBe(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.locator(`#roster [data-character="${c.id}"]`).click();
  await page.locator('#auto-battle').click();
  await expect(toggle).toHaveAttribute('aria-pressed','true');
});

for (const both of [false,true]) test(`downed adventurer stops waiting on ${both?'combined':'single'} restock without a charge`,async({page})=>{
  const state=createGame(23),[c]=state.characters;
  state.inventory.items.blue_potion=12;
  state.inventory.zeny=4000;
  c.tactics.spPotionAt=0;c.tactics.potionAt=0;c.autoBattle.enabled=false;
  expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  c.sp=0;state.maps.meadow.monsters=[];
  await page.route('https://**',r=>r.abort());
  if(process.env.RT_HUD_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
    body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
  // Make the field loss deterministic immediately after the real retreat command,
  // then let the app perform its actual UI cancellation and save.
  await page.route('**/src/app.js',r=>{
    const source=readFileSync(new URL('../../src/app.js',import.meta.url),'utf8').replace('command, tick, stats,','command, tick as gameTick, stats,');
    return r.fulfill({contentType:'text/javascript',body:source+`
function tick(s,...args){
  const withdrawing=s.characters.find(c=>c.cast?.kind==='retreat');
  if(withdrawing){withdrawing.hp=0;withdrawing.status='down';withdrawing.cast=null;}
  return gameTick(s,...args);
}`});
  });
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
  await page.goto('/?skip-login=1&hud-preview=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.getByRole('button',{name:/Low SP on/}).click();
  if(both)await page.locator('[name=target0]').fill('20');
  else await page.locator('[name=potion0]').selectOption('');
  await page.locator('[name=target1]').fill('20');
  await page.getByRole('button',{name:'Return & restock',exact:true}).click();
  const dialog=page.getByRole('dialog').filter({hasText:'Restock cancelled. No Zeny spent.'});
  await expect(dialog.getByRole('alert')).toHaveText('Restock cancelled. No Zeny spent.');
  await expect(dialog.getByRole('button',{name:'Returning to camp…'})).toHaveCount(0);
  const close=dialog.getByRole('button',{name:'Close',exact:true});
  await expect(close).toBeFocused();
  await close.click();
  await expect(dialog).toBeHidden();
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  await expect.poll(async()=>await page.evaluate(()=>{
    const save=JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state;
    return [save.characters[0].hp,save.inventory.zeny,save.inventory.items.blue_potion];
  }),{timeout:10000}).toEqual([0,4000,12]);
});

for(const width of [1440,390])test('low SP only prompts a return when the adventurer has no SP potions at '+width,async({page})=>{
 test.setTimeout(50000);
 await page.setViewportSize({width,height:850});
 const state=createGame(25),[c]=state.characters;
 state.inventory.items.blue_potion=500;
 c.tactics.spPotionAt=0;
 c.autoBattle.enabled=false;
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 c.sp=0;c.supplies={blue_potion:50};
 state.maps.meadow.monsters=[];
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 const badge=page.locator('[data-roster-restock="c1"]');
 await expect(badge).toBeHidden();
 const supply=async stock=>await page.evaluate(stock=>{
   const unit=window.__ragnaDebug.renderer.previousFrame.state.characters[0];
   unit.sp=0;
   (unit.supplies??={}).blue_potion=stock;
 },stock);
 await supply(0);
 await expect(badge).toBeVisible();
 await expect(badge).toHaveText('Low SP');
 await expect(badge).toHaveAttribute('title',/No SP potions carried/);
 const row=page.locator('[data-roster-row="c1"]');
 const paddedWidth=(await row.boundingBox()).width;
 expect((await badge.boundingBox()).width).toBeLessThan(paddedWidth);
 await supply(1);
 await expect(badge).toBeHidden();
});
