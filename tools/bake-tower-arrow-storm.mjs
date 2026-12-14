import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
// Start the dev server first. This rewrites only the Tower Arrow Storm atlas.
const origin=process.env.TOWER_BAKE_ORIGIN??'http://127.0.0.1:5173';
if(!['127.0.0.1','localhost'].includes(new URL(origin).hostname))throw Error('Use the local dev server.');
const b=await chromium.launch({executablePath:process.env.TOWER_BAKE_CHROMIUM,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
try{
 const p=await b.newPage();p.on('pageerror',console.error);
 await p.route(origin+'/__tower-bake',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>FX baker</title>'}));
 await p.goto(origin+'/__tower-bake',{waitUntil:'domcontentloaded'});
 const sheet=await p.evaluate(async()=>{
   const {capturePronteraStage}=await import('/src/prontera-field-fx.js');
   const material=new Image();material.src='/src/preview/prontera/materials.webp';await material.decode();
   const stage=await capturePronteraStage('rg_storm');
   const fps=24,scale=.72,n=Math.ceil(stage.duration*fps);
   // Let image-backed source assets become ready before the captured run.
   for(let i=0;i<n;i++)stage.frame(i/fps);
   await new Promise(r=>setTimeout(r,400));stage.reset();
   const out=document.createElement('canvas');out.width=2048;out.height=4096;
   const c=out.getContext('2d'),frames=[];let x=1,y=1,row=0;
   for(let i=0;i<n;i++){
     const frame=stage.frame(i/fps),{width:w,height:h}=frame;
     const pix=frame.getContext('2d').getImageData(0,0,w,h).data;
     let ax=w,ay=h,bx=0,by=0;
     for(let j=0;j<h;j++)for(let k=0;k<w;k++)if(pix[(j*w+k)*4+3]>1){ax=Math.min(ax,k);ay=Math.min(ay,j);bx=Math.max(bx,k);by=Math.max(by,j);}
     if(ax===w){frames.push(null);continue;}
     ax=Math.max(0,ax-1);ay=Math.max(0,ay-1);bx=Math.min(w-1,bx+1);by=Math.min(h-1,by+1);
     const dw=bx-ax+1,dh=by-ay+1,cw=Math.ceil(dw*scale),ch=Math.ceil(dh*scale);
     if(x+cw+1>out.width){x=1;y+=row+2;row=0;}
     if(y+ch+1>out.height)throw Error('Sprite sheet overflow: '+i);
     c.drawImage(frame,ax,ay,dw,dh,x,y,cw,ch);frames.push([x,y,cw,ch,ax,ay,dw,dh]);x+=cw+2;row=Math.max(row,ch);
   }
   stage.close();
   const packed=document.createElement('canvas');packed.width=out.width;packed.height=y+row+1;packed.getContext('2d').drawImage(out,0,0);
   return {image:packed.toDataURL('image/webp',.93).split(',')[1],fps,duration:stage.duration,frames,w:packed.width,h:packed.height};
 });
 const {image,...meta}=sheet;
 writeFileSync('src/challenger-tower/baked/arrow-storm-fx.webp',Buffer.from(image,'base64'));
 writeFileSync('src/challenger-tower/tower-fx-atlas.js','// Original approved rg_storm art, rendered offline with the exact field camera.\nexport const towerFxAtlas='+JSON.stringify(meta)+';\n');
 console.log(meta.fps,meta.duration,meta.frames.length,meta.frames.filter(Boolean).length,meta.w,meta.h,Buffer.from(image,'base64').length);
}finally{await b.close();}
