import {accessoryPose} from './costume-collection.js';
import { JOBS, MONSTERS, PLACED_MONSTERS, GEAR_ITEMS, combatJob, dualDaggersEquipped } from './data.js';
import {accessoryLayerIds,hairLayerId,isAdditionalHairLayer,supportsWardrobe,supportsWardrobeAccessories,recoveredWardrobePiece,wardrobePieceCacheKey,transferredWardrobePiece} from './wardrobe.js';
import {expandedWardrobeModel,expandedWardrobeLayer as expandedLayer} from './expanded-wardrobe.js';
import {outfitDye,outfitPalette,recolourOutfitPixels} from './outfit-dyes.js';
import {validReleaseId} from './release-watch.js';
import {nativeHairSourceId,customHairPalette,recolourHairPixels} from './tactics-hair-dyes.js';
const image = src => new Promise((resolve, reject) => {
  const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(new Error('Could not load sprite: ' + src)); im.src = src;
});
const cosmeticMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const CORE_WARDROBE_PIECES = /^(?:piece-(?:halo|catEars|ribbon|glasses|mask|flower|wings)-[mf])$/;
const json = async src => { const r = await fetch(src); if (!r.ok) throw new Error('Missing asset: ' + src); return r.json(); };
// Frame index for one attack action playing at `ms`. Attack actions resolve and
// then hold their final frame instead of looping, so the recovery poses are
// actually seen; idle/walk pass loop = true.
export function attackFrameIndex(count, delay, ms, loop = false) {
  const step = Math.max(0, Math.floor(ms / Math.max(1, delay)));
  return loop ? step % count : Math.min(count - 1, Math.max(0, step));
}


// Weapon overlays. The client only draws a held weapon during an attack motion, so the
// overlays are attack-only atlases keyed `weapon-<job>-<sex>-<family>`. A class that has no
// sprite for the equipped item's weapon type falls back along the same order the client
// does (a two-hander is carried as a sword, a katar as a dagger) and then to its own hands.
const WEAPON_FAMILIES = {
  'One-Handed Sword': 'sword', 'Two-Handed Sword': 'twohand', 'Dagger': 'dagger',
  'Spear': 'spear', 'One-Handed Spear': 'spear', 'Two-Handed Spear': 'spear',
  'One-Handed Axe': 'axe', 'Two-Handed Axe': 'axe', 'Mace': 'mace', 'Rod': 'rod',
  'Two-Handed Rod': 'staff', 'Book': 'book', 'Katar': 'katar', 'Knuckle': 'knuckle',
  'Bow': 'bow', 'Whip': 'whip', 'Instrument': 'instrument', 'Musical Instrument': 'instrument',
  'Revolver': 'gun', 'Rifle': 'gun', 'Gatling Gun': 'gun', 'Shotgun': 'gun',
  'Grenade Launcher': 'gun', 'Huuma Shuriken': 'shuriken',
};
const WEAPON_FALLBACK = {
  twohand: ['sword'], staff: ['rod'], katar: ['dagger'], book: ['rod'], spear: ['axe'],
  shuriken: ['dagger'], knuckle: ['mace'], whip: [], instrument: [],
  axe: ['mace'], mace: ['sword'], gun: [],
};
const TRAINING_FAMILY = {
      archer:'bow', hunter:'bow', bard:'bow', dancer:'bow', rogue:'dagger',
      mage:'rod', wizard:'rod', sage:'rod', priest:'mace', acolyte:'mace',
      assassin:'katar', thief:'dagger', knight:'sword', swordsman:'sword',
      crusader:'sword', merchant:'axe', blacksmith:'axe', alchemist:'axe',
      gunslinger:'gun', rebellion:'gun', ninja:'dagger', kagerou:'dagger', oboro:'dagger',
      novice:'dagger', superNovice:'dagger', monk:'knuckle', soulLinker:'rod', soulReaper:'rod',
    };
export function weaponFamily(kind) { return WEAPON_FAMILIES[kind] || null; }
// Which baked attack motion a body swings with. The class pack exports one route set per
// motion (`fist`, `thrust`, `swing`, `aimed`) so the equipped weapon's pose is used instead
// of a single pose decided at import time.
export function weaponMotion(kind) {
  return familyMotion(weaponFamily(kind));
}
function familyMotion(family) {
  if (!family) return 'swing';
  return { spear:'aimed', bow:'aimed', gun:'aimed', book:'aimed', knuckle:'aimed',
    shuriken:'aimed', staff:'swing' }[family] || 'swing';
}
const soulWeaponMotion=(job,sex,family)=>(job===4049||job===4240)&&['rod','dagger'].includes(family)
  ? ((family==='rod')===(sex==='f')?'aimed':'swing') : null;
export function attackRoute(body, stance, direction, kind, family = weaponFamily(kind), job = null, sex = null) {
  if (stance !== 'attack') return stance + direction;
  const nativeNoviceMotion = job === 23 && sex === 'm' && ['sword','rod'].includes(family) ? 'aimed' : null;
  const nativeGxMotion = job === 4059 && ['katar','pairedDagger'].includes(family) ? 'aimed' : null;
  const motion = nativeGxMotion || nativeNoviceMotion || soulWeaponMotion(job,sex,family) || (family ? familyMotion(family) : 'fist');
  for (const candidate of [motion, 'attack', 'swing', 'aimed', 'fist', 'thrust']) {
    if (body?.metadata.actions?.[candidate + direction]) return candidate + direction;
  }
  return 'attack' + direction;
}

// Pin both sources: the detached upper weapon islands are in only these atlas
// versions. Shift both rectangles down equally, so the attached blade stays put.
const GX_FEMALE_WEAPON_TRIMS = {
  'weapon-4059-f-pairedDagger': {
    meta: 'poses-1f122aeaffb1e2382bb7.json', image: 'atlas-83d0b81ccca34e684b41.png',
    rows: {3:4,26:4},
  },
  'weapon-4059-f-katar': {
    meta: 'poses-1522d2c0a0c02c252f6d.json', image: 'atlas-4875a23d80ff4bfa9ffc.png',
    rows: {3:4,4:5,5:12,27:4,28:5,29:12},
  },
};
function trimDetachedGxWeapon(key, record, poses) {
  const trim = GX_FEMALE_WEAPON_TRIMS[key];
  if (!trim || record.meta !== trim.meta || record.image !== trim.image) return poses;
  return poses.map((pose,index) => {
    const top = trim.rows[index], layer = pose[0];
    if (!top || pose.length !== 1 || layer?.[7] !== 'weapon' || layer[3] <= top) return pose;
    const [sx,sy,w,h,x,y,z,name] = layer;
    return [[sx,sy+top,w,h-top,x,y+top,z,name]];
  });
}

export class Sprites {
  constructor() { this.assets = new Map(); this.portraits = new Map(); this.heroFrames = new Map();
    this.attackLengths = new Map(); this.index = null; this.cosmeticLayers=new Map(); this.cosmeticLoads=new Map(); this.cosmeticMetadata=new Map(); this.cosmeticErrors=new Set(); this.expandedHairLoads=new Map(); this.expandedHairAtlases=new Map(); this.expandedHairErrors=new Set(); }
  async init() {
    // Stable asset manifests used to be cached as immutable. A different
    // deployment gets a new manifest URL even if the old one is still cached.
    const release=globalThis.document?.querySelector('meta[name="ragna-release"]')?.content;
    this.index = await json(validReleaseId(release)?`/assets/index.json?build=${release}`:'/assets/index.json');
    await Promise.all(Object.entries(this.index.wardrobe).map(async ([key, rec]) => {
      const [metadata, atlas] = await Promise.all([json('/assets/wardrobe/' + rec.meta), image('/assets/wardrobe/' + rec.image)]);
      // V2 permits either inline poses or a shared layer table. Preserve both.
      if (metadata.layers) metadata.poses = metadata.poses.map(pose => pose.map(i => metadata.layers[i]));
      this.assets.set(key, { metadata, atlas });
    }));
    // Class pack: native bodies for every job the shipped wardrobe does not cover. Same
    // format and its own directory, so a missing pack simply falls back to the parent job.
    // Weapon overlays share the directory and are loaded on first use: a scene only ever
    // shows a handful of weapon types, and there are dozens of them.
    const weapons = [];
    await Promise.all(Object.entries(this.index.classWardrobe || {}).map(async ([key, rec]) => {
      if (key.startsWith('weapon-')) { weapons.push([key, rec]); return; }
      const [metadata, atlas] = await Promise.all([json('/assets/wardrobe/classes/' + rec.meta), image('/assets/wardrobe/classes/' + rec.image)]);
      if (metadata.layers) metadata.poses = metadata.poses.map(pose => pose.map(i => metadata.layers[i]));
      this.assets.set(key, { metadata, atlas });
    }));
    this.fallenRecords = new Map(Object.entries((await json('/assets/fallen/catalog.json')).assets));
    this.fallenLoads = new Map();
    this.weaponRecords = new Map(weapons);
    this.weaponLoads = new Map();
    this.dungeonMobs=await json('/assets/dungeon-mobs/catalog.json');
    Object.assign(this.index.monsters,this.dungeonMobs);
    this.monsterLoads = new Map();
    await Promise.all(PLACED_MONSTERS.filter(kind=>!this.dungeonMobs[MONSTERS[kind].sprite]).map(kind => this.loadMonster(MONSTERS[kind].sprite)));
    // Decorative ground tiles and anchored scenery props. Optional by design:
    // a build without them still renders the procedural ground fallback.
    const terrain = this.index.terrain;
    if (terrain) {
      await Promise.all([
        ...Object.entries(terrain.tiles).map(async ([name, rec]) => {
          this.assets.set('tile-' + name, await image('/assets/' + rec.file));
        }),
        ...Object.entries(terrain.props).map(async ([name, rec]) => {
          this.assets.set('prop-' + name, await image('/assets/' + rec.file));
        }),
      ]);
    }
  }
  tile(name) { return this.assets.get('tile-' + name) || null; }
  async loadMonster(id) {
    if (!this.monsterLoads) this.monsterLoads = new Map();
    if (!this.monsterLoads.has(id)) {
      const record = this.index.monsters[id];
      if (!record) throw new Error('Missing native monster: ' + id);
      const file = this.dungeonMobs?.[id] ? (record.sharedTexture || 'dungeon-mobs/'+id+'.webp') : 'mobs/'+record.texture.split('/').pop();
      const loading = image('/assets/' + file).then(atlas => {
        const asset = { record, atlas };
        this.assets.set('mob-' + id, asset);
        return asset;
      }).catch(error => { this.monsterLoads.delete(id); throw error; });
      this.monsterLoads.set(id, loading);
    }
    return this.monsterLoads.get(id);
  }
  prop(name) { return this.assets.get('prop-' + name) || null; }
  // Load (once) the overlay a body holds for one weapon family, honouring the client's own
  // fallback order when that body has no art for the exact type.
  async weapon(job, sex, family) {
    if (!family || !this.weaponRecords) return null;
    const order = [family, ...(WEAPON_FALLBACK[family] || [])];
    for (const candidate of order) {
      const key = `weapon-${job}-${sex}-${candidate}`;
      const record = this.weaponRecords.get(key);
      if (!record) continue;
      if (!this.weaponLoads.has(key)) {
        this.weaponLoads.set(key, Promise.all([json('/assets/wardrobe/classes/' + record.meta),
          image('/assets/wardrobe/classes/' + record.image)]).then(([metadata, atlas]) => {
          if (metadata.layers) metadata.poses = metadata.poses.map(pose => pose.map(i => metadata.layers[i]));
          metadata.poses = trimDetachedGxWeapon(key, record, metadata.poses);
          const asset = { metadata, atlas };
          this.assets.set(key, asset);
          return asset;
        }).catch(error => { this.weaponLoads.delete(key); throw error; }));
      }
      return this.weaponLoads.get(key);
    }
    return null;
  }
  async recoveredWardrobeLayer(id,{retry=false,native=null}={}) {
    const key=wardrobePieceCacheKey(native,id);
    if(this.cosmeticLayers.has(key))return this.cosmeticLayers.get(key);
    if(this.cosmeticLoads.has(key))return this.cosmeticLoads.get(key);
    if(this.cosmeticErrors.has(key)&&!retry)throw Error('Costume layer is unavailable.');
    this.nativeCostumeFit??=new Map();
    const sex=id.slice(-1), work=(async()=>{
      let pack=this.nativeCostumeFit.get(sex);
      if(!pack){
        pack=(async()=>{
          const release=globalThis.document?.querySelector('meta[name="ragna-release"]')?.content;
          const dir='/assets/wardrobe-native-recovery/';
          const m=await json(dir+'catalog.json?checkpoint='+encodeURIComponent(validReleaseId(release)?release:'source'));
          const r=m.field?.[sex];
          if(!r||!/^native-field-[mf]-[a-f0-9]{12}\.json$/.test(r.meta)||!/^native-shared-[a-f0-9]{20}\.webp$/.test(r.atlas))
            throw Error('The recovered costume layout is missing.');
          const [poses,atlas]=await Promise.all([json(dir+r.meta),image('/assets/tavern-37ce29448945/'+r.atlas)]);
          return {poses,atlas};
        })().catch(e=>{this.nativeCostumeFit.delete(sex);throw e;});
        this.nativeCostumeFit.set(sex,pack);
      }
      const {poses,atlas}=await pack, metadata=poses[id];
      if(!metadata)throw Error('The recovered costume piece is missing.');
      const layer={metadata,atlas,id};
      this.cosmeticErrors.delete(key);this.cosmeticLayers.set(key,layer);return layer;
    })().catch(e=>{this.cosmeticErrors.add(key);throw e;}).finally(()=>this.cosmeticLoads.delete(key));
    this.cosmeticLoads.set(key,work);return work;
  }
  async wardrobeLayer(id,{retry=false,native=null}={}) {
    if(recoveredWardrobePiece(native,id))return this.recoveredWardrobeLayer(id,{retry,native});
    id=nativeHairSourceId(id);
    if(this.assets.has(id))return this.assets.get(id);
    if(this.cosmeticLayers.has(id)){
      const layer=this.cosmeticLayers.get(id);
      this.cosmeticLayers.delete(id);this.cosmeticLayers.set(id,layer);
      return layer;
    }
    if(this.cosmeticLoads.has(id))return this.cosmeticLoads.get(id);
    if(this.cosmeticErrors.has(id)&&!retry)throw Error('Costume layer is unavailable.');
    const pending=(async()=>{
      const release=globalThis.document?.querySelector('meta[name="ragna-release"]')?.content;
      const extraHair=isAdditionalHairLayer(id);
      const path=extraHair?'/assets/cosmetic-hair/':'/assets/cosmetic-wardrobe/';
      const extraPiece=id.startsWith('piece-')&&!CORE_WARDROBE_PIECES.test(id);
      const catalogKey=extraHair?'additionalHairCatalog':extraPiece?'additionalPieceCatalog':'cosmeticCatalog';
      const manifest=extraPiece?'extra-accessories-v1.json':'catalog.json';
      if(!this[catalogKey])this[catalogKey]=json(path+manifest+(validReleaseId(release)?'?build='+release:''))
        .catch(error=>{this[catalogKey]=null;throw error;});
      const catalog=await this[catalogKey];
      const rec=Object.hasOwn(catalog.assets??{},id)?catalog.assets[id]:null;
      if(!rec||!/^poses-[a-f0-9]{20}\.json$/.test(rec.meta)||!/^atlas-[a-f0-9]{20}\.png$/.test(rec.image))
        throw Error('Unrecognized costume layer.');
      // All dyes of a hairstyle share pose metadata. Decode it once, while
      // loading only the selected image. A failed read is retryable.
      const metaPath=path+rec.meta, cached=this.cosmeticMetadata.get(metaPath);
      const poses=cached??json(metaPath).then(m=>{
        if(m.layers)m.poses=m.poses.map(pose=>pose.map(i=>m.layers[i]));
        return m;
      }).catch(error=>{
        if(this.cosmeticMetadata.get(metaPath)===poses)this.cosmeticMetadata.delete(metaPath);
        throw error;
      });
      this.cosmeticMetadata.delete(metaPath);this.cosmeticMetadata.set(metaPath,poses);
      if(this.cosmeticMetadata.size>64)this.cosmeticMetadata.delete(this.cosmeticMetadata.keys().next().value);
      const [metadata,atlas]=await Promise.all([poses,image(path+rec.image)]);
      const layer={metadata,atlas,id};
      this.cosmeticErrors.delete(id);this.cosmeticLayers.set(id,layer);
      // Keep selected accessories hot; bound the number of recent hair variants.
      const hairIds=[...this.cosmeticLayers.keys()].filter(key=>key.startsWith('hair-'));
      if(hairIds.length>24)this.cosmeticLayers.delete(hairIds[0]);
      return layer;
    })().catch(error=>{this.cosmeticErrors.add(id);throw error;}).finally(()=>this.cosmeticLoads.delete(id));
    this.cosmeticLoads.set(id,pending);
    return pending;
  }
  async expandedWardrobeLayer(id,{retry=false}={}){
    const v=expandedWardrobeModel(id);
    if(!v)throw Error('Unrecognized expanded hairstyle.');
    if(v.style==='2-0')return {id,atlas:null};
    const key=v.model.atlas;
    if(this.expandedHairAtlases.has(key))return {id,...this.expandedHairAtlases.get(key)};
    if(this.expandedHairErrors.has(key)&&!retry)throw Error('Expanded hair art is unavailable.');
    if(!this.expandedHairLoads.has(key)){
      const path=v.model.fit?'/assets/cosmetic-hair/':'/assets/cosmetic-wardrobe/';
      const work=Promise.all([image(path+key),v.model.fit?json(path+v.model.fit):v.model])
        .then(([atlas,model])=>{const data={atlas,model};this.expandedHairErrors.delete(key);this.expandedHairAtlases.set(key,data);return data;})
        .catch(error=>{this.expandedHairErrors.add(key);throw error;})
        .finally(()=>this.expandedHairLoads.delete(key));
      this.expandedHairLoads.set(key,work);
    }
    return {id,...await this.expandedHairLoads.get(key)};
  }
  heroFrame(job, sex, route, body, hair, bodyIndex, hairIndex, weapon = null, weaponFamily = null, hairKey = '', accessories = [], detachedHead = null, dye = 0) {
    const bodyKey='base-'+job+'-'+sex;
    const pin=(this.index.wardrobe?.[bodyKey]||this.index.classWardrobe?.[bodyKey])?.image;
    const palette=dye?outfitPalette(job,sex,pin,dye):null;
    const hairPalette=customHairPalette(hairKey);
    const cacheKey = [job,sex,route,weaponFamily??'bare',bodyIndex,hairIndex,hairKey,palette?dye:0,...accessories.map(p=>[p.id,p.index,...(p.transfer?.slice(2)??[])].join(':'))].join('/');
    const cached = this.heroFrames.get(cacheKey);
    if (cached) {
      this.heroFrames.delete(cacheKey); this.heroFrames.set(cacheKey, cached);
      return cached;
    }
    const anchor = this.index.anchor;
    const layers = [...body.metadata.poses[bodyIndex].filter(layer=>!detachedHead||layer[7]!=='head').map(layer => [layer, body.atlas]),
      ...(detachedHead?[[detachedHead.layer,detachedHead.atlas]]:[]),
      ...(hairIndex === null ? [] : hair.metadata.poses[hairIndex].map(layer => [layer, hair.atlas])),
      ...(weapon ? weapon.metadata.poses[weapon.index].map(layer => [layer, weapon.atlas]) : []),
      ...accessories.flatMap(p=>p.metadata.poses[p.index].map(layer=>{
        if(!p.transfer)return [layer,p.atlas];
        const [,,dx,dy,dz]=p.transfer,[x,y,w,h,u,v,z,slot]=layer;
        return [[x,y,w,h,u+dx,v+dy,z+dz,slot],p.atlas];
      }))]
      .sort((a, b) => a[0][6] - b[0][6]);
    const left = Math.floor(Math.min(...layers.map(([p]) => p[4] - anchor[0])));
    const top = Math.floor(Math.min(...layers.map(([p]) => p[5] - anchor[1])));
    const right = Math.ceil(Math.max(...layers.map(([p]) => p[4] - anchor[0] + p[2])));
    const bottom = Math.ceil(Math.max(...layers.map(([p]) => p[5] - anchor[1] + p[3])));
    const canvas = document.createElement('canvas'); canvas.width = right - left; canvas.height = bottom - top;
    const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
    for (const [p, atlas] of layers) {
      const [x,y,w,h,u,v]=p, dx=u-anchor[0]-left, dy=v-anchor[1]-top;
      const tintHair=hairPalette&&((p[7]==='hair'&&atlas===hair?.atlas)||(p[7]==='head'&&atlas===detachedHead?.atlas));
      if(tintHair||(palette&&atlas===body.atlas&&p[7]==='body')){
        const tile=document.createElement('canvas');tile.width=w;tile.height=h;
        const tint=tile.getContext('2d',{willReadFrequently:true});
        tint.drawImage(atlas,x,y,w,h,0,0,w,h);
        const pixels=tint.getImageData(0,0,w,h);
        if(tintHair)recolourHairPixels(pixels.data,hairPalette);
        else recolourOutfitPixels(pixels.data,palette);
        tint.putImageData(pixels,0,0);
        ctx.drawImage(tile,dx,dy);
      }else ctx.drawImage(atlas,x,y,w,h,dx,dy,w,h);
    }
    const frame = { canvas, left, top };
    this.heroFrames.set(cacheKey, frame);
    if (this.heroFrames.size > 128) this.heroFrames.delete(this.heroFrames.keys().next().value);
    return frame;
  }
  // Attack playback. RO sprites fire one swing per weapon delay and hold the
  // recovery frames between swings; the renderer passes `swing` = elapsed ms since
  // the attack started, so the frame maths mirrors that instead of looping the
  // whole 9-frame action forever (which also restarted the wind-up mid-swing).
  attackFrames(action) { return action.frames.length; }
  // The weapon item this adventurer has equipped, or the training default.
  equipped(c) {
    const worn = c?.gear?.weapon;
    if (!worn) return null;
    return GEAR_ITEMS[typeof worn === 'string' ? worn : worn.itemId] || null;
  }
  // Resolve before loading: fallback art can use a different body motion.
  // Bare training characters use a class-appropriate native training sprite.
  weaponChoice(c, job) {
    const item = this.equipped(c);
    const preferred = item ? weaponFamily(item.kind) : TRAINING_FAMILY[combatJob(c.job)];
    if (!preferred) return null;
    if (job===4059 && dualDaggersEquipped(c) && this.weaponRecords?.has(`weapon-${job}-${c.sex}-pairedDagger`)) return 'pairedDagger';
    return [preferred, ...(WEAPON_FALLBACK[preferred] || [])].find(family =>
      this.weaponRecords?.has(`weapon-${job}-${c.sex}-${family}`)) || null;
  }
  heldFamily(c, job) {
    const family = this.weaponChoice(c, job);
    if (!family) return null;
    const key = `weapon-${job}-${c.sex}-${family}`;
    if (this.assets.has(key)) return family;
    this.weapon(job, c.sex, family).catch(() => {});
    return null;
  }
  // Native action duration: combat timing stays in the simulation; the renderer
  // uses this duration for stationary playback without accelerating frames.
  attackMs(c) {
    let visualClass = c.job;
    while (visualClass && !this.assets.has(`base-${JOBS[visualClass]?.native}-${c.sex}`)) visualClass = JOBS[visualClass]?.parent;
    const job = JOBS[visualClass || 'novice'].native;
    // Cached per outfit and direction: this runs for every unit on screen.
    const held = this.weaponChoice(c, job);
    const key = `${job}:${c.sex}:${c.direction || 0}:${held || 'bare'}`;
    if (this.attackLengths.has(key)) return this.attackLengths.get(key);
    const body = this.assets.get(`base-${job}-${c.sex}`);
    const action = body?.metadata.actions[attackRoute(body, 'attack', c.direction || 0, this.equipped(c)?.kind, held, job, c.sex)];
    const ms = action ? action.frames.length * action.delay : 900;
    this.attackLengths.set(key, ms);
    return ms;
  }
  hero(ctx, c, ms, stance = c.stance, direction = c.direction, scale = 0.7, tryOn = null, cosmeticTime = ms, pose = null) {
    // Fall back to the nearest imported ancestor outfit; this is a placeholder, not a claim that the ancestor is the new job's authentic sprite.
    let visualClass = c.job;
    while (visualClass && !this.assets.has(`base-${JOBS[visualClass]?.native}-${c.sex}`)) visualClass = JOBS[visualClass]?.parent;
    const job = JOBS[visualClass || 'novice'].native;
    const body = this.assets.get('base-'+job+'-'+c.sex);
    if (!body) return;
    const defaultHair=hairLayerId(c.sex);
    let hairKey=defaultHair, hair=this.assets.get(defaultHair);
    if(supportsWardrobe(job)&&!body.metadata.headBaked){
      const requested=tryOn?.hairKey??hairLayerId(c.sex,c.appearance);
      const source=nativeHairSourceId(requested);
      const chosen=tryOn?.head??this.cosmeticLayers.get(source)??this.assets.get(source);
      if(chosen){hair=chosen;hairKey=requested;}
      else if(requested!==defaultHair&&!this.cosmeticErrors.has(source)&&!this.cosmeticLoads.has(source))
        void this.wardrobeLayer(requested).catch(()=>{});
    }
    const fistRoute='fist'+direction, fists=Number.isInteger(pose?.fistFrame)&&body.metadata.actions[fistRoute];
    const choice = stance === 'attack' && !fists ? this.weaponChoice(c, job) : null;
    const route = fists ? fistRoute : attackRoute(body, stance, direction, this.equipped(c)?.kind, choice, job, c.sex);
    const action = body.metadata.actions[route];
    if (!action) return;
    // The class pack bakes the head into its own atlas, so those outfits need no hair route.
    const head = body.metadata.headBaked ? null : hair?.metadata.actions[job + ':' + route];
    if (!body.metadata.headBaked && !head) return;
    // The client draws a held weapon only on the attack motion, so the overlay is
    // attack-only; the body swings on that weapon's motion (see `weaponMotion`).
    const family = stance === 'attack' && !fists ? this.heldFamily(c, job) : null;
    const overlay = family ? this.assets.get(`weapon-${job}-${c.sex}-${family}`) : null;
    const swing = overlay?.metadata.actions[route];
    // Attack actions resolve once and then hold their last frame; idle and walk
    // loop. This is what makes a Novice (and every other class) swing read as a
    // complete, single animation rather than a stuttering restart.
    const loop = stance !== 'attack';
    // The generated expanded-class idle holds the body on frame zero. Later
    // baked idle poses incorrectly advance only the head; use the aligned pose.
    const at = fists ? Math.max(0,Math.min(pose.fistFrame,action.frames.length-1)) : body.metadata.headBaked && stance === 'idle' ? 0 : attackFrameIndex(action.frames.length, action.delay, ms, loop);
    // The original wardrobe routes are composed frame-by-frame, not separate clocks.
    const headAt = head ? Math.min(at, head.frames.length - 1) : 0;
    const weaponAt = swing ? Math.min(at, swing.frames.length - 1) : 0;
    const savedPieces=supportsWardrobeAccessories(job)&&!tryOn?accessoryLayerIds(c.sex,c.appearance,job).flatMap(id=>{
      const key=wardrobePieceCacheKey(job,id);
      const item=this.cosmeticLayers.get(key);
      if(item)return [item];
      if(!this.cosmeticErrors.has(key)&&!this.cosmeticLoads.has(key))void this.wardrobeLayer(id,{native:job}).catch(()=>{});
      return [];
    }):[];
    const pieces=supportsWardrobeAccessories(job)?(tryOn?.accessories??savedPieces).flatMap(p=>{
      const direct=p.metadata.actions[job+':'+route];
      const transfer=direct?null:transferredWardrobePiece(job,c.sex,p.id,route,at);
      const a=direct??(transfer?p.metadata.actions[transfer[0]]:null);
      const name=p.id?.slice(6,-2); // piece-<name>-<model>
      const index=accessoryPose(p.metadata,a,transfer?.[1]??at,cosmeticMotion?.matches?0:cosmeticTime,{name,direction});
      return index==null?[]:[{...p,index,transfer}];
    }):[];
    let detachedHead=null;
    if(body.metadata.headBaked&&supportsWardrobe(job)){
      const requested=tryOn?.hairKey??hairLayerId(c.sex,c.appearance);
      const variant=expandedWardrobeModel(requested);
      const atlasKey=variant?.model.atlas;
      const look=tryOn?.head?.id===requested?tryOn.head:{id:requested,...this.expandedHairAtlases.get(atlasKey)};
      detachedHead=expandedLayer({job,sex:c.sex,record:this.index?.classWardrobe?.['base-'+job+'-'+c.sex],body,route,frame:at,bodyIndex:action.frames[at],look});
      if(detachedHead) hairKey=requested+':'+at;
      else if(atlasKey&&requested!==defaultHair&&!look.atlas&&!this.expandedHairLoads.has(atlasKey)&&!this.expandedHairErrors.has(atlasKey))
        void this.expandedWardrobeLayer(requested).catch(()=>{});
    }
    const frame = this.heroFrame(job, c.sex, route, body, hair, action.frames[at],
      head ? head.frames[headAt] : null,
      swing ? { metadata: overlay.metadata, atlas: overlay.atlas, index: swing.frames[weaponAt] } : null,
      swing ? family : null,hairKey,pieces,detachedHead,outfitDye(tryOn??c.appearance,job));
    ctx.save(); ctx.scale(scale, scale); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame.canvas, frame.left, frame.top);
    ctx.restore();
    return {left:frame.left*scale, top:frame.top*scale, width:frame.canvas.width*scale, height:frame.canvas.height*scale, sprite:{image:frame.canvas,x:0,y:0,width:frame.canvas.width,height:frame.canvas.height}};
  }
  // The death pose is the client's native ACT action 64 + direction. Load only
  // the outfits currently needed; callers retain an accessible marker until ready.
  fallen(ctx, c, scale = 0.7) {
    const job = JOBS[c.job]?.native, key = `base-${job}-${c.sex}`;
    const record = this.fallenRecords?.get(key);
    if (!record) return null;
    const assetKey = `fallen-${job}-${c.sex}`;
    const body = this.assets.get(assetKey);
    if (!body) {
      if (!this.fallenLoads.has(key)) {
        this.fallenLoads.set(key, Promise.all([json('/assets/fallen/' + record.meta), image('/assets/fallen/' + record.image)])
          .then(([metadata, atlas]) => {
            if (metadata.layers) metadata.poses = metadata.poses.map(pose => pose.map(i => metadata.layers[i]));
            this.assets.set(assetKey, {metadata, atlas});
          }).catch(() => { this.fallenLoads.delete(key); }));
      }
      return null;
    }
    const route = 'dead' + (c.direction || 0), action = body.metadata.actions[route];
    if (!action) return null;
    const frame = this.heroFrame(job, c.sex, route, body, null, action.frames[0], null);
    ctx.save(); ctx.scale(scale, scale); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame.canvas, frame.left, frame.top); ctx.restore();
    return {left:frame.left*scale, top:frame.top*scale, width:frame.canvas.width*scale, height:frame.canvas.height*scale, sprite:{image:frame.canvas,x:0,y:0,width:frame.canvas.width,height:frame.canvas.height}};
  }
  monsterAttackMs(mob) {
    const record = this.index?.monsters?.[MONSTERS[mob.kind]?.sprite];
    const action = record?.actions[16 + (mob.direction || 0)] || record?.actions[16];
    return action ? (action.duration || action.frames.length * action.delayMs) : 0;
  }
  monster(ctx, mob, ms, scale = 0.7, stance = mob.stance) {
    const asset = this.assets.get('mob-' + MONSTERS[mob.kind].sprite);
    if (!asset) {
      const id=MONSTERS[mob.kind].sprite;
      if (this.dungeonMobs?.[id] && !this.monsterLoads.has(id)) this.loadMonster(id).catch(()=>{});
      return;
    }
    const { record, atlas } = asset;
    const offset = stance === 'attack' ? 16 : stance === 'walk' ? 8 : 0;
    const action = record.actions[offset + mob.direction] || record.actions[mob.direction] || record.actions[0];
    let at = attackFrameIndex(action.frames.length, action.delayMs, ms, stance !== 'attack');
    if (action.delays) {
      let t = stance === 'attack' ? Math.min(ms, action.duration - 1) : ms % action.duration;
      at = 0;
      while (at+1 < action.frames.length && t >= action.delays[at]) { t-=action.delays[at]; at++; }
    }
    const index = action.frames[at];
    const frame = record.frames[index];
    if (!frame) return;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    // Same pixel-to-world ratio for all imported monsters; do not normalize their heights.
    ctx.drawImage(atlas, frame.x, frame.y, frame.width, frame.height, frame.left * scale, frame.top * scale, frame.width * scale, frame.height * scale);
    ctx.restore();
    return {left:frame.left*scale, top:frame.top*scale, width:frame.width*scale, height:frame.height*scale, sprite:{image:atlas,x:frame.x,y:frame.y,width:frame.width,height:frame.height}};
  }
  portrait(c) {
    return this.cachedPortrait(c.job + c.sex + ':' + outfitDye(c.appearance,JOBS[c.job]?.native), ctx => this.hero(ctx, c, 0, 'idle', 0, 1));
  }
  monsterPortrait(kind) {
    const id=MONSTERS[kind].sprite;
    if (this.dungeonMobs?.[id]) return '/assets/dungeon-mobs/portraits/'+id+'.webp';
    return this.cachedPortrait(kind, ctx => {
      const record = this.index.monsters[MONSTERS[kind].sprite];
      const scale = 84 / (record.idleHeight * 0.7);
      ctx.scale(scale, scale);
      this.monster(ctx, { kind, stance: 'idle', direction: 0 }, 0);
    });
  }
  // The encounter picker needs similarly legible tiles even when the
  // battlefield sprites have very different hitbox sizes.
  mapIntelPortrait(kind) {
    const id=MONSTERS[kind]?.sprite, key='map-intel:'+id;
    if(this.portraits.has(key))return this.portraits.get(key);
    const asset=this.assets.get('mob-'+id), index=asset?.record?.actions?.[0]?.frames?.[0];
    const frame=asset?.record?.frames?.[index];
    if(!frame||!frame.width||!frame.height)return id?this.monsterPortrait(kind):'';
    const cv=document.createElement('canvas');cv.width=cv.height=64;
    const ctx=cv.getContext('2d');
    const scale=56/Math.max(frame.width,frame.height),w=Math.round(frame.width*scale),h=Math.round(frame.height*scale);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(asset.atlas,frame.x,frame.y,frame.width,frame.height,Math.round((64-w)/2),Math.round((64-h)/2),w,h);
    const src=cv.toDataURL();this.portraits.set(key,src);return src;
  }
  cachedPortrait(key, draw) {
    if (this.portraits.has(key)) return this.portraits.get(key);
    const cv = document.createElement('canvas'); cv.width = 100; cv.height = 100;
    const ctx = cv.getContext('2d'); ctx.translate(50, 96); draw(ctx);
    const url = cv.toDataURL(); this.portraits.set(key, url); return url;
  }
}
