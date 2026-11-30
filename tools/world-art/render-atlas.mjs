// Run against npm start after regenerating the editable surface packages.
import {chromium} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
const catalog=JSON.parse(await readFile('public/assets/world-art/catalog.json'));
const browser=await chromium.launch({
  ...(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
try{
  const page=await browser.newPage();
  await page.route('**/atlas-studio',route=>route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));
  await page.goto((process.argv[2]||'http://localhost:5173')+'/atlas-studio');
  for(const {id} of catalog) {
    const data=await page.evaluate(async id=>{
      const {FieldArt,visibleProps,drawProp,elevation}=await import('/src/world-art.js');
      const {TerrainSurface}=await import('/src/terrain-mesh.js');
      const art=window.art ||=new FieldArt();
      const gpu=window.gpu ||=new TerrainSurface(document.querySelector('canvas'));
      await art.select(id);const scene=art.active;
      if(!scene)throw Error(id+' '+art.current.error);
      const [ex,ey]=scene.recipe.relief.extent;
      const width=700,height=390;
      const cam={x:0,y:3,zoom:Math.min((width-12)/((ex+ey)*44),(height-56)/((ex+ey)*22))};
      gpu.bind(scene);gpu.paint(scene,cam,width,height,1,2,0);
      const image=document.createElement('canvas');image.width=width;image.height=height;
      const ctx=image.getContext('2d');ctx.drawImage(gpu.canvas,0,0);
      const objects=visibleProps(scene,(x,y)=>({x:(x-y)*22,y:(x+y)*11-elevation(scene.layout.relief,x,y)}),cam,width,height);
      ctx.translate(width/2-cam.x*cam.zoom,height/2+20-cam.y*cam.zoom);ctx.scale(cam.zoom,cam.zoom);
      for(const item of objects)if(item.prop.height>40)drawProp(ctx,item,true);
      for(const item of objects.sort((a,b)=>a.prop.x+a.prop.y-b.prop.x-b.prop.y))drawProp(ctx,item);
      return image.toDataURL('image/webp',.89).split(',')[1];
    },id);
    await writeFile('public/assets/world-art/'+id+'/preview.webp',Buffer.from(data,'base64'));
    console.log(id);
  }
}finally{await browser.close();}
