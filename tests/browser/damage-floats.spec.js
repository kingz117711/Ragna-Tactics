import { test, expect } from '@playwright/test';

test('Canvas combat feedback paints warm criticals and cyan skill criticals', async ({ page }, testInfo) => {
  await page.goto('/?skip-login=1');
  const counts = await page.evaluate(async () => {
    const { Renderer } = await import('/src/renderer.js');
    const canvas = document.createElement('canvas');
    canvas.id = 'damage-floats-capture';
    canvas.width = 540; canvas.height = 215;
    canvas.style.cssText = 'z-index:100000;position:fixed;top:12px;left:12px;max-width:95vw;border:1px solid #fff';
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    const renderer = {
      ctx, camera: { zoom: .7 }, reducedMotion: { matches: false },
      width: canvas.width, height: canvas.height, mapId: 'meadow',
      combatText: 'highlights', screen: ({ x, y }) => ({ x, y }),
    };
    const effect = (id, x, kind, text) => ({
      id, x, y: 180, mapId:'meadow', kind, text, life: .82, life0: 1.1,
    });
    const effects = [effect(23,135,'critical','3,840'),effect(88,405,'skill-critical','6,480')];
    ctx.fillStyle = '#27382e'; ctx.fillRect(0,0,540,215);
    Renderer.prototype.drawCombatFeedback.call(renderer, effects, 0);
    ctx.fillStyle = '#edf4f0'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Normal crit',135,182); ctx.fillText('Skill crit',405,182);
    let warm=0,cyan=0;
    const pixels = ctx.getImageData(0,0,540,215).data;
    for(let i=0;i<pixels.length;i+=4){
      const x=(i/4)%540, [r,g,b]=pixels.subarray(i,i+3);
      if(x<270&&r>=145&&g<55&&b<45)warm++;
      if(x>=270&&r>45&&r<130&&g>175&&b>220)cyan++;
    }
    return {warm,cyan};
  });
  expect(counts.warm).toBeGreaterThan(150);
  expect(counts.cyan).toBeGreaterThan(100);
  await page.locator('#damage-floats-capture').screenshot({ path: testInfo.outputPath('critical-comparison.png') });
});
