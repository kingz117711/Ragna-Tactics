import {test,expect} from '@playwright/test';

for(const [job,id,width,palette,asset] of [
  ['warlock','comet',1440,['#ffe4a7b0','#fff4c4c9'],'comet-source-art.webp'],
  ['sorcerer','diamond_dust',390,['#dafaffab'],'diamond-dust.webp'],
  ['sorcerer','psychic_wave',390,['#efe1ffa0'],'psychic-wave.webp'],
]){
  test(`${id} replays a caster release and a separate impact at ${width}px`,async({page},info)=>{
    await page.setViewportSize({width,height:840});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({palette,asset})=>{
      window.mageInk={};
      const radial=CanvasRenderingContext2D.prototype.createRadialGradient;
      CanvasRenderingContext2D.prototype.createRadialGradient=function(...args){
        const gradient=radial.apply(this,args),matrix=this.getTransform(),stop=gradient.addColorStop;
        gradient.addColorStop=function(at,color){
          if(palette.includes(color))window.mageInk[color]=matrix.e;
          return stop.call(this,at,color);
        };
        return gradient;
      };
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        if(img.src?.endsWith('/'+asset)&&args.length===8)window.mageInk.impact=args[4]+args[6]/2;
        return draw.call(this,img,...args);
      };
    },{palette,asset});
    await page.goto(`/src/skill-review.html?job=${job}&skill=${id}`);
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe',job);
    await expect(stage).toHaveAttribute('data-target-art','poring');
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await page.waitForFunction(keys=>keys.every(k=>k in window.mageInk)&&'impact' in window.mageInk,palette);
    const ink=await page.evaluate(()=>window.mageInk);
    for(const color of palette)expect(Math.abs(ink[color]-ink.impact)).toBeGreaterThan(100);
    await stage.screenshot({path:info.outputPath(id+'.png')});
    await expect(page.locator('#review-feedback')).toContainText('actual target HP removed');
    expect(errors).toEqual([]);
  });
}
