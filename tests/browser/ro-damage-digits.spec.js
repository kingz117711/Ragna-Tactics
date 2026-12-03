import { test, expect } from '@playwright/test';

test('original damage digits use their source glyphs and preserve gold and cyan variants', async ({page})=>{
  await page.route('**/damage-digits-fixture',route=>route.fulfill({
    contentType:'text/html',body:'<!doctype html><title>Damage digits fixture</title>',
  }));
  await page.goto('/damage-digits-fixture');
  const sample=await page.evaluate(async()=>{
    const {loadRoDamageDigits,drawDamageFloat}=await import('/src/damage-floats.js');
    await loadRoDamageDigits();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=400;canvas.height=320;
    const calls=[],fallback=[];
    const draw=ctx.drawImage.bind(ctx), text=ctx.fillText.bind(ctx);
    ctx.drawImage=(image,sx,sy,sw,sh,...rest)=>{calls.push([sx,sy,sw,sh]);draw(image,sx,sy,sw,sh,...rest);};
    ctx.fillText=(value,...rest)=>{fallback.push(value);text(value,...rest);};
    const at={x:200,y:180};
    for(const kind of ['skill-slice','skill-total','skill-critical'])drawDamageFloat(ctx,{id:1,kind,text:'2410'},at,.2,1,.7,false);
    drawDamageFloat(ctx,{id:2,kind:'skill-hit',text:'Miss'},at,.2,1,.7,false);
    return {calls,fallback,pixels:ctx.getImageData(0,0,400,320).data.some(x=>x!==0)};
  });
  const stripe=row=>[[16,row,8,11],[32,row,8,11],[8,row,6,11],[0,row,8,11]];
  expect(sample.calls).toEqual([...stripe(22),...stripe(44),...stripe(66)]);
  expect(sample.fallback).toEqual(['Miss']);
  expect(sample.pixels).toBe(true);
});
