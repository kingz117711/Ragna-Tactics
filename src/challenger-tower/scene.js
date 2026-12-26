import {towerLayout,halls} from './layout.js';
import {sheet,materials} from './materials.js';
import {groundLayer,span} from './pavement.js';
import {towerGL} from './tower-gl.js';

export async function createTowerScene(id){
  const layout=towerLayout(id),images=await materials(id);
  const floor=groundLayer(id,images);
  const gl=await towerGL(id,layout,floor,images);
  const minimap=sheet(400,172);
  minimap.drawImage(floor.texture,-200,-101,400,202);
  const shared={id,name:halls[id].name,layout,mesh:floor.mesh,relief:floor.relief,minimap:minimap.canvas};
  if(gl)return {...shared,webgl:true,draw:gl.render,dispose:gl.dispose};

  // Older devices keep the illustrated fixed-angle scene and field transform.
  const {architecture}=await import('./architecture.js');
  const c=sheet(2060,1250);
  const art=architecture(c,id,images);
  art.background();c.drawImage(floor.texture,-span/2,-span/4,span,span/2);art.foreground();
  return {...shared,webgl:false,dispose(){},draw(ctx,camera,time,open,mask){
    ctx.save();ctx.translate(800,camera.cy);ctx.scale(camera.scale,camera.scale);
    ctx.drawImage(c.canvas,-1030,-625);art.effects(ctx,time,open);
    if(mask){
      const {walk,origin,step}=layout;
      ctx.transform(22,11,-22,11,0,0);ctx.fillStyle='#59ffbc50';
      walk.forEach((row,y)=>{
        const x=row.indexOf('.');
        if(x>=0)ctx.fillRect(origin[0]+x*step,origin[1]+y*step,(row.lastIndexOf('.')-x+1)*step,step);
      });
    }
    ctx.restore();
  }};
}
