import {test,expect} from '@playwright/test';
import {ATLAS_REGIONS} from '../../src/atlas.js';

test('imported fields and authored fields switch GPU passes without sharing stale textures',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 for(const id of ['meadow','forest','prontera-culvert','prontera-culvert-2f','meadow-west','meadow']){
  if(id!=='meadow'||await page.locator('#map-name').textContent()!=='South Prontera'){
   const region=ATLAS_REGIONS.find(r=>r.destinations.some(m=>m.id===id));
   const trigger=page.locator(`[data-map-region="${region.id}"]`);
   if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
   const destination=page.locator(`#map-destinations [data-map="${id}"]`),group=destination.locator('xpath=ancestor::details');
   if(await group.count()&&await group.getAttribute('open')===null)await group.locator('summary').click();
   await destination.click();
  }
  await page.waitForFunction(id=>{
   const r=window.__ragnaDebug.renderer,s=r.fieldArt.active,g=r.terrainSurface;
   return s?.id===id&&(s.imported?g.imported.active?.id===id:g.active?.id===id);
  },id);
  const probe=await page.evaluate(()=>{
   const r=window.__ragnaDebug.renderer,g=r.terrainSurface,s=r.fieldArt.active;
   return {imported:Boolean(s.imported),error:g.gl.getError(),legacyWeightsBound:s.imported||g.gl.getParameter(g.gl.TEXTURE_BINDING_2D)===g.weights};
  });
  expect(probe.error).toBe(0);expect(probe.legacyWeightsBound).toBe(true);
  expect(probe.imported).toBe(id!=='prontera-culvert-2f');
 }
 expect(errors).toEqual([]);
});
