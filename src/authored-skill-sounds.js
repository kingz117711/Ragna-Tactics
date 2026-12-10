// Hand-tuned Ragna Tactics sound designs for skills without a verified client
// recording. Each row describes that skill's own transient and tail; none is
// presented as a Ragnarok recording or reuses an unrelated skill's sample.
// Layer: time, duration, source, start Hz, end Hz, amplitude.
// Dry mono at 22.05 kHz, with soft attack/release and deterministic texture.
const cues=Object.freeze({
  so_earth_grave: [[0,.27,'grit',690,90,.74],[.08,.18,'thud',180,55,.62],[.16,.21,'stone',880,220,.42]],
  rk_enchant_blade: [[0,.18,'metal',430,875,.72],[.11,.32,'chime',580,1060,.42]],
  gc_dark_claw: [[0,.15,'air',1880,670,.62],[.08,.23,'metal',580,90,.56],[.13,.18,'grit',850,130,.25]],
  se_lunar_stance: [[0,.24,'chime',277,270,.57],[.10,.34,'tone',416,400,.34],[.20,.38,'air',540,210,.2]],
  se_new_moon_kick: [[0,.11,'air',1010,340,.68],[.08,.21,'thud',170,51,.74],[.08,.23,'chime',520,335,.18]],
  se_full_moon_kick: [[0,.19,'air',490,1720,.52],[.12,.27,'thud',190,55,.67],[.18,.34,'chime',356,748,.37]],
  sre_esha: [[0,.19,'air',400,1180,.37],[.10,.32,'ghost',370,150,.72],[.20,.25,'tone',555,225,.25]],
  sre_soul_curse: [[0,.28,'ghost',345,160,.62],[.09,.32,'ghost',281,90,.5],[.2,.24,'air',755,135,.28]],
  sre_curse_explosion: [[0,.14,'ghost',330,80,.42],[.10,.35,'grit',1500,115,.68],[.13,.29,'thud',157,43,.62]],
  hp_benediction: [[0,.30,'chime',640,688,.51],[.09,.34,'tone',430,516,.5],[.16,.32,'chime',864,931,.34]],
  hp_holy_judgement: [[0,.19,'metal',870,520,.52],[.095,.24,'thud',206,65,.38],[.12,.35,'chime',664,444,.62]],
  ab_oratio: [[0,.40,'chime',392,410,.48],[.09,.38,'tone',523,520,.31],[.19,.39,'chime',659,647,.29]],
  praefatio: [[0,.19,'metal',300,540,.54],[.075,.31,'chime',781,740,.43],[.13,.28,'tone',391,397,.38]],
  professor_spirit_ward: [[0,.25,'ghost',244,385,.49],[.085,.27,'chime',547,590,.44],[.16,.29,'tone',320,330,.27]],
  professor_spirit_transfer: [[0,.18,'ghost',432,248,.5],[.105,.19,'air',876,1190,.21],[.17,.24,'chime',315,640,.52]],
  sniper_mark: [[0,.08,'metal',890,440,.65],[.10,.13,'tone',588,558,.47]],
  cluster_bomb: [[0,.09,'metal',440,150,.61],[.073,.07,'grit',1400,460,.4],[.12,.14,'tone',675,680,.44]],
  ranger_warg_dash: [[0,.13,'thud',143,70,.48],[.085,.21,'air',455,1720,.6],[.16,.15,'thud',138,55,.45]],
  vulcan_arm: [[0,.09,'metal',880,130,.47],[.055,.10,'grit',1390,250,.64],[.12,.11,'grit',1740,290,.63],[.198,.14,'grit',1560,208,.47],[.14,.24,'thud',164,63,.42]],
  arm_cannon: [[0,.11,'metal',590,270,.43],[.07,.27,'thud',200,48,.79],[.07,.32,'grit',2040,195,.54]],
  ac_venom_edge: [[0,.14,'air',1550,330,.57],[.07,.14,'metal',720,220,.42],[.13,.28,'bub',240,115,.48]],
  gx_weapon_blocking: [[0,.12,'metal',910,335,.68],[.06,.24,'tone',357,315,.42]],
  gx_counter_slash: [[0,.10,'metal',775,278,.48],[.07,.20,'air',620,1990,.73],[.10,.20,'metal',520,125,.5]],
  gx_poisoning_weapon: [[0,.20,'metal',406,712,.42],[.12,.27,'bub',165,325,.67],[.21,.2,'air',1080,370,.23]],
  gx_poison_smoke: [[0,.32,'air',1165,380,.64],[.09,.41,'bub',95,168,.34],[.25,.21,'air',440,190,.30]],
  dagger_ambush: [[0,.105,'air',800,1920,.4],[.075,.16,'metal',813,135,.69],[.099,.18,'thud',124,56,.37]],
  sc_shadow_spell: [[0,.23,'ghost',570,312,.56],[.10,.28,'ghost',320,148,.49],[.16,.26,'air',547,195,.24]],
  performer_encore: [[0,.20,'pluck',392,392,.50],[.10,.22,'pluck',493,493,.44],[.22,.28,'pluck',659,659,.58]],
  cultivate_plant: [[0,.19,'grit',778,250,.36],[.06,.25,'pluck',250,382,.41],[.16,.24,'chime',430,820,.39]],
  corrosive_flask: [[0,.17,'air',560,1280,.41],[.13,.12,'metal',1200,240,.48],[.14,.32,'bub',375,92,.59]],
  gen_blood_sucker: [[0,.115,'thud',162,65,.53],[.08,.32,'bub',273,164,.56],[.16,.24,'ghost',179,344,.31]],
  rl_fire_dance: [[0,.09,'grit',1750,297,.63],[.06,.10,'grit',2190,338,.59],[.13,.13,'grit',1685,226,.57],[.07,.26,'air',884,385,.42]],
  rl_round_trip: [[0,.09,'grit',1400,305,.68],[.064,.10,'grit',1680,250,.68],[.132,.10,'grit',1940,330,.66],[.20,.12,'grit',1570,280,.65],[.15,.23,'thud',140,45,.39]],
  ko_shadow_snare: [[0,.12,'metal',668,310,.54],[.07,.32,'ghost',274,100,.48],[.145,.19,'air',900,410,.31]],
});
export const AUTHORED_SKILL_SOUND_IDS=Object.freeze(Object.keys(cues));
export const hasAuthoredSkillSound=id=>Object.hasOwn(cues,id);
const rate=22050, tau=2*Math.PI;
const env=(t,d)=>Math.min(1,t/.012,(d-t)/.043)*Math.exp(-t/d*2.1);
const softPeak=.68;

export function renderAuthoredSkillSound(id){
  if(!hasAuthoredSkillSound(id))return null;
  const layers=cues[id], duration=Math.max(...layers.map(([start,d])=>start+d));
  let seed=String(id).split('').reduce((n,c)=>((n*2654435761)^c.charCodeAt(0))>>>0,17);
  const pcm=new Float32Array(Math.ceil((duration+.025)*rate));
  for(const [on,d,shape,a,b,gain] of layers){
    let phase=0,low=0,prev=0;
    const from=Math.round(on*rate), count=Math.round(d*rate);
    for(let i=0;i<count;i++){
      const t=i/rate, f=a*Math.pow(b/a,i/count);
      phase+=tau*f/rate;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      low+=Math.min(.75,tau*f/rate)*(noise-low);
      const edge=low-prev;prev=low;
      const v=shape==='air'?edge*2.1:shape==='grit'?low*.65+edge*.52+Math.sin(phase)*.13
        : shape==='thud'?Math.sin(phase)*.88+low*.24
        : shape==='metal'? Math.sin(phase)*.38+Math.sin(2.71*phase)*.29+edge*.36
        : shape==='chime'?Math.sin(phase)*.74+Math.sin(2.01*phase)*.19+Math.sin(3.65*phase)*.07
        : shape==='pluck'?Math.sin(phase)*.54+Math.sin(2*phase)*.35*Math.exp(-t*16)+Math.sin(3.02*phase)*.11
        : shape==='ghost'?Math.sin(phase+.48*Math.sin(2.13*phase))* .79+low*.13
        : shape==='bub'?Math.sin(phase+.9*Math.sin(t*55))*.60+low*.35
        : shape==='stone'?Math.sin(phase)*.38+Math.sin(1.63*phase)*.29+edge*.48
        : Math.sin(phase)*.94;
      pcm[from+i]+=v*gain*env(t,d);
    }
  }
  let peak=0;for(const n of pcm)peak=Math.max(peak,Math.abs(n));
  const normalize=peak?Math.min(2,softPeak/peak):1;
  for(let i=0;i<pcm.length;i++)pcm[i]*=normalize;
  return {rate,pcm};
}

export function authoredSkillSoundBuffer(context,id){
  const sound=renderAuthoredSkillSound(id);
  if(!sound||typeof context?.createBuffer!=='function')return null;
  const buffer=context.createBuffer(1,sound.pcm.length,sound.rate);
  buffer.getChannelData(0).set(sound.pcm);
  return buffer;
}
