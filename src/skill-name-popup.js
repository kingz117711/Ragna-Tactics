// Committed cast labels are independent of impact coordinates and damage text.
// Rendered in CSS canvas pixels so they stay readable at low phone zoom.
const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
export const SKILL_NAME_LIFE=1.1;
export const combatFeedbackText=e=>e.pendingCast?'Casting…':e.text;
export const suppressCombatFeedbackText=e=>Boolean(e.castName||e.suppressText);

export function drawSkillNames(renderer,effects,frameRemainder=0,characters=[],positions=null){
  if(renderer.combatText==='hidden')return;
  const {ctx,mapId,width,height}=renderer;
  const zoom=renderer.camera.zoom;
  const reduced=Boolean(renderer.reducedMotion?.matches);
  const labels=effects.filter(e=>e.mapId===mapId&&e.castName?.label&&e.life>0);
  if(!labels.length)return;
  const occupied=new Map();
  ctx.save();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  const size=width<480?11:13, heightBox=size+9, maxWidth=Math.max(28,Math.min(width-14,236));
  ctx.font=`700 ${size}px 'Segoe UI', system-ui, sans-serif`;
  for(let i=labels.length-1;i>=0;i--){
    const effect=labels[i],cast=effect.castName;
    const elapsed=(effect.life0||SKILL_NAME_LIFE)-effect.life+frameRemainder;
    if(elapsed<0||elapsed>=SKILL_NAME_LIFE)continue;
    const pinned=positions?.get(cast.casterId);
    const actor=characters.find(c=>c.id===cast.casterId&&c.mapId===mapId);
    // Full renderers pass known actors; don't leave floating names standing on
    // the tile after a caster leaves this field.
    if(!pinned&&(positions||characters.length)&&!actor)continue;
    const projected=pinned||renderer.screen(actor||cast);
    if(!projected||projected.x< -24||projected.x>width+24||projected.y>height+110)continue;
    const off=pinned?0: Math.max(26,98*zoom+11);
    const count=occupied.get(cast.casterId)||0;
    occupied.set(cast.casterId,count+1);
    const boxWidth=Math.min(maxWidth,Math.ceil(ctx.measureText(cast.label).width+17));
    const x=clamp(projected.x,boxWidth/2+5,width-boxWidth/2-5);
    const y=Math.max(heightBox/2+4,projected.y-off-count*(heightBox+4)-(reduced?0:Math.min(7,elapsed*12)));
    ctx.globalAlpha=clamp((SKILL_NAME_LIFE-elapsed)/.23,0,1);
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x-boxWidth/2,y-heightBox/2,boxWidth,heightBox,5);
    else ctx.rect(x-boxWidth/2,y-heightBox/2,boxWidth,heightBox);
    ctx.fillStyle='#112237ee';ctx.fill();
    ctx.strokeStyle='#dbb879';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#fff2d3';ctx.fillText(cast.label,x,y+.5,boxWidth-12);
  }
  ctx.restore();
}
