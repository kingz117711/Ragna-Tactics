"""task-01 Prontera & Izlude: adapted play floors for the imported field pilots.

Deterministic derived-geometry tool. It never touches the retained native source
package; it only re-registers the derived play data that lives in the game repo:

  adapt-meadow      widen hunting pockets and route pinches on the derived play
                    grid (navigation policy) and move tall baked scenery off the
                    actor sightlines at anchors and corridors (visibility pass)
  derive-meadow-east register a distinct east/canal section of the shared
                    prt_fild08 derived data as the authored variant `meadow-east`
  manifest          re-pin tools/imported-maps/assets.json after any change

All transforms are pure functions of the committed inputs plus
tools/imported-maps/prontera-fields.json, so a reviewer can rerun every step.
"""
import argparse
import sys
import copy
import hashlib
import io
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / 'tools/imported-maps/prontera-fields.json').read_text())
IMPORTED = ROOT / 'public/assets/imported-maps'
NAV_PATH = ROOT / 'src/imported-map-data.json'
NOTES_PATH = ROOT / 'tools/imported-maps/prontera-adaptation.json'
DIRS = ('east', 'west', 'south', 'north')


# ---------------------------------------------------------------- shared helpers
def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load_map(game_id):
    nav = json.loads(NAV_PATH.read_text())[game_id]
    scene = json.loads((IMPORTED / game_id / 'scene.json').read_text())
    relief = scene['layout']['relief']
    h = relief['extent'][1]
    nx, ny, step, org = relief['nx'], relief['ny'], relief['step'], relief['origin']
    heights = np.array(relief['tenths'], dtype=np.float64).reshape(ny, nx) / 10
    water = heights < scene['water']['height'] if scene.get('water') else np.zeros((ny, nx), bool)
    walk = np.array([[c == '.' for c in row] for row in nav['walk']])
    return {'nav': nav, 'scene': scene, 'nx': nx, 'ny': ny, 'step': step, 'org': np.array(org),
            'heights': heights, 'water': water, 'walk': walk}


def cell_of(m, p):
    return int(round((p['x'] - m['org'][0]) / m['step'])), int(round((p['y'] - m['org'][1]) / m['step']))


def world_of(m, cx, cy, org=None, step=None):
    o = m['org'] if org is None else org
    s = m['step'] if step is None else step
    return {'x': round(float(o[0] + cx * s), 6), 'y': round(float(o[1] + cy * s), 6)}


def components(walk):
    h, w = walk.shape
    lab = -np.ones((h, w), int)
    sizes = []
    for y, x in zip(*np.nonzero(walk)):
        if lab[y, x] >= 0:
            continue
        q = deque([(int(x), int(y))])
        lab[y, x] = len(sizes)
        count = 0
        while q:
            a, b = q.popleft()
            count += 1
            for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                na, nb = a + da, b + db
                if 0 <= na < w and 0 <= nb < h and walk[nb, na] and lab[nb, na] < 0:
                    lab[nb, na] = len(sizes)
                    q.append((na, nb))
        sizes.append(count)
    return lab, sizes


def largest_component(walk):
    lab, sizes = components(walk)
    if not sizes:
        return walk
    keep = int(np.argmax(sizes))
    return lab == keep


def openness(walk, cx, cy, r):
    h, w = walk.shape
    y0, y1 = max(0, cy - r), min(h, cy + r + 1)
    x0, x1 = max(0, cx - r), min(w, cx + r + 1)
    yy, xx = np.mgrid[y0:y1, x0:x1]
    disk = (yy - cy) ** 2 + (xx - cx) ** 2 <= r * r
    return float(walk[y0:y1, x0:x1][disk].sum()) / float(disk.sum())


def snap_to(walk, cx, cy, radius):
    """Nearest walkable cell inside radius, lexicographic tie-break (deterministic)."""
    h, w = walk.shape
    best = None
    for r in range(radius + 1):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if max(abs(dx), abs(dy)) != r:
                    continue
                x, y = cx + dx, cy + dy
                if 0 <= x < w and 0 <= y < h and walk[y, x]:
                    key = (dx * dx + dy * dy, y, x)
                    if best is None or key < best[0]:
                        best = (key, x, y)
        if best:
            return best[1], best[2]
    return None


def raster(vertices, atlas, resolution=1):
    """Fixed-camera orthographic bake — identical projection to the source importer."""
    px = (vertices[:, 0] - vertices[:, 1]) * 22
    py = (vertices[:, 0] + vertices[:, 1]) * 11 - vertices[:, 2]
    x0, y0 = int(np.floor(px.min())) - 2, int(np.floor(py.min())) - 2
    x1, y1 = int(np.ceil(px.max())) + 2, int(np.ceil(py.max())) + 2
    width, height = max(1, int((x1 - x0) * resolution)), max(1, int((y1 - y0) * resolution))
    color = np.zeros((height, width, 4), dtype=np.uint8)
    depth = np.full((height, width), -np.inf, dtype=np.float32)
    xy = np.stack(((px - x0) * resolution, (py - y0) * resolution), axis=1)
    tex = np.asarray(atlas)
    for n in range(0, len(vertices), 3):
        v = vertices[n:n + 3]
        q = xy[n:n + 3]
        lx = max(0, int(np.floor(q[:, 0].min()))); rx = min(width - 1, int(np.ceil(q[:, 0].max())))
        ly = max(0, int(np.floor(q[:, 1].min()))); ry = min(height - 1, int(np.ceil(q[:, 1].max())))
        if rx < lx or ry < ly:
            continue
        denominator = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(denominator) < 1e-8:
            continue
        yy, xx = np.mgrid[ly:ry + 1, lx:rx + 1]; xx = xx + .5; yy = yy + .5
        a = ((q[1, 1] - q[2, 1]) * (xx - q[2, 0]) + (q[2, 0] - q[1, 0]) * (yy - q[2, 1])) / denominator
        b = ((q[2, 1] - q[0, 1]) * (xx - q[2, 0]) + (q[0, 0] - q[2, 0]) * (yy - q[2, 1])) / denominator
        c = 1 - a - b
        inside = (a >= -1e-5) & (b >= -1e-5) & (c >= -1e-5)
        d = a * (v[0, 0] + v[0, 1] + v[0, 2] / 22) + b * (v[1, 0] + v[1, 1] + v[1, 2] / 22) + c * (v[2, 0] + v[2, 1] + v[2, 2] / 22)
        u = a * v[0, 3] + b * v[1, 3] + c * v[2, 3]
        t = 1 - (a * v[0, 4] + b * v[1, 4] + c * v[2, 4])  # client atlas V is inverted
        tx = np.clip((u * tex.shape[1]).astype(int), 0, tex.shape[1] - 1)
        ty = np.clip((t * tex.shape[0]).astype(int), 0, tex.shape[0] - 1)
        sample = tex[ty, tx].copy()
        light = a * v[0, 5] + b * v[1, 5] + c * v[2, 5]
        sample[:, :, :3] = np.clip(sample[:, :, :3] * (.65 + .35 * light[:, :, None]), 0, 255).astype(np.uint8)
        mask = inside & (d >= depth[ly:ry + 1, lx:rx + 1]) & (sample[:, :, 3] >= 115)
        color[ly:ry + 1, lx:rx + 1][mask] = sample[mask]
        depth[ly:ry + 1, lx:rx + 1][mask] = d[mask]
    return Image.fromarray(color), [x0, y0, x1 - x0, y1 - y0]


def compose_preview(output, scene, sheets):
    preview = Image.open(output / 'overview.webp').convert('RGBA')
    x0, y0, w, h = scene['layout']['rect']
    sx, sy = preview.width / w, preview.height / h
    relief = scene['layout']['relief']
    for prop in sorted(scene['recipe']['objects'], key=lambda p: p['x'] + p['y']):
        x, y = prop['x'], prop['y']
        ix = int(np.clip(round((x - relief['origin'][0]) / relief['step']), 0, relief['nx'] - 1))
        iy = int(np.clip(round((y - relief['origin'][1]) / relief['step']), 0, relief['ny'] - 1))
        height = relief['tenths'][iy * relief['nx'] + ix] / 10
        a, b, c, d = prop['sourceRect']
        image = sheets[prop['sheet']].crop((a, b, a + c, b + d))
        image = image.resize((max(1, round(prop['width'] * sx)), max(1, round(prop['imageHeight'] * sy))), Image.Resampling.LANCZOS)
        left = round(((x - y) * 22 + prop['offset'][0] - x0) * sx)
        top = round(((x + y) * 11 - height + prop['offset'][1] - y0) * sy)
        preview.alpha_composite(image, (left, top))
    preview.save(output / 'preview.webp', lossless=True, method=4)


def load_ground(game_id, m=None):
    verts = np.fromfile(IMPORTED / game_id / 'ground.bin', dtype='<f4').reshape(-1, 8)
    return verts.copy()


def sightline_pass(scene, anchors, ctx, cfg, notes_key, notes_list):
    """Move tall baked scenery so no foreground sprite covers an actor anchor point.

    Shared by the meadow adaptation and the meadow-east crop: both frames must keep
    arrival, hunting pockets and exits readable at gameplay zoom.
    """
    org, step = ctx['org'], ctx['step']
    walk, heights, keepout, clearance = ctx['walk'], ctx['heights'], ctx['keepout'], ctx['clearance']
    ny, nx = walk.shape

    def height_at(x, y):
        return heights[int(np.clip(round((y - org[1]) / step), 0, ny - 1)),
                       int(np.clip(round((x - org[0]) / step), 0, nx - 1))]

    def covers(prop, ax, ay, ahead):
        px = (prop['x'] - prop['y']) * 22 + prop['offset'][0]
        py = (prop['x'] + prop['y']) * 11 - height_at(prop['x'], prop['y']) + prop['offset'][1]
        qx = (ax - ay) * 22
        qy = (ax + ay) * 11 - height_at(ax, ay)
        if not (px <= qx <= px + prop['width'] and py <= qy <= py + prop['imageHeight']):
            return False
        return (prop['x'] + prop['y']) > (ax + ay) + 0.9 if ahead else True

    objects = scene['recipe']['objects']
    taken = {(int(round((o['x'] - org[0]) / step)), int(round((o['y'] - org[1]) / step))) for o in objects}
    moved = 0
    for idx in sorted(range(len(objects)), key=lambda i: (objects[i]['x'] + objects[i]['y'], i)):
        prop = objects[idx]
        cx = int(round((prop['x'] - org[0]) / step)); cy = int(round((prop['y'] - org[1]) / step))
        if prop['imageHeight'] < cfg['sightlineTallPx']:
            continue
        if not [pp for pp in anchors if covers(prop, pp['x'], pp['y'], True)]:
            continue
        done = False
        for rad in range(1, cfg['moveSearchRadiusCells'] + 1):
            for dy in range(-rad, rad + 1):
                for dx in range(-rad, rad + 1):
                    if max(abs(dx), abs(dy)) != rad:
                        continue
                    x, y = cx + dx, cy + dy
                    if not (0 <= x < nx and 0 <= y < ny) or not walk[y, x] or keepout[y, x] or (x, y) in taken:
                        continue
                    if clearance[y, x] < 2:
                        continue
                    wx = org[0] + x * step; wy = org[1] + y * step
                    if abs(height_at(wx, wy) - height_at(prop['x'], prop['y'])) > 3:
                        continue
                    if any(covers({**prop, 'x': wx, 'y': wy}, pp['x'], pp['y'], True) for pp in anchors):
                        continue
                    taken.discard((cx, cy)); taken.add((x, y))
                    notes_list.append({'index': idx, 'from': [round(prop['x'], 3), round(prop['y'], 3)],
                                       'to': [round(float(wx), 3), round(float(wy), 3)],
                                       'imageHeight': prop['imageHeight'], 'frame': notes_key})
                    prop['x'] = round(float(wx), 6); prop['y'] = round(float(wy), 6)
                    moved += 1
                    done = True
                    break
                if done:
                    break
            if done:
                break
    return moved


# ---------------------------------------------------------------- adapt meadow
def clearance_map(walk):
    d = np.full(walk.shape, 9999, int)
    q = deque()
    for y, x in zip(*np.where(~walk)):
        d[y, x] = 0
        q.append((int(x), int(y)))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = x + dx, y + dy
            if 0 <= a < walk.shape[1] and 0 <= b < walk.shape[0] and d[b, a] > d[y, x] + 1:
                d[b, a] = d[y, x] + 1
                q.append((a, b))
    return d


def bfs_path(walk, start, goal):
    h, w = walk.shape
    parent = {start: None}
    q = deque([start])
    while q:
        c = q.popleft()
        if c == goal:
            break
        for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (c[0] + da, c[1] + db)
            if 0 <= n[0] < w and 0 <= n[1] < h and walk[n[1], n[0]] and n not in parent:
                parent[n] = c
                q.append(n)
    if goal not in parent:
        return None
    path, c = [], goal
    while c is not None:
        path.append(c)
        c = parent[c]
    return path[::-1]


def openable(m, cx, cy, band):
    """Height delta if the blocked cell (cx,cy) may safely join the walkable floor.

    A cell is openable only when it is blocked, dry and directly 4-adjacent to at
    least one walkable cell whose median height is within band — so every derived
    widening keeps the floor one connected component and never floats a cell.
    """
    walk, heights, water = m['walk'], m['heights'], m['water']
    ny, nx = walk.shape
    if not (0 <= cx < nx and 0 <= cy < ny) or walk[cy, cx] or water[cy, cx]:
        return None
    neigh = [heights[b, a] for a, b in ((cx + d, cy + e) for d, e in ((1, 0), (-1, 0), (0, 1), (0, -1)))
             if 0 <= a < nx and 0 <= b < ny and walk[b, a]]
    if not neigh:
        return None
    delta = float(abs(heights[cy, cx] - float(np.median(neigh))))
    return delta if delta <= band else None


def rasterize_corridor(walk_shape, polylines, half, cells_org_step):
    """Mark cells touched by world-space polylines, half-cell wide."""
    marks = np.zeros(walk_shape, bool)
    ny, nx = walk_shape
    org, step = cells_org_step
    for line in polylines:
        pts = [((p[0] - org[0]) / step, (p[1] - org[1]) / step) for p in line]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            n = int(max(abs(bx - ax), abs(by - ay)) * 2) + 2
            for t in np.linspace(0, 1, n):
                x = int(round(ax + (bx - ax) * t)); y = int(round(ay + (by - ay) * t))
                for dy in range(-half, half + 1):
                    for dx in range(-half, half + 1):
                        a, b = x + dx, y + dy
                        if 0 <= a < nx and 0 <= b < ny:
                            marks[b, a] = True
    return marks


def adapt_meadow():
    cfg = CONFIG['adaptMeadow']
    game_id = 'meadow'
    base = load_map(game_id)
    m = dict(base)
    scene = copy.deepcopy(base['scene'])
    walk = m['walk']
    notes = {'game': game_id, 'addedCells': [], 'pocketFills': 0, 'corridorWidening': 0,
             'movedObjects': [], 'anchorReview': {}}
    anchors = [scene['layout']['entry']] + scene['layout']['landmarks']
    anchor_cells = [cell_of(m, p) for p in anchors]
    r = cfg['pocketRadiusCells']
    ny, nx = walk.shape
    clearance = clearance_map(walk)

    def openness_all():
        return [round(openness(walk, cx, cy, r), 3) for cx, cy in anchor_cells]

    notes['anchorReview']['opennessBefore'] = openness_all()

    # 1) hunting pockets: play data is moved onto ground that is already broad, never
    #    onto freshly opened terrain. Opening discs around an anchor looks good in an
    #    openness report but reshapes the connected floor the whole economy walks on:
    #    it lengthens every routeStep search (offline settlement went from ~25s to
    #    ~150s and killed 56% more slowly) and lets packs follow a far snapped roam
    #    target off their anchor. Re-registering the pocket is the honest fix.
    def valid(cx, cy, avoid, min_gap):
        if not (0 <= cx < walk.shape[1] and 0 <= cy < walk.shape[0]):
            return False
        if not walk[cy, cx] or clearance[cy, cx] < 2:
            return False
        return all((cx - ax) ** 2 + (cy - ay) ** 2 >= min_gap * min_gap for ax, ay in avoid)

    def best_anchor(lo, hi, avoid, min_gap):
        best = None
        for cy in range(lo[1], hi[1], 6):
            for cx in range(lo[0], hi[0], 6):
                if not valid(cx, cy, avoid, min_gap):
                    continue
                score = openness(walk, cx, cy, r)
                # refine within the scan step to avoid landing between cells
                for dy in range(-3, 4):
                    for dx in range(-3, 4):
                        if not valid(cx + dx, cy + dy, avoid, min_gap):
                            continue
                        refine = openness(walk, cx + dx, cy + dy, r)
                        if refine > score:
                            score = refine
                            cx, cy = cx + dx, cy + dy
                key = (-score, cy, cx)
                if best is None or key < best[0]:
                    best = (key, cx, cy)
        return (best[1], best[2]) if best else (None, None)

    # each labelled pocket is re-picked within its identity district; the current
    # anchor participates in the search and is only moved for a real improvement
    plan = {'Poring Pasture': ((16, 150), (150, 380)),
            'Prontera Gate': ((140, 260), (64, 180)),
            'Fabre Orchard': ((210, 380), (250, 384))}
    placed = [anchor_cells[0]]
    for zi, zone in enumerate(scene['layout']['landmarks']):
        label = zone['label']
        old = anchor_cells[zi + 1]
        lo, hi = plan.get(label, (old, old))
        cx, cy = best_anchor(lo, hi, placed, 84)
        old_score = openness(walk, old[0], old[1], r)
        if cx is None:
            # no broad ground exists anywhere in this identity district (the gate road
            # is flanked by wall) - keep the anchor on the road and say so in the record
            cx, cy = old
            new_score = old_score
            notes['anchorReview'][label + 'Note'] = ('no cell with clearance >= 2 inside the district window; '
                                                      'anchor kept on the native road')
        else:
            new_score = openness(walk, cx, cy, r)
            # the seat rule applies to the incumbent too: a pocket that is standing in a
            # pinch or half off the floor must move even when no candidate is much wider
            if not valid(old[0], old[1], [], 0):
                pass
            elif new_score < old_score + 0.05:
                cx, cy = old
                new_score = old_score
        anchor_cells[zi + 1] = (cx, cy)
        scene['layout']['landmarks'][zi] = {**world_of(m, cx, cy), 'r': zone['r'], 'label': label}
        notes['anchorReview'][label] = {'from': [int(old[0]), int(old[1])], 'to': [int(cx), int(cy)],
                                        'opennessFrom': round(old_score, 3), 'opennessTo': round(new_score, 3)}
        placed.append((cx, cy))
    notes['anchorReview']['opennessAfter'] = openness_all()

    # 2) route pinches: give the entry->zone corridors a stable two-cell width
    clearance = clearance_map(walk)
    for zi, (cx, cy) in enumerate(anchor_cells[1:], start=1):
        path = bfs_path(walk, anchor_cells[0], (cx, cy))
        if path is None:
            raise SystemExit('meadow anchor unreachable: ' + str((cx, cy)))
        before = min(clearance[y, x] for x, y in path)
        for _ in range(2):
            path = bfs_path(walk, anchor_cells[0], (cx, cy))
            widened = 0
            for (x, y) in path:
                if clearance[y, x] >= cfg['corridorClearanceTarget']:
                    continue
                cands = []
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    delta = openable(m, x + dx, y + dy, cfg['corridorHeightBand'])
                    if delta is not None:
                        cands.append((round(delta, 4), y + dy, x + dx))
                if cands:
                    _, cy2, cx2 = sorted(cands)[0]
                    walk[cy2, cx2] = True
                    notes['addedCells'].append([int(cx2), int(cy2), 'corridor'])
                    notes['corridorWidening'] += 1
                    widened += 1
            if not widened:
                break
        path = bfs_path(walk, anchor_cells[0], (cx, cy))
        clearance = clearance_map(walk)
        notes['anchorReview'][f'route{zi}'] = {'cells': len(path), 'minClearanceBefore': int(before),
                                               'minClearanceAfter': int(min(clearance[y, x] for x, y in path))}

    # 2b) publish anchor openness on the unchanged floor for the review record
    clearance = clearance_map(walk)
    # 3) sightline pass: tall baked scenery may not stand on arrival, pocket or corridor
    keepout = np.zeros(walk.shape, bool)
    r_cells = int(round(cfg['sightlineRadiusWorld'] / m['step']))
    for (cx, cy) in anchor_cells:
        yy, xx = np.ogrid[0:ny, 0:nx]
        keepout |= (yy - cy) ** 2 + (xx - cx) ** 2 <= r_cells * r_cells
    keepout |= rasterize_corridor(walk.shape, scene['layout']['routes'], 1, (m['org'], m['step']))
    anchors = [scene['layout']['entry']] + scene['layout']['landmarks']
    notes['movedObjects'] = []
    moved = sightline_pass(scene, anchors,
                           {'org': m['org'], 'step': m['step'], 'walk': walk, 'heights': m['heights'],
                            'keepout': keepout, 'clearance': clearance},
                           cfg, 'meadow', notes['movedObjects'])
    notes['sightlineMoves'] = moved
    if (walk & ~largest_component(walk)).any():
        raise SystemExit('meadow adaptation produced a disconnected floor')
    # publish the adapted derived play data
    rows = [''.join('.' if b else '#' for b in row) for row in walk]
    nav = json.loads(NAV_PATH.read_text())
    nav[game_id]['walk'] = rows
    nav[game_id]['zones'] = scene['layout']['landmarks']
    NAV_PATH.write_text(json.dumps(nav, separators=(',', ':')))
    (IMPORTED / game_id / 'scene.json').write_text(json.dumps(scene, separators=(',', ':')))
    compose_preview(IMPORTED / game_id, scene,
                    [Image.open(IMPORTED / game_id / n).convert('RGBA') for n in scene['sheets']])
    return m, notes


# ---------------------------------------------------------- derive meadow-east
def derive_meadow_east():
    cfg = CONFIG['deriveMeadowEast']
    src_id, dst_id = 'meadow', 'meadow-east'
    base = load_map(src_id)
    x0, x1, y0, y1 = cfg['window']['x0'], cfg['window']['x1'], cfg['window']['y0'], cfg['window']['y1']
    step = base['step']
    sub = {**base,
           'org': base['org'] + np.array([x0, y0]) * step,
           'walk': base['walk'][y0:y1, x0:x1],
           'heights': base['heights'][y0:y1, x0:x1],
           'water': base['water'][y0:y1, x0:x1],
           'nx': x1 - x0, 'ny': y1 - y0}
    lab, sizes = components(sub['walk'])
    keep = int(np.argmax(sizes)) if sizes else -1
    main = lab == keep
    excluded = [s for i, s in enumerate(sizes) if i != keep]
    walk = sub['walk'] & main
    r = cfg['opennessRadiusCells']
    ny, nx = walk.shape
    # re-centre so relief extent/tile sampling keep the symmetric convention
    delta = base['org'] + np.array([x0 + (nx - 1) / 2, y0 + (ny - 1) / 2]) * step
    new_org = -((np.array([nx, ny]) - 1) / 2) * step

    src_scene = base['scene']
    # routes: carry source road polylines that pass through this window
    routes = []
    for line in src_scene['layout']['routes']:
        pts = []
        for p in line:
            px = (p['x'] if isinstance(p, dict) else p[0] - 0)
            py = (p['y'] if isinstance(p, dict) else p[1] - 0)
            pcx = (px - base['org'][0]) / step
            pcy = (py - base['org'][1]) / step
            if x0 - 4 <= pcx <= x1 + 4 and y0 - 4 <= pcy <= y1 + 4:
                pts.append([round(float(new_org[0] + (pcx - x0) * step), 3),
                            round(float(new_org[1] + (pcy - y0) * step), 3)])
        if len(pts) >= 2:
            routes.append(pts)
    m2 = {'walk': walk, 'heights': sub['heights'], 'water': sub['water']}
    notes = {'game': dst_id, 'source': 'prt_fild08', 'window': [x0, x1, y0, y1],
             'playableCells': int(walk.sum()), 'excludedSourceComponents': excluded,
             'pockets': {}, 'corridorWidening': 0, 'routesCarried': len(routes)}

    # The authored identity is derived from native facts, not invented: the carried
    # road mouth is the arrival, the place where that road meets the canal is the
    # bridge, the widest water contact is the bend, the densest baked tree cover is
    # the spore bank. Pockets are placed on ground the source already left broad.
    water_band = np.zeros(walk.shape, int)
    contact = cfg['featureRadiusCells']
    for cy in range(0, ny, 2):
        for cx in range(0, nx, 2):
            water_band[cy, cx] = int(sub['water'][max(0, cy - contact):cy + contact + 1,
                                                   max(0, cx - contact):cx + contact + 1].sum())
    tree_band = np.zeros(walk.shape, int)
    reach = max(1, contact // 2)
    for o in src_scene['recipe']['objects']:
        ocx = int(round((o['x'] - base['org'][0]) / step)); ocy = int(round((o['y'] - base['org'][1]) / step))
        if not (x0 <= ocx < x1 and y0 <= ocy < y1):
            continue
        tree_band[max(0, ocy - y0 - reach):ocy - y0 + reach + 1,
                  max(0, ocx - x0 - reach):ocx - x0 + reach + 1] += 1
    on_route = rasterize_corridor(walk.shape, routes, int(cfg['routeNearCells']), (np.array(new_org), step))

    def seat(x, y, clearance, need):
        return 0 <= x < nx and 0 <= y < ny and bool(walk[y, x]) and int(clearance[y, x]) >= need

    camp_radius = cfg['campFloorRadiusCells']
    field_band = np.zeros(walk.shape, int)
    for cy in range(0, ny, 2):
        for cx in range(0, nx, 2):
            field_band[cy, cx] = int(walk[max(0, cy - camp_radius):cy + camp_radius + 1,
                                          max(0, cx - camp_radius):cx + camp_radius + 1].sum())
    road_band = rasterize_corridor(walk.shape, routes, int(cfg['campNearRoadCells']),
                                   (np.array(new_org), step))

    def feature_score(kind, x, y):
        if kind == 'route':
            return int(on_route[max(0, y - 3):y + 4, max(0, x - 3):x + 4].sum())
        if kind == 'camp':
            # A camp has to sit beside the carried road *and* look out over the field:
            # the destination deploys here and farms from here, so the amount of ground
            # around it decides whether the offline loop has anything to walk to.
            return int(field_band[y, x]) if road_band[y, x] else -1
        if kind == 'water':
            return int(water_band[y, x])
        return int(tree_band[y, x])

    def pick(seed, clearance, need, avoid, min_gap):
        """Best feature cell for a district, tie-broken toward the seed and spread out.

        A pocket also has to stand on ground an actor can occupy without being snapped
        elsewhere: the openness floor is what keeps auto-battle loops and roam steps
        local when water or scenery crowds the shore. The district window doubles once
        if the feature and the ground cannot be satisfied together."""
        floor_open = cfg['minPocketOpenness'] if need >= 2 else cfg['minEntryOpenness']
        sx, sy = seed['cell'][0] - x0, seed['cell'][1] - y0
        for span in (cfg['anchorWindowCells'], cfg['anchorWindowCells'] * 2):
            best = None
            for cy in range(max(0, sy - span), min(ny, sy + span + 1), 3):
                for cx in range(max(0, sx - span), min(nx, sx + span + 1), 3):
                    if not seat(cx, cy, clearance, need):
                        continue
                    if openness(walk, cx, cy, r) < floor_open:
                        continue
                    score = (int(round(openness(walk, cx, cy, r) * 1000)) if seed['feature'] == 'open'
                             else feature_score(seed['feature'], cx, cy))
                    if score < 0:
                        continue  # camp feature: outside the road band
                    gap_ok = all((cx - ax) ** 2 + (cy - ay) ** 2 >= min_gap * min_gap for ax, ay in avoid)
                    key = (-score, abs(cx - sx) + abs(cy - sy), 0 if gap_ok else 1)
                    if best is None or key < best[0]:
                        best = (key, cx, cy, score, gap_ok)
            if best is not None and best[4]:
                if seed['feature'] not in ('open', 'camp') and best[3] <= 0:
                    raise SystemExit('%s: no %s within reach of %s' % (dst_id, seed['feature'], seed.get('label')))
                return int(best[1]), int(best[2]), best[3]
        raise SystemExit('no separated %s ground in the district of %s' % (seed['feature'], seed.get('label')))

    clearance = clearance_map(walk)
    gap = cfg['minAnchorGapCells']
    placed = []
    entry_x, entry_y, _ = pick(cfg['entrySeed'], clearance, 1, placed, 0)
    entry = (entry_x, entry_y)
    placed.append(entry)
    entry_world = world_of({}, entry_x, entry_y, new_org, step)
    notes['pockets']['entry'] = {'cell': [entry_x, entry_y], 'label': cfg['entrySeed']['label'],
                                 'feature': cfg['entrySeed']['feature'],
                                 'openness': round(openness(walk, entry_x, entry_y, r), 3)}
    # The first pocket belongs to the arrival: the destination camps here and the
    # offline loop farms from the nearest pocket, so its pack has to be within walking
    # distance of the entry the deploy command drops the party on. This mirrors the
    # merged pilot, where the gate pocket and the arrival share a cell.
    zones = []
    arrival = cfg['arrivalPocket']
    span = arrival['maxCellsFromCamp']
    best = None
    for cy in range(max(0, entry_y - span), min(ny, entry_y + span + 1), 3):
        for cx in range(max(0, entry_x - span), min(nx, entry_x + span + 1), 3):
            if not seat(cx, cy, clearance, 2) or openness(walk, cx, cy, r) < cfg['minPocketOpenness']:
                continue
            key = (-int(field_band[cy, cx]), abs(cx - entry_x) + abs(cy - entry_y))
            if best is None or key < best[0]:
                best = (key, cx, cy)
    if best is None:
        raise SystemExit('meadow-east: no pocket ground beside the camp')
    px, py = int(best[1]), int(best[2])
    zones.append({**world_of({}, px, py, new_org, step), 'r': arrival['r'], 'label': arrival['label']})
    placed.append((px, py))
    notes['pockets'][arrival['label']] = {'cell': [px, py], 'feature': 'camp',
                                          'openness': round(openness(walk, px, py, r), 3),
                                          'cellsFromCamp': int(round(((px - entry_x) ** 2 + (py - entry_y) ** 2) ** .5))}
    for seed in cfg['zoneSeeds']:
        cx, cy, score = pick(seed, clearance, 2, placed, gap)
        placed.append((cx, cy))
        zones.append({**world_of({}, cx, cy, new_org, step), 'r': seed['r'], 'label': seed['label']})
        notes['pockets'][seed['label']] = {'cell': [cx, cy], 'feature': seed['feature'],
                                           'featureScore': int(score),
                                           'openness': round(openness(walk, cx, cy, r), 3)}
    # route pinches: the same two-cell walking lanes the merged pilot received
    for (zx, zy) in [p['cell'] for label, p in notes['pockets'].items() if label != 'entry']:
        for _ in range(2):
            path = bfs_path(walk, entry, (zx, zy))
            if path is None:
                raise SystemExit('meadow-east pocket unreachable: ' + str((zx, zy)))
            opened = 0
            for (x, y) in path:
                if clearance[y, x] >= CONFIG['adaptMeadow']['corridorClearanceTarget']:
                    continue
                cands = []
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    lift = openable(m2, x + dx, y + dy, CONFIG['adaptMeadow']['corridorHeightBand'])
                    if lift is not None:
                        cands.append((round(lift, 4), y + dy, x + dx))
                if cands:
                    _, cy2, cx2 = sorted(cands)[0]
                    walk[cy2, cx2] = True
                    opened += 1
                    notes['corridorWidening'] += 1
            if not opened:
                break
        clearance = clearance_map(walk)
    if (walk & ~largest_component(walk)).any():
        raise SystemExit('meadow-east retained floor is not one component')
    notes['playableCellsAfter'] = int(walk.sum())

    # Landmark honesty: measure what the window actually contains, so the review
    # record never claims a crossing the source geometry does not have.
    water_distance = np.full(walk.shape, -1, np.int32)
    frontier = list(zip(*np.nonzero(sub['water'])))
    for yy, xx in frontier:
        water_distance[yy, xx] = 0
    head = 0
    while head < len(frontier):
        y, x = frontier[head]
        head += 1
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = y + dy, x + dx
            if 0 <= a < ny and 0 <= b < nx and water_distance[a, b] < 0:
                water_distance[a, b] = water_distance[y, x] + 1
                frontier.append((a, b))
    road_cells = set()
    for line in routes:
        for A, B in zip(line, line[1:]):
            pa = np.array([(A[0] - new_org[0]) / step, (A[1] - new_org[1]) / step], float)
            pb = np.array([(B[0] - new_org[0]) / step, (B[1] - new_org[1]) / step], float)
            count = int(max(np.abs(pb - pa).max(), 1)) + 1
            for t in np.linspace(0, 1, count):
                cx, cy = (pa + (pb - pa) * t).round().astype(int)
                if 0 <= cx < nx and 0 <= cy < ny:
                    road_cells.add((int(cy), int(cx)))
    reach = [int(water_distance[y, x]) for x, y in road_cells if water_distance[y, x] >= 0]
    notes['roadToWaterCells'] = min(reach) if reach else None
    notes['roadOverWaterCells'] = sum(1 for x, y in road_cells
                                     if bool(sub['water'][y, x]) and bool(walk[y, x]))
    notes['waterCells'] = int(sub['water'].sum())

    # ground triangles: keep centroids inside the window, then re-centre
    verts = np.fromfile(IMPORTED / src_id / 'ground.bin', dtype='<f4').reshape(-1, 8)
    tri = verts.reshape(-1, 3, 8)
    centroid = tri[:, :, :2].mean(axis=1)
    lo = base['org'] + np.array([x0, y0]) * step - step / 2
    hi = base['org'] + np.array([x1, y1]) * step - step / 2
    inside = np.all((centroid >= lo) & (centroid < hi), axis=1)
    kept = tri[inside].copy()
    kept[:, :, 0] -= delta[0]
    kept[:, :, 1] -= delta[1]
    (IMPORTED / dst_id).mkdir(parents=True, exist_ok=True)
    kept.reshape(-1, 8).astype('<f4').tofile(IMPORTED / dst_id / 'ground.bin')

    tenths = np.round(sub['heights'].ravel() * 10).astype(int)
    relief = {'nx': int(nx), 'ny': int(ny), 'extent': [nx * step / 2, ny * step / 2],
              'origin': [round(float(new_org[0]), 6), round(float(new_org[1]), 6)], 'step': step,
              'tenths': tenths.tolist()}

    # objects: keep source convention (anchor cell on retained floor inside the window)
    moved = []
    objects = []
    for o in src_scene['recipe']['objects']:
        ocx = int(round((o['x'] - base['org'][0]) / step)); ocy = int(round((o['y'] - base['org'][1]) / step))
        if not (x0 <= ocx < x1 and y0 <= ocy < y1):
            continue
        lx, ly = ocx - x0, ocy - y0
        if not walk[ly, lx]:
            q = snap_to(walk, lx, ly, 12)
            if q is None:
                continue
            moved.append([int(lx), int(ly), int(q[0]), int(q[1])])
            lx, ly = q
        nx_w = new_org[0] + lx * step
        ny_w = new_org[1] + ly * step
        objects.append({**o, 'x': round(float(nx_w), 6), 'y': round(float(ny_w), 6)})

    # overview + preview on the live projection
    atlas = Image.open(IMPORTED / src_id / 'ground.webp')
    res = min(1, 640 / ((nx + ny) * 22 * step))
    overview, rect = raster(kept.reshape(-1, 8), atlas, resolution=res)
    overview.save(IMPORTED / dst_id / 'overview.webp', lossless=True, method=4)
    for sheet in src_scene['sheets']:
        (IMPORTED / dst_id / sheet).write_bytes((IMPORTED / src_id / sheet).read_bytes())
    (IMPORTED / dst_id / 'ground.webp').write_bytes((IMPORTED / src_id / 'ground.webp').read_bytes())
    (IMPORTED / dst_id / 'lighting.webp').write_bytes((IMPORTED / src_id / 'lighting.webp').read_bytes())
    tile = Image.open(IMPORTED / src_id / 'tilecolor.png')
    crop = tile.crop((x0, base['ny'] - y1, x1, base['ny'] - y0))
    crop.save(IMPORTED / dst_id / 'tilecolor.png')

    scene = {'id': dst_id, 'source': 'prt_fild08', 'imported': True,
             'layout': {'relief': relief, 'rect': [int(v) for v in rect], 'entry': entry_world,
                        'landmarks': zones, 'routes': routes},
             'recipe': {'objects': objects, 'structures': [], 'feature': 'imported', 'seed': 0},
             'groundVertices': int(kept.shape[0] * 3), 'sheets': src_scene['sheets'],
             'sourceModelInstances': len(objects), 'sourceVersion': src_scene.get('sourceVersion'),
             'textureV': 'terrain-and-model-flipped'}
    if src_scene.get('water'):
        scene['water'] = dict(src_scene['water'])
    # the crop needs its own sightline protection in its new frame
    east_cfg = dict(CONFIG['adaptMeadow'])
    keepout = np.zeros(walk.shape, bool)
    r_cells = int(round(east_cfg['sightlineRadiusWorld'] / step))
    east_anchors = [entry_world] + zones
    for p_ in east_anchors:
        ax = int(np.clip(round((p_['x'] - new_org[0]) / step), 0, nx - 1))
        ay = int(np.clip(round((p_['y'] - new_org[1]) / step), 0, ny - 1))
        yy, xx = np.ogrid[0:ny, 0:nx]
        keepout |= (yy - ay) ** 2 + (xx - ax) ** 2 <= r_cells * r_cells
    if routes:
        keepout |= rasterize_corridor(walk.shape, routes, 1, (np.array(new_org), step))
    e_clearance = clearance_map(walk)
    moved_sight = sightline_pass(scene, east_anchors,
                                 {'org': np.array(new_org), 'step': step, 'walk': walk,
                                  'heights': sub['heights'], 'keepout': keepout, 'clearance': e_clearance},
                                 east_cfg, 'meadow-east', [])
    notes['sightlineMoves'] = moved_sight
    (IMPORTED / dst_id / 'scene.json').write_text(json.dumps(scene, separators=(',', ':')))
    compose_preview(IMPORTED / dst_id, scene, [Image.open(IMPORTED / dst_id / n).convert('RGBA') for n in scene['sheets']])

    nav = json.loads(NAV_PATH.read_text())
    # bounds are the world half-extent of the retained frame, the same convention the
    # other imported pilots publish; encounter density is derived from this area, so an
    # inflated box would silently over-stock the field.
    east_bounds = {'x': int(np.ceil(nx * step / 2)), 'y': int(np.ceil(ny * step / 2))}
    nav[dst_id] = {'source': 'prt_fild08', 'variantCode': 'prt_fild08e', 'bounds': east_bounds,
                   'origin': relief['origin'], 'step': step, 'entry': entry_world, 'zones': zones,
                   'walk': [''.join('.' if b else '#' for b in row) for row in walk]}
    NAV_PATH.write_text(json.dumps(nav, separators=(',', ':')))

    parent_prov = json.loads((IMPORTED / src_id / 'provenance.json').read_text())
    prov = {'source': 'prt_fild08', 'authoredVariantOf': 'prt_fild08e', 'sharedSourceGame': 'meadow',
            'release': CONFIG['release'],
            'ownerExportFile': parent_prov['exportFile'], 'ownerExportSha256': parent_prov['sha256'],
            'verifiedSourceFiles': parent_prov['verifiedSourceFiles'],
            'parentDerivedHashes': {name: sha256(IMPORTED / src_id / name)
                                    for name in ('scene.json', 'ground.bin', 'ground.webp')},
            'walkableSourceCells': parent_prov['walkableSourceCells'],
            'connectedPlayableCells': int(walk.sum()), 'worldCellSize': step,
            'notes': ['Derived crop of the shared prt_fild08 package; no raw client payload is duplicated here.',
                      f'Window cells x[{x0},{x1}) y[{y0},{y1}) re-centred onto meadow-east bounds 84x60.',
                      f'Source components excluded for play (kept in the shared package): {excluded}.',
                      f'Scenery instances kept {len(objects)} of {len(src_scene["recipe"]["objects"])}; re-snapped onto retained floor: {len(moved)}.',
                      'Native canal water covers ' + str(notes['waterCells']) + ' cells of this window. The carried '
                      + 'gate-road polyline reaches the water line (separation ' + str(notes['roadToWaterCells'])
                      + ' cells) and leaves ' + str(notes['roadOverWaterCells']) + ' walkable cells inside it: the '
                      + 'source floor offers no dry crossing here, the crop holds no bridge or causeway model, and '
                      + 'none is claimed. Every pocket is named for ground this window actually has.',
                      'Release archive checksum could not be recomputed in the sandbox (network allowlist); see tools/imported-maps/prontera-fields.json.',
                      'Water animation and original client shaders are not reproduced.']}
    (IMPORTED / dst_id / 'provenance.json').write_text(json.dumps(prov, indent=2))
    notes['objectsKept'] = len(objects)
    notes['objectsReSnapped'] = len(moved)
    notes['routesCarried'] = len(routes)
    return notes


# ---------------------------------------------------------------------- manifest
def write_manifest():
    files = [NAV_PATH]
    files.extend(sorted(p for p in IMPORTED.rglob('*') if p.is_file()))
    sources = {'meadow': 'prt_fild08', 'forest': 'pay_fild01', 'prontera-culvert': 'prt_sewb1',
               'meadow-east': 'prt_fild08'}
    manifest = {'sources': sources,
                'files': [{'path': p.relative_to(ROOT).as_posix(), 'bytes': p.stat().st_size,
                           'sha256': sha256(p)} for p in files]}
    (ROOT / 'tools/imported-maps/assets.json').write_text(json.dumps(manifest, indent=2))
    return len(files)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=('adapt-meadow', 'derive-meadow-east', 'manifest', 'all'))
    args = parser.parse_args()
    # Geometry passes are not idempotent: widening corridors or re-registering pockets
    # on already-derived output would double-apply them. Re-run from a clean checkout
    # (git show HEAD:<file>) or pass --force to continue over an existing record.
    force = '--force' in sys.argv
    if args.mode == 'all' and NOTES_PATH.exists() and not force:
        raise SystemExit('adaptation record already exists; restore the committed files '
                         'before re-deriving, or pass --force')
    notes = json.loads(NOTES_PATH.read_text()) if NOTES_PATH.exists() else {}
    if args.mode in ('adapt-meadow', 'all'):
        scene_before = sha256(IMPORTED / 'meadow/scene.json')
        nav_before = sha256(NAV_PATH)
        _, rec = adapt_meadow()
        rec['baseHashes'] = {'sceneJson': scene_before, 'importedMapData': nav_before}
        notes['adaptMeadow'] = rec
        print('meadow: pocket fills', rec['pocketFills'], 'corridor widen', rec['corridorWidening'],
              'objects moved', len(rec['movedObjects']))
    if args.mode in ('derive-meadow-east', 'all'):
        rec = derive_meadow_east()
        notes['deriveMeadowEast'] = rec
        print('meadow-east: cells', rec['playableCells'], 'objects', rec['objectsKept'],
              'excluded comps', rec['excludedSourceComponents'])
    n = write_manifest()
    NOTES_PATH.write_text(json.dumps(notes, indent=1))
    print('manifest pinned', n, 'files')


if __name__ == '__main__':
    main()
