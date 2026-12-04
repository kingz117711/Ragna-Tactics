// Element and chassis cues for the Renewal gallery. Pure rendering only.
const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
const pt=(a,r,sy=1)=>[r*Math.cos(a),r*sy*Math.sin(a)];
const mix=(a,b,t)=>a+(b-a)*t;
const colors={
  fire:['#8b2e1a','#ff7629','#fff1ac'],
  water:['#1055a1','#44c9ff','#e4faff'],
  bolt:['#543eae','#b7a8ff','#ffffe4'],
  earth:['#785037','#f59552','#ffdcaa'],
  shadow:['#422353','#c250f1','#ffdcff'],
  shield:['#1c5471','#6ac9f2','#fef5d4'],
  warg:['#354a65','#91c4de','#fbcf92'],
  cold:['#215a9d','#6cd6ff','#d7ffff'],
  repair:['#194f4a','#6ae7af','#e8ffbb']
};
function poly(c,col,...v){c.fillStyle=col;c.beginPath();c.moveTo(...v[0]);for(const p of v.slice(1))c.lineTo(...p);c.closePath();c.fill();}
function line(c,col,w,...v){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...v[0]);for(const p of v.slice(1))c.lineTo(...p);c.stroke();}
function bloom(c,r,pal){
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,pal[2]+'c9');g.addColorStop(.28,pal[1]+'77');g.addColorStop(1,pal[0]+'00');
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);
}
function diamond(c,x,y,w,h,ink){poly(c,ink,[x-w,y],[x,y-h],[x+w,y],[x,y+h]);}
function spellSeal(c,element,p,pal){
  // The four elemental summons gather upward and settle into the existing
  // persistent orb. They are non-damaging, never project toward the enemy.
  const r=37*(1-p*.58),y=-39-11*p;
  c.translate(0,y);bloom(c,19+p*16,pal);
  // Each element throws a different capture outline around the new orb.
  const outer=27+p*8;
  for(let i=0;i<4;i++){
    const a=i*tau/4+.31;
    if(element==='earth')line(c,pal[1],2.1,pt(a-.25,outer),pt(a,outer+5),pt(a+.28,outer),pt(a+.49,outer));
    else if(element==='bolt')line(c,pal[2],1.9,pt(a-.22,outer),pt(a,outer+5),pt(a+.11,outer-3),pt(a+.28,outer+2));
    else{
      c.strokeStyle=pal[1];c.lineWidth=element==='fire'?2.1:1.9;
      c.beginPath();c.ellipse(0,2,outer,outer*.56,i*.67,a-.04,a+.68);c.stroke();
    }
  }
  if(element==='fire'){
    for(let i=0;i<5;i++){
      const a=i*tau/5+.7+p*1.8,[x,v]=pt(a,r,.78);
      poly(c,pal[0],[x-10,v+4],[x-4,v-12],[x+2,v],[x+9,v-9],[x+7,v+6],[x,v+13]);
      poly(c,pal[1],[x-5,v+5],[x+1,v-5],[x+4,v+4],[x+1,v+9]);
    }
  }else if(element==='water'){
    for(let i=0;i<5;i++){
      const a=i*tau/5-p,[x,v]=pt(a,r,.73);
      c.beginPath();c.moveTo(x,v-13);c.quadraticCurveTo(x+15,v+5,x+5,v+8);c.quadraticCurveTo(x-9,v+9,x,v-13);
      c.fillStyle=pal[1];c.fill();line(c,pal[2],1.6,[x+1,v-6],[x+4,v+3]);
    }
  }else if(element==='bolt'){
    for(let i=0;i<6;i++){
      const a=i*tau/6+p*.7;
      const zig=[pt(a,r*1.15),pt(a+.16,r*.75),pt(a-.12,r*.59),pt(a+.09,r*.32)];
      line(c,pal[0],6,...zig);line(c,pal[2],2.1,...zig);
    }
  }else{
    for(let i=0;i<6;i++){
      const [x,v]=pt(i*tau/6+.41,r,.68);
      poly(c,pal[0],[x-8,v-2],[x+3,v-11],[x+10,v-4],[x+5,v+6],[x-3,v+9]);
      poly(c,pal[1],[x-7,v-2],[x+3,v-11],[x+8,v-4],[x+1,v+1]);
      line(c,pal[2],1.3,[x-5,v-3],[x+2,v-10],[x+7,v-5]);
    }
  }
  diamond(c,0,0,8+6*p,10+4*p,pal[2]);
}
function inferno(c,p){
  // Main fire column and a violet inner split for the ghost component.
  const h=20+68*p;bloom(c,48,colors.shadow);
  for(let i=0;i<7;i++){
    const x=(i-3)*12*(.7+.3*p),s=i%2?1:-1;
    poly(c,colors.fire[0],[x-15,5],[x-3,-h*.43],[x+s*11,-h*(.65+(i%3)*.12)],[x+7,-h*.31],[x+14,4]);
    poly(c,i%2?colors.shadow[1]:colors.fire[1],[x-8,4],[x+2,-h*.47],[x+s*8,-h*(.59+(i%3)*.08)],[x+8,0]);
  }
  poly(c,colors.shadow[2],[-9,-6],[9,-h*.60],[4,-h*.19],[19,-8],[2,-1]);
}
function along(c,from,to,paint){
  const angle=Math.atan2(to.y-from.y,to.x-from.x);
  c.translate(from.x,from.y);c.rotate(angle);
  paint(Math.max(20,Math.hypot(to.x-from.x,to.y-from.y)));
}
function earth(c,p,len){
  // Directional raised fault plate; all crest points lie in the struck lane.
  const end=len*(.26+.74*p),n=7;
  const fault=Array.from({length:n+1},(_,i)=>[i*end/n,i===0?0:(i%2?-1:1)*(5+i*2)]);
  line(c,'#513329',8,...fault);line(c,colors.earth[1],2.7,...fault);
  for(let i=1;i<=n;i++){
    const x=i*end/n,y=fault[i][1],h=(8+i*2.55)*(p*.56+.44),dx=13+i*1.2;
    poly(c,colors.earth[0],[x-dx,y+8],[x,y-h],[x+dx,y-4],[x+dx*.62,y+7]);
    poly(c,colors.earth[1],[x-dx*.8,y+2],[x,y-h],[x+dx*.72,y-5],[x+dx*.16,y+1]);
    line(c,colors.earth[2],1.5,[x-dx*.68,y],[x,y-h],[x+dx*.63,y-6]);
  }
}
function blast(c,cold,p,len){
  const pal=cold?colors.cold:colors.fire,reach=len*(.53+.46*p)+10;
  c.save();c.translate(12,-25);bloom(c,34,pal);c.restore();
  for(let i=0;i<5;i++){
    const spread=(i-2)*(cold?14:11)*(p*.73+.27);
    const x=reach*(.84+(i%3)*.055),y=spread-8,d=5+(i%2)*4;
    if(cold){
      poly(c,pal[0],[8,-22],[x*.70,y-d-2],[x+18,y],[x*.77,y+d+2]);
      poly(c,pal[1],[14,-21],[x*.77,y-d],[x+13,y],[x*.88,y+d]);
      line(c,pal[2],2.1,[x*.47,mix(-21,y,.47)],[x*.84,y-1],[x+9,y]);
    }else{
      poly(c,pal[0],[7,-18],[x*.53,y-1],[x,y-d*1.25],[x+12,y],[x*.83,y+d],[x*.35,y*.65]);
      poly(c,pal[1],[10,-19],[x*.57,y],[x,y-d],[x+8,y],[x*.83,y+d*.65]);
      poly(c,pal[2],[10,-20],[x*.62,y],[x*.87,y-d*.61],[x*.78,y+d*.45]);
    }
  }
}
function shield(c,p,from,to){
  c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
  c.translate(-9,-19);bloom(c,42,colors.shield);
  const d=16+17*p,boss=[[-d*.7,-d*.8],[0,-d],[d*.72,-d*.8],[d*.55,d*.15],[0,d*.66],[-d*.55,d*.15]];
  poly(c,colors.shield[0],...boss);line(c,colors.shield[1],4,...boss,boss[0]);
  line(c,colors.shield[2],2.3,boss[0],boss[1],boss[2],boss[3]);
  for(const q of [-1,1])line(c,colors.shield[2],3,[d*.57,q*5],[d+8,q*11],[d+27,q*24]);
  diamond(c,0,-2,5,8,colors.shield[2]);
}
function call(c,p){
  // Ground opening and low tracks traveling away from the caster; the
  // animal itself is drawn by the established companion implementation.
  for(let i=0;i<3;i++){
    const x=10+i*(6+11*p),y=9+(i%2===0?-1:1)*(4+i*1.7);
    const pal=colors.warg;
    poly(c,pal[0],[x-10,y+4],[x-5,y-3],[x+5,y-2],[x+8,y+5],[x+1,y+7]);
    diamond(c,x,y+2,6,3,pal[1]);for(let j=-1;j<=1;j++)diamond(c,x+4+j*3,y-3,1.7,2,pal[2]);
  }
  for(const side of [-1,1]){
    line(c,colors.warg[1],2,[-27*side,-3],[-18*side,7],[-12*side,6],[-8*side,12]);
  }
}
function repair(c,p){
  const pal=colors.repair,r=22+19*p;c.translate(0,-28);
  bloom(c,47,pal);
  for(const a of [.25,2.34,4.44]){
    const points=[pt(a,r),pt(a+.39,r),pt(a+.69,r*.72),pt(a+1.02,r*.72)];
    line(c,pal[0],7,...points);line(c,pal[1],3,...points);
    diamond(c,...points[3],4,4,pal[2]);
  }
  const d=8+4*p;poly(c,pal[2],[-d/3,-d],[d/3,-d],[d/3,-d/3],[d,-d/3],[d,d/3],[d/3,d/3],[d/3,d],[-d/3,d],[-d/3,d/3],[-d,d/3],[-d,-d/3],[-d/3,-d/3]);
}
const summons=Object.freeze({wl_summon_fire_ball:'fire',wl_summon_water_ball:'water',wl_summon_lightning_ball:'bolt',wl_summon_stone:'earth'});
const lanes=['wl_earth_strain','flame_launcher','cold_slower'];
function laneEndpoint(c,id,to,from,p){
  c.save();c.translate(to.x,to.y-10);c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
  const pal=id==='wl_earth_strain'?colors.earth:id==='cold_slower'?colors.cold:colors.fire;
  bloom(c,40+14*p,pal);
  if(id==='wl_earth_strain'){
    for(let i=-2;i<=2;i++){
      const x=i*10,y=(i%2)*5;
      poly(c,pal[0],[x-9,16+y],[x+3,-17-Math.abs(i)*5],[x+15,1+y],[x+4,14+y]);
      line(c,pal[2],1.8,[x-6,12+y],[x+3,-17-Math.abs(i)*5],[x+13,y]);
    }
  }else if(id==='cold_slower'){
    for(let i=0;i<6;i++){
      const a=i*tau/6,r=(35+p*12)*(i%2?.78:1),u=pt(a,r,.80);
      poly(c,i%2?pal[1]:pal[2],pt(a-.26,9),u,pt(a+.16,13));
      line(c,pal[2],1.45,pt(a,r*.62,.8),pt(a+.03,r*1.14,.81));
    }
  }else{
    for(let i=-2;i<=2;i++){
      const x=7+Math.abs(i)*6,y=i*(12+4*p);
      poly(c,i%2?pal[1]:pal[2],[-18,y*.37],[x,y-6],[x+23,y*1.27],[x+5,y+8]);
    }
  }
  c.restore();
}
const ids=new Set([...Object.keys(summons),'wl_hell_inferno','wl_earth_strain','rg_shield_press','warg_mastery','flame_launcher','cold_slower','mado_repair']);
export const ELEMENT_IMPACT_IDS=Object.freeze([...ids]);
export function drawElementImpact(c,id,{point,from,to,age,reduced=false}){
  if(!ids.has(id)||!point||!Number.isFinite(age)||age<0||age>=(reduced?.32:.55))return null;
  const p=reduced?.41:1-(1-clamp(age/.32))**3;
  const alpha=(reduced?.69:1)*(1-clamp((age-.095)/(reduced?.23:.455)));
  c.save();c.globalAlpha*=alpha;c.lineJoin='round';c.lineCap='round';
  if(lanes.includes(id)&&from&&to){
    laneEndpoint(c,id,to,from,p);
    along(c,from,to,len=>{
      c.scale(1,reduced?1.2:1.50);
      if(id==='wl_earth_strain')earth(c,p,len);else blast(c,id==='cold_slower',p,len);
    });
  }else{
    c.translate(point.x,point.y);
    const support=id==='warg_mastery'||id==='mado_repair'||Object.hasOwn(summons,id);
    const scale=support?1.25:1.53;
    c.scale(scale,support?1.13:1.32);
    if(summons[id])spellSeal(c,summons[id],p,colors[summons[id]]);
    else if(id==='wl_hell_inferno')inferno(c,p);
    else if(id==='rg_shield_press')shield(c,p,from??{x:0,y:0},to??{x:1,y:0});
    else if(id==='warg_mastery')call(c,p);
    else if(id==='mado_repair')repair(c,p);
  }
  c.restore();return 'impact';
}
