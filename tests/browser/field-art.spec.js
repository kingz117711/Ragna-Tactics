import { test, expect } from '@playwright/test';

test('terrain, scenery feet and monster feet keep the same camera after zoom and minimap travel', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.locator('#first-deploy').click();
  await page.locator('#deployment-form button.primary').click();
  await page.waitForFunction(() => [...(window.__ragnaDebug.renderer.fieldArt.active?.tiles.values() || [])].some(Boolean));
  async function sample() {
    return page.evaluate(async () => {
      const rd = window.__ragnaDebug.renderer, scene = rd.fieldArt.active, ctx = rd.ctx;
      const draws = [], images = ctx.drawImage, monster = rd.sprites.monster;
      const position = rd.entityPosition, units = new Map();
      rd.entityPosition = function(unit,...rest) {
        const result = position.call(this,unit,...rest);
        units.set(unit.id,result);
        return result;
      };
      let groundMatrix, propError, unitError;
      const tileErrors = [];
      ctx.drawImage = function(img,...args) {
        if (img === scene.overview) groundMatrix = this.getTransform();
        if (img.src?.includes('/detail/') && groundMatrix) {
          const [col,row] = img.src.split('/').pop().split('.')[0].split('-').map(Number);
          const {size,gutter,width,height} = scene.layout.detail;
          const [left,top,w,h] = scene.layout.rect;
          const expected = new DOMPoint(left+(col*size-(col?gutter:0))*w/width,
            top+(row*size-(row?gutter:0))*h/height).matrixTransform(groundMatrix);
          const actual = new DOMPoint(args[0],args[1]).matrixTransform(this.getTransform());
          tileErrors.push(Math.hypot(actual.x-expected.x,actual.y-expected.y));
        }
        if (img.src?.includes('/world-art/props/') && propError === undefined && groundMatrix) {
          const [x,y,w,h] = args, foot = new DOMPoint(x+w*.5,y+h*.94);
          const actual = foot.matrixTransform(this.getTransform()), terrain = foot.matrixTransform(groundMatrix);
          propError = Math.hypot(actual.x-terrain.x,actual.y-terrain.y);
        }
        return images.call(this,img,...args);
      };
      rd.sprites.monster = function(context,unit,...args) {
        const p = units.get(unit.id), inWorld = rd.surface(p.x,p.y);
        const expected = new DOMPoint(inWorld.x,inWorld.y).matrixTransform(groundMatrix);
        const actual = new DOMPoint().matrixTransform(context.getTransform());
        unitError = Math.hypot(expected.x-actual.x,expected.y-actual.y) / rd.dpr;
        const screen = rd.screen(p), world = rd.world(screen.x,screen.y);
        draws.push(Math.hypot(world.x-p.x,world.y-p.y));
        return monster.call(this,context,unit,...args);
      };
      try { await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); }
      finally { ctx.drawImage=images; rd.sprites.monster=monster; rd.entityPosition=position; }
      return {propError,unitError,tileError:Math.max(...tileErrors),tileCount:tileErrors.length,inverse:Math.max(...draws),built:rd.probe.chunksBuilt};
    });
  }
  for (const action of ['fit','zoom','jump','out']) {
    if (action === 'zoom') for (let i=0;i<3;i++) await page.locator('#zoom-in').click();
    if (action === 'jump') await page.locator('#minimap').click({position:{x:64,y:38}});
    if (action === 'out') await page.locator('#zoom-out').click();
    const r = await sample();
    expect(r.tileCount,action+' visible detail').toBeGreaterThan(0);
    expect(r.tileError,action+' tile registration').toBeLessThan(.01);
    expect(r.propError,action+' prop registration').toBeLessThan(.01);
    expect(r.unitError,action+' monster registration').toBeLessThan(.01);
    expect(r.inverse,action+' mouse inverse').toBeLessThan(.02);
    expect(r.built,action+' synchronous terrain builds').toBe(0);
  }
});
