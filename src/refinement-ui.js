// Presentation only. It observes the already accepted simulator result.
export function refinementResult(name,before,after){
  if(after==null)return {outcome:'broken',message:`${name} broke. Socketed cards were returned to storage.`};
  if(after>before)return {outcome:'success',message:`${name} refined to +${after}.`};
  if(after<before)return {outcome:'downgraded',message:`${name} fell from +${before} to +${after}.`};
  return {outcome:'unchanged',message:`${name} remains at +${before}.`};
}
const samples=['bs_refine_1.wav','bs_refine_2.wav','bs_refine_success.wav','bs_refine_failed.wav'];
const root='/assets/forge-native/';
let audio,playGeneration=0;
const activeSources=new Set();
export function stopForgeCue(){
  playGeneration++;
  for(const source of activeSources)try{source.stop();}catch{}
  activeSources.clear();
}
const raw=new Map(),decoded=new Map();
function bytes(file,win){
  if(!raw.has(file)){
    const request=win.fetch(root+file)
      .then(res=>{if(!res.ok)throw new Error('Forge audio unavailable');return res.arrayBuffer();})
      .catch(()=>{raw.delete(file);return null;});
    raw.set(file,request);
  }
  return raw.get(file);
}
export function primeForgeAudio(win=globalThis){
  if(!win.fetch)return;
  for(const sample of samples)void bytes(sample,win);
}
export async function playForgeCue(outcome,win=globalThis){
  try{
    const Audio=win.AudioContext||win.webkitAudioContext;
    if(!Audio||!win.fetch||win.document?.hidden)return false;
    stopForgeCue();const generation=playGeneration;
    audio||=new Audio();
    const resume=audio.resume();
    const sequence=[[samples[0],.04,.52],[samples[1],.44,.56],[outcome==='success'?samples[2]:samples[3],.66,outcome==='success'?.55:.58]];
    const pending=sequence.map(([file])=>{
      if(!decoded.has(file)){
        const p=bytes(file,win).then(data=>data?audio.decodeAudioData(data.slice(0)):null)
          .catch(()=>null).then(v=>{if(!v)decoded.delete(file);return v;});
        decoded.set(file,p);
      }
      return decoded.get(file);
    });
    await resume;
    const buffers=await Promise.all(pending);
    if(audio.state!=='running'||generation!==playGeneration||win.document?.hidden)return false;
    const start=audio.currentTime+.015;
    buffers.forEach((buffer,index)=>{
      if(!buffer)return;
      const [,delay,volume]=sequence[index];
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=buffer;gain.gain.value=volume;
      source.connect(gain);gain.connect(audio.destination);
      activeSources.add(source);
      source.onended=()=>{activeSources.delete(source);source.disconnect();gain.disconnect();};
      source.start(start+delay);
    });
    return buffers.some(Boolean);
  }catch{return false;}
}
