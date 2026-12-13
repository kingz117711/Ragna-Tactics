import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,decodeSave} from '../../src/persistence.js';

const jobs=['knight','priest','mage','archer','merchant','assassin','blacksmith','wizard','hunter','thief','acolyte','swordsman','novice','ranger','warlock'];
function rosterFixture(full){
 const state=createGame(261);
 const c0=structuredClone(state.characters[0]);
 const hero=i=>({...structuredClone(c0),id:'c'+(i+1),name:i<5?'Adventurer '+(i+1):'Resting hero '+(i-4),
   job:jobs[i],sex:i%2===0?'m':'f'});
 state.characters=Array.from({length:full?5:2},(_,i)=>hero(i));
 if(full){
   state.version=2;
   state.tavern={version:1,guests:Array.from({length:10},(_,i)=>hero(i+5))};
   state.milestones.legacyRosterLimit=5;
 }
 const raw=encodeSave(state);
 decodeSave(raw);
 return raw;
}
const hit=async locator=>locator.evaluate(el=>{
 const r=el.getBoundingClientRect();
 return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
});
const seatMap=async canvas=>Object.fromEntries((await canvas.getAttribute('data-guest-seats')).split(',').map(pair=>pair.split(':')));
for(const [width,height] of [[320,568],[390,844],[1366,768],[1440,900]]) for(const full of [false,true]){
 test(`Tavern roster manager and native seats: ${width}×${height}, ${full?'5 active + 10 resting':'2 active'}`,async({page},info)=>{
  test.setTimeout(100_000);
  await page.setViewportSize({width,height});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',r=>r.abort());
  // Seed a repeatable crossing in the actual served room, not in a stub
  // movement engine. The injected hook is never built or deployed.
  if(full)await page.route('**/assets/tavern-*/room.js?*',async route=>{
   const response=await route.fetch(),body=await response.text();
   const marker='window.tavern=Object.freeze({';
   expect(body.split(marker)).toHaveLength(2);
   await route.fulfill({response,body:body.replace(marker,`
    window.crossingFixture=({axis,keyboard})=>{
     const delta=view.delta(...axis),length=Math.hypot(...delta);
     const step=(p,d)=>[p[0]+delta[0]*d/length,p[1]+delta[1]*d/length];
     const start=grid.find(p=>lineClear(p,step(p,2.7)));
     if(!start)throw Error('No test aisle');
     const center=step(start,1.2),goal=step(start,2.5);
     const guest=people.find(g=>g.id!==userId),occupied=people.find(g=>g.id!==userId&&g.id!==guest.id)?.seat;
     const occupiedAllowed=useSeat(occupied);
     guest.seat=null;guest.at=center;guest.wander=null;
     guest.returned={at:center,seat:null,path:[],since:performance.now()};
     player=start;active=null;chosen=null;route=[];walkVelocity=0;repaint=true;
     const blocked=obstacles.find(o=>!canWalk([o.x,o.z]));
     const barrier=lineClear(start,[blocked.x,blocked.z]);
     if(!keyboard&&!walkTo(goal))throw Error('Fixture could not route');
     return {start,center,goal,occupiedAllowed,barrier};
    };
    `+marker)});
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Use the real game styles, Tavern controller, room and simulation. Avoid
  // making 8 copies of the unrelated field/sprite startup path in this matrix.
  const links=readFileSync(new URL('../../index.html',import.meta.url),'utf8').match(/<link rel="stylesheet"[^>]+>/g).join('');
  await page.route('**/tavern-roster-fixture',r=>r.fulfill({contentType:'text/html',body:
   '<!doctype html><html data-theme="dark"><meta name="viewport" content="width=device-width, initial-scale=1">'+links+
   '<button id="tavern-button">Tavern</button><div class="battlefield"><section id="tavern-map" class="private-tavern" hidden></section></div><aside class="roster-panel"></aside>'}));
  await page.goto('/tavern-roster-fixture');
  await page.evaluate(async raw=>{
   const {decodeSave}=await import('/src/persistence.js');
   const {command,rosterLimit}=await import('/src/sim.js');
   const {createTavern}=await import('/src/tavern.js');
   const {state}=decodeSave(raw);
   const manageRecord=c=>({id:c.id,name:c.name,job:c.job,level:c.level,canRest:!c.mapId&&c.hp>0&&c.status!=='down'});
   const opener=document.querySelector('#tavern-button');
   const manage=(type,id)=>!command(state,{type,id});
   const tavern=createTavern(document.querySelector('#tavern-map'),()=>state.characters,{
    onWardrobe:()=>{},getResting:()=>state.tavern?.guests??[],
    getManage:()=>({active:state.characters.map(manageRecord),guests:(state.tavern?.guests??[]).map(manageRecord),
      canManage:true,activeCount:state.characters.length,rosterMax:rosterLimit(state)}),
    onStore:id=>manage('tavern-store',id),onRecall:id=>manage('tavern-recall',id),
    onDismiss:id=>manage('tavern-dismiss',id),
   });
   opener.addEventListener('click',()=>tavern.show(opener));
  },rosterFixture(full));
  await page.locator('#tavern-button').click();
  const frame=page.frameLocator('.private-tavern iframe'),canvas=frame.locator('#canvas');
  await expect(canvas).toHaveAttribute('data-painted',full?'15':'2',{timeout:32000});
  await expect(canvas).toHaveAttribute('data-unfitted-guests','');
  const before=await seatMap(canvas);
  expect(Object.keys(before)).toHaveLength(full?15:2);
  expect(Object.values(before)).not.toContain('floor');
  expect(new Set(Object.values(before)).size).toBe(Object.keys(before).length);
  const manage=page.getByText('Manage roster',{exact:true});
  expect(await hit(manage)).toBe(true);
  await manage.click();
  const panel=page.getByRole('region',{name:'Tavern roster management'});
  const rest=panel.getByRole('button',{name:'Rest at Tavern: Adventurer 1',exact:true});
  await expect(panel).toBeVisible();
  const hire=panel.getByRole('button',{name:'Hire a Novice',exact:true});
  await hire.scrollIntoViewIfNeeded();
  expect(await hit(hire)).toBe(true);
  if(full){
   await expect(hire).toBeDisabled();
   const globalChoice=page.locator('#tavern-control');
   const dismiss=panel.getByRole('button',{name:'Dismiss: Resting hero 10',exact:true});
   await dismiss.scrollIntoViewIfNeeded();
   expect(await hit(dismiss)).toBe(true);
   page.once('dialog',async d=>{expect(d.message()).toContain('Equipment and unused supplies');await d.dismiss();});
   await dismiss.click();
   await expect(canvas).toHaveAttribute('data-resting-count','10');
   // Close the manager so camera/view controls never share the sheet's hit area.
   await manage.scrollIntoViewIfNeeded();
   await manage.click();
   await expect(globalChoice.locator('optgroup[label="Resting adventurers"] option')).toHaveCount(10);
   await globalChoice.selectOption({label:'Resting hero 10'});
   await expect(canvas).toHaveAttribute('data-controlled-id','guest-15');
   await expect(canvas).toHaveAttribute('data-pose','sit');
   await expect(page.getByRole('button',{name:'Wardrobe',exact:true})).toBeDisabled();
   if(width===390||width===1440){
    await canvas.screenshot({path:info.outputPath('native-room-15.png')});
    for(const keyboard of [false,true]){
     const fixture=await canvas.evaluate((_,keyboard)=>window.crossingFixture({axis:[1,0],keyboard}),keyboard);
     expect(fixture.occupiedAllowed).toBe(false);
     expect(fixture.barrier).toBe(false);
     const beyondGuest=async()=>{
      const p=(await canvas.getAttribute('data-position')).split(',').map(Number);
      const dot=(p[0]-fixture.center[0])*(fixture.goal[0]-fixture.center[0])+
        (p[1]-fixture.center[1])*(fixture.goal[1]-fixture.center[1]);
      return dot>.25;
     };
     if(keyboard){
      await canvas.focus();
      await page.keyboard.down('ArrowRight');
      try{await expect.poll(beyondGuest,{timeout:7000}).toBe(true);}
      finally{await page.keyboard.up('ArrowRight');}
     }else await expect.poll(beyondGuest,{timeout:7000}).toBe(true);
    }
   }
  }else {
   await rest.scrollIntoViewIfNeeded();
   expect(await hit(rest)).toBe(true);
   await rest.click();
   await expect(canvas).toHaveAttribute('data-resting-count','1');
   await expect(canvas).toHaveAttribute('data-painted','2');
   expect(await seatMap(canvas)).toEqual(before);
   const recall=panel.getByRole('button',{name:'Rejoin: Adventurer 1',exact:true});
   await recall.scrollIntoViewIfNeeded();
   expect(await hit(recall)).toBe(true);
   await recall.click();
   await expect(canvas).toHaveAttribute('data-resting-count','0');
   expect(await seatMap(canvas)).toEqual(before);
  }
  expect(errors).toEqual([]);
 });
}
