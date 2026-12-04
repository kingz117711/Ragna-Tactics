const tones={
  storm_gust:['#b9e6ff','#648ecf'],
  lord_of_vermilion:['#e8c8ff','#926bda'],
  meteor_storm:['#ffe0a6','#e28c58']
};
export function groundSkillMarker(id,point,radius){
  return tones[id]&&point&&radius>0?{id,x:point.x,y:point.y,radius}:null;
}
// One short glyph at the cast's actual centre. Project each point to the
// ground rather than translating a flat circle on top of sloped maps.
export function drawGroundSkillMarker(ctx,marker,age,project,zoom,reduced){
  const tone=tones[marker.id];
  if(!tone||age<0||age>=.74)return;
  const {x,y,radius}=marker;
  const pt=(angle,scale=1)=>project(x+Math.cos(angle)*radius*scale,y+Math.sin(angle)*radius*scale);
  const fade=Math.min(1,.26+age*12, (.74-age)*3.5);
  ctx.save();ctx.globalAlpha=fade*.82;ctx.lineWidth=1.4/Math.max(zoom,.4);
  function ring(scale){
    ctx.beginPath();
    for(let i=0;i<36;i++){const p=pt(i*Math.PI/18,scale);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);}
    ctx.closePath();ctx.stroke();
  }
  ctx.strokeStyle=tone[0];ring(1);
  ctx.strokeStyle=tone[1];ring(.88);
  if(!reduced){
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,a=pt(angle,.87),b=pt(angle,1),m=pt(angle+.06,.94);
      ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(m.x,m.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
