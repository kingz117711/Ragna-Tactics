import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
// Run npm run dev in another terminal, then node tools/bake-challenger-tower.mjs.
// This writes only the pre-rendered art in src/challenger-tower/baked.
const base=process.env.TOWER_BAKE_ORIGIN??'http://127.0.0.1:5173';
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Use the local dev server.');
mkdirSync('src/challenger-tower/baked',{recursive:true});
const b=await chromium.launch({executablePath:process.env.TOWER_BAKE_CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await b.newPage({viewport:{width:1280,height:840},reducedMotion:'reduce'});
 await page.route(base+'/__tower-bake',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><title>Tower bake</title>'}));
 await page.goto(base+'/__tower-bake',{waitUntil:'domcontentloaded'});
 for(const hall of ['vesper','garden','forge','orrery','crown']){
  const views=await page.evaluate(async id=>{
    const [{materials},{groundLayer},{towerGL},{towerLayout},{towerBattleCamera}]=await Promise.all(['materials','pavement','tower-gl','layout','camera'].map(m=>import('/src/challenger-tower/'+m+'.js')));
    const images=await materials(id);
    const view=await towerGL(id,towerLayout(id),groundLayer(id,images,1),images,{renderWidth:2048});
    if(!view)throw Error('WebGL unavailable');
    try{
      const c=document.createElement('canvas');c.width=2048;c.height=Math.round(2048*940/1600);
      const ctx=c.getContext('2d');ctx.scale(c.width/1600,c.height/940);
      const camera=towerBattleCamera();
      const snapshots=[];
      for(const gate of [0,1]){
        view.render(ctx,camera,0,gate,false);
        snapshots.push(c.toDataURL('image/webp',.90).split(',')[1]);
      }
      return snapshots;
    }finally{view.dispose();}
  },hall);
  for(const [i,pic] of views.entries()){
    const png=Buffer.from(pic,'base64');
    if(png.toString('ascii',8,12)!=='WEBP')throw Error('Expected WebP chamber '+hall);
    writeFileSync('src/challenger-tower/baked/'+hall+'-'+(i===0?'closed':'open')+'.webp',png);
    console.log(hall,i,png.length);
  }
 }
} finally {await b.close();}
