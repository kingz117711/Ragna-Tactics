import {keepsCurrentFieldFx,combinesFieldFx,sonicBlowVisualScale} from './field-fx-review.js';
import {glow,cut,arc,spark,spray} from './assassin-light.js';
import {paintSignature} from './assassin-signatures.js';
// Presentation only. All timing comes from the existing event and attack clocks.
// Lengths describe light trails in CSS pixels, never targeting or hit tests.
import {SONIC_BEATS} from './sonic-blow-presentation.js';

const violet=['#12072f','#6318cf','#c161ff','#ffe0ff'];
const blood=['#230328','#920948','#ff3682','#ffe5ff'];
const venom=['#09182b','#055453','#53fc88','#e7ff9b'];
const dusk=['#09051d','#271072','#794afa','#e2cfff'];
const {PI,cos,sin}=Math;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>1-(1-clamp(t))**3;
const jobs=new Set(['thief','assassin','assassinCross','guillotineCross']);
const self=new Set(['meteor_assault_cross','rolling_cutter']);
const styles=new Map();
function style(ids,kind,colors,length,count=0){
  for(const id of ids.split(' '))styles.set(id,{kind,colors,length,count});
}
style('envenom','bite',venom,.47);
style('hiding','sink',dusk,.63);
style('cloaking','flock',dusk,.81);
style('gc_hallucination_walk','phantom',violet,.96);
style('enchant_poison','infuse',venom,.8);
style('gx_poisoning_weapon','cobra',venom,.95);
style('edp','skull',blood,.98);
style('gx_weapon_blocking','parry',violet,.86);
style('sonic_blow','sonic',violet,.94,8);
style('grimtooth','fangs',dusk,.73);
style('meteor_assault','storm',violet,.76,14);
style('meteor_assault_cross','storm',blood,.85,18);
style('soul_destroyer','wave',violet,.5);
style('ac_venom_splasher','toxin',venom,.84);
style('ac_venom_edge','stab',venom,.56,7);
style('gx_poison_smoke','mist',venom,1.04);
style('gc_dark_claw','claw',blood,.74);
style('dark_illusion','blink',dusk,.6);
style('gx_counter_slash','counter',violet,.66,11);
style('cross_impact','cross',violet,.62,10);
style('rolling_cutter','spin',violet,.64,6);
style('cross_ripper_slasher','ripper',blood,.72);

export const isAssassinCast=e=>e.kind==='skill'&&!!e.castName&&styles.has(e.catalogSound)&&!keepsCurrentFieldFx(e.catalogSound);
export const replacesAssassinArt=e=>isAssassinCast(e)&&!combinesFieldFx(e.catalogSound);

function orbit(c,t,ink,kind,small){
  const spin=kind==='spin',storm=kind==='storm';
  const count=small?2:spin?5:storm?4:3;
  for(let j=0;j<count;j++){
    const p=(t-j*.073)/(spin?.68:storm?.49:.62);
    if(p<0||p>=1)continue;
    const direction=storm?-1:j%2&&!spin?-1:1;
    const head=j*2.87+direction*(spin?13.2:8.4)*(1-(1-p)**1.7);
    const r=(spin?194:storm?217:236)*(1-j*.102)*(.64+.36*ease(p*1.85));
    const alpha=clamp(p*11+.28)*clamp((1-p)*3.8);
    arc(c,r,head,direction*(1.6+2.7*sin(p*PI)),sin(j*5)*(storm?.33:.18),9.2-3*p,
      storm&&j%2?blood:ink,alpha);
    if(!small&&j<2)arc(c,r-9,head-.46*direction,direction*2.8,sin(j*5)*(storm?.33:.18),2,ink,alpha*.86);
  }
}

function smoke(c,t,ink,small,poison){
  const spread=poison?117:84;
  for(let i=0;i<(small?6:13);i++){
    const a=i*2.4+t*1.65,r=spread*(.32+.68*ease(t*1.65))*(.55+.45*sin(5*i)**2);
    const x=r*cos(a),y=r*.46*sin(a)-t*t*(i%4)*15;
    const w=21+sin(PI*t)*26;
    glow(c,x,y,w*1.4,w,ink[0],.7);
    glow(c,x,y-4,w,w*.76,ink[1],.74);
    if(poison){
      glow(c,x,y-9,w*.69,w*.58,ink[2],.27+.13*sin(10*t+i));
      spark(c,x,y-(i%5)*14*t,2+4*sin(t*7+i)**2,.35,ink);
    }
  }
}

const angles=[-.67,.55,-.24,1.09,-1.16,.17,.84,-.4,.34,-.88,1.28,-.12];
// The rapid strokes are optical echoes. Only Sonic Blow uses its eight
// explicit contact times. No extra events, hits, numbers or sounds are made.
function flurry(c,style,age,aim,small){
  const {count,kind,length,colors:ink}=style;
  const sonic=kind==='sonic',storm=kind==='storm',cross=kind==='cross';
  const extent=storm?141:sonic?94:kind==='stab'?82:106;
  const window=sonic?.186:.158;
  const finish=sonic?SONIC_BEATS.at(-1):length*.67;
  let peak=0;
  for(let i=0;i<count;i++){
    const beat=sonic?SONIC_BEATS[i]:finish*i/count;
    const u=(age-beat)/window;
    if(u<0||u>=1)continue;
    const pulse=clamp(1-u*2.5);
    peak=Math.max(peak,pulse);
    const tilt=storm?-.92+.41*sin(i*2):
      cross?(i%2?.64:-.64)+.11*cos(i*4):angles[i%angles.length];
    const angle=aim+tilt+u*.095;
    const offset=Math.sin(i*8.2)*13;
    const r=extent*(.72+.3*sin(i*4)**2)*(.77+.29*ease(u*3));
    // Meteor Assault rains across a broad area. Cross Impact converges
    // along two diagonals. All of the echoes collapse onto the real contact.
    const spread=storm?97:cross?48:0;
    const x=-sin(angle)*offset+cos(i*2.4)*spread*(1-u);
    const y=cos(angle)*offset+sin(i*2.4)*spread*.46*(1-u);
    const scale=1-u*.87;
    const bow=(i%2?1:-1)*(sonic?24:8+11*u);
    cut(c,x,y,angle,r,bow,6.6*scale,ink,clamp((1-u)*1.42));
    if(!small&&(sonic||i%2===0))cut(c,x-6,y+7,angle,r*.83,bow*1.7,2*scale,ink,scale*.83);
    if(pulse>.12)spark(c,x,y,(storm?25:17)*pulse,angle,ink);
  }
  if(age>=finish){
    const u=(age-finish)/(length-finish);
    const r=(storm||cross?188:sonic?126:155)*(.72+.28*ease(u*3));
    for(const sign of [-1,1])cut(c,0,0,aim+sign*(cross?.62:.43),r,sign*12,11*(1-u),ink,clamp(1.25-u*1.4));
    peak=Math.max(peak,1.4*(1-u)**2);
    spray(c,u,ink,small);
  }
  if(age>0&&age<finish+.06){
    glow(c,0,0,58,41,ink[2],.55);
    spark(c,0,0,13+peak*20,.65+age*.88,ink);
  }else if(peak>0)spark(c,0,0,32*peak,.76,ink);
}

function paint(c,style,age,aim,small,back,distance){
  const {kind,length,colors:ink}=style;
  const t=age/length;
  const wide=['storm','counter','spin'].includes(kind);
  const mist=kind==='mist'||kind==='toxin',vanish=['sink','flock','phantom','blink'].includes(kind);
  if(back){
    if(kind==='wave')return;
    glow(c,0,0,wide?320:178,wide?180:92,ink[0],wide?.84:.69);
    if(mist||vanish)smoke(c,t,ink,small,mist);
    if(wide){
      c.save();c.beginPath();c.rect(-300,-200,600,188);c.clip();
      orbit(c,t,ink,kind,small);c.restore();
    }
    return;
  }
  if(wide){
    c.save();c.beginPath();c.rect(-300,-12,600,195);c.clip();
    orbit(c,t,ink,kind,small);c.restore();
  }
  c.translate(0,-23);
  if(!style.count)return paintSignature(c,kind,t,ink,aim,distance,small);
  flurry(c,style,age,aim,small);
}

function basic(c,t,seed,critical){
  const a=seed%2?.68:-.68;
  for(let j=0;j<(critical?4:2);j++){
    const p=clamp(t-j*.12);
    if(j&&p===0)continue;
    const angle=a*(j%2?-1:1)+j*.18;
    cut(c,0,0,angle,(critical?78:51)*(1+p*.32),j%2?18:-14,5*(1-p),violet,1-p);
  }
  spark(c,0,0,(critical?39:23)*(1-t),a,violet);
}

export function drawAssassinField(renderer,effects,characters,remainder,back=false){
  if(!effects.length)return;
  const {ctx:c,mapId,camera:{zoom},reducedMotion:{matches:reduced}}=renderer;
  let active=0;
  for(const e of effects){
    if(e.mapId===mapId&&isAssassinCast(e)&&(e.life0??1.1)-e.life<1.05&&++active===3)break;
  }
  if(back&&!active)return;
  for(const e of effects){
    if(e.mapId!==mapId||!(e.life>0))continue;
    const cast=isAssassinCast(e);
    const critical=e.kind==='critical';
    if(!cast&&(back||!(critical||e.kind==='hit')||!e.attackAudioActorId))continue;
    const style=cast?styles.get(e.catalogSound):null;
    const age=(e.life0??1.1)-e.life+remainder-(e.delay??0);
    const duration=cast?style.length:critical?.22:.155;
    if(age<0||age>=duration)continue;
    if(!cast&&!characters.some(a=>a.id===e.attackAudioActorId&&jobs.has(a.job)&&a.mapId===mapId))continue;
    const anchor=cast&&self.has(e.catalogSound)?e.castName:e.assassinTarget||e.classTarget||e.pronteraTarget||e.renewalTarget||e.fieldNativeFx||e;
    const point=renderer.screen(anchor);
    const scale=Math.max(.48,Math.min(1.56,zoom/.78));
    if(point.x< -260*scale||point.x>renderer.width+260*scale||point.y< -190*scale||point.y>renderer.height+200*scale)continue;
    const small=active>=3;
    c.save();
    try{
      if(back)c.setTransform(renderer.dpr,0,0,renderer.dpr,0,0);
      c.translate(point.x,point.y-(cast?2:23)*zoom);
      const size=scale*(small?.7:1)*(e.catalogSound==='sonic_blow'?sonicBlowVisualScale:combinesFieldFx(e.catalogSound)?.88:1);
      c.scale(size,size);
      c.globalAlpha=clamp((1-age/duration)*4)*(reduced?.48:small?.75:1)*(combinesFieldFx(e.catalogSound)?.68:1);
      if(cast){
        const from=renderer.screen(e.castName);
        const dx=point.x-from.x,dy=point.y-from.y;
        const still=style.kind==='wave'?.72:.36;
        paint(c,style,reduced?duration*still:age,Math.atan2(dy,dx),small,back,Math.hypot(dx,dy)/size);
      }else basic(c,reduced?.4:age/duration,e.id,critical);
    }finally{c.restore();}
  }
}

// Replay the equipped actor's original layers at the current native pose.
// Never alter character colours, equipment, collision shapes or selection.
export function drawAssassinEcho(renderer,actor,effects,remainder,draw){
  if(renderer.reducedMotion.matches||!jobs.has(actor.job)||!effects.length)return;
  const e=effects.findLast(v=>v.mapId===renderer.mapId&&isAssassinCast(v)&&v.castName.casterId===actor.id);
  if(!e)return;
  const {kind,length}=styles.get(e.catalogSound);
  if(!['flock','phantom','storm','blink','counter','spin','cross','sonic'].includes(kind))return;
  const t=((e.life0??1.1)-e.life+remainder)/length;
  if(t<0||t>=1)return;
  const c=renderer.ctx;
  for(const sign of [-1,1]){
    const drift=(kind==='phantom'?95:52)*(1-(1-t)**2);
    c.save();c.translate(sign*drift,sign*drift*.13);
    c.globalAlpha*=.32*sin(PI*t);
    glow(c,0,-37,49,78,dusk[0],.88);
    draw();
    c.restore();
  }
}
