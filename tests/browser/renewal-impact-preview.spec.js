import {test,expect} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
const cases=[['warlock','wl_frost_misty','frost-v2'],['sorcerer','so_cloud_kill','cloud-v2'],['starEmperor','se_solar_explosion','solar-v2']];

test.use({viewport:{width:390,height:844}});
test('Renewal accents render on mobile with native classes, actual hits, and no stray effect',async({page},info)=>{
  test.setTimeout(45000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.reviewPhases=[];
    const scheduled=new Set();
    const intercept=()=>new MutationObserver(()=>{
      const canvas=document.querySelector('#review-stage'),state=canvas?.dataset.blenderImpact;
      if((state==='impact'||state==='delivery')&&!scheduled.has(state)){
        scheduled.add(state);
        // Capture a frame mid-effect, not just the DOM flag. Samples in
        // the 640-unit canvas later scale to the exact 390px layout.
        const capture=()=>({state,sheet:canvas.dataset.blenderFx,
          mode:canvas.dataset.replayMode,wardrobe:canvas.dataset.wardrobe,png:canvas.toDataURL()});
        const slot=window.reviewPhases.push(capture())-1;
        setTimeout(()=>{
          if(canvas.dataset.blenderImpact===state)window.reviewPhases[slot]=capture();
        },state==='impact'?88:80);
      }
    }).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-blender-impact']});
    if(document.documentElement)intercept();else addEventListener('DOMContentLoaded',intercept);
  });
  const used=new Set();
  for(const [job,id] of cases){
    await page.goto('/src/skill-review.html?preset=renewal&job='+job+'&skill='+id);
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe',job);
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await expect(page.locator('#review-feedback')).toContainText('actual target HP removed');
    const frames=await page.evaluate(()=>window.reviewPhases);
    const contact=frames.find(f=>f.state==='impact');
    const delivery=frames.find(f=>f.state==='delivery');
    if(id==='so_cloud_kill'){
      expect(delivery).toBeTruthy();
      expect(delivery.sheet).toBeUndefined();
    } else expect(delivery).toBeUndefined();
    expect(contact?.sheet).toBe(id);
    expect(contact?.wardrobe).toBe(job);
    used.add(contact.png);
    mkdirSync(info.outputDir,{recursive:true});
    for(const frame of frames)writeFileSync(info.outputPath(id+'-'+frame.state+'.png'),Buffer.from(frame.png.split(',')[1],'base64'));
    await expect(stage).not.toHaveAttribute('data-blender-impact',/./);
  }
  expect(used.size).toBe(3);
  expect(errors).toEqual([]);
});

test('reduced motion removes the spell delivery but retains a brief endpoint cue',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    window.motionStages=new Set();
    const init=()=>new MutationObserver(r=>{
      for(const e of r)if(e.target.dataset.blenderImpact)window.motionStages.add(e.target.dataset.blenderImpact);
    }).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-blender-impact']});
    if(document.documentElement)init();else addEventListener('DOMContentLoaded',init);
  });
  await page.goto('/src/skill-review.html?preset=renewal&skill=so_cloud_kill');
  await page.locator('#review-play').click();
  await expect(page.locator('#review-feedback')).toContainText('actual target HP removed');
  expect(await page.evaluate(()=>[...window.motionStages])).toEqual(['impact']);
});
