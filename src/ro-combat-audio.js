// Local, browser-only sound for already resolved combat cues. The simulation
// never loads or waits for audio, and effects from other maps are not replayed.
import {customCombatAudioCatalog} from './custom-combat-audio.js';
import verifiedSkills from './ro-combat-audio-catalog.json' with {type:'json'};

const ASSET_ROOT = '/assets/ro-combat-audio/';
const DEFAULT_VOLUME = 0.35;
const NORMAL = 'normal-attack';
const ALIASES = { heal_crusader: 'heal', blessing_priest: 'blessing', sn_magnum:'magnum_break' };
const audioId = id => Object.hasOwn(ALIASES, id) ? ALIASES[id] : id;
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
    [id, samples.map(({file, delay, gain}) => [file, delay, gain])])),
  ...CORE_SAMPLES,
});
const SAMPLES = Object.freeze({
  ...Object.fromEntries(Object.entries(customCombatAudioCatalog).map(([id,{samples}])=>
    [id,samples.map(({file,delay,gain})=>[file,delay,gain])])),
  ...ORIGINAL_SAMPLES,
});
export const hasOriginalCombatAudio = id => Object.hasOwn(ORIGINAL_SAMPLES, audioId(id));
const filesFor = routes => Object.freeze([...new Set(Object.values(routes).flat().map(([file]) => file))]);
const coreFiles = filesFor(CORE_SAMPLES);
export const combatAudioFiles = filesFor(ORIGINAL_SAMPLES);
export const hasCombatAudio = id => Object.hasOwn(SAMPLES, audioId(id));

export function combatAudioCue(effect, mapId) {
  if (!mapId || effect.mapId !== mapId || effect.preview) return null;
  const cue = audioId(effect.sound ?? effect.nativeFx?.id);
  if (cue && Object.hasOwn(SAMPLES, cue)) return cue;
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

  async play(id) {
    const cue = audioId(id);
    const context = this.context;
    if (!Object.hasOwn(SAMPLES, cue) || this.muted || !this.volume || context?.state !== 'running') return false;
    const now = context.currentTime;
    if (now - (this.lastCue.get(cue) ?? -Infinity) < (cue === NORMAL ? .18 : .12)) return false;
    this.lastCue.set(cue, now);
    const samples = await Promise.all(SAMPLES[cue].map(([file]) => this.load(file)));
    if (this.muted || !this.volume || context.state !== 'running' || context.currentTime - now > .4) return false;
    let played = false;
    for (let i = 0; i < samples.length; i++) {
      if (!samples[i] || this.active >= (cue === NORMAL ? 4 : 6)) continue;
      const [, delay, volume] = SAMPLES[cue][i];
      let source, gain;
      try {
        source = context.createBufferSource();
        source.buffer = samples[i];
        gain = context.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        gain.connect(this.master);
        source.start(context.currentTime + delay);
        this.active++;
        source.onended = () => { this.active--; source.disconnect(); gain.disconnect(); };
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
    const cues = new Set();
    for (const effect of state.effects) {
      if (effect.preview || effect.id <= this.lastId) continue;
      this.lastId = effect.id;
      // Do not emit old effects during transition, catch-up, or focus recovery.
      if ((effect.life0 ?? 1.1) - effect.life > .24) continue;
      const cue = combatAudioCue(effect, mapId);
      if (cue) cues.add(cue);
    }
    for (const cue of cues) if (cue !== NORMAL) void this.play(cue);
    if (cues.has(NORMAL)) void this.play(NORMAL);
  }
}

export const combatAudio = new RoCombatAudio();
