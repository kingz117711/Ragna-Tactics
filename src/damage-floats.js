// Canvas port of Prontera Grind's chip-free v74 explode frame. Source:
// https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/Updates/damage-floats-proposal/README.md
// Cyan is the game's skill-critical convention, not a claim about classic RO.
const FLOATS = {
  hit: { color: '#fff0a6', outline: '#4b3514' },
  'skill-hit': { color: '#c9f1ff', outline: '#123a57' },
  'skill-slice': { color: '#fffdf3', outline: '#282522' },
  'skill-combo': { color: '#ffde55', outline: '#3c2811', total: true },
  'skill-total': { color: '#ffec80', outline: '#3c2811', total: true, final: true },
  critical: { outer: '#a01608', inner: '#ffcf4d', core: '#fff3c8', ring: '#ffd88a', streak: '#e6d6ff',
    top: '#fff3b0', bottom: '#ffc93c', outline: '#3a1709', rim: '#240907', lines: 9 },
  'skill-critical': { outer: '#16324f', inner: '#4fd8ff', core: '#eaffff', ring: '#9fe8ff', streak: '#cfeeff',
    top: '#eafaff', bottom: '#7cd4ff', outline: '#0e2c58', rim: '#081a33', lines: 8 },
};
const clamp01 = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
export const isDamageFloat = kind => Object.hasOwn(FLOATS, kind);
export function wholeDamageText(text) {
  const n = Number(text);
  if (!Number.isFinite(n) || Number.isInteger(n)) return text;
  return String(Math.sign(n) * Math.max(1, Math.round(Math.abs(n))));
}


// Ten glyphs from the original client's number sprite, keeping the black
// pixel outline. Rows retain Ragna Tactics' colors without changing digits.
const DIGIT_ROWS = {hit:0, 'skill-hit':1, 'skill-slice':2, 'skill-combo':3,
  'skill-total':4, critical:5, 'skill-critical':6};
const digitsAtlas = typeof Image === 'function' ? new Image() : null;
if (digitsAtlas) digitsAtlas.src = '/assets/ro-damage-fx/ro-digits-v1.png';
export const loadRoDamageDigits = () => digitsAtlas?.decode?.() ?? Promise.resolve();

function digitRun(ctx, event, size) {
  const text = String(event.text), row = event.skillCrit ? DIGIT_ROWS['skill-critical'] : Object.hasOwn(DIGIT_ROWS,event.kind) ? DIGIT_ROWS[event.kind] : undefined;
  if (!digitsAtlas?.complete || digitsAtlas.naturalWidth !== 80 ||
      digitsAtlas.naturalHeight !== 77 || !/^\d+$/.test(text) || row === undefined ||
      typeof ctx.drawImage !== 'function') return null;
  const scale = size * .79 / 11;
  const widths = Array.from(text, d => d === '1' ? 6 : 8);
  const width = (widths.reduce((a,b)=>a+b,0)-widths.length+1)*scale;
  return {width, draw() {
    ctx.imageSmoothingEnabled = false;
    let x = -width/2;
    for (let i=0; i<widths.length; i++) {
      const w=widths[i];
      ctx.drawImage(digitsAtlas,Number(text[i])*8,row*11,w,11,x,-11*scale/2,w*scale,11*scale);
      x+=(w-1)*scale;
    }
  }};
}

function randomAt(seed, i) {
  // Event-local visual jitter. Never consume combat RNG or flicker frame to frame.
  let n = (seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 0x100000000;
}

const paletteOf = event => FLOATS[event.skillCrit && (event.kind==='skill-hit'||event.kind==='skill-slice') ? 'skill-critical' : event.kind];

export function damageFloatPose(event, point, age, lifetime, zoom, reducedMotion = false) {
  if (!isDamageFloat(event.kind)) return null;
  const palette = paletteOf(event);
  const critical = !!palette.outer, total = palette.total, id = event.id | 0;
  const final = !!palette.final;
  const t = clamp01(age / lifetime);
  const sway = t < .28 ? 10 * t / .28 : mix(10, -28, (t - .28) / .72);
  const spread = mix(-14, 14, randomAt(id, 0));
  const x = point.x + (total ? 0 : event.lane!==undefined ? event.lane*23+(reducedMotion?0:sway*.4) : reducedMotion ? 0 : spread+sway);
  const y = point.y - 27 - 55 * zoom - (critical ? 14 : total ? 43 : 0) - (reducedMotion || total ? 0 : (event.lane===undefined?70:37)*clamp01(t * 1.15));
  const punch = reducedMotion ? 1 : 1 + (critical ? 1.05 : total ? (final ? .37 : .09) : .375) * Math.max(0, 1 - t / .2);
  const opacity = total && !final ? 1 : clamp01((1 - t) / .25);
  return { id, t, x, y, critical, punch, opacity, size: critical ? 32 : total ? (final ? 32 : 25) : 20 };
}

function shape(ctx, id, slots, radii, rot, wx, wy, jitterOffset) {
  ctx.beginPath();
  for (let i = 0; i < slots * 2; i++) {
    const a = rot + Math.PI * i / slots - Math.PI / 2;
    const jitter = randomAt(id, jitterOffset + i);
    const r = i % 2 ? radii[1] * (.72 + jitter * .5) : radii[0] * (.8 + jitter * .35);
    const x = Math.cos(a) * r * wx, y = Math.sin(a) * r * wy;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function drawBurst(ctx, pose, palette, width, reducedMotion) {
  const { t, id, size } = pose;
  const spin = randomAt(id, 1) * Math.PI;
  const stage = t < .3 ? mix(.3, 1.25, t / .3) : t < .55 ? mix(1.25, 1, (t - .3) / .25) : mix(1, 1.05, (t - .55) / .45);
  const scale = reducedMotion ? 1 : stage;
  const wx = Math.max(size * 2, width * 1.42) * scale / 104, wy = size * 2.5 * scale / 104;
  const alpha = ctx.globalAlpha;
  // Main burst, inner star and pale core are all centred on the damage number.
  shape(ctx,id,12,[48,30],spin,wx,wy,3);
  ctx.fillStyle = palette.outer; ctx.fill();
  ctx.strokeStyle = '#00000088'; ctx.lineWidth = 1.7; ctx.stroke();
  shape(ctx,id,8,[34,20],spin * .6,wx,wy,29);
  ctx.fillStyle = palette.inner; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0,0,12 * wx,12 * wy,0,0,TAU);
  ctx.fillStyle = palette.core; ctx.fill();
  if (!reducedMotion && t < .43) {
    const progress = t / .43;
    ctx.globalAlpha = alpha * (1 - progress) * .85;
    ctx.beginPath(); ctx.ellipse(0,0,size * mix(.29,1.18,progress),size * mix(.29,1.18,progress),0,0,TAU);
    ctx.strokeStyle = palette.ring; ctx.lineWidth = 1.5; ctx.stroke();
    for (let i = 0; i < palette.lines; i++) {
      const a = (i + randomAt(id, 48 + i) * .85) * TAU / palette.lines;
      const length = mix(17, 39, randomAt(id, 59 + i)) * mix(.3, 1, progress);
      const offset = mix(7, 25, randomAt(id, 69 + i)) + 17 * progress;
      const xx = Math.cos(a), yy = Math.sin(a);
      const x1=xx*offset, y1=yy*offset, x2=xx*(offset+length), y2=yy*(offset+length);
      const stripe = ctx.createLinearGradient(x1,y1,x2,y2);
      stripe.addColorStop(0,'#ffffff'); stripe.addColorStop(1,palette.streak);
      ctx.strokeStyle = stripe; ctx.lineWidth = mix(1.2, 2.4, randomAt(id,79+i));
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    }
  }
  ctx.globalAlpha = alpha;
}

export function drawDamageFloat(ctx, event, point, age, lifetime, zoom, reducedMotion) {
  const text = wholeDamageText(event.text);
  if (text !== event.text) event = {...event, text};
  const pose = damageFloatPose(event, point, age, lifetime, zoom, reducedMotion);
  if (!pose || pose.opacity <= 0) return;
  const palette = paletteOf(event);
  ctx.save();
  ctx.globalAlpha = pose.opacity;
  ctx.translate(pose.x, pose.y);
  ctx.scale(pose.punch, pose.punch);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = `${pose.critical || palette.total ? 900 : 700} ${pose.size}px "Trebuchet MS", Verdana, sans-serif`;
  const run = digitRun(ctx,event,pose.size);
  if (run) {
    if (pose.critical) drawBurst(ctx,pose,palette,run.width,reducedMotion);
    run.draw();
    ctx.restore();
    return;
  }
  if (pose.critical) {
    drawBurst(ctx, pose, palette, ctx.measureText(event.text).width, reducedMotion);
    const digits = ctx.createLinearGradient(0, -pose.size * .43, 0, pose.size * .45);
    digits.addColorStop(.1, palette.top); digits.addColorStop(.9, palette.bottom);
    // The rim and fill belong to the digits, not the explode frame.
    ctx.strokeStyle = palette.rim; ctx.lineWidth = 4; ctx.strokeText(event.text,0,0);
    ctx.strokeStyle = palette.outline; ctx.lineWidth = 2; ctx.strokeText(event.text,0,0);
    ctx.fillStyle = digits;
  } else {
    ctx.strokeStyle = palette.outline; ctx.lineWidth = palette.total ? 4.6 : 3.5; ctx.strokeText(event.text,0,0);
    ctx.fillStyle = palette.color;
  }
  ctx.fillText(event.text,0,0);
  ctx.restore();
}
