import {GAP_VISUALS,drawGapVisual} from './ro-gap-vfx.js';
import {GENETIC_CART_FX,drawGeneticCartFx} from './genetic-cart-vfx.js';
// Ragna Tactics custom skills only. Draws locally authored vector FX, not Ragnarok Online assets.
const R=Object.freeze({
 meteor_assault:['Meteor Knee','target',.57],
 ninja_ice:['Frost Weave','target',.95],
 gypsy_card:['Gypsy’s Kiss','target',.73],
 sl_kaina:['Kaina','caster',.96],
 se_union:['Union of Stars','target',1.10],
 kagerou_shuriken:['Shadow Shuriken','target',.78],
 doram_bite:['Pickypet Bite','target',.55],
 novice_sword:['Novice Swordplay','target',.48],
 novice_guard:['Novice Guard','caster',.66],
 smith_hammer:['Smith Hammer','target',.78],
 oboro_dance:['Veil Dance','target',.90],
 star_mark:['Star Mark','target',.82],
 solar_wrath:['Solar Wrath','target',.91],
 sg_nova:['Nova Kick','target',.70],
 doram_tail:['Tail Swing','target',.58],
 sh_beast:['Spirit Beast','target',.78],
 sh_mend:['Spirit Mend','caster',.96],
 dance_of_vigour:['Dance of Vigour','caster',.84],
 sorrow_dance:['Sorrow Dance','target',.91],
});
export const CUSTOM_SKILL_FX_IDS=Object.freeze(Object.keys(R));
export function customSkillFx(id){
 if(Object.hasOwn(GENETIC_CART_FX,id))return GENETIC_CART_FX[id];
 if(Object.hasOwn(GAP_VISUALS,id))return GAP_VISUALS[id];
 if(!Object.hasOwn(R,id))return null;
 const [label,anchor,duration]=R[id];
 return {label,anchor,duration,origin:'Custom'};
}
const PI=Math.PI, TAU=2*PI;
const clamp=p=>Math.max(0,Math.min(1,p));
const envelope=(p,a=.12,b=.35)=>clamp(p/a)*clamp((1-p)/b);
const lerp=(a,b,p)=>a+(b-a)*p;
function line(c,pts,color,a,w=1.3,closed=false){
 if(a<=0)return;
 c.globalAlpha=clamp(a);c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...pts[0]);
 for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 if(closed)c.closePath();c.stroke();
}
function fill(c,pts,color,a){
 if(a<=0)return;
 c.globalAlpha=clamp(a);c.fillStyle=color;c.beginPath();c.moveTo(...pts[0]);
 for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
 c.closePath();c.fill();
}
function ellipse(c,x,y,rx,ry,color,a,w=1,lo=0,hi=TAU){
 if(a<=0 || rx<=0 || ry<=0)return;
 c.globalAlpha=clamp(a);c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(x,y,rx,ry,0,lo,hi);c.stroke();
}
function glint(c,x,y,r,color,a){
 if(r<=0||a<=0)return;
 fill(c,[[x-r,y],[x-r*.20,y-r*.15],[x,y-r],[x+r*.20,y-r*.15],
         [x+r,y],[x+r*.2,y+r*.15],[x,y+r],[x-r*.2,y+r*.15]],color,a);
}
function trail(c,x,y,rx,ry,r,color,a){
 if(r<=0||a<=0)return;
 c.globalAlpha=clamp(a);c.fillStyle=color;c.beginPath();
 c.ellipse(x,y,rx*r,ry*r,0,0,TAU);c.fill();
}
function blade(c,x,y,r,phi,a){
 const pts=Array.from({length:8},(_,i)=>{
  const v=i*PI/4+phi,k=i%2?r*.33:r;
  return [x+Math.cos(v)*k,y+Math.sin(v)*k];
 });
 fill(c,pts,'#483273',a*.72);line(c,pts,'#e3c9ff',a,1.04,true);
 ellipse(c,x,y,r*.13,r*.13,'#fdf1ff',a,1.2);
}
function arc(c,x,y,rx,ry,t,color,a,w=2,tilt=0){
 if(a<=0)return;
 c.globalAlpha=clamp(a);c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(x,y,rx,ry,tilt,t[0],t[1]);c.stroke();
}
function heart(c,x,y,s,a,outline='#f674ad'){
 if(a<=0)return;
 c.globalAlpha=clamp(a*.39);c.fillStyle='#bb5086';
 c.beginPath();c.moveTo(x,y+s*.50);
 c.bezierCurveTo(x-s*1.21,y-s*.23,x-s*.53,y-s*.95,x,y-s*.29);
 c.bezierCurveTo(x+s*.53,y-s*.95,x+s*1.21,y-s*.23,x,y+s*.50);
 c.fill();
 c.globalAlpha=clamp(a);c.strokeStyle=outline;c.lineWidth=1.45;c.stroke();
}
function meteor(c,p,a,fx,fy,r){
 // The base Assassin's custom knee, not the original Cross AoE.
 const angle=Math.atan2(-fy,-fx), dx=Math.cos(angle),dy=Math.sin(angle);
 const lead=clamp(p/.44),after=clamp((p-.25)/.75);
 const base=[-dx*45*(1-lead),-dy*45*(1-lead)-12-28*Math.sin(PI*lead)];
 for(let i=0;i<(r?2:5);i++){
  const k=(i+1)*5;
  const x=base[0]-dx*k,y=base[1]-dy*k;
  line(c,[[x-10*dx,y-10*dy],[x+3*dy,y-3*dx],base],i%2?'#ff7333':'#ffc768',a*(1-i*.15),i<2?2.6:1.4);
 }
 ellipse(c,0,1,3+after*34,2+after*11,'#ff9c4a',a*after,2);
 glint(c,0,-10,4+after*10,'#fff2aa',a*after);
 for(let i=0;i<(r?4:10);i++){
  const v=i*2.39, d=after*(10+i*3);
  glint(c,Math.cos(v)*d,Math.sin(v)*d*.44-9-after*13,1.8,'#ffc56a',a*.78*after);
 }
}
function frost(c,p,a,fx,fy,r){
 // Inclined shards and a woven double helix, not Frost Nova/Jack Frost.
 const rise=clamp(p*2.2);
 for(let i=0;i<(r?4:8);i++){
  const x=-40+i*11,y=5+Math.sin(i*1.9)*7;
  const hh=(16+(i%3)*8)*rise,w=5+(i%3)*1.4;
  const pts=[[x-w,y],[x-w*.7,y-hh*.65],[x+5,y-hh],[x+w,y-hh*.34],[x+w,y]];
  fill(c,pts,'#176f9e',a*.50);
  line(c,pts,'#a1f2ff',a*.9,1.25,true);
  line(c,[[x,y],[x+5,y-hh]],'#edfaff',a*.7,1);
 }
 for(let j=0;j<2;j++){
  const pts=Array.from({length:20},(_,i)=>[-44+i*4.6,-11+Math.sin(i*.52+j*PI-p*8)*9]);
  line(c,pts,j?'#4cc6e7':'#c0f8ff',a*.65,1.9);
 }
}
function kiss(c,p,a,fx,fy,r){
 // In this game the kiss stuns one enemy: pulse plus small dizzy stars.
 const beat=clamp((p-.14)/.55);
 heart(c,0,-20,9+beat*13,a,'#ffc4eb');
 ellipse(c,0,2,9+beat*23,3+beat*6,'#f68ac3',a*.48,1.3);
 for(let i=0;i<(r?3:6);i++){
  const v=i*TAU/6+p*6;
  glint(c,Math.cos(v)*(17+beat*10),-34+Math.sin(v)*7,2.2+i%2,'#ffd9f6',a*.91);
 }
}
function kaina(c,p,a,fx,fy,r){
 // Shared tether motif: caster pulses with four linked endpoints.
 const rr=17+30*clamp(p*2);
 ellipse(c,0,4,rr,rr*.35,'#777cf7',a*.70,1.6);
 for(let i=0;i<(r?3:5);i++){
  const t=i*TAU/5+.5+p*.9,x=Math.cos(t)*rr,y=3+Math.sin(t)*rr*.42;
  const pts=[[0,-19],[x*.42,-30+(i%3)*7],[x,y-9]];
  line(c,pts,'#928aff',a*.65,1.7);
  glint(c,x,y-9,3,'#e6d7ff',a);
 }
 glint(c,0,-19,7,'#dafaff',a);
}
function union(c,p,a,fx,fy,r){
 const rr=47-14*clamp(p*1.2), nodes=[];
 for(let i=0;i<3;i++){
  const v=-PI/2+i*TAU/3+p*.47;
  nodes.push([Math.cos(v)*rr,-12+Math.sin(v)*rr*.46]);
 }
 line(c,nodes,'#ffeaa4',a*.84,1.8,true);
 for(const [x,y] of nodes){glint(c,x,y,7,'#fff5c4',a);ellipse(c,x,y,7+p*7,5+p*5,'#d6a55d',a*.5,1.2);}
 glint(c,0,-14,2+7*clamp((p-.30)*3),'#ffdaa1',a);
}
function shuriken(c,p,a,fx,fy,r){
 const r0=56-35*clamp(p/.64);
 for(let i=0;i<(r?4:7);i++){
  const phase=i*TAU/7+p*3.2,x=Math.cos(phase)*r0,y=-15+Math.sin(phase)*r0*.58;
  const tail=phase-.45;
  line(c,[[Math.cos(tail)*r0,-15+Math.sin(tail)*r0*.58],[x,y]],'#ae80e4',a*.52,2.2);
  blade(c,x,y,5+(i%3),p*8+i,a);
 }
 if(p>.37)glint(c,0,-14,9*(1-p),'#e5befe',a);
}
function bite(c,p,a,fx,fy,r){
 const close=clamp(p*2.2),size=20+12*close,gap=16*(1-close);
 for(let j=0;j<2;j++){
  const sign=j?1:-1, y=-17+sign*gap;
  const t=j?[.10,PI-.10]:[PI+.10,TAU-.10];
  arc(c,0,y,size,10,t,'#ffd594',a,2.35);
  for(let i=0;i<5;i++){
   const q=lerp(t[0]+.22,t[1]-.22,i/4),x=Math.cos(q)*size,y1=y+Math.sin(q)*10;
   fill(c,[[x-2.6,y1],[x+2.6,y1],[x,y1-sign*(7+i%2*3)]],'#fff3d5',a*.94);
  }
 }
 if(close>.65){
  glint(c,0,-16,6,'#ffb871',a);
  for(let i=0;i<(r?2:5);i++){
   const v=i*2.4,d=18+24*close;
   glint(c,Math.cos(v)*d,Math.sin(v)*d*.40-13,2,'#e68b51',a*.75);
  }
 }
}
function sword(c,p,a,fx,fy,r){
 const k=clamp(p*2),x=-16+22*k,ang=Math.atan2(-fy,-fx)*.20;
 arc(c,x,-16,28,18,[PI*.94,PI*1.72+k*.8],'#eaffff',a,3,ang-.23);
 arc(c,x-3,-14,25,16,[PI,PI*1.57+k*.7],'#6ca6c2',a*.84,2,ang-.23);
 glint(c,x+22,-19,3+k*3,'#f6f7cf',a);
}
function guard(c,p,a,fx,fy,r){
 const w=14+4*p,h=23+3*p,y=-25;
 const pts=[[-w,y-h*.6],[0,y-h*.87],[w,y-h*.6],[w*.78,y+h*.31],[0,y+h*.80],[-w*.78,y+h*.31]];
 fill(c,pts,'#367d89',a*.26);line(c,pts,'#b4edee',a,2.4,true);
 line(c,[[0,y-h*.57],[0,y+h*.54]],'#cee2ad',a*.9,1.3);
 line(c,[[-w*.57,y-3],[w*.57,y-3]],'#cee2ad',a*.9,1.3);
 ellipse(c,0,2,20+12*p,7+5*p,'#65abbb',a*.70,1.3);
}
let hammerAtlas;
export function warmSmithHammer(){
 if(!hammerAtlas&&globalThis.Image){hammerAtlas=new Image();hammerAtlas.decoding='async';
  hammerAtlas.src='/assets/custom-skill-fx/smith-hammer.webp';}
 return hammerAtlas;
}
function hammer(c,p,a,fx,fy,reduced){
 // One steel-head swing and one contact burst; the trail is not an extra hit.
 const direction=Math.atan2(fy*.7,fx), spin=clamp(p/.66), swing=direction+spin*TAU*1.26;
 const impact=clamp((p-.55)/.14),debris=clamp((p-.62)/.38);
 const pos=(q,r)=>[Math.cos(q)*r,-18+Math.sin(q)*r*.46];
 if(!reduced&&p<.73){
  const trail=Array.from({length:11},(_,i)=>pos(swing-.98+i*.098,30+2*i/10));
  line(c,trail,'#bf7838',a*.49,4.4);line(c,trail.slice(4),'#ffe5ad',a*.78,1.45);
 }
 if(p<.84){
  const q=reduced?direction+.7:swing,[x,y]=pos(q,28);
  c.save();c.translate(x,y);c.rotate(reduced?.72:q+PI*.5);
  const atlas=warmSmithHammer();
  if(atlas?.complete&&atlas.naturalWidth){
   c.globalAlpha=a;c.rotate(-PI*.25);c.drawImage(atlas,-28,-29,56,56);
  }else{
   // A small fallback while the 4 KB render decodes on the first cast.
   line(c,[[0,22],[0,-7]],'#633c26',a,5.5);
   line(c,[[.5,21],[.5,-7]],'#dbad75',a*.88,2);
   const head=[[-13,-10],[-9,-16],[9,-16],[13,-10],[13,0],[9,5],[-9,5],[-13,0]];
   fill(c,head,'#3c4651',a);line(c,head,'#e9cf9e',a,1.55,true);
   line(c,[[-9,-13],[8,-13]],'#fff1ce',a*.82,1.3);
  }
  c.restore();
 }
 const hit=reduced?.65:impact*(1-debris);
 if(hit<=0)return;
 ellipse(c,0,-7,9+22*debris,4+5*debris,'#d38a49',a*hit*.68,1.55);
 glint(c,0,-12,3+9*hit,'#fff0c6',a*hit);
 for(let i=0;i<(reduced?3:7);i++){
  const t=i*2.39996+.42,k=5+debris*(17+i%3*5);
  const x=Math.cos(t)*k,y=-11+Math.sin(t)*k*.61-debris*6;
  line(c,[[x*.7,-10+(y+10)*.70],[x,y]],i%3?'#ecaa5e':'#fff2bf',a*hit,1.25);
 }
}
function veil(c,p,a,fx,fy,r){
 for(let j=0;j<(r?2:4);j++){
  const q=j*PI/2-p*5,k=.32+.68*Math.sin(PI*p),w=40+4*j;
  const ribbon=Array.from({length:18},(_,i)=>{
   const t=i/17,v=q+t*PI*1.42;
   return [Math.cos(v)*t*w*k,-17+Math.sin(v)*t*(12+j*3)-3*j];
  });
  line(c,ribbon,j%2?'#bab6ea':'#83e0df',a*.64,3.1);
  const end=ribbon[ribbon.length-1];glint(c,...end,3.0,'#e5f2fa',a*.85);
 }
}
function mark(c,p,a,fx,fy,r){
 const k=clamp(p*3),s=13+5*p,x=0,y=-36;
 const poly=Array.from({length:10},(_,i)=>{
  const q=-PI/2+i*PI/5+p*.43,d=i%2?s*.42:s;return [x+d*Math.cos(q),y+d*Math.sin(q)];
 });
 fill(c,poly,'#f2bc66',a*.29);line(c,poly,'#ffeaad',a,1.45,true);
 ellipse(c,x,y, s+6,s+6,'#b99dee',a*.46,1.15);
 line(c,[[0,y+14],[0,y+21*k+12]],'#f7d49b',a*.72,1.2);glint(c,0,0,5,'#ffedae',a*k);
}
function sun(c,p,a,fx,fy,r){
 const t=clamp(p*1.5),rad=7+t*32;
 ellipse(c,0,-23,rad*.68,rad*.53,'#ffd887',a,2.7);
 for(let i=0;i<(r?6:12);i++){
  const q=i*TAU/12+p*1.2,dx=Math.cos(q),dy=Math.sin(q)*.69;
  line(c,[[dx*rad*.77,dy*rad*.77-23],[dx*rad*1.17,dy*rad*1.17-23]],'#ff9b31',a*.83,2.2);
 }
 ellipse(c,0,2,10+t*39,3+t*13,'#ff8035',a*.58,1.9);
 glint(c,0,-23,6+5*t,'#fff3bb',a*.88);
}
function nova(c,p,a,fx,fy,r){
 const t=clamp(p*1.7),rad=7+38*t;
 arc(c,0,-11,14+rad*.65,8+rad*.24,[.35,4.89+p*.5],'#ffb572',a,3.1,.21);
 arc(c,1,-9,12+rad*.61,6+rad*.24,[4.85,TAU+.04+p*.78],'#be674e',a*.85,2.2,.21);
 glint(c,4,-18,4+t*10,'#ffeac8',a);
 for(let j=0;j<(r?3:7);j++){
  const q=j*2.39+p*.16,ra=12+t*(19+j*3);
  glint(c,Math.cos(q)*ra,Math.sin(q)*ra*.45-19,2.2,'#ffbd82',a*.79);
 }
}
function tail(c,p,a,fx,fy,r){
 const t=clamp(p*1.65),q=-1.11+p*2.7;
 const pts=[],edge=[];
 for(let i=0;i<16;i++){
  const h=i/15,v=q+h*PI*.97,rr=22+h*20;
  pts.push([Math.cos(v)*rr,-15+Math.sin(v)*rr*.41]);edge.push([Math.cos(v)*(rr-6),-17+Math.sin(v)*rr*.28]);
 }
 fill(c,[...pts,...edge.reverse()],'#c68545',a*.62);
 line(c,pts,'#edb767',a,2.2);
 ellipse(c,0,1,9+37*t,3+12*t,'#d58b49',a*.44,1.4);
}
function beast(c,p,a,fx,fy,r){
 const t=clamp(p*1.5),x=-35+38*t;
 const pts=[[x-20,-18],[x-12,-37],[x+3,-29],[x+13,-40],[x+17,-22],[x+25,-13],[x+16,-7],[x-9,-7]];
 fill(c,pts,'#8a9b64',a*.49);line(c,pts,'#dbe8a6',a*.91,1.7,true);
 line(c,[[x-8,-16],[x-3,-18],[x+2,-15]],'#ffeb9b',a,1.5);
 line(c,[[x+9,-17],[x+14,-18],[x+17,-16]],'#ffeb9b',a,1.5);
 for(let j=0;j<(r?2:5);j++){
  const q=j*TAU/5+p*1.9,d=10+33*t;
  glint(c,Math.cos(q)*d,Math.sin(q)*d*.5-4,2.30,'#c8d18d',a*t*.8);
 }
}
function mend(c,p,a,fx,fy,r){
 const t=clamp(p*1.8),rr=12+23*t;
 for(let j=0;j<(r?3:6);j++){
  const q=j*TAU/6+p*4,x=Math.cos(q)*rr,y=-10-t*32+Math.sin(q)*rr*.59;
  line(c,[[x-3,y-2],[x,y+2],[x+4,y-2]],'#6cd6ae',a*.82,1.8);
  glint(c,x,y-5,2,'#caffca',a*.84);
 }
 ellipse(c,0,1,15+26*t,5+10*t,'#87ddb1',a*.59,1.3);
 line(c,[[-9,-20],[9,-20]],'#e5ffcf',a,2);line(c,[[0,-29],[0,-11]],'#e5ffcf',a,2);
}
function vigour(c,p,a,fx,fy,r){
 const t=clamp(p*1.82);
 for(let j=0;j<2;j++){
  const phase=p*4+j*PI;
  const pts=Array.from({length:r?10:20},(_,i)=>{
   const u=i/(r?9:19),q=phase+u*PI*1.45;
   return [Math.cos(q)*(13+24*t),-9-18*u+Math.sin(q)*(4+9*t)];
  });
  line(c,pts,j?'#ffb37e':'#f9dc9a',a*.82,j?2:3);
  glint(c,...pts[pts.length-1],3.7,'#ffeed1',a);
 }
 for(let i=0;i<(r?3:6);i++){
  const q=i*TAU/6+p*1.6;
  glint(c,Math.cos(q)*(14+26*t),Math.sin(q)*(8+7*t)-20,3,'#ffe6a9',a*.68);
 }
}
function sorrow(c,p,a,fx,fy,r){
 const t=clamp(p*1.5),d=15+28*t;
 ellipse(c,0,1,d,5+11*t,'#997bcb',a*.79,1.72);
 for(let i=0;i<(r?3:6);i++){
  const v=i*2.4+p*1.2,x=Math.cos(v)*d,y=Math.sin(v)*d*.48-8;
  const h=15+14*t;
  line(c,[[x-3,y-h],[x+4,y-h*.62],[x-3,y-h*.32],[x+2,y]],'#c7a6ec',a*.86,1.36);
  glint(c,x+1,y-1,3.4,'#8668bf',a);
 }
 line(c,[[-8,-24],[-2,-19],[2,-24],[7,-18]],'#eedcf7',a*.82,1.7);
}
const paint={dance_of_vigour:vigour,sorrow_dance:sorrow,novice_sword:sword,novice_guard:guard,smith_hammer:hammer,oboro_dance:veil,star_mark:mark,solar_wrath:sun,sg_nova:nova,doram_tail:tail,sh_beast:beast,sh_mend:mend,meteor_assault:meteor,ninja_ice:frost,gypsy_card:kiss,sl_kaina:kaina,se_union:union,kagerou_shuriken:shuriken,doram_bite:bite};
export function drawCustomSkillFx(ctx,id,{x,y,from,elapsed,camera=1,reduced=false}={}){
 const route=customSkillFx(id);
 if(!route || !Number.isFinite(elapsed) || elapsed<0 || elapsed>=route.duration ||
    !Number.isFinite(x)||!Number.isFinite(y))return false;
 const z=Number.isFinite(camera)?Math.max(.55,Math.min(1.65,camera)):1;
 const p=elapsed/route.duration, drawP=reduced?.48:p;
 const a=reduced?clamp((1-p)*2)*.75:envelope(p);
 const fx=(Number.isFinite(from?.x)?from.x-x:-1)/z,fy=(Number.isFinite(from?.y)?from.y-y:0)/z;
 ctx.save();
 try {
  ctx.translate(x,y);ctx.scale(z,z);
  ctx.globalCompositeOperation='source-over';
  ctx.lineCap='round';ctx.lineJoin='round';
  if(Object.hasOwn(GENETIC_CART_FX,id))drawGeneticCartFx(ctx,id,drawP,a,reduced);
  else if(Object.hasOwn(GAP_VISUALS,id))drawGapVisual(ctx,id,drawP,a,fx,fy,reduced);
  else paint[id](ctx,drawP,a,fx,fy,reduced);
 } finally {ctx.restore();}
 return true;
}

