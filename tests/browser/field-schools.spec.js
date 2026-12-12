import {expect,test} from '@playwright/test';

test('field schools draw on phone canvas, isolate crowded casts and respect reduced motion',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?skip-login=1');
  const result=await page.evaluate(async()=>{
    const {drawClassField}=await import('/src/field-class-fx.js');
    const {schoolOf}=await import('/src/field-schools.js');
    const {keepsCurrentFieldFx}=await import('/src/field-fx-review.js');
    const {SKILLS}=await import('/src/data.js');
    const canvas=document.createElement('canvas');
    canvas.width=390;canvas.height=340;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const r={ctx,width:390,height:340,camera:{zoom:.54},mapId:'meadow',screen:p=>p,reducedMotion:{matches:false}};
    const castName={x:82,y:190},classTarget={x:224,y:170};
    const cue=id=>({catalogSound:id,castName,classTarget,mapId:r.mapId,kind:'skill',life:.93});
    const empty=[],forms=new Set();
    for(const id in SKILLS){
      if(!schoolOf(id))continue;
      forms.add(schoolOf(id).form);
      ctx.clearRect(0,0,390,340);
      drawClassField(r,[cue(id)],0);
      const pixels=ctx.getImageData(0,0,390,340).data;
      let bright=0;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>95&&Math.max(pixels[i-1],pixels[i-2],pixels[i-3])>116)bright++;
      if(keepsCurrentFieldFx(id)?bright!==0:bright<8)empty.push(id);
    }
    const casts=['arrow_storm','wl_tetra_vortex','sr_tiger_cannon','se_falling_stars','heal'].map(cue);
    const frame=dt=>{
      ctx.clearRect(0,0,390,340);
      drawClassField(r,casts,dt);
      return canvas.toDataURL();
    };
    const moves=frame(0)!==frame(.11);
    r.reducedMotion.matches=true;
    const still=frame(0)===frame(.11);
    return {empty,moves,still,forms:forms.size,clean:ctx.globalAlpha===1&&ctx.getTransform().isIdentity&&ctx.globalCompositeOperation==='source-over'};
  });
  expect(result).toEqual({empty:[],moves:true,still:true,forms:77,clean:true});
});
