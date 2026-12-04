import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';

const sample=[
  ['rl_anti_material_blast','rebellion'], ['nj_wind_blade','ninja'],
  ['cold_slower','mechanic'], ['sl_estun','soulLinker'], ['sre_kaute','soulReaper']
];

for(const width of [390,1440])test('larger arrivals stay distinct and readable in the Renewal gallery at '+width+'px',async({page},info)=>{
  test.setTimeout(55_000);
  await page.setViewportSize({width,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.impactProof=null;
    const observe=()=>{
      const observer=new MutationObserver(()=>{
        const stage=document.querySelector('#review-stage');
        if(stage?.dataset.blenderImpact!=='impact'||window.impactProof)return;
        observer.disconnect();
        setTimeout(()=>{
          if(stage.dataset.blenderImpact!=='impact')return;
          window.impactProof={
            png:stage.toDataURL(),art:stage.dataset.targetArt,wardrobe:stage.dataset.wardrobe,
            mode:stage.dataset.replayMode,sheet:stage.dataset.blenderFx
          };
        },100);
      });
      observer.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-blender-impact']});
    };
    if(document.documentElement)observe();else addEventListener('DOMContentLoaded',observe);
  });
  for(const [id,job] of sample){
    await page.goto('/src/skill-review.html?preset=renewal&batch=remaining&skill='+id);
    await page.locator('#review-play').click();
    await expect.poll(()=>page.evaluate(()=>window.impactProof?.sheet),{message:id}).toBe(id);
    const proof=await page.evaluate(()=>window.impactProof);
    expect(proof.wardrobe).toBe(job);
    expect(proof.mode).toBe('combat');
    expect(proof.art).toBe(id==='sre_kaute'?'ally':'poring');
    mkdirSync(info.outputDir,{recursive:true});
    writeFileSync(info.outputPath(id+'-'+width+'.png'),Buffer.from(proof.png.split(',')[1],'base64'));
  }
  expect(errors).toEqual([]);
});

test('painted arrival footprints have visible height as well as length',async({page})=>{
  await page.goto('/src/skill-review.html?preset=renewal&batch=remaining');
  const extents=await page.evaluate(async(sample)=>{
    const {paintRenewalImpact}=await import('/src/renewal-impact-router.js');
    const out={};
    const c=document.createElement('canvas');c.width=640;c.height=348;
    const ctx=c.getContext('2d');
    const from={x:170,y:233},to={x:440,y:223};
    for(const [id] of sample){
      ctx.clearRect(0,0,640,348);
      paintRenewalImpact(ctx,id,{from,to,point:to,age:.15});
      // Exact destination region. Ignore isolated anti-aliased wisps; count
      // only strong pixels in the impact around the target's feet and torso.
      const {data}=ctx.getImageData(370,120,140,160);
      let count=0,minX=140,minY=160,maxX=0,maxY=0;
      for(let y=0;y<160;y++)for(let x=0;x<140;x++)if(data[(y*140+x)*4+3]>=65){
        count++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
      out[id]={w:maxX-minX+1,h:maxY-minY+1,count};
    }
    return out;
  },sample);
  for(const [id] of sample){
    expect(extents[id].w,id).toBeGreaterThan(33);
    expect(extents[id].h,id).toBeGreaterThan(27);
    expect(extents[id].count,id).toBeGreaterThan(210);
  }
});
