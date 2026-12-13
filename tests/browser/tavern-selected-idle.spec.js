import {test,expect} from '@playwright/test';

const hall='/assets/tavern-37ce29448945/map-v1.html?hearthRoster=3';

test('Selecting a guest keeps stationary head and body cels stable in normal motion',async({page})=>{
 test.setTimeout(65_000);
 await page.setViewportSize({width:1000,height:800});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto(hall);
 const canvas=page.locator('#canvas');
 await expect(canvas).toHaveAttribute('data-seats','25',{timeout:20_000});
 await page.evaluate(()=>{
  // Inspect the real native compositor, after it returns actual art. Only
  // hash the selected actor's tile; the room, other guests and fire still animate.
  const native=window.tavernNativeLook,frame=native.frame;
  window.motionSamples=[];
  native.frame=function(key,unit,pose,direction,elapsed,ready,cosmeticTime){
   const result=frame.call(this,key,unit,pose,direction,elapsed,ready,cosmeticTime);
   if(result&&unit.self&&window.motionSamples.length<200){
    const {tile}=result,data=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data;
    let hash=2166136261;
    for(const value of data)hash=Math.imul(hash^value,16777619);
    window.motionSamples.push({key,pose,direction,elapsed,cosmeticTime,hash});
   }
   return result;
  };
  window.tavern.setRoster([
   {id:'fighter',name:'Fixture GX',job:'guillotineCross',sex:'m',hairStyle:2,hairDye:0},
   {id:'ranger',name:'Fixture Ranger',job:'ranger',sex:'f',hairStyle:2,hairDye:0},
  ]);
 });
 await expect(canvas).toHaveAttribute('data-painted','2',{timeout:24000});
 for(const id of ['fighter','ranger']){
  await page.evaluate(id=>{window.motionSamples.length=0;window.tavern.selectControl(id);},id);
  await expect(canvas).toHaveAttribute('data-pose','sit');
  await expect.poll(()=>page.evaluate(()=>window.motionSamples.filter(x=>x.pose==='sit').length)).toBeGreaterThanOrEqual(9);
  const seated=await page.evaluate(()=>window.motionSamples.filter(x=>x.pose==='sit'));
  expect(new Set(seated.map(x=>x.direction)).size).toBe(1);
  expect(new Set(seated.map(x=>x.hash)).size,'stationary rendered cels').toBe(1);
  expect(seated.every(x=>x.elapsed===0),'stationary pose clock').toBe(true);
  expect(seated.at(-1).cosmeticTime).toBeGreaterThan(seated[0].cosmeticTime);
 }
 await canvas.focus();
 await page.keyboard.press('Escape');
 await expect(canvas).toHaveAttribute('data-pose','idle');
 await page.evaluate(()=>window.motionSamples.length=0);
 const before=await canvas.getAttribute('data-position');
 await page.keyboard.down('ArrowRight');
 try{
  await expect.poll(()=>page.evaluate(()=>new Set(window.motionSamples.filter(x=>x.pose==='walk').map(x=>x.hash)).size)).toBeGreaterThanOrEqual(2);
  await expect.poll(()=>canvas.getAttribute('data-position')).not.toBe(before);
 }finally{await page.keyboard.up('ArrowRight');}
 await expect(canvas).toHaveAttribute('data-pose','idle');
 await page.evaluate(()=>window.motionSamples.length=0);
 await expect.poll(()=>page.evaluate(()=>window.motionSamples.filter(x=>x.pose==='idle').length)).toBeGreaterThanOrEqual(6);
 const idle=await page.evaluate(()=>window.motionSamples.filter(x=>x.pose==='idle'));
 expect(new Set(idle.map(x=>x.hash)).size).toBe(1);
 expect(idle.every(x=>x.elapsed===0)).toBe(true);
});
