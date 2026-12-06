import {test,expect} from '@playwright/test';
import {randomBytes} from 'node:crypto';
import {createGame} from '../../src/sim.js';
import {encodeSave,saveKeysFor} from '../../src/persistence.js';
import {protectedCardSaveKeys,writerSaveKey} from '../../src/card-save-namespace.js';

const username='CatalogFixture', keys=saveKeysFor(username.toLowerCase(),1);
const key1=protectedCardSaveKeys(keys,1),key2=protectedCardSaveKeys(keys,2);
const route1='/api/save-protocol/v1/slots/1',route2='/api/save-protocol/v2/slots/1';
for(const mode of ['promote','downgrade','visible','owned'])test('actual sign-in '+mode+' retains save namespace and avoids stale writes',async({page})=>{
 const downgrade=mode==='downgrade', show=mode==='visible', owned=mode==='owned'; const s=createGame(47);
 for(const map of Object.values(s.maps))map.monsters=[];
 s.characters[0].name='Protected Fixture';s.inventory.cards={poring:12,...(owned?{drake:1}:{})};s.inventory.rankedCards={poring:{1:1}};if(owned)s.collection.cards.drake=true;
 const raw=encodeSave(s,Date.now()-500), preceding=JSON.parse(raw);
 preceding.savedAt-=30000;delete preceding.state.inventory.cards.drake;delete preceding.state.collection.cards.drake;
 const predecessor=JSON.stringify(preceding);
 const writes=[], requests=[], token=randomBytes(32).toString('hex');
 let remote=JSON.parse(raw),checkpoint=78;
 await page.setViewportSize({width:downgrade?390:1440,height:900});
 await page.route('**/api/**',async r=>{
   const req=r.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),version=Number(u.searchParams.get('cardSaveProtocol'));requests.push([m,p,version]);
   const send=(json,status=200)=>r.fulfill({status,json});
   if(p==='/api/auth/login')return send({username,token});
   if(p==='/api/auth/me')return send({username,singlePlayer:true,saveCheckpointProtocol:1,...(downgrade&&version===2?{}:{cardSaveProtocol:version===2?2:1,cardSaveRouteProtocol:version===2?2:1,cardNewRewards:show})});
   if(p==='/api/saves')return send({saves:{1:{savedAt:remote.savedAt}}});
   if(p===route2&&!downgrade&&m==='GET')return send({envelope:remote,checkpoint});
   if(p===route2&&!downgrade&&m==='PUT'){
     const input=req.postDataJSON();writes.push([p,input]);
     if(input.cardSaveProtocol!==2||input.expectedCheckpoint!==checkpoint)return send({error:'stale'},409);
     remote=input.envelope;checkpoint++;
     return send({ok:true,savedAt:remote.savedAt,checkpoint});
   }
   if([route1,route2,'/api/saves/1'].includes(p))return send({error:'No compatible route'},428);
   return send({error:'Fixture route only'},404);
 });
 await page.addInitScript(({k1,k2,a,b,protectedV2})=>{
   localStorage.setItem(k1.saveKey,protectedV2?b:a);
   localStorage.setItem(k1.saveKey+':cloud-checkpoint','78');
   if(protectedV2){localStorage.setItem(k2.saveKey,a);localStorage.setItem(k2.saveKey+':cloud-checkpoint','78');}
 },{k1:key1,k2:key2,a:raw,b:predecessor,protectedV2:downgrade||owned});
 await page.goto('/?login=1');
 await page.locator('input[name="username"]').fill(username);
 await page.locator('input[name="password"]').fill(randomBytes(20).toString('hex'));
 await page.locator('.login-submit').click();
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('.character-card').filter({hasText:'Protected Fixture'})).toHaveCount(1);
 const bytes=key=>page.evaluate(k=>localStorage.getItem(k),key);
 expect(await bytes(key1.saveKey)).toEqual(downgrade||owned?predecessor:raw);
 expect(JSON.parse(await bytes(key2.saveKey)).state.inventory.rankedCards.poring[1]).toBe(1);
 const originalTabCanWrite=await page.evaluate(key=>navigator.locks.request('ragna-tactics:guild-writer:'+key,{ifAvailable:true},lock=>Boolean(lock)),writerSaveKey(keys));
 expect(originalTabCanWrite).toBe(false);
 if(!downgrade){
   await page.getByRole('button',{name:'Codex',exact:true}).click();
   await page.getByRole('button',{name:'Index',exact:true}).click();
   await page.locator('#codex-index-query').fill('Drake Card');
   const drake=page.locator('.codex-index-entry').filter({hasText:'Drake Card'});
   await expect(drake).toHaveCount(show||owned?1:0);
   if(show||owned){
     await expect.poll(()=>drake.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
     await expect(drake).toContainText(/physical damage/i);
     if(show) await expect(drake).toContainText('1% on eligible defeats');
     return;
   }
   await page.locator('#modal-close').click();
 }
 await page.locator('#bag-button').click();await page.locator('[data-bag-station="cards"]').click();
 const tile=page.locator('.ro-card-tile').filter({hasText:'Poring Card'});
 if(downgrade){
   expect(requests.some(([m,r])=>m==='GET'&&[route1,route2,'/api/saves/1'].includes(r))).toBe(false);
   expect(writes.length).toBe(0);await expect(tile.getByRole('button',{name:'Confirm 1★',exact:true})).toHaveCount(0);return;
 }
 await tile.locator('summary').first().click();
 const prior=writes.length;
 await tile.getByRole('button',{name:'Confirm 1★',exact:true}).click();
 await expect(tile).toContainText('1★ · ×2');
 expect(writes).toHaveLength(prior+1);expect(writes.every(([p,b])=>p===route2&&b.cardSaveProtocol===2)).toBe(true);
 expect(remote.state.inventory.cards.poring).toBe(10);
 expect(JSON.parse(await bytes(key2.saveKey)).state.inventory.rankedCards.poring[1]).toBe(2);
 expect(await bytes(key1.saveKey)).toBe(raw);
});
