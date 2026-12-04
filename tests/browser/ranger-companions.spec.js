import {test,expect} from '@playwright/test';

for(const [skill,sprite,biteRow,bodyHeight,width] of [
  ['falcon_assault','ranger-falcon.webp',8,128,1440],
  ['warg_strike','ranger-warg.webp',12,136,390],
]){
  test(`Ranger ${skill} uses its own native actor and attack frames`,async({page},info)=>{
    await page.setViewportSize({width,height:880});
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      window.companionDraws=[];
      CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
        if(typeof source.src==='string'&&source.src.includes('/ro-companions/'))window.companionDraws.push([source.src.split('/').at(-1),args[1]]);
        return draw.call(this,source,...args);
      };
    });
    await page.goto(`/src/skill-review.html?job=ranger&skill=${skill}`);
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe','ranger');
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await page.waitForFunction(({sprite,biteRow,bodyHeight})=>window.companionDraws.some(([src,y])=>src===sprite&&y>=biteRow*bodyHeight),{sprite,biteRow,bodyHeight});
    expect(await page.evaluate(()=>[...new Set(window.companionDraws.map(([src])=>src))])).toEqual([sprite]);
    expect(errors).toEqual([]);
    await stage.screenshot({path:info.outputPath(skill+'.png')});
  });
}
