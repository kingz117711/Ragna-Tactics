// Original prelit environment plates and foot-anchored props. Sim positions stay in world units.
const ROOT = '/assets/world-art/';
const image = async url => {
  const result = new Image();
  result.src = url;
  await result.decode();
  return result;
};
const propImages = new Map();
function propImage(id) {
  if (!propImages.has(id)) propImages.set(id, image(ROOT + 'props/' + id + '.webp').catch(error => {
    propImages.delete(id);
    throw error;
  }));
  return propImages.get(id);
}

export function elevation(grid, x, y) {
  if (!grid) return 0;
  const [ex, ey] = grid.extent;
  const u = Math.max(0, Math.min(grid.nx - 1.001, (x + ex) / (2 * ex) * (grid.nx - 1)));
  const v = Math.max(0, Math.min(grid.ny - 1.001, (y + ey) / (2 * ey) * (grid.ny - 1)));
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const offset = j * grid.nx + i, values = grid.tenths;
  const a = values[offset] * (1 - f) + values[offset + 1] * f;
  const b = values[offset + grid.nx] * (1 - f) + values[offset + grid.nx + 1] * f;
  return (a * (1 - g) + b * g) / 10;
}

export class FieldArt {
  constructor() { this.current = null; this.previews = new Map(); }
  preview(id) {
    if (!this.previews.has(id)) {
      const root = ROOT + id + '/';
      const promise = Promise.all([
        fetch(root + 'layout.json').then(r => { if (!r.ok) throw Error(r.statusText); return r.json(); }),
        image(root + 'overview.webp'),
      ]);
      this.previews.set(id, promise);
      promise.catch(() => this.previews.delete(id));
    }
    return this.previews.get(id);
  }
  select(id) {
    if (this.current?.id === id) return this.current.ready;
    const scene = { id, status: 'loading' };
    this.current = scene;
    scene.ready = this.preview(id).then(async ([layout, overview]) => {
      if (this.current !== scene) return;
      Object.assign(scene, { layout, overview, images: new Map(), tiles: new Map(), pending: 0, status: 'ready' });
      const ids = [...new Set(layout.props.map(p => p.id))];
      const images = new Map();
      await Promise.all(ids.map(async key => {
        try { images.set(key, await propImage(key)); }
        catch { /* A missing decoration leaves the painted field available. */ }
      }));
      if (this.current !== scene) return;
      scene.images = images;
    }).catch(() => { scene.status = 'fallback'; });
    return scene.ready;
  }
  get active() { return this.current?.status === 'ready' ? this.current : null; }
}

// Draw the overview in a single operation. At closer zoom request only tiles that
// intersect the viewport. Decode at most two concurrently. The tile map belongs to
// the selected scene, so late completions cannot replace a different map's art.
export function drawFieldTerrain(ctx, scene, camera, width, height, dpr) {
  const [left, top, worldW, worldH] = scene.layout.rect;
  ctx.drawImage(scene.overview, left, top, worldW, worldH);
  const detail = scene.layout.detail;
  if (!detail || camera.zoom * dpr * worldW <= scene.overview.width) return;
  const {width: pixelsW, height: pixelsH, size, gutter} = detail;
  const sx = worldW / pixelsW, sy = worldH / pixelsH;
  const viewLeft = camera.x - width / (2 * camera.zoom);
  const viewTop = camera.y - (height / 2 + 20) / camera.zoom;
  const x0 = Math.max(0, Math.floor((viewLeft-left)/(size*sx)));
  const y0 = Math.max(0, Math.floor((viewTop-top)/(size*sy)));
  const x1 = Math.min(Math.ceil(pixelsW/size)-1, Math.floor((viewLeft+width/camera.zoom-left)/(size*sx)));
  const y1 = Math.min(Math.ceil(pixelsH/size)-1, Math.floor((viewTop+height/camera.zoom-top)/(size*sy)));
  for (let row=y0; row<=y1; row++) {
    for (let col=x0; col<=x1; col++) {
      const key = col+'-'+row;
      if (!scene.tiles.has(key) && scene.pending < 2) {
        scene.pending++;
        scene.tiles.set(key, null);
        image(ROOT+scene.id+'/detail/'+key+'.webp').then(tile => scene.tiles.set(key,tile))
          .catch(() => {}).finally(() => { scene.pending--; });
      }
      const tile = scene.tiles.get(key);
      if (!tile) continue;
      const x = col*size - (col ? gutter : 0), y = row*size - (row ? gutter : 0);
      ctx.drawImage(tile, left+x*sx, top+y*sy, tile.width*sx, tile.height*sy);
    }
  }
  if (scene.tiles.size > 20) {
    for (const [key,tile] of scene.tiles) {
      if (!tile) continue;
      const [col,row] = key.split('-').map(Number);
      if (col < x0 || col > x1 || row < y0 || row > y1) scene.tiles.delete(key);
      if (scene.tiles.size <= 20) break;
    }
  }
}

export function drawFieldProps(ctx, scene, surface, camera, width, height) {
  const z = camera.zoom;
  const left = camera.x - width / (2*z) - 12, right = camera.x + width / (2*z) + 12;
  const top = camera.y - (height/2+20)/z, bottom = top + height/z;
  for (const prop of scene.layout.props) {
    const img = scene.images.get(prop.id);
    if (!img) continue;
    const h = prop.height, w = h * img.width / img.height, p = surface(prop.x, prop.y);
    if (p.x+w/2 < left || p.x-w/2 > right || p.y+h*.06 < top || p.y-h*.94 > bottom) continue;
    ctx.drawImage(img, p.x-w*.5, p.y-h*.94, w, h);
  }
}

export function drawRipples(ctx, scene, project, time) {
  const anchors = scene.layout.ripples || [];
  if (!anchors.length) return;
  ctx.save();
  ctx.strokeStyle = '#d5fbff';
  ctx.lineWidth = 1.35;
  anchors.forEach((anchor, i) => {
    const p = project(anchor.x, anchor.y);
    const phase = (time * .38 + i * .381) % 1;
    ctx.globalAlpha = .25 * Math.sin(Math.PI * phase);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 4 + phase * 13, 1 + phase * 3, -.12, .15, 2.67);
    ctx.stroke();
  });
  ctx.restore();
}
