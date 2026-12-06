import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('sprite opacity, overlap depth and touch slop select the visible creature',async({page})=>{
  await page.goto('/');
  const result=await page.evaluate(async()=>{
    const {pickCombatActors}=await import('/src/combat-picking.js');
    const image=(paint)=>{
      const canvas=document.createElement('canvas');canvas.width=20;canvas.height=20;
      if(paint)canvas.getContext('2d').fillRect(8,8,4,4);
      return {image:canvas,x:0,y:0,width:20,height:20};
    };
    const visible={id:'front-of-pack',x:50,y:50,frameHalfWidth:10,frameHalfHeight:10,sprite:image(true)};
    const transparent={...visible,id:'transparent-front',sprite:image(false)};
    const nearer={...visible,id:'nearer',x:51};
    return {
      mouse:pickCombatActors([visible,transparent],50,50).enemy?.id,
      miss:pickCombatActors([visible,transparent],55,50).enemy,
      touch:pickCombatActors([visible,transparent],55,50,'touch').enemy?.id,
      nearest:pickCombatActors([visible,nearer],51,50).enemy?.id,
      depth:pickCombatActors([visible,{...visible,id:'foreground'}],50,50).enemy?.id,
    };
  });
  expect(result).toEqual({mouse:'front-of-pack',miss:null,touch:'front-of-pack',nearest:'nearer',depth:'foreground'});
});

const tapCurrentMob=(page,ids,pointerType)=>page.evaluate(({ids,pointerType})=>{
  const rd=window.__ragnaDebug?.renderer;
  if(!rd)return null;
  const canvas=document.getElementById('battlefield'),rect=canvas.getBoundingClientRect();
  for(const hit of rd.hits){
    if(hit.hero||!ids.includes(hit.id)||hit.x<45||hit.y<45||hit.x>rd.width-45||hit.y>rd.height-45)continue;
    for(const dx of [0,2,-2,4,-4,7,-7])for(const dy of [0,2,-2,4,-4,7,-7]){
      const x=hit.x+dx,y=hit.y+dy;
      if(document.elementFromPoint(rect.left+x,rect.top+y)!==canvas||rd.pickActors(x,y,pointerType).primary?.id!==hit.id||rd.worldGateHit(x,y))continue;
      // Sample live sprite pixels and deliver the pointer pair in one task
      // so a moving native ACT frame cannot race the test's coordinate.
      const gesture={bubbles:true,pointerId:97,pointerType,isPrimary:true,button:0,clientX:rect.left+x,clientY:rect.top+y};
      canvas.dispatchEvent(new PointerEvent('pointerdown',{...gesture,buttons:1}));
      canvas.dispatchEvent(new PointerEvent('pointerup',{...gesture,buttons:0}));
      return hit.id;
    }
  }
  return null;
},{ids,pointerType});
const lockId=page=>page.evaluate(()=>window.__ragnaDebug?.renderer.lockedEnemyId??null);
const moveOrderCount=page=>page.evaluate(()=>{
  const raw=localStorage.getItem('ragna-tactics:save:v1');
  if(!raw)return 0;
  const saved=JSON.parse(raw),state=saved.state??saved;
  return (state.characters??[]).filter(c=>c.order==='move'&&c.destination).length;
});

for(const touch of [false,true])test.describe(touch?'phone targeting':'desktop targeting',()=>{
  test.use(touch?{hasTouch:true,viewport:{width:390,height:844}}:{viewport:{width:1440,height:1000}});
  test('a tap locks a real monster; mouse Move does not replace the lock',async({page})=>{
    const state=createGame(21);
    command(state,{type:'deploy',ids:state.characters.map(c=>c.id),mapId:'meadow'});
    await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer.previousFrame?.state));
    const targets=await page.evaluate(()=>{
      const {renderer}=window.__ragnaDebug;
      const live=renderer.previousFrame.state;
      const spot=live.characters[0],landing=renderer.world(renderer.width*.57,renderer.height*.56);
      const targets=live.maps.meadow.monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,2);
      targets.forEach((m,i)=>Object.assign(m,{x:landing.x+i*.12,y:landing.y+i*.08,home:{x:landing.x+i*.12,y:landing.y+i*.08},timer:50,statuses:{stun:{remaining:25,potency:0,sourceId:spot.id}}}));
      live.characters.forEach(c=>{c.order='hold';c.tactics.autoSkill=false;c.attackTimer=30;});
      return targets.map(m=>m.id);
    });
    await expect.poll(async()=>Boolean(await tapCurrentMob(page,targets,touch?'touch':'mouse')),{timeout:12000}).toBe(true);
    const canvas=page.locator('#battlefield');
    await expect.poll(async()=>{const id=await lockId(page);return targets.includes(id);}).toBe(true);
    const target=await lockId(page);
    if(!touch){
      const box=await canvas.boundingBox();
      await page.mouse.click(box.x+box.width*.45,box.y+box.height*.47,{button:'right'});
      await expect.poll(()=>moveOrderCount(page)).toBeGreaterThan(0);
      expect(await lockId(page)).toBe(target);
    }
  });
});

test('a second explicit monster click interrupts the old ground route',async({page})=>{
  const state=createGame(41);
  command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state,Date.now()));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer.previousFrame?.state));
  const enemyId=await page.evaluate(()=>{
    const {renderer}=window.__ragnaDebug;
    const s=renderer.previousFrame.state,c=s.characters[0];
    const enemy=s.maps.meadow.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
    const p=renderer.world(renderer.width*.57,renderer.height*.56);
    Object.assign(c,{x:p.x-6,y:p.y-6});
    Object.assign(enemy,{...p,home:p,timer:50,statuses:{stun:{remaining:25,potency:0,sourceId:c.id}}});
    s.maps.meadow.monsters=[enemy];
    Object.assign(c,{order:'hold',attackTimer:25});
    return enemy.id;
  });
  const box=await page.locator('#battlefield').boundingBox();
  await page.mouse.click(box.x+box.width*.44,box.y+box.height*.39,{button:'right'});
  await expect.poll(()=>moveOrderCount(page)).toBe(1);
  await expect.poll(()=>tapCurrentMob(page,[enemyId],'mouse'),{timeout:10000}).toBe(enemyId);
  await expect.poll(()=>page.evaluate(id=>{
    const saved=JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0];
    return saved.order==='focus'&&saved.targetId===id&&saved.destination===null;
  },enemyId)).toBe(true);
});
