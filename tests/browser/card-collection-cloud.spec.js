import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
import {randomBytes} from 'node:crypto';
import {createGame,command} from '../../src/sim.js';
import {encodeSave,saveKeysFor} from '../../src/persistence.js';
import {protectedCardSaveKeys,writerSaveKey} from '../../src/card-save-namespace.js';

const redesign=process.env.RT_CARD_REDESIGN==='1';
const username='CardFixture', profile=username.toLowerCase(), keys=saveKeysFor(profile,1), protectedKeys=protectedCardSaveKeys(keys);
const versionRoute='/api/save-protocol/v1/slots/1';
const synthetic=()=> {
 const s=createGame(9466);
 // Cloud card UI needs idle camp state; combat/drop and full maps are covered in Node.
 for(const map of Object.values(s.maps))map.monsters.length=0;
 s.characters[0].name='Collection Fixture';
 s.inventory.cards={poring:12,fabre:2,lunatic:3};
 command(s,{type:'party',ids:s.characters.map(c=>c.id)});
 return s;
};
async function install(page,{ranked=false,supported=true}={}){
 const token=randomBytes(32).toString('hex'), state=synthetic();
 if(ranked)state.inventory.rankedCards={poring:{1:1}};
 const timestamp=Date.now(), raw=encodeSave(state,timestamp-1000);
 let remote=JSON.parse(raw), checkpoint=4400, conflict=false, paused=false, listed=true, held=null, interruptReadback=false, interruptCheckpoint=null;
 const writes=[], requests=[];
 const mount=tab=>tab.route('**/api/**', async route=>{
   const req=route.request(), u=new URL(req.url()), path=u.pathname, method=req.method();
   const json=(data,status=200)=>route.fulfill({status,json:data});
   requests.push([method,path]);
   if(path==='/api/auth/login')return json({username,token});
   if(path==='/api/auth/me')return json({username,singlePlayer:true,saveCheckpointProtocol:1,...(supported&&!paused?{cardSaveProtocol:1,cardSaveRouteProtocol:1}:{})});
   if(path==='/api/saves')return json({saves:listed?{1:{savedAt:remote.savedAt}}:{}});
   if(path===versionRoute||path==='/api/saves/1'){
     if((paused||!supported)&&path===versionRoute)return json({error:'Unknown route'},404);
     if((remote.state.inventory.rankedCards||remote.state.inventory.cardAlbum)&&path!==versionRoute)return json({error:'Protected checkpoint'},428);
     if(method==='GET'){
       if(interruptCheckpoint===checkpoint){interruptCheckpoint=null;return route.abort('failed');}
       return json({envelope:remote,checkpoint});
     }
     if(method==='PUT'){
       const body=req.postDataJSON();
       writes.push([path,body]);
       if(held)await held;
       if(conflict||body.expectedCheckpoint!==checkpoint)return json({error:'Newer checkpoint'},409);
       if(path===versionRoute&&body.cardSaveProtocol!==1)return json({error:'Missing protocol'},428);
       remote=body.envelope;
       ++checkpoint;
       if(interruptReadback){interruptReadback=false;interruptCheckpoint=checkpoint;}
       return json({ok:true,savedAt:remote.savedAt,checkpoint});
     }
   }
   return json({error:'Synthetic app only'},404);
 });
 await mount(page);
 return {mount,state,raw,writes,requests,remote:()=>remote,fail:()=>{conflict=true;}, pause:()=>{paused=true;}, interrupt:()=>{interruptReadback=true;}, omitListing:()=>{listed=false;}, hold:()=>{let release;held=new Promise(resolve=>{release=resolve;});return ()=>{held=null;release();};}};
}
async function enter(page){
 page.on("pageerror",e=>console.error("PAGE ERROR",e.message));
 if(process.env.RT_REDESIGN_ART_STUB==='1')await page.route('**/src/sprites.js',route=>route.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};Sprites.prototype.monsterPortrait=function(){return '';};
`}));
 await page.goto('/?login=1'+(redesign?'&hud-preview=1':''));
 if(await page.locator('#login-screen').isVisible()){
   await page.locator('input[name="username"]').fill(username);
   await page.locator('input[name="password"]').fill(randomBytes(12).toString('hex'));
   await page.locator('.login-submit').click();
 }
 await expect(page.locator('#login-screen')).toBeHidden();
 await expect(page.locator('#loading')).toBeHidden({timeout:16000});
 await expect(page.locator('.character-card')).toHaveCount(2);
}
async function ownedCards(page){
 if(redesign){
   await page.locator('#field-hud-nav [data-hub-tab="bag"]').click();
   await page.locator('.hud-local-tabs [data-hub-tab="cards"]').click();
 }else{
   await page.locator('#bag-button').click();
   await page.locator('[data-bag-station="cards"]').click();
 }
}
async function album(page){
 if(redesign){
   await ownedCards(page);
   await page.getByRole('button',{name:'Album & Decks',exact:true}).click();
 }else{
   await page.getByRole('button',{name:'Codex',exact:true}).click();
   await page.getByRole('button',{name:'Card Album',exact:true}).click();
 }
}
const currentBytes=(page,key)=>page.evaluate(k=>localStorage.getItem(k),key);
test('desktop upgrade is read back from cloud under the unchanged legacy writer lock', async({page})=>{
 const f=await install(page);
 await enter(page);
 await ownedCards(page);
 const tile=page.locator('.ro-card-tile').filter({hasText:'Poring Card'});
 await tile.locator('summary').first().click();
 await tile.getByRole('button',{name:'Confirm 1★',exact:true}).click();
 await expect(tile).toContainText('1★ · ×1');
 expect(f.remote().state.inventory.rankedCards.poring[1]).toBe(1);
 expect(f.remote().state.inventory.cards.poring).toBe(10);
 expect(f.writes.every(([path,body])=>path===versionRoute&&body.cardSaveProtocol===1)).toBe(true);
 expect(await currentBytes(page,protectedKeys.saveKey)).toContain('"rankedCards"');

 // Requesting the identical legacy lock is denied even through the same
 // origin; the exact old reader/writer replay is tested separately.
 const legacyCouldWrite=await page.evaluate(key=>navigator.locks.request('ragna-tactics:guild-writer:'+key,{ifAvailable:true},l=>Boolean(l)),writerSaveKey(keys));
 expect(legacyCouldWrite).toBe(false);

});

test('phone Codex deposit and deck use separate copies and a protected cloud conflict does not consume a card', async({page})=>{
 await page.setViewportSize({width:390,height:845});
 const f=await install(page);
 await enter(page);
 await album(page);
 const poring=page.locator('[data-album-line]').filter({hasText:'Poring Card'});
 await poring.getByRole('button',{name:'Deposit'}).click();
 await expect(poring.getByRole('button',{name:'Withdraw'})).toBeVisible();
 expect(f.remote().state.inventory.cardAlbum.deposits.poring).toBe(0);
 expect(f.remote().state.inventory.cards.poring).toBe(11);
 await page.getByRole('button',{name:'Decks',exact:true}).click();
 const meadow=page.locator('.codex-section').filter({has:page.getByRole('heading',{name:/Meadow Swiftness/})});
 const deckPoring=meadow.locator('[data-album-line]').filter({hasText:'Poring Card'});
 await deckPoring.getByRole('button',{name:'Insert'}).click();
 await expect(deckPoring.getByRole('button',{name:'Withdraw'})).toBeVisible();
 expect(f.remote().state.inventory.cards.poring).toBe(10);
 expect(f.remote().state.inventory.cardAlbum.decks['meadow-swiftness'].poring).toBe(0);
 expect(await page.locator('#modal-body').evaluate(n=>n.scrollWidth<=n.clientWidth+2)).toBe(true);
 f.fail();
 await meadow.locator('[data-album-line]').filter({hasText:'Fabre Card'}).getByRole('button',{name:'Insert'}).click();
 await expect(page.locator('#modal-error')).toContainText('could not be confirmed');
 expect(f.remote().state.inventory.cards.fabre).toBe(2);
 expect(JSON.parse(await currentBytes(page,protectedKeys.saveKey)).state.inventory.cards.fabre).toBe(2);
 expect(f.writes.every(([path])=>path===versionRoute)).toBe(true);
});

test('protected fallback cannot switch to the legacy browser cache or PUT when profile capability is absent', async({page})=>{
 const f=await install(page,{ranked:true,supported:false});
 const state=synthetic(); state.characters[0].name='Old Legacy Fallback';
 const legacyRaw=encodeSave(state,Date.now()+10000);
 await page.addInitScript(({legacy,protectedKeys,legacyRaw,newRaw})=>{
   localStorage.setItem(legacy.saveKey,legacyRaw);
   localStorage.setItem(legacy.backupKey,legacyRaw);
   localStorage.setItem(protectedKeys.saveKey,newRaw);
 },{legacy:keys,protectedKeys,legacyRaw,newRaw:f.raw});
 await enter(page);
 await expect(page.locator('.character-card').filter({hasText:'Collection Fixture'})).toHaveCount(1);
 await expect(page.locator('.character-card').filter({hasText:'Old Legacy Fallback'})).toHaveCount(0);
 await album(page);
 await expect(page.getByText('This session could not verify Card Album support with the cloud.',{exact:true})).toBeVisible();
 expect(f.writes).toHaveLength(0);
 expect((await currentBytes(page,keys.saveKey))===legacyRaw).toBe(true);
});

test('duplicate confirmation is ignored while the versioned cloud write is pending, and a native pagehide cannot write older progress',async({page})=>{
 const f=await install(page);
 await enter(page);
 await ownedCards(page);
 const tile=page.locator('.ro-card-tile').filter({hasText:'Poring Card'});
 await tile.locator('summary').first().click();
 const btn=tile.getByRole('button',{name:'Confirm 1★',exact:true});
 const storageBefore=await currentBytes(page,protectedKeys.saveKey), writeCount=f.writes.length;
 const release=f.hold();
 try{
   await btn.click();
   await expect.poll(()=>f.writes.length).toBe(writeCount+1);
   await btn.evaluate(e=>e.click());
   await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
   expect((await currentBytes(page,protectedKeys.saveKey))===storageBefore).toBe(true);
   expect(f.writes.length).toBe(writeCount+1);
   expect(f.remote().state.inventory.rankedCards).toBeUndefined();
 }finally{release();}
 await expect(tile).toContainText('1★ · ×1');
 expect(f.remote().state.inventory.cards.poring).toBe(10);
 expect(f.remote().state.inventory.rankedCards.poring[1]).toBe(1);
});

test('after capability loss or route 404 a protected checkpoint never falls back or recreates an existing slot',async({page})=>{
 const f=await install(page,{ranked:true});
 await enter(page);
 await ownedCards(page);
 const tile=page.locator('.ro-card-tile').filter({hasText:'Poring Card'});
 await tile.locator('summary').first().click();
 const beforeWrites=f.writes.length, beforePuts=f.requests.filter(([method])=>method==='PUT').length;
 f.pause(); // Previously signed-in tab still remembers support.
 await tile.getByRole('button',{name:'Confirm 1★',exact:true}).click();
 await expect(page.locator('#modal-error')).toContainText('could not be confirmed');
 expect(f.writes).toHaveLength(beforeWrites);
 expect(f.requests).toContainEqual(['PUT',versionRoute]);
 expect(f.requests).not.toContainEqual(['PUT','/api/saves/1']);
 f.omitListing();
 await enter(page);
 await album(page);
 await expect(page.getByText('This session could not verify Card Album support with the cloud.',{exact:true})).toBeVisible();
 expect(f.requests.filter(([method])=>method==='PUT')).toHaveLength(beforePuts+1);
 expect(JSON.parse(await currentBytes(page,protectedKeys.saveKey)).state.inventory.rankedCards.poring[1]).toBe(1);
});

test('an interrupted readback after a committed card change recovers by digest without spending again',async({page,browser,context})=>{
 const f=await install(page);
 await enter(page);
 await ownedCards(page);
 const tile=page.locator('.ro-card-tile').filter({hasText:'Poring Card'});
 await tile.locator('summary').first().click();
 f.interrupt();
 await tile.getByRole('button',{name:'Confirm 1★',exact:true}).click();
 await expect(page.locator('#modal-error')).toContainText('could not be confirmed');
 expect(f.remote().state.inventory.rankedCards.poring[1]).toBe(1);
 expect(f.remote().state.inventory.cards.poring).toBe(10);
 expect(await currentBytes(page,protectedKeys.saveKey)).not.toContain('"rankedCards"');
 const markerKey=protectedKeys.saveKey+':card-mutation-pending';
 const marker=JSON.parse(await currentBytes(page,markerKey));
 expect(Object.keys(marker).sort()).toEqual(['digest','expectedCheckpoint','nonce']);
 expect(marker.digest).toMatch(/^[a-f0-9]{64}$/);
 const baseURL=new URL(page.url()).origin, browserStorage=await context.storageState();
 await context.close();
 const newContext=await browser.newContext({storageState:browserStorage,baseURL});
 try {
   const relaunched=await newContext.newPage();
   await f.mount(relaunched); // Identical synthetic remote state; no data reset.
   await enter(relaunched);
   await expect.poll(()=>currentBytes(relaunched,markerKey)).toBe(null);
   expect(JSON.parse(await currentBytes(relaunched,protectedKeys.saveKey)).state.inventory.rankedCards.poring[1]).toBe(1);
   await ownedCards(relaunched);
   await expect(relaunched.locator('.ro-card-tile').filter({hasText:'Poring Card'})).toContainText('1★ · ×1');
   expect(f.remote().state.inventory.cards.poring).toBe(10);
   expect(f.writes.every(([path])=>path===versionRoute)).toBe(true);
 } finally {await newContext.close();}
});

async function quotaProtectedSlot(page, f) {
 await page.addInitScript(({legacy, protectedKey, raw})=>{
   const real=Storage.prototype.setItem;
   if(localStorage.getItem(legacy.saveKey)===null)real.call(localStorage,legacy.saveKey,raw);
   if(localStorage.getItem(legacy.backupKey)===null)real.call(localStorage,legacy.backupKey,raw);
   Storage.prototype.setItem=function(key,value){
     if(this===localStorage&&String(key).startsWith(protectedKey))throw new DOMException('Full slot','QuotaExceededError');
     return real.call(this,key,value);
   };
 },{legacy:keys,protectedKey:protectedKeys.saveKey,raw:f.raw});
}
test('full localStorage, cloud-only Card Album deposit and one protected commit survive reload',async({page})=>{
 const f=await install(page);
 await quotaProtectedSlot(page,f);
 await enter(page);
 await expect(page.locator('#save-status')).toContainText('Cloud save confirmed');
 await album(page);
 const poring=page.locator('[data-album-line]').filter({hasText:'Poring Card'});
 await poring.getByRole('button',{name:'Deposit'}).click();
 await expect(poring.getByRole('button',{name:'Withdraw'})).toBeVisible();
 expect(f.remote().state.inventory.cards.poring).toBe(11);
 expect(f.writes.filter(([,body])=>body.envelope.state.inventory.cardAlbum?.deposits?.poring===0)).toHaveLength(1);
 expect(f.requests).not.toContainEqual(['PUT','/api/saves/1']);
 expect(await currentBytes(page,protectedKeys.saveKey)).toBeNull();
 expect(await currentBytes(page,keys.saveKey)).toBe(f.raw);
 await enter(page);
 await album(page);
 await expect(poring.getByRole('button',{name:'Withdraw'})).toBeVisible();
 expect(f.remote().state.inventory.cards.poring).toBe(11);
 expect(await currentBytes(page,keys.backupKey)).toBe(f.raw);
});

test('a full slot with interrupted cloud readback recovers the IndexedDB intent without replay',async({page})=>{
 const f=await install(page);
 await quotaProtectedSlot(page,f);
 await enter(page);
 await expect(page.locator('#save-status')).toContainText('Cloud save confirmed');
 await album(page);
 const poring=page.locator('[data-album-line]').filter({hasText:'Poring Card'});
 f.interrupt();
 await poring.getByRole('button',{name:'Deposit'}).click();
 await expect(page.locator('#modal-error')).toContainText('could not be confirmed');
 expect(f.remote().state.inventory.cards.poring).toBe(11);
 await enter(page);
 await album(page);
 await expect(poring.getByRole('button',{name:'Withdraw'})).toBeVisible();
 expect(f.remote().state.inventory.cards.poring).toBe(11);
 expect(f.writes.filter(([,body])=>body.envelope.state.inventory.cards.poring<11)).toHaveLength(0);
 expect(f.writes.every(([path])=>path===versionRoute)).toBe(true);
 expect(await currentBytes(page,keys.saveKey)).toBe(f.raw);
});

test('if both browser stores are unavailable the card message diagnoses storage and keeps both legacy copies',async({page})=>{
 const f=await install(page);
 await quotaProtectedSlot(page,f);
 await page.addInitScript(()=>{indexedDB.open=()=>{throw new DOMException('Unavailable','SecurityError');};});
 await enter(page);
 await album(page);
 await expect(page.getByText(/could not reserve safe storage for card changes/)).toBeVisible();
 expect(f.remote().state.inventory.cards.poring).toBe(12);
 expect(f.writes.every(([,body])=>!body.envelope.state.inventory.cardAlbum)).toBe(true);
 expect(await currentBytes(page,keys.saveKey)).not.toContain('"cardAlbum"');
 expect(await currentBytes(page,keys.backupKey)).not.toContain('"cardAlbum"');
 expect(await currentBytes(page,protectedKeys.saveKey)).toBeNull();
});
