// Outcome presentation only. It observes the synchronous simulator result.
export function refinementResult(name,before,after){
  if(after==null)return {outcome:'broken',message:`${name} broke. Socketed cards were returned to storage.`};
  if(after>before)return {outcome:'success',message:`${name} refined to +${after}.`};
  if(after<before)return {outcome:'downgraded',message:`${name} fell from +${before} to +${after}.`};
  return {outcome:'unchanged',message:`${name} remains at +${before}.`};
}
let audio;
export function playForgeCue(outcome,win=globalThis){
  try{
    const Audio=win.AudioContext||win.webkitAudioContext;
    if(!Audio)return;
    audio||=new Audio();
    void Promise.resolve(audio.resume()).catch(()=>{});
    const start=audio.currentTime+.025;
    const phases=[[190,0,'triangle',.095],[135,.12,'triangle',.066],
      ...(outcome==='success'?[[554,.27,'sine',.06],[740,.32,'sine',.043],[1109,.37,'sine',.036]]
        : [[315,.27,'triangle',.06],[224,.33,'sine',.04],[145,.40,'sine',.03]])];
    for(const [pitch,offset,type,volume] of phases){
      const osc=audio.createOscillator(),gain=audio.createGain(),t=start+offset;
      osc.type=type;osc.frequency.setValueAtTime(pitch,t);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.12);
      osc.connect(gain);gain.connect(audio.destination);
      osc.start(t);osc.stop(t+.15);osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  }catch{ /* Audio is optional and must never block refining. */ }
}
