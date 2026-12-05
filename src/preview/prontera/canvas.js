// Canvas compatibility: project the real source's sprites and primitive layers.
// Blend, material opacity and atlas windows are preserved; 3D perspective is simplified.
export function canvasRender(T,scene,project,g,W=640,H=348){
  const center=new T.Vector3(), scale=new T.Vector3(), unit=new T.Vector3();
  return ()=>{
    g.clearRect(0,0,W,H);
    scene.updateMatrixWorld(true);
    scene.traverseVisible(o=>{
      const m=o.material;
      if(!m||m.visible===false||m.opacity<=.01||(!o.isMesh&&!o.isSprite&&!o.isLine))return;
      o.getWorldPosition(center);o.getWorldScale(scale);
      const [x,y]=project(center.x,center.y,center.z);
      const [xr]=project(center.x+Math.abs(scale.x),center.y,center.z);
      const [,yt]=project(center.x,center.y+Math.abs(scale.y),center.z);
      const w=Math.max(1,Math.abs(xr-x)),h=Math.max(1,Math.abs(yt-y));
      g.save();g.globalAlpha=m.opacity;
      g.globalCompositeOperation=m.blending===T.AdditiveBlending?'lighter':'source-over';
      const image=m.map?.image;
      if(image&&(image.complete!==false)&&(image.naturalWidth||image.width)){
        const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
        const rx=m.map.repeat.x,ry=m.map.repeat.y,ox=m.map.offset.x,oy=m.map.offset.y;
        const sw=Math.min(iw,Math.max(1,Math.abs(rx)*iw)),sh=Math.min(ih,Math.max(1,Math.abs(ry)*ih));
        g.translate(x,y);g.rotate(-(m.rotation||o.rotation.z||0));
        g.drawImage(image,Math.min(iw-sw,Math.max(0,ox*iw)),Math.min(ih-sh,Math.max(0,(1-oy-ry)*ih)),sw,sh,-w/2,-h/2,w,h);
      }else if(!m.map){
        const geometry=o.geometry, pos=geometry?.attributes?.position, inds=geometry?.index;
        if(pos&&pos.count<=1200){
          const projected=[];
          for(let i=0;i<pos.count;i++){unit.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);projected.push(project(unit.x,unit.y,unit.z));}
          g.strokeStyle=g.fillStyle=m.color?'#'+m.color.getHexString():'#ffeab0';
          g.beginPath();
          if(o.isLine){
            for(const [i,p] of projected.entries())if(i===0)g.moveTo(...p);else g.lineTo(...p);
            g.stroke();
          }else{
            const n=inds?.count||pos.count;
            const at=i=>projected[inds?inds.getX(i):i];
            for(let j=0;j+2<n;j+=3){g.moveTo(...at(j));g.lineTo(...at(j+1));g.lineTo(...at(j+2));g.closePath();}
            g.fill('nonzero');
          }
        }
      }
      g.restore();
    });
  };
}
