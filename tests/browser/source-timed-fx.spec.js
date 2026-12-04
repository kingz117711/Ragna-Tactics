import {test,expect} from '@playwright/test';

const choices=[
  {job:'sniper',id:'focused_arrow_strike',size:1440,probe:['focus','arrow']},
  {job:'taekwon',id:'tk_counter',size:390,probe:['floor','crescent']},
];
for(const {job,id,size,probe} of choices){
  test(`playable ${id} draws the intended procedural stages at ${size}px`,async({page},info)=>{
    await page.setViewportSize({width:size,height:850});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.formStudy=[];
      const colors={'#ebcbffe0':'focus','#fff2cf77':'floor','#ff937ca6':'crescent'};
      const stop=CanvasGradient.prototype.addColorStop;
      CanvasGradient.prototype.addColorStop=function(at,color){
        if(colors[color]&&!window.formStudy.includes(colors[color]))window.formStudy.push(colors[color]);
        return stop.call(this,at,color);
      };
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(img,...rest){
        if(img.src?.endsWith('/classic-arrow.webp')&&!window.formStudy.includes('arrow'))window.formStudy.push('arrow');
        return draw.call(this,img,...rest);
      };
    });
    await page.goto(`/src/skill-review.html?job=${job}&skill=${id}`);
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe',job);
    await expect(stage).toHaveAttribute('data-target-art','poring');
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await page.waitForFunction(keys=>keys.every(k=>window.formStudy.includes(k)),probe);
    expect(await page.evaluate(()=>window.formStudy)).toEqual(probe);
    await expect(page.locator('#review-feedback')).toContainText('actual target HP removed');
    expect(errors).toEqual([]);
    await stage.screenshot({path:info.outputPath(id+'.png')});
  });
}
