// Original Ragna Tactics vector cues, not copies of client textures or poses.
// Keep attack, impact and recipient anchoring in the same path as other
// custom FX. The palette/shape rows are authored individually per skill.
const rows={
 sm_bash_guard:['Weapon Block','caster',.53,'shield','#f4ce8c','#6e9ab0',24,2,0],
 pushcart:['Pushcart','caster',.61,'cart','#ffd59a','#8b6047',27,2,0],
 hiding:['Hiding','caster',.52,'veil','#9298a9','#566078',26,6,0],
 sand_attack:['Sand Attack','target',.51,'sand','#edc889','#aa7152',26,12,0],
 spiral_pierce:['Spiral Pierce','target',.54,'spear','#e8f7ef','#6db9bc',36,3,1],
 head_crush:['Head Crush','target',.57,'slash','#ffc8a9','#a84746',38,1,2],
 joint_beat:['Joint Beat','target',.54,'lash','#fff3c1','#c9745e',28,3,2],
 berserk:['Berserk','caster',.80,'pillars','#ffb37d','#ae4238',32,7,0],
 rune_mastery:['Rune Mastery','target',.75,'sigil','#f6d68e','#b98554',30,5,0],
 hundred_spear:['Hundred Spears','target',.72,'spear','#f1f1d9','#ad8668',49,7,2],
 sacrifice_paladin:['Sacrifice','caster',.72,'cross','#fff5ce','#ecaa83',37,4,1],
 shield_spell:['Shield Spell','target',.69,'shield','#f0dfaa','#7aaec9',41,3,2],
 napalm_vulcan:['Napalm Vulcan','target',.77,'pillars','#e2c6ff','#8660ab',35,5,1],
 mystical_amplification:['Mystical Amplification','caster',.74,'sigil','#f9ccff','#985ac7',34,6,1],
 cast_cancel:['Cast Cancel','caster',.49,'cross','#cfefff','#6b99b7',27,4,3],
 magnetic_earth:['Magnetic Earth','target',.81,'snare','#d7d5b5','#737a66',42,6,2],
 double_casting:['Double Casting','caster',.65,'sigil','#aee8ff','#7479c8',31,4,2],
 soul_change:['Soul Change','target',.74,'transfer','#d9eaff','#839dda',35,6,0],
 ankle_snare:['Ankle Snare','target',.71,'snare','#e4dec1','#9b784d',27,5,0],
 true_sight:['True Sight','caster',.63,'mark','#fff1bd','#bc7c4c',31,5,1],
 wind_walk:['Wind Walker','caster',.69,'wind','#e5ffe5','#9cbfa9',36,4,1],
 aimed_bolt:['Aimed Bolt','target',.54,'bolt','#fff0b5','#c8a162',30,1,0],
 power_thrust:['Power Thrust','caster',.62,'spear','#ffdf9a','#c67441',28,3,0],
 cart_termination:['Cart Termination','target',.63,'cart','#ffe1a8','#be7960',39,2,1],
 mado_gear:['Mado Gear','caster',.74,'cart','#bfe4f2','#648da7',42,3,2],
 cloaking:['Cloaking','caster',.57,'veil','#adc3da','#626676',35,8,1],
 dark_illusion:['Dark Illusion','target',.55,'slash','#e6c4fd','#755389',34,2,3],
 venom_impression:['Venom Impression','target',.72,'mark','#e2dba5','#729565',30,6,2],
 back_stab:['Back Stab','target',.49,'slash','#f1dad0','#884f69',28,1,1],
 manhole:['Manhole','target',.65,'snare','#d0bfaa','#474154',34,4,1],
 raging_trifecta:['Raging Trifecta Blow','target',.66,'lash','#ffeece','#cb7a61',34,3,0],
 tiger_knuckle:['Tiger Knuckle Fist','target',.60,'lash','#ffdb8d','#dd744d',37,4,1],
 potion_pitcher:['Potion Pitcher','target',.80,'potion','#f9bbab','#c76e70',31,5,0],
 summon_flora:['Summon Flora','caster',.84,'flora','#e9d68e','#8aab6d',34,5,0],
 creator_acid:['Acid Demonstration','target',.67,'snare','#e5db9b','#9d8751',36,5,3],
 full_chemical_protection:['Full Chemical Protection','caster',.76,'shield','#eff2ba','#83b29f',35,4,3],
 tk_kick:['Taekwon Kick','target',.51,'kick','#fff1ce','#bda47b',29,1,0],
 tk_tornado:['Tornado Kick','caster',.59,'kick','#edf6df','#7bad9c',37,3,1],
 tk_roundhouse:['Roundhouse Kick','target',.53,'kick','#ffde8d','#d69769',33,1,2],
 tk_flying:['Flying Kick','target',.59,'kick','#e4f0ff','#80b8d2',41,2,3],
 gunslinger_pistol:['Single Action','target',.49,'bolt','#fff2cf','#e38e50',25,1,1],
 doram_heal:['Purring Heal','caster',.72,'flora','#fdddcc','#a6c798',27,4,1],
 sn_bolt:['Bolt of Choice','target',.62,'bolt','#eaf3ff','#a18bbb',28,3,2],
 sn_heal:['Novice Aid','caster',.72,'cross','#e6f3c2','#81aa8e',24,3,0],
 ninja_kagebunshin:['Shadow Clone','caster',.73,'veil','#d1c5df','#64668b',39,3,2],
 sl_eske:['Eske','target',.68,'mark','#e0c5ed','#8f6fa9',30,5,3],
 sr_soulcollect:['Soul Collect','caster',.79,'transfer','#ddd9f3','#8a77b4',39,8,1],
 doram_silvervine:['Silvervine','caster',.80,'flora','#f9e9ad','#96b082',29,6,2],
 soul_link:['Soul Link','caster',.81,'transfer','#e1f1ff','#89a5b9',36,6,2],
 echo_song:['Echo Song','caster',.81,'music','#d8ebff','#8c98cf',37,5,0],
};
export const GAP_VISUALS=Object.freeze(Object.fromEntries(Object.entries(rows).map(([id,[label,anchor,duration]])=>
  [id,Object.freeze({label,anchor,duration,origin:'Custom'})])));
const PI=Math.PI, TAU=2*PI, clamp=p=>Math.max(0,Math.min(1,p)), ease=p=>1-(1-clamp(p))**3;
const pol=(x,y,r,a,sy=1)=>[x+Math.cos(a)*r,y+Math.sin(a)*r*sy];
function path(c,points,ink,w,a,closed=false){
 if(a<=0||points.length<2)return;
 c.globalAlpha=clamp(a);c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(...points[0]);
 for(const pt of points.slice(1))c.lineTo(...pt);
 if(closed)c.closePath();c.stroke();
}
function arc(c,x,y,rx,ry,start,end,ink,w,a,rot=0){
 if(a<=0||rx<=0||ry<=0)return;
 c.globalAlpha=clamp(a);c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.ellipse(x,y,rx,ry,rot,start,end);c.stroke();
}
function dot(c,x,y,r,ink,a){
 if(a<=0||r<=0)return;
 c.globalAlpha=clamp(a);c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function point(c,x,y,r,ink,a){path(c,[[x-r,y],[x+r,y]],ink,1,a);path(c,[[x,y-r],[x,y+r]],ink,1,a);}
function ellipse(c,x,y,r,ink,w,a,f=.32){arc(c,x,y,r,r*f,0,TAU,ink,w,a);}
function diamond(c,x,y,r,ink,w,a){path(c,[[x,y-r],[x+r*.63,y],[x,y+r],[x-r*.63,y]],ink,w,a,true);}
function arrow(c,x,y,size,a,ink,width,opacity){
 const u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]];
 path(c,[[x-u[0]*size,y-u[1]*size],[x,y]],ink,width,opacity);
 path(c,[[x-u[0]*size*.43+v[0]*size*.28,y-u[1]*size*.43+v[1]*size*.28],[x,y],[x-u[0]*size*.43-v[0]*size*.28,y-u[1]*size*.43-v[1]*size*.28]],ink,width,opacity);
}
export function drawGapVisual(c,id,p,a,fx,fy,reduced=false){
 const [, , , mode, hi, lo, r, n, v]=rows[id];
 const d=ease(p), q=reduced?.46:p, center=-14, angle=Math.atan2(-fy,-fx);
 if(mode==='shield'){
  for(let i=0;i<n;i++){
   const off=n===2?(i-.5)*23:(i-(n-1)/2)*16, y=-22+i%2*6;
   const size=(18-v*2)*(1+.13*d);
   const poly=[[off-size*.66,y-size*.6],[off,y-size*.85],[off+size*.66,y-size*.6],[off+size*.57,y+size*.30],[off,y+size*.79],[off-size*.57,y+size*.30]];
   path(c,poly,lo,4,a*.36,true);path(c,poly,hi,1.6,a*.87,true);point(c,off,y-1,4,hi,a*.66);
  }
  ellipse(c,0,0,r,lo,1.1,a*.5);
 }else if(mode==='cart'){
  const x=(v===1?-24*(1-d):0), y=-9-v*4,w=r*.72,h=11+v*5;
  path(c,[[x-w,y-h],[x+w,y-h],[x+w-4,y],[x-w+4,y],[x-w,y-h]],hi,2,a);
  for(const side of [-1,1])ellipse(c,x+side*w*.58,y+4,5+v,lo,2,a,.86);
  for(let i=0;i<n+2;i++)path(c,[[x-w-8-q*i*4,y+i*3-8],[x-w+4,y+i*3-8]],hi,1.3,a*.63);
  if(v===2)for(const side of [-1,1])arrow(c,x+side*w,y-h+5,13,side===1?0:PI,hi,1.6,a);
 }else if(mode==='veil'){
  for(let i=0;i<n;i++){
   const theta=TAU*i/n+q*(v+1), rate=.36+i%3*.20;
   const [x,y]=pol(0,-7-q*12,r*rate,theta,.46);
   path(c,[[x-7,y+4],[x-3,y],[x+2,y-3],[x+6,y-3]],i%2?hi:lo,1.05,a*.55);
   if(v===2)diamond(c,x,y-14,6,lo,1.2,a*.57);
  }
  arc(c,0,-10,r*.75,12,.2+p,PI+p,lo,2,a*.43);
 }else if(mode==='sand'){
  for(let i=0;i<n;i++){
   const f=(i+.5)/n, k=Math.max(.05,d)*r*(.7+f*.55);
   const xx=Math.cos(angle)*k*f+Math.cos(2.4*i)*12, yy=center+Math.sin(angle)*k*.3+Math.sin(2.4*i)*10-q*9;
   dot(c,xx,yy,1+(i%4)*.42,i%2?hi:lo,a*(1-f*.45));
  }
 }else if(mode==='spear'||mode==='bolt'){
  const flight=v===1&&mode==='bolt'?.22:.35;
  const theta=mode==='spear'&&v===2?PI/2:angle;
  for(let i=0;i<n;i++){
   const spread=(i-(n-1)/2)*7, phase=reduced?.68:clamp((p-i*.025)/flight);
   const x=mode==='spear'&&v===2?spread:(fx*.58*(1-phase)+spread*Math.sin(theta));
   const y=mode==='spear'&&v===2?-70+58*phase:center+fy*.58*(1-phase)-spread*Math.cos(theta);
   arrow(c,x,y,mode==='bolt'?r*.5:r*.62,theta+.04*(i%3-1),hi,mode==='spear'?1.9:1.4,a);
  }
  if(q>.30)point(c,0,center,r*.30,lo,a*.67);
  if(mode==='spear'&&v===1)arc(c,0,center,r*.48,r*.32,q*TAU,(q+.6)*TAU,lo,2,a*.72);
 }else if(mode==='slash'||mode==='kick'||mode==='lash'){
  for(let i=0;i<n;i++){
   const f=reduced?.56:clamp((p-i*.09)*2.4);
   if(!reduced&&p<i*.09)continue;
   const phase=angle+(v-1.5)*.66+i*.8+(mode==='kick'?q*2.1:0), y=center+i%2*9+(mode==='kick'?5:0);
   if(mode==='lash'){
    const [x1,y1]=pol(0,y-4,r*.62,phase,1.1),[x2,y2]=pol(0,y,r*.81,phase+.64,.66);
    path(c,[[x1,y1],[x1*.34,y],[x2,y2]],lo,4,a*.62);
    path(c,[[x1,y1],[x1*.34,y],[x2,y2]],hi,1.7,a);
   }else{
    arc(c,0,y,r*(.65+.32*f),r*(mode==='kick'?.32:.56),1.8-f*1.14,3.46+f*.45,lo,4,a*.64,phase);
    arc(c,0,y-1,r*(.65+.32*f),r*(mode==='kick'?.32:.56),1.89-f,3.26+f*.39,hi,1.6,a,phase);
   }
  }
  if(q>.35)point(c,0,center,r*.21,hi,a*.64);
 }else if(mode==='pillars'){
  ellipse(c,0,0,r*.8,lo,1.3,a*.68);
  for(let i=0;i<n;i++){
   const f=i/n,height=r*(.65+(i%3)*.18),[x,y]=pol(0,0,r*.80,f*TAU+q*.8,.30);
   path(c,[[x,y],[x-(i%2?5:-5),y-height*.61],[x+4,y-height*(.69+.31*d)]],lo,3.2,a*.56);
   path(c,[[x+1,y-4],[x-(i%2?4:-4),y-height*.54],[x+3,y-height*(.72+.22*d)]],hi,1.2,a*.87);
  }
 }else if(mode==='sigil'||mode==='snare'||mode==='mark'){
  const ground=mode==='snare',cy=ground?0:mode==='mark'?-24:-9,sy=ground?.40:mode==='mark'?.65:.48;
  const rr=r*(ground?.71+d*.29:1);
  ellipse(c,0,cy,rr,lo,2,a*.66,sy);
  const pts=Array.from({length:n},(_,i)=>pol(0,cy,rr*.78,TAU*i/n+(mode==='sigil'?q*.75:.1),sy));
  path(c,pts,hi,1.35,a*.88,true);
  for(const [x,y] of pts)diamond(c,x,y,ground?2.7:4.4,hi,1,a*.72);
  if(mode==='mark')diamond(c,0,cy,8+v*2,hi,1.2,a);
  if(id==='manhole')ellipse(c,0,1,rr*.66,lo,3,a,.35);
  if(id==='creator_acid')for(let i=0;i<n;i++){
   const [x,y]=pol(0,cy,rr*1.18,i*TAU/n+q,.40);
   path(c,[[x*.75,y*.75],[x,y-5],[x*1.17,y+2]],hi,1.3,a*.83);
  }
 }else if(mode==='cross'){
  ellipse(c,0,0,r*.84,lo,1,a*.53);
  for(let i=0;i<n;i++){const [x,y]=pol(0,-9,r*(.42+q*.41),TAU*i/n+q*2,.52);point(c,x,y,3+i%2,hi,a);}
  if(v===3){
   path(c,[[-r*.45,center-r*.46],[0,center],[r*.46,center+r*.46]],hi,2,a);
   path(c,[[r*.45,center-r*.46],[0,center],[-r*.46,center+r*.46]],lo,2,a);
  }else point(c,0,-25,r*.33,hi,a*.82);
 }else if(mode==='transfer'||mode==='wind'||mode==='music'){
  const y=mode==='music'?-18:-10;
  for(let i=0;i<n;i++){
   const shift=i*TAU/n+q*(mode==='music'?2.8:4.6), shrink=mode==='transfer'?1-q*.48:.73+q*.27;
   const [x,py]=pol(0,y-q*12,r*shrink,shift,.48);
   arc(c,0,y+i%2*8,r*shrink,r*.32,shift,shift+1.14,lo,1.35,a*.56);
   if(mode==='transfer')diamond(c,x,py,3.2+i%2,hi,1.2,a*.90);
   else if(mode==='music'){dot(c,x,py,2.2,hi,a);path(c,[[x+2,py],[x+2,py-8],[x+6,py-9]],hi,1.2,a*.87);}
   else path(c,[[x-6,py+4],[x,py],[x+7,py-1]],hi,1.4,a*.82);
  }
 }else if(mode==='potion'){
  const f=reduced?1:ease(p/.44);
  if(f<.999){
   const x=fx*(1-f),y=fy*(1-f)-Math.sin(f*PI)*44-11;
   path(c,[[x-3,y-7],[x+3,y-7],[x+3,y-3],[x+5,y+3],[x+3,y+6],[x-3,y+6],[x-5,y+3],[x-3,y-3]],hi,1.4,a,true);
  }else for(let i=0;i<n;i++){
   const [x,y]=pol(0,-14,r*(.43+q*.38),i*TAU/n,.43);
   point(c,x,y-q*7,4,hi,a*.82);
  }
 }else if(mode==='flora'){
  ellipse(c,0,0,r,lo,1.3,a*.62);
  for(let i=0;i<n;i++){
   const [x,y]=pol(0,-5,r*.78,i*TAU/n+q*.8,.36);
   path(c,[[x,y],[x-2,y-7],[x+2,y-13-q*10]],lo,1.5,a);
   diamond(c,x+2,y-14-q*10,4+i%2,hi,1.05,a*.76);
  }
 }
}
