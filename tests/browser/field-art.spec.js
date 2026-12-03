import { test, expect } from '@playwright/test';

test('the live height mesh, actor feet and pick coordinates agree after camera travel with scene pictures blocked', async ({page})=>{
  const pictures=[],errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(/\/world-art\/[^/]+\/(?:overview\.webp|ground\.webp|detail\/.*)/,route=>{
    pictures.push(route.request().url());return route.abort();
  });
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.locator('#first-deploy').click();
  await page.locator('#deployment-form button.primary').click();
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.fieldArt.active?.minimap);
  for(const action of ['fit','closer','jump','back']){
    if(action==='closer')for(let i=0;i<3;i++)await page.locator('#zoom-in').click();
    if(action==='jump')await page.locator('#minimap').click({position:{x:64,y:38}});
    if(action==='back')await page.locator('#zoom-out').click();
    const sample=await page.evaluate(async ()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const rd=window.__ragnaDebug.renderer,gpu=rd.terrainSurface,scene=rd.fieldArt.active;
      const pass=scene.imported?gpu.imported:gpu;
      const cam=gpu.gl.getUniform(pass.program,pass.u.camera);
      const p=scene.layout.hunts[0],surface=rd.surface(p.x,p.y);
      const x=(surface.x-cam[0])*cam[2]+rd.width/2+cam[3],y=(surface.y-cam[1])*cam[2]+rd.height/2+20;
      const at=rd.screen(p), inverse=rd.world(x,y);
      return {err:Math.hypot(at.x-x,at.y-y),inverse:Math.hypot(inverse.x-p.x,inverse.y-p.y),
        chunks:gpu.visibleChunks,triangles:scene.imported?scene.groundVertices/3:scene.mesh.indices.length/3,models:scene.imported?scene.sourceModelInstances:scene.views.size};
    });
    expect(sample.err).toBeLessThan(.03);expect(sample.inverse).toBeLessThan(.03);
    expect(sample.chunks).toBeGreaterThan(0);expect(sample.triangles).toBeGreaterThan(1000);expect(sample.models).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);expect(pictures).toEqual([]);
});
