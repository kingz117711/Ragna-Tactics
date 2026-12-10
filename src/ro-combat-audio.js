import {authoredSkillSoundBuffer,hasAuthoredSkillSound} from './authored-skill-sounds.js';
import {isDoubleStrafe} from './multi-hit-presentation.js';
import {FALCON_FLIGHT_ID} from './hunter-companion.js';
// Local, browser-only sound for already resolved combat cues. The simulation
// never loads or waits for audio, and effects from other maps are not replayed.
import {customCombatAudioCatalog} from './custom-combat-audio.js';
import synthesizedSkills from './synthesized-skill-audio.json' with {type:'json'};
import classLineSkills from './renewal-class-audio.json' with {type:'json'};
import initialVerifiedSkills from './ro-combat-audio-catalog.json' with {type:'json'};
import expandedVerifiedSkills from './verified-client-audio-expansion.json' with {type:'json'};
const verifiedSkills=Object.freeze({...initialVerifiedSkills,...expandedVerifiedSkills});

const ASSET_ROOT = '/assets/ro-combat-audio/';
const DEFAULT_VOLUME = 0.35;
const NORMAL = 'normal-attack';
// Separate job-tree entries for the same native skill use its native recording.
const ALIASES = { heal_crusader:'heal', blessing_priest:'blessing', sn_magnum:'magnum_break',
  rogue_double_strafe:'double_strafe', gypsy_arrow_vulcan:'arrow_vulcan', sn_cold_bolt:'cold_bolt', sn_bash:'bash', sn_blessing:'blessing',
};
// Borrowings reuse original recordings but aren't native cues for these destination skills.
// The two self-mapped entries keep their archived catalog route while marking source identity.
const BORROWED = Object.freeze({ sm_bash_guard:'endure', napalm_beat:'lightning_bolt', pushcart:'cart_revolution',
  song_of_bravery:'song_of_bravery',high_sanctuary:'high_sanctuary' });
const audioId = id => Object.hasOwn(ALIASES, id) ? ALIASES[id] : id;
const playbackId = id => Object.hasOwn(BORROWED, id) ? BORROWED[id] : id;
// Keep the archived original WAVs intact; the review's faster buff visuals
// use these playback rates at the same single resolved-cast start.
const CAST_ONLY_ORIGINAL = new Set(['great_echo','thorn_trap','rl_anti_material_blast']);
const PLAYBACK_RATE = Object.freeze({ blessing:1.25, angelus:1.45 });
const CORE_SAMPLES = Object.freeze({
  [NORMAL]: [['attack_sword.wav', 0, .63], ['_hit_sword.wav', .045, .48]],
  lightning_bolt: [['_hit_fist1.wav', 0, 1]],
  thunderstorm: [['magician_thunderstorm.wav', 0, 1]],
  fire_bolt: [['ef_firearrow1.wav', 0, .85], ['ef_firehit.wav', .28, .8]],
  heal: [['_heal_effect.wav', 0, .85]],
  blessing: [['ef_blessing.wav', 0, .9]],
});
const ORIGINAL_SAMPLES = Object.freeze({
  ...Object.fromEntries(Object.entries(verifiedSkills).map(([id, {samples}]) =>
    [id, samples.map(({file, delay, gain, hit}) => [file, delay, gain, hit])])),
  ...CORE_SAMPLES,
});
const DIRECT_SAMPLES = Object.freeze({
  ...Object.fromEntries(Object.entries(synthesizedSkills).map(([id,{samples}])=>
    [id,samples.map(({file,delay,gain})=>[file,delay,gain])])),
  ...Object.fromEntries(Object.entries(customCombatAudioCatalog).map(([id,{samples}])=>
    [id,samples.map(({file,delay,gain})=>[file,delay,gain])])),
  ...ORIGINAL_SAMPLES,
});
// Curated class-line audio reuse. Only direct existing donors are eligible;
// no passive/global fallback, recursive aliases, or override of an existing route.
const CLASS_LINE_AUDIO = Object.freeze(Object.fromEntries(Object.entries(classLineSkills).flatMap(([id, {job,donor,donorJob,file,gain}])=>{
  const key=audioId(donor);
  if (Object.hasOwn(DIRECT_SAMPLES,audioId(id)) || Object.hasOwn(BORROWED,id) || Object.hasOwn(BORROWED,key)) return [];
  const samples=(DIRECT_SAMPLES[key]??[]).filter(([clip])=>!file||file===clip)
    .map(([clip,delay,volume])=>Object.freeze([clip,delay,volume*gain]));
  if (!samples.length) return [];
  const source=Object.hasOwn(ORIGINAL_SAMPLES,key)?'native':Object.hasOwn(customCombatAudioCatalog,key)?'custom':'synthesized';
  return [[id,Object.freeze({job,donor,donorJob,source,scope:job===donorJob?'same-job':'inherited',samples:Object.freeze(samples)})]];
})));
const SAMPLES = Object.freeze({
  ...Object.fromEntries(Object.entries(CLASS_LINE_AUDIO).map(([id,{samples}])=>[id,samples])),
  ...DIRECT_SAMPLES,
});
export const classLineCombatAudioRoute = id => Object.hasOwn(CLASS_LINE_AUDIO,id)?CLASS_LINE_AUDIO[id]:null;
export const hasBorrowedCombatAudio = id => Object.hasOwn(BORROWED,id)||Boolean(classLineCombatAudioRoute(id));
export const hasSynthesizedCombatAudio = id => Object.hasOwn(synthesizedSkills,id)||hasAuthoredSkillSound(id);
export const hasCapturedCombatAudio = id => expandedVerifiedSkills[id]?.archive==='Isolated RO client effect capture';
export const hasOriginalCombatAudio = id => !hasCapturedCombatAudio(id)&&!hasBorrowedCombatAudio(id)&&Object.hasOwn(ORIGINAL_SAMPLES, audioId(id));
const filesFor = routes => Object.freeze([...new Set(Object.values(routes).flat().map(([file]) => file))]);
const coreFiles = filesFor({...CORE_SAMPLES,double_strafe:ORIGINAL_SAMPLES.double_strafe});
export const combatAudioFiles = filesFor(ORIGINAL_SAMPLES);
export const hasCombatAudio = id => Object.hasOwn(SAMPLES, playbackId(audioId(id)))||hasAuthoredSkillSound(id);

export function combatAudioCue(effect, mapId) {
  if (!mapId || effect.mapId !== mapId || effect.preview) return null;
  // The engine names a catalog skill only when its cast commits. Art routes
  // are independent: a flourish without sound metadata must not silence a
  // cast's loaded route or let the art trigger on every recipient/hit.
  const explicit = effect.sound ?? (effect.kind==='skill' && effect.castName ? effect.catalogSound : undefined);
  const key = hasCombatAudio(explicit) ? explicit : (effect.sound ?? effect.nativeFx?.id);
  const cue = audioId(key);
  if(cue==='envenom'&&effect.kind!=='status')return null;
  const stage=expandedVerifiedSkills[cue]?.stage;
  if(stage==='contact'&&!(effect.castName&&effect.catalogLanded))return null;
  if(stage==='detonation'&&effect.catalogAudioPhase!=='detonation')return null;
  if(stage==='start'&&effect.catalogAudioStarted&&effect.catalogAudioPhase!=='start')return null;
  // Reused audio is a cast cue only. Recipient artwork, successive hits and
  // procs must not replay a donor just because they carry a matching effect ID.
  if ((classLineCombatAudioRoute(cue) || CAST_ONLY_ORIGINAL.has(cue)) && (effect.kind !== 'skill' || explicit == null)) return null;
  // Recipient effects show the art on each ally; only the explicit cast plays these buffs.
  if (explicit == null && (cue === 'blessing' || cue === 'angelus')) return null;
  if (cue && hasCombatAudio(cue)) return cue;
  return effect.kind === 'hit' || effect.kind === 'critical' ? NORMAL : null;
}

export class RoCombatAudio {
  constructor({
    AudioContextType = globalThis.AudioContext ?? globalThis.webkitAudioContext,
    fetchAsset = globalThis.fetch?.bind(globalThis),
  } = {}) {
    this.AudioContextType = AudioContextType;
    this.fetchAsset = fetchAsset;
    this.volume = DEFAULT_VOLUME;
    this.muted = false;
    this.attacksMuted = false;
    this.attackPlaybackPaused = false;
    this.attackPlaybackEpoch = 0;
    this.mutedCharacters = new Set();
    this.attackSources = new Map();
    this.samples = new Map();
    this.lastCue = new Map();
    this.active = 0;
    this.state = null;
    this.lastId = -1;
  }

  setVolume(value) {
    this.volume = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : DEFAULT_VOLUME;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.setVolume(this.volume);
  }

  isAttackMuted(actorId) {
    return Boolean(actorId && (this.attacksMuted || this.mutedCharacters.has(actorId)));
  }

  setAttackMutes(attacksMuted, mutedCharacters) {
    this.attacksMuted = Boolean(attacksMuted);
    this.mutedCharacters = new Set(mutedCharacters);
    // Stop only newly muted character cues, including delayed multihit samples.
    this.stopAttackSources(actorId => this.isAttackMuted(actorId));
  }

  setAttackPlaybackPaused(paused) {
    paused = Boolean(paused);
    if (paused === this.attackPlaybackPaused) return;
    this.attackPlaybackPaused = paused;
    if (paused) {
      // Already scheduled cues must stop, and a decode from before hiding
      // must not play if this tab becomes visible before its promise settles.
      this.attackPlaybackEpoch++;
      this.stopAttackSources(() => true);
    }
  }

  stopAttackSources(shouldStop) {
    for (const [source, actorId] of this.attackSources) {
      if (shouldStop(actorId)) {
        this.attackSources.delete(source);
        try { source.stop(); } catch {}
      }
    }
  }

  unlock() {
    // Called synchronously from a real gesture; Safari may suspend again.
    if (!this.AudioContextType || !this.fetchAsset) return Promise.resolve(false);
    try {
      if (!this.context) {
        this.context = new this.AudioContextType();
        this.master = this.context.createGain();
        this.master.connect(this.context.destination);
        this.setVolume(this.volume);
      }
      const resumed = this.context.state === 'running' ? undefined : this.context.resume();
      // Keep the first gesture inexpensive; expanded clips are fetched on use.
      if (!this.muted && this.volume) for (const file of coreFiles) this.load(file);
      return Promise.resolve(resumed).then(() => this.context.state === 'running', () => false);
    } catch { return Promise.resolve(false); }
  }

  load(file) {
    if (!this.samples.has(file)) {
      const pending = Promise.resolve()
        .then(() => this.fetchAsset(ASSET_ROOT + file))
        .then(res => {
          if (!res.ok) throw new Error('Audio unavailable');
          return res.arrayBuffer();
        })
        .then(data => this.context.decodeAudioData(data))
        .catch(() => { this.samples.delete(file); return null; });
      this.samples.set(file, pending);
    }
    return this.samples.get(file);
  }

  loadAuthored(id) {
    const key='authored:'+id;
    try{
      if(!this.samples.has(key))this.samples.set(key,authoredSkillSoundBuffer(this.context,id));
      return this.samples.get(key);
    }catch{return null;}
  }

  async play(id, { hits = Infinity, attackActorId = null, impactDelay, variantKey = 0 } = {}) {
    const cue = audioId(id), route = playbackId(cue);
    const context = this.context;
    const attackEpoch = this.attackPlaybackEpoch;
    if (attackActorId && this.attackPlaybackPaused) return false;
    if (!hasCombatAudio(id) || this.muted || this.isAttackMuted(attackActorId) || !this.volume || context?.state !== 'running') return false;
    const now = context.currentTime;
    if (now - (this.lastCue.get(cue) ?? -Infinity) < (cue === NORMAL ? .18 : verifiedSkills[route]?.excerpt ? 2.8 : .12)) return false;
    this.lastCue.set(cue, now);
    const authored=hasAuthoredSkillSound(route)&&!Object.hasOwn(SAMPLES,route);
    const available = (SAMPLES[route]??[[null,0,.70]]).filter(([, , , hit]) => hit == null || hit <= hits);
    // Some native effects choose one of several recordings. Keep the choice
    // presentation-only and stable for a given effect, never draw combat RNG.
    const index = Number.isSafeInteger(variantKey) ? Math.abs(variantKey) : 0;
    const routeSamples = verifiedSkills[route]?.select === 'one' && available.length
      ? [available[index % available.length]] : available;
    const samples = authored?[this.loadAuthored(route)]:await Promise.all(routeSamples.map(([file]) => this.load(file)));
    if (attackActorId && (this.attackPlaybackPaused || attackEpoch !== this.attackPlaybackEpoch)) return false;
    if (this.muted || this.isAttackMuted(attackActorId) || !this.volume || context.state !== 'running' || context.currentTime - now > .4) return false;
    let played = false;
    for (let i = 0; i < samples.length; i++) {
      if (!samples[i] || this.active >= (cue === NORMAL ? 4 : 6)) continue;
      const [, delay, volume] = routeSamples[i];
      let source, gain;
      try {
        source = context.createBufferSource();
        source.buffer = samples[i];
        if (Object.hasOwn(PLAYBACK_RATE, route)) source.playbackRate.value = PLAYBACK_RATE[route];
        gain = context.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(this.master);
        source.start(Number.isFinite(impactDelay) ? Math.max(context.currentTime, now + impactDelay + delay) : context.currentTime + delay);
        this.active++;
        if (attackActorId) this.attackSources.set(source, attackActorId);
        source.onended = () => {
          this.active--;
          this.attackSources.delete(source);
          source.disconnect();
          gain.disconnect();
        };
        played = true;
      } catch { source?.disconnect(); gain?.disconnect(); }
    }
    return played;
  }

  observe(state, mapId) {
    if (state !== this.state) {
      this.state = state;
      this.lastId = state.nextId - 1;
      return;
    }
    const cues = new Map();
    for (const effect of state.effects) {
      if (effect.preview || effect.id <= this.lastId) continue;
      this.lastId = effect.id;
      // Do not emit old effects during transition, catch-up, or focus recovery.
      if ((effect.life0 ?? 1.1) - effect.life > .24) continue;
      const cue = combatAudioCue(effect, mapId);
      const attackActorId = effect.attackAudioActorId ?? null;
      // Filter before shared-cue throttling so a silent member cannot consume
      // the one normal-hit cue another member should be heard playing.
      if (!cue || this.isAttackMuted(attackActorId)) continue;
      const hits = isDoubleStrafe(effect.catalogSound)
        ? (effect.damageVolley?.targets[0]?.packets.length ?? 0)
        : effect.nativeFx?.hits ?? Infinity;
      const prior = cues.get(cue);
      if (!prior || hits > prior.hits || (hits === prior.hits && !attackActorId)) {
        const options={hits,attackActorId}, flight=effect.customFx;
        if(isDoubleStrafe(effect.catalogSound))options.impactDelay=Math.min(0,effect.life-(effect.life0??1.1));
        if(verifiedSkills[playbackId(cue)]?.select==='one')options.variantKey=effect.id;
        // Start the shared original falcon clip at contact, not launch.
        if(flight?.id===FALCON_FLIGHT_ID&&Number.isFinite(flight.impact))
          options.impactDelay=Math.max(0,flight.impact-((effect.life0??1.1)-effect.life));
        cues.set(cue,options);
      }
    }
    for (const [cue, options] of cues) if (cue !== NORMAL) void this.play(cue, options);
    if (cues.has(NORMAL)) void this.play(NORMAL, cues.get(NORMAL));
  }
}

export const combatAudio = new RoCombatAudio();
