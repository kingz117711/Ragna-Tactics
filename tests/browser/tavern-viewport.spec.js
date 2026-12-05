import {test,expect} from '@playwright/test';
async function geometry(page,canvas){
 const iframe=await page.locator('.private-tavern iframe').boundingBox();
 const css=await canvas.boundingBox();
 for(const k of ['x','y','width','height'])expect(css[k]).toBeCloseTo(iframe[k],0);
 return canvas.evaluate(c=>{
  const r=c.getBoundingClientRect();
  return {width:c.width,height:c.height,cssWidth:r.width,cssHeight:r.height};
 });
}
async function checkViewport(page,canvas){
 const area=await geometry(page,canvas);
 // Both axes share one scale: no CSS stretching or square inner render.
 expect(Math.abs(area.width/area.cssWidth-area.height/area.cssHeight)).toBeLessThan(.012);
 expect(area.width*area.height).toBeLessThan(1_655_000);
 return area;
}
for(const width of [1440,390])test('Tavern renders the full field aspect through zoom and orbit at '+width,async({page},testInfo)=>{
 test.setTimeout(80000);
 const height=width===390?844:900;
 await page.setViewportSize({width,height});
 await page.emulateMedia({reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto('/?login=1');
 await page.locator('input[name="username"]').fill('gmtest');
 await page.locator('input[name="password"]').fill('gmtest123');
 await page.locator('.login-submit').click();
 await expect(page.locator('#loading')).toBeHidden({timeout:40000});
 const open=page.getByRole('button',{name:'Tavern',exact:true});
 await open.click();
 const frame=page.frameLocator('.private-tavern iframe'),canvas=frame.locator('#canvas');
 await expect(canvas).toHaveAttribute('data-guest-count','2',{timeout:30000});
 await expect(page.locator('[data-tavern-status]')).toBeHidden();
 await checkViewport(page,canvas);
 const exit=page.getByRole('button',{name:'Back to field'});
 await expect(exit).toBeVisible();
 if(width===1440){
  const r=await canvas.boundingBox(),x=r.x+r.width*.52,y=r.y+r.height*.52;
  await page.mouse.move(x,y);
  await page.mouse.down({button:'right'});await page.mouse.move(x+110,y-19,{steps:5});await page.mouse.up({button:'right'});
  await expect(canvas).toHaveAttribute('data-orbit-angle',/^[1-9]\d*$/);
  await page.mouse.move(x,y);await page.mouse.wheel(0,-140);
  await expect(canvas).toHaveAttribute('data-camera-zoom',/^(?:1[1-9]\d|2\d\d)$/);
 }
 // Exercise the same render path at maximum zoom and a diagonal orbit at both aspects.
 await canvas.evaluate(c=>{
  const set=(id,value)=>{const input=c.ownerDocument.getElementById(id);input.value=value;input.dispatchEvent(new Event('input'));};
  set('camera-orbit','133');set('camera-zoom','220');
 });
 await expect(canvas).toHaveAttribute('data-orbit-angle','133');
 await expect(canvas).toHaveAttribute('data-camera-zoom','220');
 await checkViewport(page,canvas);
 if(width===1440){
  const out=await canvas.evaluate(c=>{
   const {width:w,height:h}=c,ctx=c.getContext('2d');
   const oldEdge=(w-h*12/11)/2;
   const outside=side=>{
    const x=side==='left'?Math.max(0,Math.round(oldEdge)-12):Math.min(w-12,Math.round(w-oldEdge));
    const data=ctx.getImageData(x,Math.round(h*.32),12,Math.round(h*.4)).data;
    let count=0;
    for(let i=0;i<data.length;i+=4)if(data[i]>35||data[i+1]>35||data[i+2]>37)count++;
    return count;
   };
   return {oldEdge,left:outside('left'),right:outside('right')};
  });
  expect(out.oldEdge).toBeGreaterThan(25);
  console.log("Native pixels beyond former inner edges:",out);
  expect(out.left).toBeGreaterThan(50);
  expect(out.right).toBeGreaterThan(50);
 }
 await page.screenshot({path:testInfo.outputPath('tavern-orbit-zoom.png')});
 // Changing the outer window resizes the actual renderer while preserving zoom and orbit.
 const old=(await checkViewport(page,canvas)).width;
 await page.setViewportSize({width:width===390?844:1150,height:width===390?430:820});
 await expect.poll(()=>canvas.evaluate(c=>c.width)).not.toBe(old);
 await checkViewport(page,canvas);
 await expect(canvas).toHaveAttribute('data-orbit-angle','133');
 await expect(canvas).toHaveAttribute('data-camera-zoom','220');
 await expect(exit).toBeInViewport();
 await exit.click();
 await expect(open).toBeFocused();
 await expect(page.locator('.private-tavern iframe')).toHaveCount(0);
 expect(errors).toEqual([]);
});
