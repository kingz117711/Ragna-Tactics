import {test,expect} from '@playwright/test';
test('cold login defers other areas and classes without leaving empty portraits',async({page})=>{
  test.setTimeout(60000);
  await page.setViewportSize({width:390,height:844});
  const requests=[];
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  await page.route('https://**',r=>r.abort());
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:35000});
  await expect(page.getByRole('heading',{name:'South Prontera'})).toBeVisible();
  const sample=await page.evaluate(async()=>{
    const {JOBS,MONSTERS}=await import('/src/data.js');
    const sp=window.__ragnaDebug.renderer.sprites;
    const chosen={job:'guillotineCross',sex:'m'};
    const body=sp.bodyKey(chosen), record=sp.bodyRecords.get(body);
    const remote = Object.keys(MONSTERS).find(kind=> MONSTERS[kind].sprite==='1010');
    const sprite=sp.index.monsters[MONSTERS[remote].sprite];
    const roster=[...document.querySelectorAll('.character-card .portrait img')];
    return {bodyPath:record.dir+record.rec.image,mobPath:'/assets/mobs/'+sprite.texture.split('/').pop(),job:chosen,remote,
      rosterReady:roster.length>0&&roster.every(i=>i.getAttribute('src').startsWith('data:image/png'))};
  });
  expect(sample.rosterReady).toBeTruthy();
  expect(requests).not.toContain(sample.bodyPath);
  expect(requests).not.toContain(sample.mobPath);
  await page.evaluate(({job,remote})=>{
    const sp=window.__ragnaDebug.renderer.sprites;
    for(const [id,src] of [['new-job',sp.portrait(job)],['not-here',sp.mapIntelPortrait(remote)]]){
      const img=document.createElement('img');img.id=id;img.src=src;document.body.append(img);
    }
  },sample);
  await expect(page.locator('#new-job')).toHaveAttribute('src',/^data:image\/png/);
  await expect(page.locator('#not-here')).toHaveAttribute('src',/^data:image\/png/);
  const alpha = await page.evaluate(async()=>{
    const result=[];
    for(const id of ['new-job','not-here']){
      const img=document.getElementById(id);
      await img.decode();
      const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let visible=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>32)visible++;
      result.push(visible);
    }
    return result;
  });
  expect(alpha.every(count=>count>20)).toBeTruthy();
  expect(requests.filter(p=>p===sample.bodyPath)).toHaveLength(1);
  expect(requests.filter(p=>p===sample.mobPath)).toHaveLength(1);
});
