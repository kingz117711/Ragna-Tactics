import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test('Dark Claw marks only the struck mob and keeps the purple art at '+width,async({page})=>{
 test.setTimeout(55000);
 const s=createGame(42),c=s.characters[0],id='gc_dark_claw',mapId='meadow';
 Object.assign(c,{job:'guillotineCross',level:100,jobLevel:50,skills:{[id]:1},buildId:null,manualHotbar:[id,null,null,null,null,null,null,null]});
 expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
 Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},sp:stats(c).sp,order:'hold',attackTimer:80,
  autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
 const mob=s.maps[mapId].monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss&&!m.areaMob);
 Object.assign(mob,{x:-81,y:-36,home:{x:-81,y:-36},hp:10000,timer:80,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
 const decoy=s.maps[mapId].monsters.find(m=>m!==mob&&m.kind==='poring'&&!m.isElite&&!m.isMiniBoss&&!m.areaMob);
 Object.assign(decoy,{x:-78,y:-37,home:{x:-78,y:-37},hp:10000,timer:80,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
 s.maps[mapId].monsters=[mob,decoy];
 if(width===390)await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 await expect(page.locator('#map-transition')).toBeHidden();
 await page.evaluate(decoyId=>{
  window.darkClawMarks=[];window.darkClawPurple=0;
  const r=window.__ragnaDebug.renderer;
  r.combatText='hidden';
  const mark=r.drawDarkClawTarget;
  r.drawDarkClawTarget=function(point,age,z){
   const fx=r.previousFrame?.state.effects.find(e=>e.darkClawTargetId);
   const state=r.previousFrame?.state;
   const target=state?.maps.meadow.monsters.find(m=>m.id===fx?.darkClawTargetId);
   const decoy=state?.maps.meadow.monsters.find(m=>m.id===decoyId);
   if(target && decoy)window.darkClawMarks.push({point,age,id:target.id,target:r.screen(target),decoy:r.screen(decoy)});
   return mark.call(this,point,age,z);
  };
  return import('/src/prontera-field-fx.js').then(async({PronteraFieldFx})=>{
   r.pronteraField=new PronteraFieldFx();
   r.pronteraField.warm();
   for(let i=0;i<100&&!r.pronteraField.deps;i++)await new Promise(ok=>setTimeout(ok,50));
   if(!r.pronteraField.deps)throw Error('purple art failed to load');
   const original=r.pronteraField.draw;
   r.pronteraField.draw=function(ctx,cue){
    const rendered=original.call(this,ctx,cue);
    if(rendered)window.darkClawPurple++;
    return rendered;
   };
  });
 },decoy.id);
 await page.locator('#roster [data-character="c1"]').click();
 await page.evaluate(()=>window.__ragnaDebug.renderer.centerOn({x:-81,y:-36}));
 await page.locator('#manual-hotbar [data-manual-slot="0"]').click();
 const point=await page.evaluate(async targetId=>{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const render=window.__ragnaDebug.renderer,canvas=document.getElementById('battlefield');
  const box=canvas.getBoundingClientRect(),p=render.screen({x:-81,y:-36});
  const spots=[];
  for(let dy=-60;dy<=25;dy+=3)for(let dx=-35;dx<=35;dx+=3){
   const x=box.x+p.x+dx,y=box.y+p.y+dy;
   if(document.elementFromPoint(x,y)!==canvas)continue;
   if(render.pickActors(p.x+dx,p.y+dy,'mouse').enemy?.id===targetId)spots.push({x,y,d:Math.hypot(dx,dy+12)});
  }
  return spots.sort((a,b)=>a.d-b.d)[0]??null;
 },mob.id);
 expect(point).not.toBeNull();
 await page.mouse.click(point.x,point.y);
 await expect.poll(()=>page.evaluate(()=>window.darkClawMarks.length),{timeout:10000}).toBeGreaterThan(1);
 const rows=await page.evaluate(()=>window.darkClawMarks);
 expect(rows.every(row=>row.id===mob.id&&row.age<1.2&&
  Math.hypot(row.target.x-row.point.x,row.target.y-row.point.y)<1&&
  Math.hypot(row.decoy.x-row.point.x,row.decoy.y-row.point.y)>8)).toBeTruthy();
 await expect.poll(()=>page.evaluate(()=>window.darkClawPurple)).toBeGreaterThan(0);
 await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.effects
   .some(e=>e.darkClawTargetId && e.life0-e.life>1.4)),{timeout:10000}).toBeTruthy();
 const n=await page.evaluate(()=>window.darkClawMarks.length);
 await page.waitForTimeout(200);
 expect(await page.evaluate(()=>window.darkClawMarks.length)).toBe(n);
});
