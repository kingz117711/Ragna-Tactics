// Original screen-space accents. Neither these leads nor the drawing alter combat.
export const RANGED_VISUAL_LEADS = Object.freeze({
  boost_knuckle:.21, gun_piercing_shot:.085, rl_mass_spiral:.15,
  rl_anti_material_blast:.11, nj_huuma:.27, nj_ice_spear:.23,
  nj_wind_blade:.17, ko_kunai_splash:.20,
});

const styles = {
  boost_knuckle: ['#fff3c7','#db7330',.25],
  cart_tornado: ['#fff1a0','#b38c52',.37],
  gun_piercing_shot: ['#fff2bd','#fdad58',.21],
  gun_dust: ['#fff3d1','#c69053',.24],
  rl_mass_spiral: ['#edf7ff','#a787fc',.29],
  rl_anti_material_blast: ['#fff8de','#ff6b45',.31],
  nj_huuma: ['#f1fcff','#9aafd6',.25],
  nj_ice_spear: ['#eaffff','#65d8fb',.35],
  nj_wind_blade: ['#f2ffee','#81e0b0',.26],
  ko_kunai_splash: ['#fbffe7','#d7ab71',.30],
};

export const RANGED_IMPACT_IDS=Object.freeze(Object.keys(styles));

function shape(ctx, points, fill=false) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  if (fill) { ctx.closePath(); ctx.fill(); }
  else ctx.stroke();
}

function arc(ctx,x,y,rx,ry,rotation,a,b) {
  ctx.beginPath(); ctx.ellipse(x,y,rx,ry,rotation,a,b); ctx.stroke();
}

function shuriken(ctx, theta, size) {
  const points = Array.from({length:12}, (_,i)=>{
    const a=theta+i*Math.PI/6, r=size*[1,.40,.33][i%3];
    return [Math.cos(a)*r, Math.sin(a)*r];
  });
  shape(ctx,points,true);
  arc(ctx,0,0,size*.22,size*.22,0,0,Math.PI*2);
}

function projectile(ctx,id,p) {
  switch (id) {
    case 'boost_knuckle':
      shape(ctx,[[-19,-5],[-5,-5],[-2,-11],[9,-11],[15,-5],[15,6],[5,9],[-4,5],[-19,5],[-8,0]],true);
      shape(ctx,[[-10,-12],[-27,-9],[-34,-2]]);
      shape(ctx,[[-9,11],[-24,9],[-29,4]]);
      break;
    case 'gun_piercing_shot':
      shape(ctx,[[-39,0],[-10,-2],[15,0],[-10,2]],true);
      // Straight, fine rifle trace rather than a widening scatter cone.
      shape(ctx,[[-39,-4],[-13,-4]]); break;
    case 'rl_mass_spiral':
      for(let i=0;i<2;i++){
        const path=Array.from({length:16},(_,j)=>{
          const x=j*2.6; return [x-34,Math.sin(x*.29-p*10+i*Math.PI)*x*.17];
        });
        shape(ctx,path);
      }
      shape(ctx,[[-19,0],[2,-4],[13,0],[2,4]],true); break;
    case 'rl_anti_material_blast':
      shape(ctx,[[-45,-1],[-14,-4],[4,-5],[15,0],[4,5],[-14,4],[-45,1]],true);
      shape(ctx,[[-8,-10],[3,-6],[5,0],[3,6],[-8,10]]);
      break;
    case 'nj_huuma':
      shuriken(ctx,p*7,16); break;
    case 'nj_ice_spear':
      shape(ctx,[[-21,-2],[-5,-6],[15,0],[-5,6],[-21,2],[-11,0]],true);
      shape(ctx,[[-26,-6],[-14,-8],[-6,-12]]); break;
    case 'nj_wind_blade':
      arc(ctx,-8,0,20,8,.57,-1.38,1.31);
      arc(ctx,-16,0,19,6,.57,-1.30,1.24); break;
    case 'ko_kunai_splash':
      for(let i=-1;i<=1;i++){
        const x=-Math.abs(i)*8,y=i*8*p;
        shape(ctx,[[x-12,y],[x-4,y-2],[x+4,y],[x-4,y+2]],true);
      }
      break;
  }
}

function contact(ctx,id,p,dx,dy) {
  const e=.55+.45*p;
  switch(id){
    case 'boost_knuckle':
      // Angular piston collar and exhaust spike splitting past the target.
      shape(ctx,[[-18*e,-12*e],[-6,-18*e],[10,-16*e],[20*e,-6],[20*e,6],[10,16*e],[-6,18*e],[-18*e,12*e]]);
      shape(ctx,[[12,0],[27*e,-5],[23,0],[27*e,5]],true); break;
    case 'cart_tornado':
      for(let i=0;i<3;i++){
        const theta=p*2+i*Math.PI*2/3;
        arc(ctx,0,0,(30+7*i)*e,(14+i*2)*e,0,theta,theta+1.0);
      }
      shape(ctx,[[-37*e,-7],[-22,-12],[-25,-6]],true);
      shape(ctx,[[33*e,6],[20,12],[23,5]],true); break;
    case 'gun_piercing_shot':
      shape(ctx,[[-43*e,0],[-10,-1],[28*e,0],[-10,1]],true);
      shape(ctx,[[3,-4],[13,-6],[9,-1],[22,-1]]);
      shape(ctx,[[5,4],[10,6],[15,3]]); break;
    case 'gun_dust': {
      // Dust is a short-range shotgun fan made at the shooter, not a flight cue.
      const length=Math.min(47,Math.max(26,Math.hypot(dx,dy)+7))*e;
      for (const y of [-17,-10,-4,4,10,17]){
        const x=length-Math.abs(y)*.37;
        shape(ctx,[[8,Math.sign(y)*2],[x*.72,y*.72],[x,y]]);
      }
      shape(ctx,[[0,-4],[10,-7],[17,0],[10,7],[0,4]],true); break;
    }
    case 'rl_mass_spiral':
      for(let i=0;i<3;i++) arc(ctx,3+i*9*e,0,(3+i)*e,(6+i*2)*e,0,p*3+i,p*3+i+4.95);
      shape(ctx,[[-26,0],[11,-1],[35*e,0],[11,1]],true); break;
    case 'rl_anti_material_blast':
      // Broken rectangular armor outline, not a bigger version of the rifle line.
      shape(ctx,[[-5,-16*e],[11,-13*e],[11,-5],[5,-1],[17,2],[10,5],[11,15*e],[-5,17*e]]);
      shape(ctx,[[11,-8],[28*e,-17],[23,-7]],true);
      shape(ctx,[[11,7],[30*e,15],[23,6]],true); break;
    case 'nj_huuma':
      shuriken(ctx,p*3,14*(1+.36*p));
      arc(ctx,-2,0,24*e,9*e,-.27,.20+p,2.63+p); break;
    case 'nj_ice_spear':
      for(let i=-1;i<=1;i++){
        const x=5+Math.abs(i)*3,y=i*7;
        shape(ctx,[[x-7,y+3],[x+4*e,y-i*12*e-9*e],[x+5,y+3],[x,y+6]],true);
      }
      arc(ctx,3,4,14*e,6*e,0,0,Math.PI*2); break;
    case 'nj_wind_blade':
      arc(ctx,0,0,26*e,8*e,.58,-2.77,.73);
      arc(ctx,3,-3,22*e,5*e,.58,-2.13,.87); break;
    case 'ko_kunai_splash':
      for(let i=0;i<5;i++){
        const a=-.93+i*.465,x=Math.cos(a)*(14+p*15),y=Math.sin(a)*(14+p*15);
        shape(ctx,[[x-5,y],[x,y-2.7],[x+7,y],[x,y+2.7]],true);
      }
      break;
  }
}

const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** age is seconds relative to skill commitment; leads are visual only. */
export function drawRangedAccent(ctx,id,{point,from,to,age,reduced=false}={}) {
  if (!Object.hasOwn(styles,id)||!Number.isFinite(age)) return null;
  const [light,shadow,duration]=styles[id], launch=RANGED_VISUAL_LEADS[id];
  const target=validPoint(to)?to:point, origin=validPoint(from)?from:point;
  if (!validPoint(target)||!validPoint(origin)) return null;
  const dx=target.x-origin.x,dy=target.y-origin.y, angle=Math.atan2(dy,dx);
  if (age<0) {
    if (!launch||age < -launch||reduced||Math.hypot(dx,dy)<2) return null;
    const p=Math.max(0,1+age/launch);
    ctx.save();
    ctx.translate(origin.x+dx*p,origin.y+dy*p-10);
    ctx.rotate(angle);
    ctx.globalAlpha*=Math.min(1,(p+.1)*4);
    ctx.strokeStyle=shadow; ctx.fillStyle=light; ctx.lineWidth=1.8; ctx.lineCap='round';
    projectile(ctx,id,p); ctx.restore();
    return 'delivery';
  }
  if (age>=duration) return null;
  // Reduced motion keeps a stationary, softly fading impact; no spin or travel.
  const p=reduced?0:age/duration, local=id==='gun_dust'?origin:(id==='cart_tornado'?origin:target);
  ctx.save(); ctx.translate(local.x,local.y-(id==='cart_tornado'?1:9));
  ctx.rotate(id==='cart_tornado'?0:angle);
  ctx.globalAlpha*=Math.min(reduced?.66:.94,(1-age/duration)*2.1);
  ctx.strokeStyle=shadow; ctx.fillStyle=light; ctx.lineWidth=reduced?1.4:1.85; ctx.lineCap='round';
  contact(ctx,id,p,dx,dy); ctx.restore();
  return 'impact';
}
