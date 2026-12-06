import {test,expect} from '@playwright/test';

for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
 test(`reachable Isis point is used in both map renderers at ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);
  // Separate actual canvas paints from unrelated asset loading and auth.
  await page.route('**/isis-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Map marker check</title>'}));
  await page.goto('/isis-fixture');
  const seen=await page.evaluate(async()=>{
    const {Renderer}=await import('/src/renderer.js');
    const {MAPS}=await import('/src/data.js');
    const {createGame}=await import('/src/sim.js');
    const {fieldHuntMarkers}=await import('/src/hunt-zone-markers.js');
    const id='pyramid-dungeon',s=createGame(41),map=MAPS[id],field=s.maps[id];
    const p=fieldHuntMarkers(map,field).find(z=>z.kind==='isis');
    const old=map.zones.find(z=>z.kind==='isis');
    const canvas=document.createElement('canvas'),mini=document.createElement('canvas');
    canvas.width=innerWidth;canvas.height=innerHeight;mini.width=250;mini.height=160;
    const ctx=canvas.getContext('2d'), miniCtx=mini.getContext('2d');
    const rendered=[],dots=[];
    const fill=ctx.fillText.bind(ctx);
    ctx.fillText=(text,x,y)=>{rendered.push([text,x,y]);fill(text,x,y);};
    const ellipse=miniCtx.ellipse.bind(miniCtx);
    miniCtx.ellipse=(x,y,rx,ry,...rest)=>{dots.push([x,y,rx,ry]);ellipse(x,y,rx,ry,...rest);};
    const r={mapId:id,width:canvas.width,height:canvas.height,dpr:1,hits:[],
      screen:({x,y})=>({x:canvas.width/2+(x-p.x),y:canvas.height/2+(y-p.y)}),
      surface:(x,y)=>({x,y}),world:(x,y)=>({x,y}),fieldArt:{active:null},
      minimapTransform:()=>({scale:.4,offX:125,offY:80,b:{x:140,y:132}})};
    Renderer.prototype.drawZoneLabels.call(r,ctx,field);
    Renderer.prototype.drawMinimap.call(r,mini,s,new Set());
    return {rendered,dots,expected:[125+p.x*.4,80+p.y*.4],old:[125+old.x*.4,80+old.y*.4],
      labelAt:[canvas.width/2,canvas.height/2-p.r*.62+.5]};
  });
  expect(seen.rendered.filter(x=>x[0]==='Isis Gallery')).toHaveLength(1);
  const label=seen.rendered.find(x=>x[0]==='Isis Gallery');
  expect(label[1]).toBeCloseTo(seen.labelAt[0]);
  expect(label[2]).toBeCloseTo(seen.labelAt[1]);
  expect(seen.dots.some(([x,y])=>Math.hypot(x-seen.expected[0],y-seen.expected[1])<.01)).toBe(true);
  expect(seen.dots.some(([x,y])=>Math.hypot(x-seen.old[0],y-seen.old[1])<.01)).toBe(false);
 });
}
