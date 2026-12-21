import {toPlan} from './challenger-tower/layout.js';
import {towerStairPose} from './challenger-tower/stair-walk.js';
import {bossWarningPaths} from './challenger-tower/boss-patterns.js';
import {manualVolleyPaintEffects} from './manual-volley-beats.js';
import {reviewNativeCursor,reviewGroundArt} from './manual-field-review.js';
import {drawClassField,replacesFieldArt} from './field-class-fx.js';
import {isAssassinCast,replacesAssassinArt,drawAssassinField,drawAssassinEcho} from './assassin-field-fx.js';
import {combatFinisherImpulse} from './combat-finisher-feedback.js';
import {ASURA_CONTACT, SuraFieldVisuals, asuraFieldPose, hasSpiritOrbit, spiritOrbit} from './sura-field-visuals.js';
import {drawApprovedFieldNativeFx} from './approved-field-native-fx.js';
import {RoSkillVfx} from './ro-skill-vfx.js';
import {ArchbishopOriginalFx,archbishopStatusFrame} from './archbishop-original-fx.js';
import {supportTimed} from './support-ro-skills.js';
import {falconMastered,HunterCompanions} from './hunter-companion.js';
import {fieldHuntMarkers} from './hunt-zone-markers.js';
import {damageFloatPose,drawDamageFloat,isDamageFloat,wholeDamageText} from './damage-floats.js';
import {sonicBlowFieldPose,drawSonicBlowFallback} from './sonic-blow-presentation.js';
import {expandCombatDamageVolleys} from './multi-hit-presentation.js';
import {FieldFirstAidVfx} from './first-aid-fx.js';
import {PronteraFieldFx,pronteraFieldFrame} from './prontera-field-fx.js';
import {drawTowerArrowStorm,isTowerArrowStorm} from './challenger-tower/tower-fx.js';
import {drawFieldRenewalFx,fieldRenewalFrame} from './renewal-field-fx.js';
import {combatFeedbackText,drawSkillNames,suppressCombatFeedbackText} from './skill-name-popup.js';
import {rangerTraps,wargPose} from './ranger-skills.js';
import { FIELD_MVP_CONE_HALF_ANGLE, fieldMvpZones } from './field-mvp.js';
import {pickCombatActors} from './combat-picking.js';
import {pronteraVisualProfile,foregroundOpacity,pronteraFightSightlines,actorOcclusionRect,stepForegroundOpacity} from './prontera-visuals.js';
import { TerrainSurface } from './terrain-mesh.js';
import { floorEdges } from './dungeon-navigation.js';
import { FieldArt, elevation, visibleProps, foregroundRect, drawProp, drawGroundDetails, decorateOverview } from './world-art.js';
import { MAPS, MONSTERS, monsterMaxHp, monsterLabel, STEP, mapBounds } from './data.js';
import { FX_COLORS, flourishHex, traceFlourish } from './fx.js';
import { beltExtent, biomeFor, groundExtent, paintGround, propScale, sceneryFor } from './terrain.js';
import { remainingManualRoute, stats, thanatosSoulSealStatus } from './sim.js';
export const project = (x, y) => ({ x: (x - y) * 22, y: (x + y) * 11 });
export const unproject = (x, y) => ({ x: (x / 22 + y / 11) / 2, y: (y / 11 - x / 22) / 2 });
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
// The painted field runs past the playable bounds so it never ends in a slab
// edge; the camera and chunk grid use the same padded extent.
const visual = mapId => groundExtent(mapId);
export const FIELD_SPRITE_SCALE = 1.2;
// Only attacks are bounded; native idle/walk actions need an unbounded clock.
export function animationElapsedMs(stance, elapsedMs, swingMs) {
  return stance === 'attack' ? Math.min(Math.max(0, elapsedMs), swingMs) : Math.max(0, elapsedMs);
}
// Keep visual recovery independent from the simulation's short damage flash.
export function animationState(last, unit, now, swingMs, hero = false) {
  const swungAgain = unit.stance === 'attack' && (!last || last.stance !== 'attack' ||
    (unit.attackSwing || 0) !== last.swing || unit.attackFlash > last.flash + 1e-6);
  let swungAt = swungAgain ? now : (last?.swungAt ?? -Infinity);
  const moving = unit.stance === 'walk' || (hero && unit.order === 'move');
  if (moving) swungAt = -Infinity;
  const attackActive = !moving && (unit.stance === 'attack' || (now - swungAt) * 1000 < swingMs);
  const drawStance = attackActive ? 'attack' : unit.stance === 'attack' ? 'idle' : unit.stance;
  const started = last?.drawStance === drawStance ? last.started : now;
  return { stance: unit.stance, drawStance, flash: unit.attackFlash,
    swing: unit.attackSwing || 0, started, swungAt };
}
const CHUNK = 8;          // world units per cached terrain chunk
const CHUNK_CACHE = 160;  // bounded cache; covers a full South Prontera view plus margin, ≈40 MB worst case
const CHUNK_BUILD_BUDGET = 2;   // new chunks per frame at most; the overview underneath already looks like the map
const CHUNK_TIME_BUDGET_MS = 6; // ...and at most this many ms of terrain work per frame, so panning never stalls
const OVERVIEW_SLICE_MS = 6;    // ms per animation frame spent upgrading the overview, off the draw path
const EFFECT_LIFETIME = 1.1;
const groundColor = mapId => biomeFor(mapId).ground;
const HIGHLIGHT_LABELS = new Set(['heal', 'skill', 'cast', 'danger']);
const EMPHASIZED_HITS = new Set(['critical', 'skill-hit', 'skill-slice', 'skill-total', 'boss-hit']);
// [size, color] keeps the historical shape the rest of the renderer reads.
const EFFECT_STYLES = {
  hit: [17, '#ffffff'], critical: [30, '#ffd24a'], 'skill-critical': [30, '#75efff'], 'skill-hit': [22, '#7fd4ff'],
  incoming: [15, '#ff9b8a'], 'boss-hit': [26, '#ff7a5c'], heal: [18, '#9bf08a'],
  skill: [15, '#cfe8ff'], cast: [13, '#e3b8ff'], loot: [13, '#f2d38d'],
  status: [12, '#c6daff'], danger: [15, '#ffc2a9'], miss: [14, '#9aa3ad'],
};
// Ragnarok-style flourish for each effect kind: a dark halo colour, a weight,
// a "pop" overshoot on spawn, and flags for crits / centred skill-name banners.
const EFFECT_EXTRA = {
  hit:        { glow: '#241a12', weight: 750, pop: 0.16 },
  critical:   { glow: '#4a1600', weight: 900, pop: 1.0, crit: true },
  'skill-critical': { glow:'#0a2636', weight:900, pop:1.0, crit:true, flag:'#75efff' },
  'skill-hit':{ glow: '#0a2636', weight: 800, pop: 0.5 },
  incoming:   { glow: '#361208', weight: 700, pop: 0.2 },
  'boss-hit': { glow: '#3a0e00', weight: 900, pop: 1.0 },
  heal:       { glow: '#0f2a0c', weight: 800, pop: 0.3 },
  skill:      { glow: '#0e2238', weight: 800, pop: 0.5, banner: true },
  cast:       { glow: '#260f38', weight: 700, pop: 0.4, banner: true },
  loot:       { glow: '#2a1f06', weight: 700, pop: 0.3 },
  status:     { glow: '#101a2a', weight: 600 },
  danger:     { glow: '#2a0e06', weight: 700 },
  miss:       { glow: '#0e1216', weight: 700 },
};

// Shared with tests so click→world math always matches the live camera fit.
// The fit frames the *playable* ground: the painted apron intentionally runs off
// screen so the field fills the viewport like a real map instead of a diorama.
// Fit and manual zoom share ONE range: on a phone (390×844) the fit sits near
// the bottom of it, so with a separate higher manual minimum, zooming out from
// Fit pushed the zoom back up — the reported camera drift. The 1.24 crop step
// keeps taps inside the playable bounds on narrow viewports, where the map's
// top tip would otherwise sit just outside the rectangle the sim accepts.
export const ZOOM_MIN = 0.2, ZOOM_MAX = 1.8;
export function fitZoom(mapId, width, height) {
  if (MAPS[mapId]?.towerInstance) return clamp(Math.min((width-18)/1580,(height-18)/910),ZOOM_MIN,ZOOM_MAX);
  const m = mapBounds(mapId);
  const b = { x: m.x + 2.5, y: m.y + 2.5 };
  const halfW = (b.x + b.y) * 22, halfH = (b.x + b.y) * 11;
  const fit = Math.min((width - 24) / (halfW * 2 + 40), (height - 96) / (halfH * 2 + 52));
  return clamp(fit * 1.24, ZOOM_MIN, ZOOM_MAX);
}
function polygon(ctx, points, fill, stroke) {
  ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, color, stroke) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (color) { ctx.fillStyle = color; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}
function chunkSeed(mapId, cx, cy) {
  let h = 2166136261;
  for (let i = 0; i < mapId.length; i++) { h ^= mapId.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= (cx + 977) * 73856093 ^ (cy + 977) * 19349663;
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) || 1;
}
const rngFrom = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const segmentDistance = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? clamp(((px - ax) * dx + (py - ay) * dy) / len, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};
function roadDistance(map, x, y) {
  if (!map.road) return Infinity;
  let best = Infinity;
  for (const line of map.road) for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    best = Math.min(best, segmentDistance(x, y, ax, ay, bx, by));
  }
  return best;
}
// The classic winding field road, kept for the older maps.
function legacyRoadPoints() {
  return [-17, -12, -5, 3, 10, 17].map((y, i) => project(Math.sin(i * 0.8) * 3, y));
}

export class Renderer {
  constructor(canvas, sprites) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.sprites = sprites;
    this.camera = { x: 0, y: 0, zoom: 0.8 }; this.mapId = 'meadow'; this.terrain = new Map(); this.hits = []; this.animations = new Map();
    this.width = 1000; this.height = 650; this.dpr = 1; this.followId = null; this.grid = false;
    this.orderMarks = []; this.previousFrame = null; this.worldGatePulseAt = -Infinity;
    this.fieldArt = new FieldArt();
    this.propOpacity = new WeakMap();
    this.terrainSurface = new TerrainSurface(canvas.ownerDocument?.getElementById('terrain-surface'));
    this.towerBackdrop=canvas.ownerDocument?.getElementById('tower-backdrop');
    this.scenery = new Map(); this.overviews = new Map();
    this.combatText = 'all'; this.cameraShake = false; this.shake = 0;
    // Scheduling state: the zoom gate below which the overview is drawn without
    // building chunks, the chunks that must never be evicted (everything visible
    // this frame), and the incremental overview upgrade job.
    this.fitZoomNow = 0; this.protectedChunks = new Set();
    this.overviewJob = null; this._pumpScheduled = false;
    // Lightweight counters for tests and profiling: chunk builds/evictions and
    // overview tiles assembled by the background upgrade.
    this.probe = { chunksBuilt: 0, chunksEvicted: 0, overviewTiles: 0, overviewUpgrades: 0 };
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    this._bgGradient = null; this._bgKey = '';
    // Optional so the drawing maths stays usable without a DOM (tests, workers).
    this.resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.resize()) : null;
    this.resizeObserver?.observe(canvas);
  }
  get fixedTowerCamera(){return Boolean(MAPS[this.mapId]?.towerInstance);}
  fitTowerCamera(){
    const zoom=fitZoom(this.mapId,this.width,this.height);
    this.camera={x:0,y:-45+12/zoom,zoom};
    this.fitZoomNow=zoom;this.followId=null;
  }
  resize(measure=true) {
    // On a scene switch only the backing pixel density changes. Reading a
    // bounding rect after writing the room cover can force a whole-page layout.
    const r=measure?this.canvas.getBoundingClientRect():this;
    const dpr=Math.min(devicePixelRatio||1,this.fixedTowerCamera?1.25:2);
    // A hidden or not-yet-laid-out field must not zero its backing canvas.
    if(r.width<=0||r.height<=0)return;
    this.width = r.width; this.height = r.height; this.canvas.width = Math.round(r.width * dpr); this.canvas.height = Math.round(r.height * dpr);
    this.dpr = dpr;
    this._bgGradient = null;
    // Track the fit zoom for the current viewport so the chunk gate follows it,
    // but do NOT move the camera here. Re-fitting on resize (PR #11's auto-fit)
    // yanked a manually positioned camera back to the map centre whenever the
    // layout shifted — a panel opening or the mouse brushing a hover panel.
    if (r.width > 0) this.fitZoomNow = fitZoom(this.mapId, r.width, r.height);
    // Fit exactly once, on the first non-zero measurement. Every later resize
    // preserves whatever camera the player positioned themselves.
    if (!this.initialized && r.width > 0) { this.fit(); this.initialized = true; }
    else if(this.fixedTowerCamera)this.fitTowerCamera();
  }
  fit() {
    this.fieldArt.select(this.mapId);
    this.previousFrame = null;
    this.manualVolleyBeats?.clear();
    this.animations.clear();
    this.propOpacity = new WeakMap();
    this.shake = 0;
    this.camera = { x: 0, y: 0, zoom: fitZoom(this.mapId, this.width, this.height) };
    if(this.fixedTowerCamera)this.fitTowerCamera();
    const expectedDpr=Math.min(globalThis.devicePixelRatio||1,this.fixedTowerCamera?1.25:2);
    if(this.initialized&&this.dpr!==expectedDpr)this.resize(false);
    this.fitZoomNow = this.camera.zoom;
    this.followId = null;
    // The overview is a property of the map, not the camera, so a fit never
    // rebuilds it; it is already cached and the upgrade continues in background.
  }
  // Camera stays inside the visual diamond of the current map.
  clampCamera() {
    const b = visual(this.mapId);
    this.camera.x = clamp(this.camera.x, -(b.x + b.y) * 22, (b.x + b.y) * 22);
    this.camera.y = clamp(this.camera.y, -(b.x + b.y) * 11, (b.x + b.y) * 11);
  }
  centerOn(point) {
    if(this.fixedTowerCamera)return;
    const b = mapBounds(this.mapId);
    const p = this.surface(clamp(point.x, -b.x, b.x), clamp(point.y, -b.y, b.y));
    this.camera.x = p.x; this.camera.y = p.y; this.followId = null;
    this.clampCamera();
  }
  get groundRelief() {
    if(this.fieldArt.active?.imported)return this.fieldArt.active.layout.relief;
    return this.terrainSurface?.gl && !this.terrainSurface.lost ? this.fieldArt.active?.layout.relief : null;
  }
  get towerView() {
    if(!MAPS[this.mapId]?.towerInstance)return null;
    const scene=this.fieldArt.current;
    return scene?.id===this.mapId ? scene.towerCamera??null : null;
  }
  surface(x, y) {
    const tower=this.towerView;
    if(tower){
      const p=tower.project({x,y});
      return {x:p.x-800,y:p.y-tower.cy};
    }
    const p = project(x, y);
    p.y -= elevation(this.groundRelief, x, y);
    return p;
  }
  surfaceInverse(x, y) {
    const tower=this.towerView;
    if(tower)return tower.pick(x+800,y+tower.cy);
    const relief = this.groundRelief;
    let point = unproject(x, y);
    if (relief) for (let i = 0; i < 32; i++) {
      const next = unproject(x, y + elevation(relief, point.x, point.y));
      if(Math.hypot(next.x-point.x,next.y-point.y)<1e-7){point=next;break;}
      point=next;
    }
    return point;
  }
  screen(p) { const q = this.surface(p.x, p.y); return { x: this.width / 2 + (q.x - this.camera.x) * this.camera.zoom + this.shake, y: this.height / 2 + 20 + (q.y - this.camera.y) * this.camera.zoom }; }
  world(x, y) { return this.surfaceInverse((x - this.width / 2 - this.shake) / this.camera.zoom + this.camera.x, (y - this.height / 2 - 20) / this.camera.zoom + this.camera.y); }
  // Zoom around the given screen point (default: the viewport centre, so wheel
  // and button zooms keep the centre of the view fixed on the same ground).
  // The clamp uses the same ZOOM_MIN/ZOOM_MAX range as fitZoom, so a manual
  // zoom can never push the camera back in after a Fit near the minimum.
  zoom(delta, x = this.width / 2, y = this.height / 2) {
    if(this.fixedTowerCamera)return;
    // Zooming is an explicit camera move: stop following a unit, otherwise the
    // camera keeps blending toward it on the next frame and the map appears
    // to follow the last clicked point instead of staying where zoom put it.
    this.followId = null;
    const before = this.world(x, y); this.camera.zoom = clamp(this.camera.zoom * delta, ZOOM_MIN, ZOOM_MAX);
    const after = this.world(x, y), a = this.surface(before.x, before.y), b = this.surface(after.x, after.y);
    this.camera.x += a.x - b.x; this.camera.y += a.y - b.y;
    this.clampCamera();
  }
  pan(dx, dy) {
    if(this.fixedTowerCamera)return;
    this.followId = null;
    this.camera.x -= dx / this.camera.zoom; this.camera.y -= dy / this.camera.zoom;
    this.clampCamera();
  }
  pickActors(x,y,pointerType) { return pickCombatActors(this.hits,x,y,pointerType); }
  hit(x,y,pointerType) { return this.pickActors(x,y,pointerType).primary; }
  worldGateHit(x, y) {
    const gate = MAPS[this.mapId]?.worldGate;
    if (!gate) return false;
    const point = this.screen(gate), z = this.camera.zoom;
    const centerY = point.y - 34 * z;
    return Math.abs(x - point.x) <= Math.max(25, 36 * z) && Math.abs(y - centerY) <= Math.max(30, 48 * z);
  }
  activateWorldGate() {
    if (!MAPS[this.mapId]?.worldGate) return false;
    this.worldGatePulseAt = performance.now();
    return true;
  }
  // Brief world-space confirmation for an accepted Move / Hunt order. Distinct
  // from the DOM press pulse: this marks the actual destination on the field.
  pulseOrder(mapId, point, kind = 'move') {
    this.orderMarks = this.orderMarks.filter(m => !(m.mapId === mapId && m.x === point.x && m.y === point.y));
    this.orderMarks.push({ mapId, x: point.x, y: point.y, kind, started: performance.now() });
    if (this.orderMarks.length > 12) this.orderMarks.shift();
  }

  /* ---------- chunked terrain ---------- */
  chunkRect(mapId, cx, cy) {
    const v = visual(mapId);
    const x0 = cx * CHUNK, y0 = cy * CHUNK;
    return { x0, y0, x1: x0 + CHUNK, y1: y0 + CHUNK, vx: v.x, vy: v.y };
  }
  chunkCanvas(mapId, cx, cy) {
    const key = `${mapId}:${cx}:${cy}`;
    const cached = this.terrain.get(key);
    if (cached) return cached;
    const start = performance.now();
    const cv = this.renderChunk(mapId, cx, cy);
    this.terrain.set(key, cv);
    this.probe.chunksBuilt++;
    const buildMs = performance.now() - start;
    if (buildMs > (this.probe.longestBuildMs || 0)) this.probe.longestBuildMs = buildMs;
    // Eviction is handled once per frame in draw(), where the visible set is
    // known and can be protected — evicting here (FIFO on insert order)
    // regularly dropped chunks that were about to be drawn again.
    return cv;
  }
  // `scale` lets the overview upgrade reuse this exact painter at reduced
  // resolution; `quality` trims the finest detail passes for those tiles.
  renderChunk(mapId, cx, cy, scale = 1, quality = 1) {
    const r = this.chunkRect(mapId, cx, cy);
    const corners = [project(r.x0, r.y0), project(r.x1, r.y0), project(r.x1, r.y1), project(r.x0, r.y1)];
    const minX = Math.floor(Math.min(...corners.map(p => p.x))), maxX = Math.ceil(Math.max(...corners.map(p => p.x)));
    const minY = Math.floor(Math.min(...corners.map(p => p.y))), maxY = Math.ceil(Math.max(...corners.map(p => p.y)));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil((maxX - minX) * scale)); cv.height = Math.max(1, Math.ceil((maxY - minY) * scale));
    const ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    ctx.translate(-minX, -minY);
    // Paint only this chunk's world rect (plus a small margin for features
    // that straddle the border). PR #11 painted the whole projected bounding
    // box — roughly 9x the chunk's world area — on every chunk, which is
    // the main source of the reported lag while panning / zooming. The
    // painter is a pure function of world position, so neighbouring chunks
    // still meet with no seam.
    const area = { x0: r.x0 - 0.5, y0: r.y0 - 0.5, x1: r.x1 + 0.5, y1: r.y1 + 0.5 };
    ctx.save();
    polygon(ctx, corners, groundColor(mapId));
    ctx.clip();
    paintGround(ctx, mapId, this.sprites, area, quality);
    ctx.restore();
    cv._minX = minX; cv._minY = minY; cv._scale = scale;
    return cv;
  }
  // The wide-zoom fallback: one painting of the whole field at a fraction of
  // the detail, drawn over by detailed chunks as they arrive. Tier 0 is small
  // enough to build inside the first frame; the sharper tier is assembled
  // afterwards, a few tiles per animation frame inside a time budget, so the
  // upgrade never runs inside the synchronous draw path (a whole-canvas
  // rebuild blocked rendering for hundreds of ms — PR #11's cold-load stall).
  // It is cached per map and never rebuilt on resize — rebuilding it on every
  // resize (PR #11's auto-fit) was a major source of lag.
  overviewGround() {
    const id = this.mapId;
    const cached = this.overviews.get(id);
    if (cached) return cached;
    const base = this.buildOverview(id, false);
    this.overviews.set(id, base);
    if (this.overviews.size > 3) this.overviews.delete(this.overviews.keys().next().value);
    this.startOverviewUpgrade();
    return base;
  }
  overviewGeometry(id, detailed) {
    const ext = groundExtent(id);
    const fog = biomeFor(id).fog;
    const pad = 6;
    const a = project(-ext.x - pad, -ext.y - pad), b = project(ext.x + pad, -ext.y - pad);
    const c = project(ext.x + pad, ext.y + pad), d = project(-ext.x - pad, ext.y + pad);
    const minX = Math.min(a.x, b.x, c.x, d.x), maxX = Math.max(a.x, b.x, c.x, d.x);
    const minY = Math.min(a.y, b.y, c.y, d.y), maxY = Math.max(a.y, b.y, c.y, d.y);
    const maxPx = detailed ? 900 : 480;
    const scale = Math.min(detailed ? 0.16 : 0.08, maxPx / Math.max(maxX - minX, maxY - minY));
    return { ext, fog, minX, minY, maxX, maxY, scale };
  }
  buildOverview(id, detailed) {
    const g = this.overviewGeometry(id, detailed);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil((g.maxX - g.minX) * g.scale));
    canvas.height = Math.max(1, Math.ceil((g.maxY - g.minY) * g.scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = g.fog;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(g.scale, g.scale);
    ctx.translate(-g.minX, -g.minY);
    polygon(ctx, [project(-g.ext.x, -g.ext.y), project(g.ext.x, -g.ext.y), project(g.ext.x, g.ext.y), project(-g.ext.x, g.ext.y)]);
    ctx.clip();
    paintGround(ctx, id, this.sprites, { x0: -g.ext.x, y0: -g.ext.y, x1: g.ext.x, y1: g.ext.y }, detailed ? 0.9 : 0.5);
    return { canvas, minX: g.minX, minY: g.minY, scale: g.scale, tier: detailed ? 1 : 0 };
  }
  // Upgrade to the sharper tier: the same chunk painter, sliced on the chunk
  // grid — but only over the playable belt. The wide painted apron is dense
  // with border decoration (rocks, cliffs, trees), which makes full-extent
  // tiles cost ~50 ms each; the apron is fog-transition terrain that the soft
  // tier already renders well, so it keeps that painting (upscaled once here)
  // and the upgrade spends its budget where the player actually looks. Tiles
  // are blitted through the map-diamond clip; adjacent tiles overlap (each
  // paints its chunk rect plus margin), and since the painter is a pure
  // function of world position the overlaps composite to exactly the
  // seamless field.
  startOverviewUpgrade() {
    const id = this.mapId;
    const cached = this.overviews.get(id);
    if (!cached || cached.tier >= 1 || this.overviewJob) return;
    const g = this.overviewGeometry(id, true);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil((g.maxX - g.minX) * g.scale));
    canvas.height = Math.max(1, Math.ceil((g.maxY - g.minY) * g.scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = g.fog;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(cached.canvas, 0, 0, canvas.width, canvas.height);
    ctx.save();
    polygon(ctx, [project(-g.ext.x, -g.ext.y), project(g.ext.x, -g.ext.y), project(g.ext.x, g.ext.y), project(-g.ext.x, g.ext.y)]);
    ctx.clip();
    const belt = beltExtent(id);
    const tiles = [];
    for (let cy = Math.floor(-belt.y / CHUNK); cy < Math.ceil(belt.y / CHUNK); cy++)
      for (let cx = Math.floor(-belt.x / CHUNK); cx < Math.ceil(belt.x / CHUNK); cx++) tiles.push([cx, cy]);
    this.overviewJob = { mapId: id, canvas, ctx, minX: g.minX, minY: g.minY, scale: g.scale, tiles, index: 0 };
    this.scheduleOverviewPump();
  }
  scheduleOverviewPump() {
    if (this._pumpScheduled || !this.overviewJob) return;
    this._pumpScheduled = true;
    requestAnimationFrame(() => { this._pumpScheduled = false; this.pumpOverviewJob(); });
  }
  pumpOverviewJob() {
    const job = this.overviewJob;
    if (!job) return;
    // Switching maps abandons the old map's upgrade; its tier-0 overview
    // stays cached and a fresh upgrade is scheduled when it is viewed again.
    if (job.mapId !== this.mapId) { this.overviewJob = null; return; }
    const start = performance.now();
    while (job.index < job.tiles.length && performance.now() - start < OVERVIEW_SLICE_MS) {
      const [cx, cy] = job.tiles[job.index++];
      const tile = this.renderChunk(job.mapId, cx, cy, job.scale, 0.9);
      // 1:1 pixel blit at the tile's rounded overview position; neighbouring
      // tiles' bounding boxes overlap, so rounding can never open a gap.
      job.ctx.drawImage(tile, Math.round((tile._minX - job.minX) * job.scale), Math.round((tile._minY - job.minY) * job.scale));
      this.probe.overviewTiles++;
    }
    if (job.index >= job.tiles.length) {
      this.overviews.set(job.mapId, { canvas: job.canvas, minX: job.minX, minY: job.minY, scale: job.scale, tier: 1 });
      this.overviewJob = null;
      this.probe.overviewUpgrades++;
    } else {
      this.scheduleOverviewPump();
    }
  }
  visibleChunks() {
    const corners = [this.world(0, 0), this.world(this.width, 0), this.world(this.width, this.height), this.world(0, this.height)];
    const minX = Math.min(...corners.map(p => p.x)) - CHUNK, maxX = Math.max(...corners.map(p => p.x)) + CHUNK;
    const minY = Math.min(...corners.map(p => p.y)) - CHUNK, maxY = Math.max(...corners.map(p => p.y)) + CHUNK;
    const v = beltExtent(this.mapId);
    const cx0 = Math.max(Math.floor(-v.x / CHUNK), Math.floor(minX / CHUNK));
    const cx1 = Math.min(Math.ceil(v.x / CHUNK), Math.ceil(maxX / CHUNK));
    const cy0 = Math.max(Math.floor(-v.y / CHUNK), Math.floor(minY / CHUNK));
    const cy1 = Math.min(Math.ceil(v.y / CHUNK), Math.ceil(maxY / CHUNK));
    const list = [];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) list.push([cx, cy]);
    return list;
  }

  drawLegacyGround(ctx, z) {
    // The painted field, feathered at its far corners instead of cut square.
    // The cheap tier draws immediately; the sharper tier is assembled a few
    // tiles per frame in the background, so it never blocks input, panning
    // or the first paint.
    const ground = this.overviewGround();
    ctx.drawImage(ground.canvas, ground.minX, ground.minY, ground.canvas.width / ground.scale, ground.canvas.height / ground.scale);
    // Detailed chunks only once zoomed in enough for them to be visible: at
    // fit zoom the cached overview already looks like the map, and building
    // dozens of heavy chunks on every fit/pan was PR #11's main lag spike.
    // Above the gate, visible chunks are prioritised (nearest the camera
    // first) and built under two budgets — an elapsed-time budget per frame
    // and a small count cap — while the overview stays underneath pending
    // chunks. Already-built chunks keep drawing at any zoom, so zooming back
    // out never pops the terrain away.
    const gate = this.fitZoomNow || fitZoom(this.mapId, this.width, this.height);
    const canBuild = z > gate + 1e-6;
    const cameraCenter = unproject(this.camera.x, this.camera.y);
    const proximity = ([x, y]) => Math.hypot((x + 0.5) * CHUNK - cameraCenter.x, (y + 0.5) * CHUNK - cameraCenter.y);
    const chunks = this.visibleChunks().sort((a, b) => proximity(a) - proximity(b));
    this.protectedChunks = new Set(chunks.map(([cx, cy]) => `${this.mapId}:${cx}:${cy}`));
    const buildStart = performance.now();
    let built = 0;
    for (const [cx, cy] of chunks) {
      const key = `${this.mapId}:${cx}:${cy}`;
      let cv = this.terrain.get(key);
      if (!cv && (!canBuild || built >= CHUNK_BUILD_BUDGET || performance.now() - buildStart >= CHUNK_TIME_BUDGET_MS)) continue;
      if (!cv) { built++; cv = this.chunkCanvas(this.mapId, cx, cy); }
      ctx.drawImage(cv, cv._minX, cv._minY, cv.width / (cv._scale || 1), cv.height / (cv._scale || 1));
    }
    // Evict only chunks outside the visible set: everything on screen (or in
    // its margin) is protected, so panning cannot thrash the cache and the
    // cache stays bounded without ever dropping a chunk that is on display.
    while (this.terrain.size > CHUNK_CACHE) {
      const victim = [...this.terrain.keys()].find(key => !this.protectedChunks.has(key));
      if (!victim) break;
      this.terrain.delete(victim);
      this.probe.chunksEvicted++;
    }
  }

  /* ---------- scenery props ---------- */
  // Placement is authored in terrain.js, not stitched together per frame: a prop
  // is either part of the map's composition or it does not exist. That keeps the
  // field stable while panning and keeps decorative growth out of the roads.
  sceneryList() {
    if (this.scenery.has(this.mapId)) return this.scenery.get(this.mapId);
    const terrain = this.sprites.index?.terrain;
    if (!terrain) return [];
    const props = sceneryFor(this.mapId).filter(p => terrain.props[p.id]);
    this.scenery.set(this.mapId, props);
    return props;
  }
  drawScenery(ctx) {
    const terrain = this.sprites.index?.terrain;
    if (!terrain) return;
    const corners = [this.world(0, 0), this.world(this.width, 0), this.world(this.width, this.height), this.world(0, this.height)];
    const minX = Math.min(...corners.map(p => p.x)) - 8, maxX = Math.max(...corners.map(p => p.x)) + 8;
    const minY = Math.min(...corners.map(p => p.y)) - 8, maxY = Math.max(...corners.map(p => p.y)) + 8;
    const props = this.sceneryList().filter(p => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY);
    for (const prop of props) {
      const rec = terrain.props[prop.id], img = this.sprites.prop(prop.id);
      if (!rec || !img) continue;
      const p = project(prop.x, prop.y), scale = propScale(prop.id, prop.scale);
      ctx.save();
      if (prop.flip) {
        ctx.translate(p.x, p.y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, -rec.anchorX * scale, -rec.anchorY * scale, rec.w * scale, rec.h * scale);
      } else {
        ctx.drawImage(img, p.x - rec.anchorX * scale, p.y - rec.anchorY * scale, rec.w * scale, rec.h * scale);
      }
      ctx.restore();
    }
  }

  fieldEntities(s) {
    const heroes = s.characters.filter(c => c.mapId === this.mapId);
    const monsters = s.maps[this.mapId].monsters.filter(m => m.hp > 0);
    return [...heroes.map(unit => ({ unit, hero: true })), ...monsters.map(unit => ({ unit, hero: false }))];
  }
  capturePositions(s) {
    const positions = new Map();
    for (const { unit } of this.fieldEntities(s)) positions.set(unit.id, { x: unit.x, y: unit.y });
    this.previousFrame = { state: s, map: this.mapId, time: s.time, positions };
  }
  resetAfterCatchup(s) {
    // The worker returns a discontinuous snapshot, not a normal render tick.
    this.previousFrame = null;
    this.manualVolleyBeats?.clear();
    this.animations.clear();
    this.orderMarks = [];
    this.shake = 0;
    const unit = this.followId && s.characters.find(c => c.id === this.followId && c.mapId === this.mapId);
    if (unit) {
      const point = this.surface(unit.x, unit.y);
      this.camera.x = point.x;
      this.camera.y = point.y;
      this.clampCamera();
    }
  }
  entityPosition(unit, previous, alpha) {
    const point = previous?.get(unit.id);
    // Treat a redeployment or respawn as a jump rather than animating a sweep.
    if (!point || Math.hypot(unit.x - point.x, unit.y - point.y) > 2) return unit;
    return { x: point.x + (unit.x - point.x) * alpha, y: point.y + (unit.y - point.y) * alpha };
  }

  drawTowerBackdrop(scene,z){
    const layer=this.towerBackdrop;
    if(!layer)return false;
    const chamber=scene&&((this.towerGate&&scene.towerOpenModel)||scene.towerModel);
    if(!chamber){if(!layer.hidden){layer.hidden=true;layer.style.backgroundImage='';this.towerBackdropKey=null;}return false;}
    const left=this.width/2-this.camera.x*z+this.shake-800*z;
    const top=this.height/2+20-(this.camera.y+scene.towerModelY)*z;
    const key=[chamber.src,left,top,z].join('|');
    if(key!==this.towerBackdropKey){
      this.towerBackdropKey=key;
      layer.style.backgroundImage=`url("${chamber.src}")`;
      layer.style.backgroundSize=`${1600*z}px ${940*z}px`;
      layer.style.backgroundPosition=`${left}px ${top}px`;
      layer.style.backgroundColor=biomeFor(this.mapId).fog;
      layer.hidden=false;
    }
    return true;
  }

  drawTowerPlaceholder(ctx,scene){
    const cam=scene.towerCamera,layout=scene.towerLayout;
    const point=(x,y,z=0)=>{const at=cam.point(x,y,z);return [at.x-800,at.y-cam.cy];};
    const outline=layout.outline.map(toPlan);
    const trace=(scale)=>{ctx.beginPath();for(const [x,y] of outline)ctx.lineTo(...point(x*scale,y*scale));ctx.closePath();};
    ctx.save();
    trace(1);ctx.fillStyle='#665c55';ctx.fill();ctx.strokeStyle='#a18a68';ctx.lineWidth=6;ctx.stroke();
    trace(.87);ctx.strokeStyle='#baa27b';ctx.lineWidth=2;ctx.stroke();
    const lip=Math.max(...outline.map(([,y])=>y));
    ctx.strokeStyle='#a68a72';ctx.lineWidth=5;
    for(let step=0;step<13;step++)for(const side of [-1,1]){
      const y=side*(lip+9+step*18),z=(side<0?step+1:-step)*8;
      ctx.beginPath();ctx.moveTo(...point(-135,y,z));ctx.lineTo(...point(135,y,z));ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- main draw ---------- */
  draw(s, selected, hovered, frameRemainder = 0, huntPreview = null, elapsed = 0) {
    // The first field frame can precede ResizeObserver delivery, especially
    // after reopening a save. Measure it once so rendering does not depend on
    // an observer having fired; the regular observer handles later resizing.
    if(!this.initialized)this.resize();
    const ctx = this.ctx, z = this.camera.zoom, map = s.maps[this.mapId], now = performance.now();
    const snapshot = this.previousFrame;
    const previous = snapshot?.state === s && snapshot.map === this.mapId && Math.abs(s.time - snapshot.time - STEP) < 1e-6
      ? snapshot.positions : null;
    const alpha = clamp(frameRemainder / STEP, 0, 1);
    const entities = this.fieldEntities(s).map(entry => {
      const pose=entry.hero&&MAPS[this.mapId]?.towerInstance?towerStairPose(this.towerWalk,entry.unit):null;
      return pose?{...entry,unit:{...entry.unit,stance:pose.stance,direction:pose.direction},position:pose}
        :{...entry,position:this.entityPosition(entry.unit,previous,alpha)};
    });
    this.shake = 0;
    if (this.cameraShake && !this.reducedMotion.matches) {
      const impact = s.effects.findLast(e => e.mapId === this.mapId && EMPHASIZED_HITS.has(e.kind) && e.kind !== 'skill-hit');
      const age = impact ? EFFECT_LIFETIME - impact.life + frameRemainder : 1;
      const strength = impact?.kind === 'boss-hit' ? 5 : 2.5;
      if (age < 0.18) this.shake = Math.sin(age * 88) * strength * (1 - age / 0.18);
      if(!this.shake){
        const finish=expandCombatDamageVolleys(s.effects.filter(e=>e.mapId===this.mapId&&(e.combatFinisher||e.damageVolley||e.sonicDamage))).findLast(e=>(e.combatFinisher||e.kind==='skill-total')&&e.life>0);
        if(finish){
          const visualAge=(finish.life0??EFFECT_LIFETIME)-finish.life-(finish.delay??0)+frameRemainder;
          this.shake=combatFinisherImpulse(visualAge,finish.kind==='skill-total'?1.45:1.05);
        }
      }
    }
    if (this.followId&&!this.fixedTowerCamera) {
      const followed = entities.find(entry => entry.hero && entry.unit.id === this.followId);
      if (followed) {
        const p = this.surface(followed.position.x, followed.position.y);
        const blend = 1 - Math.exp(-5 * elapsed);
        this.camera.x += (p.x - this.camera.x) * blend; this.camera.y += (p.y - this.camera.y) * blend;
        this.clampCamera();
      }
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const scene = this.fieldArt.active;
    const meshVisible = scene && this.terrainSurface.render(scene,this.camera,this.width,this.height,this.dpr,
      this.reducedMotion.matches ? 0 : s.time + frameRemainder,this.shake);
    if (meshVisible && !scene.overviewReady) decorateOverview(scene);
    const tower=this.fixedTowerCamera&&this.fieldArt.current?.id===this.mapId?this.fieldArt.current:null;
    const isolatedBackdrop=this.drawTowerBackdrop(tower,z);
    if (meshVisible||isolatedBackdrop) ctx.clearRect(0,0,this.width,this.height);
    else { ctx.fillStyle = biomeFor(this.mapId).fog; ctx.fillRect(0,0,this.width,this.height); }
    ctx.save();
    ctx.translate(this.width / 2 - this.camera.x * z + this.shake, this.height / 2 + 20 - this.camera.y * z);
    ctx.scale(z, z);
    if(!meshVisible){
      if(tower?.towerCamera){
        const chamber=(this.towerGate&&tower.towerOpenModel)||tower.towerModel;
        if(chamber){if(!isolatedBackdrop)ctx.drawImage(chamber,-800,-tower.towerModelY,1600,940);}
        else this.drawTowerPlaceholder(ctx,tower);
        if(this.towerGate&&!tower.towerOpenModel){
          const gate=tower.towerCamera.point(0,-680,127);
          ellipse(ctx,gate.x-800,gate.y-tower.towerModelY,55,17,'#6ed6ba55','#8be9cf');
        }
      }
      else if(scene?.imported)ctx.drawImage(scene.minimap,...scene.layout.rect);
      else this.drawLegacyGround(ctx,z);
    }
    if(this.towerWarning && MAPS[this.mapId]?.towerInstance){
      ctx.save();ctx.beginPath();
      for(const path of bossWarningPaths(this.towerWarning)){
        path.forEach((point,i)=>{const p=this.surface(point.x,point.y);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});ctx.closePath();
      }
      ctx.fillStyle=this.towerWarning.type==='stack'?'#389fff88':'#ef352d88';ctx.strokeStyle='#ffe190';ctx.lineWidth=3/z;
      ctx.fill('evenodd');ctx.stroke();ctx.restore();
    }
    const scenery = meshVisible || scene?.imported ? visibleProps(scene,(x,y)=>this.surface(x,y),this.camera,this.width,this.height) : [];
    const foreground = meshVisible || scene?.imported ? drawGroundDetails(ctx,scene,scenery,this.camera,this.width,this.height,this.dpr) : [];
    const outline = this.grid && this.floorOutline();
    if (outline) {
      ctx.strokeStyle = '#fff1b2aa'; ctx.lineWidth = 1.5/z; ctx.stroke(outline);
    } else if (this.grid) {
      const gb = mapBounds(this.mapId);
      ctx.strokeStyle = '#e7efd318'; ctx.lineWidth = 1 / z;
      for (const axis of ['x','y']) {
        const across = axis === 'x' ? gb.y : gb.x;
        for (let i = -gb[axis]; i <= gb[axis]; i += 2) {
          ctx.beginPath();
          for (let j = -across; j <= across; j++) {
            const p = axis === 'x' ? this.surface(i,j) : this.surface(j,i);
            if (j === -across) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y);
          }
          ctx.stroke();
        }
      }
    }
    for (const c of s.characters.filter(c => c.mapId === this.mapId && selected.has(c.id))) {
      const position = this.entityPosition(c, previous, alpha), p = this.surface(position.x, position.y);
      if (c.farmRadius && c.order === 'farm') {
        const h = this.surface(c.home.x, c.home.y);
        ellipse(ctx, h.x, h.y, c.farmRadius * Math.SQRT2 * 22, c.farmRadius * Math.SQRT2 * 11, '#bfdfa212', '#d3e6b394');
      }
      if (c.destination) {
        const t=this.surface(c.destination.x,c.destination.y),route=remainingManualRoute(c);
        if(route.length) {
          ctx.save();ctx.setLineDash([6/z,5/z]);ctx.strokeStyle='#e8ca88bc';ctx.lineWidth=1.5/z;ctx.lineJoin='round';
          ctx.beginPath();ctx.moveTo(p.x,p.y);
          for(const point of route){const leg=this.surface(point.x,point.y);ctx.lineTo(leg.x,leg.y);}
          ctx.stroke();ctx.restore();
        }
        ellipse(ctx,t.x,t.y,13,6,'#e8ca8830','#e8ca88');
      }
      if (c.order === 'hold') { const h = this.surface(c.home.x, c.home.y); ellipse(ctx, h.x, h.y, 95, 47, '#e8ca8808', '#e8ca8860'); }
    }
    const review=this.manualFieldOverlay;
    if(review?.floor)reviewGroundArt(ctx,this,review.floor,null,now,this.reducedMotion.matches);
    if(review?.aoe)reviewGroundArt(ctx,this,review.aoe.point,review.aoe,now,this.reducedMotion.matches);
    if(this.manualGroundAim?.point){
      const {point,radius}=this.manualGroundAim;
      const points=Array.from({length:32},(_,i)=>{
        const a=i*Math.PI/16;
        return this.surface(point.x+Math.cos(a)*radius,point.y+Math.sin(a)*radius);
      });
      ctx.save();ctx.lineWidth=2/z;ctx.setLineDash([5/z,3/z]);
      polygon(ctx,points,'#b2eaff26','#cbf3ff');ctx.restore();
    }
    // Live, non-modal auto-battle preview. The ring uses the same anchor and
    // distance as the simulation and follows the interpolated sprite. Standing
    // mode adds the smaller weapon reach circle at the adventurer's feet.
    for (const area of this.autoBattlePreview || []) {
      const unit = s.characters.find(c => c.id === area.characterId);
      const position = unit ? this.entityPosition(unit, previous, alpha) : {x:area.x, y:area.y};
      ctx.save(); ctx.lineWidth = 2 / z; ctx.setLineDash([6 / z, 4 / z]);
      if (Number.isFinite(area.radius)) {
        const points = Array.from({length:96}, (_, i) => {
          const angle = i * Math.PI * 2 / 96;
          return this.surface(position.x + Math.cos(angle) * area.radius, position.y + Math.sin(angle) * area.radius);
        });
        polygon(ctx, points, '#6bdac624', '#81f4d8');
      } else {
        const b = mapBounds(this.mapId);
        polygon(ctx, [this.surface(-b.x,-b.y), this.surface(b.x,-b.y), this.surface(b.x,b.y), this.surface(-b.x,b.y)], '#6bdac618', '#81f4d8');
        const floor = this.floorOutline();
        if (floor) { ctx.strokeStyle = '#81f4d8'; ctx.stroke(floor); }
      }
      if (area.standing) {
        const reach = Array.from({length:64}, (_, i) => {
          const angle = i * Math.PI * 2 / 64;
          return this.surface(position.x + Math.cos(angle) * area.attackRadius, position.y + Math.sin(angle) * area.attackRadius);
        });
        ctx.setLineDash([]); polygon(ctx, reach, '#f6d47730', '#ffe49d');
      }
      ctx.restore();
    }
    if (huntPreview && Math.abs(huntPreview.x) <= mapBounds(this.mapId).x && Math.abs(huntPreview.y) <= mapBounds(this.mapId).y) {
      const h = this.surface(huntPreview.x, huntPreview.y), radius = huntPreview.radius * Math.SQRT2;
      ctx.save(); ctx.lineWidth = 1.5 / z; ctx.setLineDash([6 / z, 4 / z]);
      ellipse(ctx, h.x, h.y, radius * 22, radius * 11, '#efd38c18', '#ffdf92');
      ctx.restore();
    }
    if (!meshVisible && !scene?.imported && !MAPS[this.mapId]?.towerInstance) this.drawScenery(ctx);
    const soulSeals = this.mapId==='thanatos-tower' ? (s.soloSealView??thanatosSoulSealStatus(s)) : null;
    if(soulSeals?.phase==='shielded'){
      for(const [i,seal] of soulSeals.points.entries()){
        const p=this.surface(seal.x,seal.y);
        ctx.save();
        ctx.lineWidth=2/z;
        ellipse(ctx,p.x,p.y,35,18,seal.held?'#7fe9d04e':'#2366d93c',seal.held?'#b4ffe6':'#93baf8');
        ctx.font=`600 ${13/z}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#ebf4fc';ctx.fillText(String(i+1),p.x,p.y);
        ctx.restore();
      }
    }
    const telegraph = map.telegraph;
    if(telegraph?.cleaveTarget){
      const target=s.characters.find(c=>c.id===telegraph.cleaveTarget&&c.hp>0&&c.mapId===this.mapId);
      if(target){
        const p=this.surface(target.x,target.y);
        ctx.save();ctx.lineWidth=2.5/z;
        ellipse(ctx,p.x,p.y,34,18,'#ec354639','#f38a91');
        ctx.restore();
      }
    }
    if (telegraph&&!telegraph.cleaveTarget) {
      const pulse = 0.24 + Math.sin((s.time + frameRemainder) * 10) * 0.08;
      for (const zone of fieldMvpZones(telegraph)) {
        const p = this.surface(zone.x, zone.y);
        const blue = telegraph.markedId || telegraph.mvpGuarded || zone.mvpWidth === 1.15;
        ctx.save();
        ctx.beginPath();
        if (Number.isFinite(zone.mvpWidth)) {
          const a = zone.mvpAngle, ux = Math.cos(a), uy = Math.sin(a);
          const corners = [[0,-zone.mvpWidth],[zone.radius,-zone.mvpWidth],[zone.radius,zone.mvpWidth],[0,zone.mvpWidth]];
          for (const [j,[along,cross]] of corners.entries()) {
            const q = this.surface(zone.x + ux*along - uy*cross, zone.y + uy*along + ux*cross);
            if (j) ctx.lineTo(q.x,q.y); else ctx.moveTo(q.x,q.y);
          }
          ctx.closePath();
        } else if (Number.isFinite(zone.mvpAngle)) {
          ctx.moveTo(p.x, p.y);
          for (let i = 0; i <= 20; i++) {
            const a = zone.mvpAngle + FIELD_MVP_CONE_HALF_ANGLE * (i / 10 - 1);
            const q = this.surface(zone.x + Math.cos(a) * zone.radius, zone.y + Math.sin(a) * zone.radius);
            ctx.lineTo(q.x, q.y);
          }
          ctx.closePath();
        } else {
          ctx.translate(p.x, p.y);
          ctx.scale(22 * Math.SQRT2, 11 * Math.SQRT2);
          ctx.arc(0, 0, zone.radius, 0, Math.PI * 2);
          if (zone.innerRadius) { ctx.moveTo(zone.innerRadius, 0); ctx.arc(0, 0, zone.innerRadius, 0, Math.PI * 2, true); }
        }
        ctx.fillStyle = blue ? 'rgba(111,205,224,.35)' : `rgba(246,96,78,${pulse + 0.12})`;
        ctx.fill('evenodd');
        ctx.lineWidth = (Number.isFinite(zone.mvpAngle) ? 2.2 : 0.1) / z;
        ctx.strokeStyle = blue ? '#c5f6ff' : '#ffd3ab';
        ctx.stroke();
        ctx.restore();
      }
    }
    for(const trap of rangerTraps(s)){
      if(trap.mapId!==this.mapId)continue;
      const p=this.surface(trap.x,trap.y),armed=s.time>=trap.armed;
      const screen=this.screen(trap);
      if(screen.x< -90||screen.x>this.width+90||screen.y< -90||screen.y>this.height+90)continue;
      ctx.save();ctx.lineWidth=1.5/z;
      ellipse(ctx,p.x,p.y,19,7,'#2d263acc',armed?'#ffc678':'#c196b4');
      ellipse(ctx,p.x,p.y-3,9,4,armed?'#e48857':'#9f729b','#f5c5a5');
      ctx.restore();
    }
    const worldGate = MAPS[this.mapId].worldGate;
    for(const entry of [...entities])if(entry.hero){
      const pose=wargPose(entry.unit,s.time+frameRemainder);
      if(pose)entities.push({warg:entry.unit,wargStance:pose.stance,position:pose});
    }
    entities.push(...foreground);
    if (worldGate) entities.push({ worldGate, position: worldGate });
    for(const door of scene?.portals || [])entities.push({door,position:door.at});
    const pickedTowerView=this.towerView;
    if(pickedTowerView){
      for(const entity of entities)entity.towerDepth=pickedTowerView.project(entity.position).depth;
      entities.sort((a,b)=>a.towerDepth-b.towerDepth);
    }else entities.sort((a, b) => a.position.x + a.position.y - b.position.x - b.position.y);
    this.hits = [];
    const revealMobs = pronteraFightSightlines(this.mapId);
    const reveal = (pronteraVisualProfile(this.mapId) || revealMobs) ? [] : null;
    const present = new Set();
    const namePositions=s.effects.some(e=>e.mapId===this.mapId&&e.castName)?new Map():null;
    let darkClawMarks;
    for (const cue of s.effects) {
      if (!cue.darkClawTargetId || cue.mapId!==this.mapId) continue;
      const age=(cue.life0||EFFECT_LIFETIME)-cue.life+frameRemainder;
      if (age>=0 && age<1.2)
        (darkClawMarks??=new Map()).set(cue.darkClawTargetId,age);
    }
    for(const v of s.alchemicalFields||[]){
      if(v.mapId!==this.mapId)continue;
      const trap=v.skillId==='thorn_trap',target=trap?v:map.monsters.find(m=>m.id===v.targetId&&m.hp>0);
      if(!target)continue;
      const p=this.surface(target.x,target.y);
      ctx.save();ctx.translate(p.x,p.y);
      ctx.lineWidth=2/z;
      if(trap){
        ellipse(ctx,0,0,16,8,'#29491a6b','#d4b965');
        ctx.strokeStyle='#e2d08c';ctx.beginPath();
        for(let i=-2;i<=2;i++){ctx.moveTo(i*5-2,2);ctx.lineTo(i*5,-5);ctx.lineTo(i*5+2,2);}ctx.stroke();
      }else{
        ellipse(ctx,0,-32,8,5,'#3e6140b8','#d1f09a');
        ctx.fillStyle='#e5f6ad';ctx.fillRect(-1,-35,3,4);
      }
      ctx.restore();
    }
    drawAssassinField(this,s.effects,s.characters,frameRemainder,true);
    const sonicCues = new Map(s.effects.filter(e=>e.mapId===this.mapId&&e.pronteraFxId==='sonic_blow'&&e.castName)
      .map(e=>[e.castName.casterId,e]));
    const asuraCues=new Map(s.effects.filter(e=>e.mapId===this.mapId&&e.asuraImpact&&e.castName)
      .map(e=>[e.castName.casterId,e]));
    for (const entry of entities) {
      if(entry.warg){
        const p=this.surface(entry.position.x,entry.position.y);
        ctx.save();ctx.translate(p.x,p.y);
        ellipse(ctx,0,0,15,6,'#14222e66','#d1e5a056');
        this.fieldCompanions??=new HunterCompanions();
        const facing=entry.warg.direction||0;
        if(!this.fieldCompanions.drawFieldWarg(ctx,entry.position,facing,s.time+frameRemainder,this.reducedMotion.matches))
          this.sprites.monster(ctx,{kind:'wolf',direction:facing},(entry.wargStance==='attack'?entry.position.elapsed:s.time)*1000,.77,entry.wargStance);
        ctx.restore();continue;
      }
      if(entry.door){
        const {x,y}=this.surface(entry.position.x,entry.position.y);
        ctx.save();ctx.translate(x,y);
        ctx.lineWidth=2;ctx.strokeStyle='#ffdca0';ctx.fillStyle='rgba(103,65,21,.7)';
        ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(15,0);ctx.lineTo(0,10);ctx.lineTo(-15,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
        continue;
      }
      if (entry.worldGate) { this.drawWorldGate(ctx, entry.worldGate, s.time + frameRemainder, z); continue; }
      if (entry.prop) {
        const fadeTarget = reveal?.length && !entry.prop.noOcclusionFade
          ? foregroundOpacity(foregroundRect(entry), reveal) : 1;
        const previousOpacity = this.propOpacity.get(entry.prop) ?? 1;
        const opacity = stepForegroundOpacity(previousOpacity, fadeTarget, elapsed);
        if (opacity < 1) {
          this.propOpacity.set(entry.prop, opacity);
          ctx.save();ctx.globalAlpha*=opacity;drawProp(ctx,entry);ctx.restore();
        } else {
          if (previousOpacity < 1) this.propOpacity.delete(entry.prop);
          drawProp(ctx,entry);
        }
        continue;
      }
      const {unit:c,hero,position} = entry;
      present.add(c.id);
      const asura=hero ? asuraFieldPose(c,asuraCues.get(c.id),frameRemainder,this.reducedMotion.matches) : null;
      const drawPosition=asura&&!this.reducedMotion.matches?asura:position;
      const p = this.surface(drawPosition.x, drawPosition.y), screen = this.screen(drawPosition);
      if(drawPosition.height&&pickedTowerView){
        const dy=pickedTowerView.project(drawPosition,drawPosition.height).y-pickedTowerView.project(drawPosition).y;
        p.y+=dy;screen.y+=dy*z;
      }
      const isSelected = hero && selected.has(c.id);
      const isBossUnit = !hero && (Boolean(c.isFieldMvp) || (MAPS[this.mapId].boss && c.kind === MAPS[this.mapId].monster));
      const isMiniBossUnit = !hero && Boolean(c.isMiniBoss);
      const isEliteUnit = !hero && Boolean(c.isElite);
      const isLocked = !hero && this.lockedEnemyId === c.id;
      ctx.save(); ctx.translate(p.x, p.y);
      ellipse(ctx, 0, 1, hero ? 23 : isBossUnit ? 63 : isMiniBossUnit ? 36 : isEliteUnit ? 28 : 21, hero ? 10 : isBossUnit ? 28 : isMiniBossUnit ? 16 : isEliteUnit ? 12 : 9, '#0c201e45');
      if (c.isFieldMvp) { ctx.lineWidth = 2.4 / z; ellipse(ctx, 0, 0, 46, 20, '#ff423333', '#ff9a7ddd'); }
      else if (isMiniBossUnit) { ctx.lineWidth = 2.2 / z; ellipse(ctx, 0, 0, 34, 15, '#9d62ff26', '#deb8ffd8'); }
      else if (isEliteUnit) { ctx.lineWidth = 1.9 / z; ellipse(ctx, 0, 0, 27, 12, '#ff684226', '#ffbe5cd4'); }
      if (!hero && review?.aoe?.ids?.includes(c.id)) { ctx.lineWidth=1.6/z;ellipse(ctx,0,0,22,9,'#8fcdac1a','#c6fbe091'); }
      if (hero && review?.aoe?.allyIds?.includes(c.id)) { ctx.lineWidth=1.6/z;ellipse(ctx,0,0,23,10,'#add9fb1a','#add9fb91'); }
      if (isSelected || hovered === c.id) { ctx.lineWidth = 2 / z; ellipse(ctx, 0, 0, hero ? 23 : 28, hero ? 10 : 12, isSelected ? '#e4cc8720' : '#e9866f18', hero ? '#edd79b' : '#e9866f'); }
      if (isLocked) {
        const w=isBossUnit?57:isMiniBossUnit?40:29,h=isBossUnit?25:isMiniBossUnit?17:12;
        ctx.lineWidth=4/z;ellipse(ctx,0,0,w,h,'#dca03d32','#201427db');
        ctx.lineWidth=2/z;ellipse(ctx,0,0,w,h,null,'#ffc56a');
      }
      // Render the class's authentic client death action. Until its lazy-loaded
      // atlas arrives, retain the selectable marker rather than a fake pose.
      if (hero && c.hp <= 0) {
        const fallen = this.sprites.fallen(ctx, c, FIELD_SPRITE_SCALE);
        ctx.font = `${12 / Math.max(z, 0.65)}px 'Segoe UI', sans-serif`; ctx.textAlign = 'center';
        ctx.lineWidth = 3 / Math.max(z, 0.65); ctx.strokeStyle = '#102421ee';
        const label = c.name + ' · Fallen';
        const labelY = fallen ? Math.min(-18, fallen.top - 7) : -18;
        ctx.strokeText(label, 0, labelY); ctx.fillStyle = '#ffe0c7'; ctx.fillText(label, 0, labelY);
        if (!fallen) {
          ctx.font = `${20 / Math.max(z, 0.65)}px sans-serif`;
          ctx.strokeText('✚', 0, 4); ctx.fillStyle = '#ffd3bf'; ctx.fillText('✚', 0, 4);
        }
        ctx.restore();
        this.hits.push(fallen ? {id:c.id,hero:true,x:screen.x+(fallen.left+fallen.width/2)*z,
          y:screen.y+(fallen.top+fallen.height/2)*z,halfWidth:Math.max(16,fallen.width*z/2),halfHeight:Math.max(14,fallen.height*z/2),frameHalfWidth:fallen.width*z/2,frameHalfHeight:fallen.height*z/2,sprite:fallen.sprite}
          : {id:c.id,hero:true,x:screen.x,y:screen.y,halfWidth:24*z,halfHeight:22*z});
        continue;
      }
      const last = this.animations.get(c.id);
      // Use native action delays. Finish a swing while the unit is stationary,
      // but never draw it over actual movement or a manual movement order.
      const nowTime = s.towerMotionTime??(drawPosition.height!==undefined&&this.towerWalk?this.towerWalk.time:s.time+frameRemainder);
      const swingMs = hero ? this.sprites.attackMs(c) : this.sprites.monsterAttackMs(c);
      const current = animationState(last, c, nowTime, swingMs, hero);
      this.animations.set(c.id, current);
      const rapid = hero && c.order!=='move' && c.stance!=='walk'
        ? sonicBlowFieldPose(sonicCues.get(c.id),frameRemainder,swingMs,this.reducedMotion.matches) : null;
      const stance = asura||rapid ? 'attack' : current.drawStance;
      const elapsedMs = Math.max(0, (nowTime - (stance === 'attack' ? current.swungAt : current.started)) * 1000);
      const ms = rapid?.clockMs ?? animationElapsedMs(stance, elapsedMs, swingMs);
      const unitScale = hero ? FIELD_SPRITE_SCALE : FIELD_SPRITE_SCALE * (isBossUnit ? 1.24 : isMiniBossUnit ? 1.18 : isEliteUnit ? 1.12 : 1);
      const lift=asura?.lift??0;
      const orbit=hero&&hasSpiritOrbit(c)&&screen.x>=-85&&screen.x<=this.width+85&&screen.y>=-85&&screen.y<=this.height+110
        ? spiritOrbit(nowTime,this.reducedMotion.matches):null;
      if(orbit){this.suraVisuals??=new SuraFieldVisuals();this.suraVisuals.drawOrbit(ctx,orbit,false,lift);}
      if(lift){ctx.save();ctx.translate(0,-lift);}
      const drawHero=hero&&(()=>this.sprites.hero(ctx,c,ms,stance,asura?.facing??c.direction,FIELD_SPRITE_SCALE,null,nowTime*1000,asura));
      if(hero)drawAssassinEcho(this,c,s.effects,frameRemainder,drawHero);
      const frame = hero ? drawHero()
        : this.sprites.monster(ctx,c,ms,unitScale,stance);
      if(lift)ctx.restore();
      if(orbit)this.suraVisuals.drawOrbit(ctx,orbit,true,lift);
      const idleHeight=hero ? 86 : this.sprites.index.monsters[MONSTERS[c.kind].sprite].idleHeight;
      const barY = -idleHeight*unitScale-6;
      if(hero&&namePositions)namePositions.set(c.id,{x:screen.x,y:screen.y+(barY-12)*z-13});
      const maxHp = hero ? (c.towerHeroMaxHp??stats(c).hp) : monsterMaxHp(c);
      if (hero || isLocked || hovered === c.id || isBossUnit || isMiniBossUnit || isEliteUnit || c.hp < maxHp) {
        const width = hero ? 43 : isBossUnit ? 82 : isMiniBossUnit ? 54 : isEliteUnit ? 44 : 36;
        ctx.fillStyle = '#132525'; ctx.fillRect(-width / 2 - 1, barY - 1, width + 2, 6);
        ctx.fillStyle = hero ? '#afc790' : isMiniBossUnit ? '#cf96ff' : isEliteUnit ? '#f2ae52' : '#d48b77';
        ctx.fillRect(-width / 2, barY, width * Math.max(0, Math.min(1, c.hp / maxHp)), 4);
      }
      const priestFrame=hero
        ?archbishopStatusFrame('renovatio',supportTimed(c,'ab_renovatio')?.remaining,nowTime,barY,this.reducedMotion.matches)
        :archbishopStatusFrame('oratio',c.statuses?.oratio?.remaining,nowTime,barY,this.reducedMotion.matches);
      if(priestFrame&&screen.x>=-130&&screen.x<=this.width+130&&screen.y>=-100&&screen.y<=this.height+230){
        this.archbishopOriginalFx??=new ArchbishopOriginalFx();
        this.archbishopOriginalFx.draw(ctx,priestFrame);
      }
      if (hero && c.cast) {
        const progress = clamp((c.cast.total - c.cast.remaining + frameRemainder) / c.cast.total, 0, 1);
        ctx.fillStyle = '#192936'; ctx.fillRect(-23, barY + 6, 46, 5);
        ctx.fillStyle = '#b8e4ff'; ctx.fillRect(-22, barY + 7, 44 * progress, 3);
        ctx.lineWidth = 1.5 / z;
        ellipse(ctx, 0, 0, 24, 10, '#b9d6ff22', '#b8e4ffa0');
      }
      if (hero || isLocked || hovered === c.id || c.isFieldMvp || isMiniBossUnit || isEliteUnit) {
        ctx.font = `${11 / Math.max(z, 0.65)}px 'Segoe UI', sans-serif`; ctx.textAlign = 'center';
        // Outline by double-stroke instead of shadowBlur: same readability at a
        // fraction of the per-unit per-frame canvas cost.
        ctx.lineWidth = 3 / Math.max(z, 0.65); ctx.strokeStyle = '#102421ee';
        ctx.strokeText(hero ? c.name : monsterLabel(c), 0, barY - 7);
        ctx.fillStyle = hero ? '#fff4d7' : isMiniBossUnit ? '#ecd4ff' : isEliteUnit ? '#ffe29a' : '#ead3bd';
        ctx.fillText(hero ? c.name : monsterLabel(c), 0, barY - 7);
        if (hero && c.partyId) { ctx.fillStyle = '#e0c48b'; ctx.fillRect(-3, 10, 6, 3); }
      }
      ctx.restore();
      if(hero&&falconMastered(c)&&screen.x>=-100&&screen.y>=-110&&screen.x<=this.width+100&&screen.y<=this.height+120){
        // The existing depth-sorted Warg actor is not drawn a second time.
        this.fieldCompanions??=new HunterCompanions();
        this.fieldCompanions.draw(ctx,[entry],s.effects,{mapId:this.mapId,screen:q=>this.surface(q.x,q.y),zoom:1,time:s.time,
          frameRemainder,reduced:this.reducedMotion.matches,falconOnly:true});
      }
      if (frame) {
        if (reveal && (hero || revealMobs)) {
          const record = hero ? null : this.sprites.index.monsters[MONSTERS[c.kind].sprite];
          reveal.push(actorOcclusionRect(p, unitScale, record));
        }
        const halfWidth=Math.max(12,frame.width*z/2), halfHeight=Math.max(14,frame.height*z/2);
        this.hits.push({id:c.id,hero,x:screen.x+(frame.left+frame.width/2)*z,
          y:screen.y+(frame.top+frame.height/2-lift)*z,halfWidth,halfHeight,frameHalfWidth:frame.width*z/2,frameHalfHeight:frame.height*z/2,sprite:frame.sprite});
      }
    }
    for (const id of this.animations.keys()) if (!present.has(id)) this.animations.delete(id);

    this.drawZoneLabels(ctx, s.maps[this.mapId]);
    this.drawOrderMarks(ctx, now, z);
    ctx.restore();
    this.drawCombatFeedback(s.effects, frameRemainder, s.characters, namePositions);
    if(review?.mouse)reviewNativeCursor(ctx,review.mouse,review.cursor,now,this.reducedMotion.matches);
    // Above the original purple flourish. Use the same interpolated position
    // as the sprite, never transfer the mark when the victim dies or leaves.
    if (darkClawMarks) for (const entry of entities) {
      if (!entry.unit || entry.hero || entry.unit.hp<=0) continue;
      const age=darkClawMarks.get(entry.unit.id);
      if (age===undefined) continue;
      const point=this.screen(entry.position);
      if (point.x<-30 || point.x>this.width+30 || point.y<-30 || point.y>this.height+30) continue;
      this.drawDarkClawTarget(point,age,z);
    }
  }
  drawDarkClawTarget(point,age,zoom) {
    const ctx=this.ctx, reduced=this.reducedMotion.matches;
    const scale=clamp(zoom/.64,.80,1.30);
    const extent=(18+(reduced?0:4*Math.max(0,1-age/.18)))*scale;
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.globalAlpha=reduced?1:clamp((1.2-age)/.24,0,1);
    ctx.lineCap='butt';ctx.lineJoin='miter';ctx.miterLimit=3;
    ctx.beginPath();
    for (const side of [-1,1]) {
      ctx.moveTo(side*extent,-10*scale);
      ctx.lineTo(side*extent,2*scale);
      ctx.lineTo(side*(extent-7*scale),6*scale);
    }
    ctx.lineWidth=3.5;ctx.strokeStyle='#241933';ctx.stroke();
    ctx.lineWidth=1.35;ctx.strokeStyle='#ffe7af';ctx.stroke();
    ctx.restore();
  }
  drawWorldGate(ctx, gate, time, zoom) {
    const point = this.surface(gate.x, gate.y), reducedMotion = this.reducedMotion.matches;
    const pulse = reducedMotion ? 0.5 : 0.5 + Math.sin(time * 2.8) * 0.5;
    const activationAge = (performance.now() - this.worldGatePulseAt) / 1000;
    const activation = !reducedMotion && activationAge >= 0 && activationAge < 1.15 ? activationAge / 1.15 : null;
    ctx.save();
    ctx.translate(point.x, point.y);
    if (activation !== null) {
      const progress = activation * activation;
      ctx.save(); ctx.globalAlpha = (1 - activation) * 0.8;
      ellipse(ctx, 0, 2, 34 + progress * 96, 16 + progress * 48, null, '#b9faff');
      ctx.translate(0, -34);
      ellipse(ctx, 0, 0, 24 + progress * 54, 36 + progress * 34, null, '#8eefff');
      ctx.restore();
    }
    ellipse(ctx, 0, 4, 43, 19, `rgba(63,207,227,${0.11 + pulse * 0.1})`, `rgba(159,244,252,${0.56 + pulse * 0.2})`);
    ctx.save();
    ctx.translate(0, -34);
    ctx.beginPath(); ctx.ellipse(0, 0, 21, 33, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(54,190,216,${0.1 + pulse * 0.07})`; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = `rgba(142,235,247,${0.62 + pulse * 0.24})`;
    ctx.setLineDash([7, 4]); ctx.lineDashOffset = -time * 5; ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 25, 0, 0, Math.PI * 2);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(225,252,255,.78)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, 17); ctx.bezierCurveTo(-11, 3, 10, -4, 4, -20);
    ctx.lineWidth = 2; ctx.strokeStyle = `rgba(203,250,255,${0.42 + pulse * 0.32})`; ctx.stroke();
    ctx.restore();
    ctx.font = `750 ${12 / Math.max(zoom, 0.08)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 / Math.max(zoom, 0.08);
    ctx.strokeStyle = 'rgba(12,27,34,.92)'; ctx.fillStyle = '#d9fbff';
    ctx.strokeText(gate.label || 'WORLD GATE', 0, -80); ctx.fillText(gate.label || 'WORLD GATE', 0, -80);
    ctx.restore();
  }
  drawCombatFeedback(effects, frameRemainder, characters=[], namePositions=null) {
    const ctx = this.ctx, z = this.camera.zoom, reduced = this.reducedMotion.matches;
    const tower=this.fixedTowerCamera;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    // Density guard: during big fights the cap keeps the newest two dozen text
    // effects (flourishes always play) so per-frame text cost stays bounded.
    if(effects.some(e=>e.pronteraFxId&&!(tower&&e.pronteraFxId==='arrow_storm')&&!e.asuraImpact&&!replacesFieldArt(e)&&!replacesAssassinArt(e)&&e.mapId===this.mapId)&&!this.pronteraField)this.pronteraField=new PronteraFieldFx();
    this.pronteraField?.beginFrame(effects,this.mapId);
    const assassinActive=effects.some(e=>e.mapId===this.mapId&&isAssassinCast(e));
    drawClassField(this,effects,frameRemainder,false);
    drawAssassinField(this,effects,characters,frameRemainder);
    const visibleEffects=expandCombatDamageVolleys(this.manualFieldOverlay
      ?manualVolleyPaintEffects(effects,this.mapId,frameRemainder,this.manualVolleyBeats??=new Map())
      :effects);
    const inFeedbackView = p => p.x >= -90 && p.x <= this.width + 90 && p.y >= -40 && p.y <= this.height + 220;
    const textBudget = new Map();
    const offsideHalfWidths = new Map();
    // Reserve slots for labels the player can actually see. Off-camera hits
    // and labels hidden by the user's text preference must not evict them.
    for (let i = visibleEffects.length - 1; i >= 0 && textBudget.size < 24; i--) {
      const e = visibleEffects[i];
      if (e.mapId !== this.mapId || e.kind === 'fx' || suppressCombatFeedbackText(e) ||
          replacesAssassinArt(e) || replacesFieldArt(e)) continue;
      if (e.kind !== 'loot' && (this.combatText === 'hidden' ||
          (this.combatText === 'highlights' && !EMPHASIZED_HITS.has(e.kind) && !HIGHLIGHT_LABELS.has(e.kind)))) continue;
      if ((e.life0 || EFFECT_LIFETIME)-e.life+frameRemainder+1e-7 < (e.delay??0)) continue;
      const point = this.screen(e);
      if (!inFeedbackView(point)) continue;
      // Plain digits can be completely off the side even while the world
      // anchor is inside the art padding. Do not spend a text slot on them.
      // Leave critical bursts, nonnumeric labels and vertical rise alone.
      if (isDamageFloat(e.kind) && !e.skillCrit && typeof e.text === 'string' &&
          /^\d+$/.test(e.text) && (point.x < 0 || point.x > this.width)) {
        const lifetime = (e.life0 || EFFECT_LIFETIME) - (e.delay ?? 0);
        const age = clamp(lifetime - e.life + frameRemainder, 0, lifetime);
        const pose = damageFloatPose(e, point, age, lifetime, z, reduced);
        if (pose && !pose.critical) {
          const edgeDistance = Math.max(-pose.x, pose.x - this.width);
          if (edgeDistance > (e.text.length * pose.size + 6) * pose.punch) continue;
          if (edgeDistance > 0) {
            // Bound both the sprite atlas and browser-font fallback, including
            // outlined ink. Cache only within this frame; fonts can load later.
            const key = `${pose.size}:${e.text}`;
            let half = offsideHalfWidths.get(key);
            if (half === undefined) {
              ctx.save();
              ctx.font = `${pose.size === 20 ? 700 : 900} ${pose.size}px "Trebuchet MS", Verdana, sans-serif`;
              ctx.textAlign = 'center';
              const m = ctx.measureText(e.text);
              ctx.restore();
              half = Math.max(m.width / 2, Math.abs(m.actualBoundingBoxLeft ?? 0),
                Math.abs(m.actualBoundingBoxRight ?? 0), (7 * e.text.length + 1) * pose.size * .79 / 22) + 4;
              offsideHalfWidths.set(key, half);
            }
            if (edgeDistance > half * pose.punch) continue;
          }
        }
      }
      textBudget.set(e, point);
    }
    for (const e of visibleEffects) {
      if (e.mapId !== this.mapId || replacesAssassinArt(e) || replacesFieldArt(e)) continue;
      // GM gallery effects carry their own lifetime and no text; they exist only
      // to play a flourish, so they must not respect the combat-text filter.
      const wholeLife=e.life0||EFFECT_LIFETIME,delay=e.delay??0;
      const lifetime=wholeLife-delay,elapsed=wholeLife-e.life+frameRemainder-delay;
      if(delay&&elapsed < -1e-7)continue;
      const age=clamp(elapsed,0,lifetime);
      if (e.kind === 'fx') { if (e.fx) this.drawSkillFx(this.screen(e), e.fx, age * (EFFECT_LIFETIME / lifetime), z); continue; }
      const frame=e.renewalFxId?fieldRenewalFrame(e,at=>this.screen(at),z,age,reduced):null;
      const margin=300;
      const visible=frame&&[frame.source,this.screen(e.renewalTarget)].some(p=>
        p.x>=-margin&&p.x<=this.width+margin&&p.y>=-margin&&p.y<=this.height+margin);
      const donor=e.asuraImpact?null:pronteraFieldFrame(e,at=>this.screen(at),age,z,reduced);
      const onScreen=donor&&[donor.from,donor.to].some(p=>p.x>=-margin&&p.x<=this.width+margin&&p.y>=-margin&&p.y<=this.height+margin);
      const firstAidPoint=e.firstAidFx?this.screen(characters.find(c=>c.id===e.castName?.casterId&&c.mapId===e.mapId)||e):null;
      const aidVisible=firstAidPoint&&firstAidPoint.x>=-margin&&firstAidPoint.x<=this.width+margin&&firstAidPoint.y>=-margin&&firstAidPoint.y<=this.height+margin;
      if(aidVisible&&!this.firstAidVfx)this.firstAidVfx=new FieldFirstAidVfx();
      const nativePoint=e.fieldNativeFx&&this.screen(e.fieldNativeFx);
      const nativeVisible=nativePoint&&nativePoint.x>=-margin&&nativePoint.x<=this.width+margin&&nativePoint.y>=-margin&&nativePoint.y<=this.height+margin;
      if(nativeVisible&&!this.approvedNativeFx)this.approvedNativeFx=new RoSkillVfx();
      const fieldArt=(e.archbishopArt&&this.archbishopOriginalFx?.ready(e.archbishopArt))||(visible&&drawFieldRenewalFx(ctx,frame))||(onScreen&&(tower&&isTowerArrowStorm(donor)?drawTowerArrowStorm(ctx,donor):this.pronteraField?.draw(ctx,donor,tower)))
        ||(aidVisible&&this.firstAidVfx.draw(ctx,firstAidPoint,age,z,reduced))
        ||(nativeVisible&&drawApprovedFieldNativeFx(ctx,this.approvedNativeFx,e.fieldNativeFx,p=>this.screen(p),age,z,reduced,e.id));
      // Art is independent of damage-text budget/filter, including the cold
      // donor load. Sonic Blow's fallback follows the target, not the caster.
      if (onScreen && !fieldArt && e.pronteraFxId==='sonic_blow')
        drawSonicBlowFallback(ctx,donor.to,age,z,reduced);
      const emphasized = EMPHASIZED_HITS.has(e.kind);
      if(e.asuraImpact){
        const a=e.asuraImpact, to=this.screen(a.to), from=this.screen(a.from);
        const along=(x,y)=>x+(y-x)*.88;
        const impact=age-ASURA_CONTACT;
        if(impact>=0){
          this.suraVisuals??=new SuraFieldVisuals();
          this.suraVisuals.drawImpact(ctx,{x:along(from.x,to.x),y:along(from.y,to.y)},impact,z,reduced);
          this.approvedNativeFx??=new RoSkillVfx();
          this.approvedNativeFx.draw(ctx,'asura_strike',to,impact,z,reduced,e.id);
        }
      }
      const point = textBudget.get(e) ?? this.screen(e);
      if (!inFeedbackView(point)) continue;
      // Self buffs also emit a separate +ATK label at the caster.
      const pairedBuff=e.fx&&e.kind==='skill'&&!e.castName&&effects.some(v=>(replacesAssassinArt(v)||replacesFieldArt(v))&&
        v.mapId===e.mapId&&v.fx===e.fx&&v.x===e.x&&v.y===e.y&&Math.abs(v.life-e.life)<.001);
      if (e.fx&&!pairedBuff&&!fieldArt&&!e.asuraImpact&&e.pronteraFxId!=='sonic_blow') this.drawSkillFx(point, e.fx, age, z);
      // Draw Tiger Cannon's emblem after the legacy flames, before its label.
      if(e.catalogSound==='sr_tiger_cannon')drawClassField(this,effects,frameRemainder,e.id);
      if (!textBudget.has(e)) continue;
      if (isDamageFloat(e.kind)) {
        drawDamageFloat(ctx,e,point,age,lifetime,z,reduced);
        continue;
      }
      const styleKind = e.skillCrit ? 'skill-critical' : e.kind;
      const [size, color] = EFFECT_STYLES[styleKind] || EFFECT_STYLES.hit;
      const extra = EFFECT_EXTRA[styleKind] || EFFECT_EXTRA.hit;
      // Ragnarok-style impact ring beneath an emphasized hit.
      if (emphasized && age < 0.24 && !reduced) {
        const progress = age / 0.24, radius = (10 + progress * 24) * Math.max(z, 0.47);
        ctx.globalAlpha = (1 - progress) * 0.7; ctx.lineWidth = 2;
        ellipse(ctx, point.x, point.y - 11 * z, radius, radius * 0.5, null, color);
      }
      // Skill names and cast banners sit centred on the caster and ride a little
      // higher; damage numbers scatter slightly and float up off the victim.
      const isBanner = extra.banner;
      const rise = reduced ? 0 : (isBanner ? 16 : 42) * Math.sqrt(age);
      const pop = extra.pop && !reduced ? 1 + extra.pop * Math.max(0, 1 - age * 5) : 1;
      const x = point.x + (isBanner ? 0 : (e.id % 5 - 2) * (emphasized ? 9 : 13));
      const yBase = point.y - 27 - 55 * z - (e.id % 3) * 7;
      const y = yBase - (isBanner ? 28 : assassinActive&&e.kind==='status' ? 39 : 0) - rise;
      ctx.globalAlpha = clamp((lifetime - age) * 4, 0, 1);
      const fontPx = Math.max(8, Math.round(size * pop));
      ctx.font = `${extra.weight || 700} ${fontPx}px 'Segoe UI', system-ui, sans-serif`;
      ctx.lineWidth = emphasized ? 5 : 3.5;
      ctx.strokeStyle = extra.glow || '#101418';
      const label=e.kind==='incoming'||e.kind==='boss-hit' ? wholeDamageText(e.text) : combatFeedbackText(e);
      ctx.strokeText(label,x,y); ctx.fillStyle=color; ctx.fillText(label,x,y);
      // Critical hits get a small "CRIT" flag above the number, RO-style.
      if (extra.crit && !reduced) {
        const flagFade = clamp(1 - age / 0.55, 0, 1);
        ctx.globalAlpha = clamp((lifetime - age) * 4, 0, 1) * flagFade;
        ctx.font = `800 ${Math.round(11 * pop)}px 'Segoe UI', system-ui, sans-serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = extra.flag ? extra.glow : '#3a0e00'; ctx.fillStyle = extra.flag || '#ff5a3c';
        const fy = y - fontPx * 0.8;
        ctx.strokeText('CRIT', x, fy); ctx.fillText('CRIT', x, fy);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    drawSkillNames(this,effects,frameRemainder,characters,namePositions);
  }
  // Ground-plane flourish beneath a skill hit. Pure presentation: it reads the
  // effect record and never touches the simulation.
  drawSkillFx(point, fx, age, z) {
    const ctx = this.ctx, reduced = this.reducedMotion.matches;
    const t = clamp(age / (reduced ? 0.9 : 0.62), 0, 1);
    if (t >= 1) return;
    const color = flourishHex(fx, '#f2e6c8');
    const s = clamp(z, 0.5, 1.15), grow = reduced ? 0.8 : t;
    ctx.save();
    ctx.translate(point.x, point.y - 12 * z);
    // Squash to match the angled overhead camera's ground plane, then emit the
    // shape. Kept in one helper so tools/fx-preview.mjs can render the same paths.
    ctx.scale(s, s * 0.55);
    this.traceSkillFx(ctx, fx, t, grow, 16 + grow * 46, (1 - t) * 0.92, s, color);
    ctx.restore();
  }
  // Shapes one flourish on an already-transformed context. `alpha` is the fade.
  // Archetypes and colours live in fx.js so the preview tool draws the same art.
  traceSkillFx(ctx, fx, t, grow, r, alpha, s, color) {
    traceFlourish(ctx, fx, t, grow, r, alpha, s, color);
    ctx.globalAlpha = 1;
  }
  // Field labels are UI, not scenery: they are laid out in screen space so they
  // keep a constant size and never blow up when the camera zooms in.
  drawZoneLabels(ctx, field) {
    const map = MAPS[this.mapId];
    if (!map) return;
    const entries = [];
    if (map.camp) entries.push({ x: map.camp.x, y: map.camp.y - 2.6, text: map.campLabel || 'Town' });
    for (const zone of fieldHuntMarkers(map,field)) if (zone.label) entries.push({ x: zone.x, y: zone.y - zone.r * 0.62, text: zone.label });
    if (!entries.length) return;
    const screen = [];
    for (const e of entries) {
      const p = this.screen(e);
      if (p.x < -140 || p.x > this.width + 140 || p.y < -40 || p.y > this.height + 40) continue;
      screen.push({ ...p, text: e.text });
    }
    if (!screen.length) return;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const placed = [];
    for (const label of screen) {
      ctx.font = '600 13px Georgia, serif';
      const w = ctx.measureText(label.text).width;
      const half = w/2 + 9;
      if (this.hits.some(hit => Math.abs(label.x-hit.x) < half+hit.halfWidth &&
        label.y+10 > hit.y-hit.halfHeight-20 && label.y-10 < hit.y+hit.halfHeight)) continue;
      if (placed.some(other => Math.abs(label.x-other.x) < half+other.half && Math.abs(label.y-other.y)<22)) continue;
      placed.push({x:label.x,y:label.y,half});
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#0d1a17';
      ctx.beginPath();
      const rx = w / 2 + 9, ry = 10;
      if (ctx.roundRect) ctx.roundRect(label.x - rx, label.y - ry, rx * 2, ry * 2, 9);
      else ctx.rect(label.x - rx, label.y - ry, rx * 2, ry * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(244,235,206,.94)';
      ctx.fillText(label.text, label.x, label.y + 0.5);
    }
    ctx.restore();
  }
  drawOrderMarks(ctx, now, z) {
    this.orderMarks = this.orderMarks.filter(m => m.mapId === this.mapId && now - m.started < 900);
    const reduced = this.reducedMotion.matches;
    for (const mark of this.orderMarks) {
      const age = (now - mark.started) / 900;
      const p = this.surface(mark.x, mark.y);
      ctx.save();
      if (reduced) {
        ctx.globalAlpha = 1;
        ellipse(ctx, p.x, p.y, 26, 13, null, mark.kind === 'rally' ? '#ffdf92' : '#e8ca88');
      } else {
        const grow = 0.35 + age * 1.15;
        ctx.globalAlpha = Math.max(0, 1 - age);
        ctx.lineWidth = 2.5 / z;
        ellipse(ctx, p.x, p.y, 26 * grow, 13 * grow, null, mark.kind === 'rally' ? '#ffdf92' : '#e8ca88');
        ellipse(ctx, p.x, p.y, 9 * (1.6 - age * 0.5), 4.5 * (1.6 - age * 0.5), mark.kind === 'rally' ? '#ffdf9230' : '#e8ca8830');
      }
      ctx.restore();
    }
  }

  /* ---------- minimap ---------- */
  minimapTransform(canvas) {
    const b = mapBounds(this.mapId);
    const halfW = (b.x + b.y) * 22, halfH = (b.x + b.y) * 11;
    const scale = Math.min((canvas.width - 14) / (halfW * 2), (canvas.height - 14) / (halfH * 2));
    return { scale, offX: canvas.width / 2, offY: canvas.height / 2, b };
  }
  minimapToWorld(canvas, mx, my) {
    const { scale, offX, offY } = this.minimapTransform(canvas);
    const x=(mx-offX)/scale,y=(my-offY)/scale;
    return MAPS[this.mapId]?.towerInstance ? unproject(x,y) : this.surfaceInverse(x,y);
  }
  // Hit-test a minimap click against roster markers so any adventurer on the
  // field can be jumped to directly. Returns the character or null.
  minimapCharacterAt(canvas, mx, my, s) {
    const { scale, offX, offY } = this.minimapTransform(canvas);
    let nearest = null, best = 9;
    for (const c of s.characters) {
      if (c.mapId !== this.mapId) continue;
      const q = MAPS[this.mapId]?.towerInstance ? project(c.x,c.y) : this.surface(c.x,c.y);
      const d = Math.hypot(mx - (offX + q.x * scale), my - (offY + q.y * scale));
      if (d < best) { best = d; nearest = c; }
    }
    return nearest;
  }
  floorOutline({minimap=false}={}) {
    const edges = floorEdges(this.mapId);
    if (!edges) return null;
    const relief = this.groundRelief;
    const tower=this.towerView;
    const projection=tower&&minimap ? 'tower-plan' : tower;
    if (this.floorPath?.id === this.mapId && this.floorPath.relief === relief && this.floorPath.projection===projection) return this.floorPath.path;
    const surface=tower&&minimap ? project : (x,y)=>this.surface(x,y);
    const path = new Path2D();
    for (const [x1,y1,x2,y2] of edges) {
      const a = surface(x1,y1), b = surface(x2,y2);
      path.moveTo(a.x,a.y); path.lineTo(b.x,b.y);
    }
    this.floorPath = {id:this.mapId,relief,projection,path};
    return path;
  }
  drawMinimap(canvas, s, selected) {
    const ctx = canvas.getContext('2d');
    const { scale, offX, offY, b } = this.minimapTransform(canvas);
    const tower = MAPS[this.mapId]?.towerInstance;
    // Keep the navigation overview north-up on its existing unrotated texture.
    const toMini = (x, y) => { const q = tower ? project(x,y) : this.surface(x,y); return { x: offX + q.x * scale, y: offY + q.y * scale }; };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const corners = [toMini(-b.x, -b.y), toMini(b.x, -b.y), toMini(b.x, b.y), toMini(-b.x, b.y)];
    polygon(ctx, corners, '#0e1f1ddd', '#8aa47888');
    ctx.save();
    polygon(ctx, corners); ctx.clip();
    const map = MAPS[this.mapId];
    const scene = this.fieldArt.active;
    const towerFloor=this.fieldArt.current?.id===this.mapId?this.fieldArt.current.towerFloor:null;
    if(towerFloor){
      ctx.globalAlpha=.7;
      ctx.drawImage(towerFloor,offX-704*scale,offY-352*scale,1408*scale,704*scale);
      ctx.globalAlpha=1;
    }
    if (scene?.minimap) {
      const [rx,ry,rw,rh] = scene.layout.rect;
      ctx.globalAlpha = .64;
      ctx.drawImage(scene.minimap, offX+rx*scale, offY+ry*scale, rw*scale, rh*scale);
      ctx.globalAlpha = 1;
      for (const mark of scene.layout.landmarks) {
        const p = toMini(mark.x,mark.y);
        ctx.fillStyle = '#e3c58c'; ctx.fillRect(p.x-1,p.y-1,2,2);
      }
    }
    const outline = canvas.width >= 600 && this.floorOutline({minimap:true});
    if (outline) {
      ctx.save(); ctx.translate(offX,offY); ctx.scale(scale,scale);
      ctx.lineWidth = 1/scale; ctx.strokeStyle = '#f4e4aa9c'; ctx.stroke(outline);
      ctx.restore();
    }
    for (const zone of fieldHuntMarkers(map,s.maps[this.mapId])) {
      const c = toMini(zone.x, zone.y);
      ellipse(ctx, c.x, c.y, zone.r * Math.SQRT2 * 22 * scale, zone.r * Math.SQRT2 * 11 * scale, zone.kind === 'poring' ? '#9ec97f2c' : '#c9d98f26');
    }
    if (!scene && map.road) {
      ctx.strokeStyle = '#c9c29c99'; ctx.lineWidth = Math.max(1.5, 10 * scale); ctx.lineJoin = 'round';
      for (const line of map.road) {
        ctx.beginPath();
        line.forEach(([x, y], i) => { const p = toMini(x, y); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
        ctx.stroke();
      }
    }
    if (map.camp) {
      const c = toMini(map.camp.x, map.camp.y);
      ctx.fillStyle = '#dec58e'; ctx.fillRect(c.x - 3, c.y - 3, 6, 6);
      ctx.strokeStyle = '#142729'; ctx.lineWidth = 1; ctx.strokeRect(c.x - 3, c.y - 3, 6, 6);
    }
    // Visible camera footprint.
    const view = [this.world(0, 0), this.world(this.width, 0), this.world(this.width, this.height), this.world(0, this.height)]
      .map(p => toMini(p.x, p.y));
    polygon(ctx, view, '#ffe9a314', '#f1d99d');
    ctx.restore();
    // Party markers.
    for (const c of s.characters) {
      if (c.mapId !== this.mapId) continue;
      const p = toMini(c.x, c.y), st = stats(c), wounded = c.hp / st.hp <= 0.3;
      ctx.beginPath(); ctx.arc(p.x, p.y, selected.has(c.id) ? 4.5 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = wounded ? '#e08b76' : selected.has(c.id) ? '#ffd97a' : '#b8e986';
      ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#142729'; ctx.stroke();
      if (selected.has(c.id)) { ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.strokeStyle = '#ffd97acc'; ctx.stroke(); }
    }
    if (canvas.width >= 600) {
      ctx.font = 'bold 13px system-ui';
      ctx.textAlign = 'center';
      for (const [index,c] of s.characters.entries()) {
        if (c.mapId !== this.mapId) continue;
        const p = toMini(c.x,c.y);
        ctx.fillStyle = '#102525'; ctx.fillRect(p.x - 10, p.y - 21, 20, 16);
        ctx.fillStyle = '#f3d591'; ctx.fillText(index + 1, p.x, p.y - 8);
      }
    }
    for (const m of s.maps[this.mapId].monsters.filter(m => m.hp > 0 && MAPS[this.mapId].boss)) {
      const p = toMini(m.x, m.y);
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fillStyle = '#e08b76'; ctx.fill();
    }
  }
}
