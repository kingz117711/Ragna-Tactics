"""Author one Ragnarok-style landscape per map.

Every destination gets its own composition instead of a shared ring / grid /
rotunda template: a real gate, a road that bends for a reason, woods, water,
terraces, districts and a landmark you can spot at fit zoom. Geometry is
authored in world units (1 unit ~= one character stride) and the same plan then
feeds

* the walk grid in ``src/dungeon-fields.json`` (simulation),
* the GPU material mask (road / water / landform / lighting channels),
* the elevation relief used by the camera-facing mesh,
* scenery placement, landmarks and hunt pockets,
* the baked preview and minimap thumbnails.

Nothing here reads a finished image. The output is reproducible from the map id
and its variant seed.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field

# --------------------------------------------------------------------------
# small geometry helpers
# --------------------------------------------------------------------------


def polyline_length(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


def resample(pts, step):
    """Densify a polyline so distance tests and mask strokes stay smooth."""
    if len(pts) < 2:
        return list(pts)
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        span = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, int(span / step))
        for i in range(1, n + 1):
            t = i / n
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def meander(rng, start, end, amp=3.0, segs=5, taper=0.4):
    """A hand-drawn looking road between two points: bent, never a straight line."""
    ax, ay = start
    bx, by = end
    dx, dy = bx - ax, by - ay
    length = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / length, dx / length
    pts = [(ax, ay)]
    for i in range(1, segs):
        t = i / segs
        swing = math.sin(t * math.pi) * (rng.uniform(-amp, amp))
        drift = math.sin(t * math.pi * (1 + rng.random())) * amp * 0.35
        pts.append((ax + dx * t + nx * (swing + drift), ay + dy * t + ny * (swing + drift)))
    pts.append((bx, by))
    return smooth(pts, taper)


def smooth(pts, amount=0.35, rounds=2):
    """Chaikin corner cutting. Turns pointed polylines into drawn curves."""
    out = list(pts)
    for _ in range(rounds):
        if len(out) < 3:
            return out
        nxt = [out[0]]
        for a, b in zip(out, out[1:]):
            nxt.append((a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount))
            nxt.append((a[0] + (b[0] - a[0]) * (1 - amount), a[1] + (b[1] - a[1]) * (1 - amount)))
        nxt.append(out[-1])
        out = nxt
    return out


def spline_blob(rng, cx, cy, rx, ry, n=14, wobble=0.12, phase=0.0):
    """Irregular rounded polygon. The silhouette every field is cut from."""
    pts = []
    for i in range(n):
        a = (i / n) * math.tau
        k = 1 + math.sin(a * 3 + phase) * wobble * 0.55 + rng.uniform(-wobble, wobble)
        pts.append((cx + math.cos(a) * rx * k, cy + math.sin(a) * ry * k))
    return smooth(pts, 0.28, 2)


def circle_pts(cx, cy, rx, ry=None, n=18, phase=0.0):
    ry = rx if ry is None else ry
    return [(cx + math.cos(i / n * math.tau + phase) * rx, cy + math.sin(i / n * math.tau + phase) * ry) for i in range(n + 1)]


def arc_pts(cx, cy, rx, ry, a0, a1, n=18):
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cy + math.sin(a0 + (a1 - a0) * i / n) * ry) for i in range(n + 1)]


def point_segment(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    len2 = dx * dx + dy * dy
    t = 0.0 if len2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / len2))
    return math.hypot(px - (ax + dx * t), py - (ay + dy * t)), ax + dx * t, ay + dy * t


def dist_to_polyline(px, py, pts):
    best = 1e9
    for a, b in zip(pts, pts[1:]):
        d, _, _ = point_segment(px, py, a[0], a[1], b[0], b[1])
        best = min(best, d)
    return best


def closest_on_polyline(px, py, pts):
    best = (1e9, pts[0][0], pts[0][1])
    for a, b in zip(pts, pts[1:]):
        d, x, y = point_segment(px, py, a[0], a[1], b[0], b[1])
        if d < best[0]:
            best = (d, x, y)
    return best


def point_in_poly(px, py, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        if (y1 > py) != (y2 > py):
            xint = x1 + (py - y1) * (x2 - x1) / (y2 - y1)
            if px < xint:
                inside = not inside
    return inside


# --------------------------------------------------------------------------
# the plan object
# --------------------------------------------------------------------------


@dataclass
class Plan:
    """Authored landscape for one destination."""

    id: str
    name: str
    mode: str                   # open (field) | carved (interior)
    bx: int
    by: int
    silhouette: list = field(default_factory=list)
    roads: list = field(default_factory=list)        # {pts, width, kind}
    water: list = field(default_factory=list)        # {pts, width, kind}
    basins: list = field(default_factory=list)       # {x, y, rx, ry, kind}
    decks: list = field(default_factory=list)        # wooden footbridges over water
    spans: list = field(default_factory=list)        # stone bridges over water
    obstacles: list = field(default_factory=list)    # {pts|circle, kind:'wood'|'cliff'|'build'|'wall'|'pit'}
    rooms: list = field(default_factory=list)        # carved interiors
    plazas: list = field(default_factory=list)       # {x,y,rx,ry,kind}
    places: list = field(default_factory=list)       # hunt pockets
    landmarks: list = field(default_factory=list)    # {name, prop, x, y}
    props: list = field(default_factory=list)        # {id|x, y, height, flip}
    scatter: list = field(default_factory=list)      # {id, count, x, y, rx, ry, height, spread}
    relief: list = field(default_factory=list)       # {x, y, rx, ry, delta} hills & pits
    entry: tuple = (0, 0)
    exit: tuple = (0, 0)
    accent: str = 'water'
    feature: str = 'water'
    fence: list = field(default_factory=list)
    memo: dict = field(default_factory=dict)

    def road(self, pts, width=6.0, kind='dirt'):
        self.roads.append({'pts': [(round(x, 2), round(y, 2)) for x, y in pts], 'width': width, 'kind': kind})

    def trail(self, pts, width=3.0, kind='trail'):
        self.roads.append({'pts': [(round(x, 2), round(y, 2)) for x, y in pts], 'width': width, 'kind': kind})

    def river(self, pts, width=5.0, kind='river'):
        self.water.append({'pts': [(round(x, 2), round(y, 2)) for x, y in pts], 'width': width, 'kind': kind})

    def pond(self, x, y, rx, ry=None, kind='pond'):
        self.basins.append({'x': round(x, 2), 'y': round(y, 2), 'rx': round(rx, 2), 'ry': round(ry if ry is not None else rx, 2), 'kind': kind})

    def deck(self, x, y, angle, length=12.0, width=5.0):
        self.decks.append({'x': round(x, 2), 'y': round(y, 2), 'angle': round(angle, 3), 'length': length, 'width': width})

    def span(self, x, y, angle, length=13.0, width=7.0, kind='stone'):
        self.spans.append({'x': round(x, 2), 'y': round(y, 2), 'angle': round(angle, 3), 'length': length, 'width': width, 'kind': kind})

    def plaza(self, x, y, rx, ry=None, kind='cobble'):
        self.plazas.append({'x': round(x, 2), 'y': round(y, 2), 'rx': round(rx, 2), 'ry': round(ry if ry is not None else rx, 2), 'kind': kind})

    def block(self, pts, kind='wood'):
        self.obstacles.append({'pts': [(round(x, 2), round(y, 2)) for x, y in pts], 'kind': kind})

    def block_disc(self, x, y, r, kind='wood'):
        self.obstacles.append({'circle': [round(x, 2), round(y, 2), round(r, 2)], 'kind': kind})

    def block_build(self, x, y, w, h, kind='build'):
        self.obstacles.append({'rect': [round(x - w / 2, 2), round(y - h / 2, 2), round(w, 2), round(h, 2)], 'kind': kind})

    def room(self, pts, floor='stone'):
        self.rooms.append({'pts': [(round(x, 2), round(y, 2)) for x, y in pts], 'floor': floor})

    def place(self, x, y, r, label, weight=1.0):
        self.places.append({'x': round(x, 2), 'y': round(y, 2), 'r': r, 'label': label, 'weight': weight})

    def prop(self, prop_id, x, y, height, flip=False, solid=0.0):
        self.props.append({'id': prop_id, 'x': round(x, 2), 'y': round(y, 2), 'height': round(height, 1), 'flip': bool(flip)})
        if solid:
            self.block_disc(x, y, solid, 'prop')

    def hill(self, x, y, rx, ry, delta):
        self.relief.append({'x': round(x, 2), 'y': round(y, 2), 'rx': round(rx, 2), 'ry': round(ry, 2), 'delta': round(delta, 2)})


# --------------------------------------------------------------------------
# biome material sets shared by the theme planners
# --------------------------------------------------------------------------

FIELD_GROUND = ['grass', 'clover', 'lush', 'dirt', 'mossy_cobblestone', 'water']
FOREST_GROUND = ['lush', 'forest_floor', 'moss', 'dirt', 'coast_sand_01', 'lagoon']
DESERT_GROUND = ['sand', 'coast_sand_01', 'dirt', 'gravel', 'sandstone', 'water']
SEA_GROUND = ['coast_sand_01', 'shallows', 'limestone', 'cobble', 'sand', 'deep']
SNOW_GROUND = ['ice', 'slush', 'stone', 'dirt', 'gravel', 'deep']
DUNGEON_GROUND = ['cobble', 'brick', 'stone', 'dirt', 'gravel', 'water']
CISTERN_GROUND = ['brick', 'cobble', 'slate', 'stone', 'moss', 'water']
ASH_GROUND = ['rocky_terrain_02', 'basalt', 'gravel', 'clay', 'dirt', 'lava']
RUIN_GROUND = ['cobble', 'limestone', 'slate', 'gravel', 'moss', 'water']
PLANK_GROUND = ['plank', 'coast_sand_01', 'cobble', 'stone', 'shallows', 'deep']
GREENHOUSE_GROUND = ['lush', 'moss', 'cobble', 'stone', 'clay', 'water']


# --------------------------------------------------------------------------
# plans: every theme is authored, variants change the composition
# --------------------------------------------------------------------------


def _prontera_fields(m, rng):
    """prt_fild08 / 07 / 08e - the road out of the south gate."""
    v = m['variant']
    names = [s.strip() for s in m['subtitle'].split('·')] + ['South Highway', 'Orchard Row', 'West Meadow']
    if v == 0:
        p = Plan(m['id'], m['name'], 'open', 66, 50, spline_blob(rng, 0, 0, 64, 48, 18, 0.075))
        p.entry = (0, -37)
        p.exit = (0, 34)
        gate = (0, -34)
        # The Royal Highway: gate -> town well -> orchard road, deliberately bent.
        spine = [(0, -36), (-1.5, -26), (1.5, -18), (0.5, -8), (-2, 2), (0, 12), (2, 24), (0, 33)]
        p.road(smooth(spine), 8.4, 'cobble')
        p.plaza(0, -27.5, 11, 6.5, 'stone')
        p.plaza(0.5, 1.5, 9, 6, 'cobble')
        # East orchard lane and west pasture track fork off the highway.
        p.road(smooth([(0.8, -12.5), (9, -11.5), (19, -8.5), (29, -10), (38, -6.5)]), 5.4)
        p.road(smooth([(-1.4, 5.5), (-11, 7), (-21, 5.5), (-31, 9), (-41, 6)]), 5.0)
        p.road(smooth([(1.4, 22), (11, 24), (21, 21), (30, 26)]), 4.4, 'trail')
        # Prontera's stream comes down from the north-east and turns west.
        p.river(smooth([(44, -40), (36, -30), (28, -22), (20, -17), (12, -12.5), (6, -8), (-2, -5.5), (-12, -4), (-26, -6), (-40, -10)]), 5.6)
        # Two stone spans carry the highway and the orchard lane across it.
        p.span(1.2, -12.6, 0.9, 13.5, 9.0)
        p.span(16.6, -10.2, 0.72, 12.0, 6.6)
        # Walls of trees: orchard east of the highway, forest shoulder west.
        for i in range(6):
            x, y = (18 + i * 7.5 + rng.uniform(-2, 2), 16 - i * 2.2 + rng.uniform(-3, 3))
            p.block(spline_blob(rng, x, y, rng.uniform(5.0, 8.0), rng.uniform(4.0, 6.4), 10, 0.18, i), 'wood')
        for i in range(4):
            p.block(spline_blob(rng, -30 - i * 6 + rng.uniform(-2, 2), -22 + i * 12 + rng.uniform(-3, 3), rng.uniform(6, 9), rng.uniform(5, 7), 10, 0.2, i + 3), 'wood')
        # Prontera's south gatehouse and the two sanctuaries flanking the road.
        p.block_build(0, -35.5, 22, 8)
        p.block_build(-15, -33.5, 12, 7)
        p.block_build(15, -33.5, 12, 7)
        p.block_build(-35, -1, 13, 10)
        p.block_build(34, 9, 12, 9)
        p.landmarks = [
            {'name': 'Prontera South Gate', 'prop': 'gate', 'x': 0.0, 'y': -34.6},
            {'name': 'Orchard Homestead', 'prop': 'house_prontera', 'x': 34.0, 'y': 8.5},
            {'name': 'Royal Road Well', 'prop': 'well', 'x': -8.0, 'y': 1.0},
            {'name': 'Clover Brook Bridge', 'prop': 'bridge', 'x': 1.2, 'y': -12.4},
        ]
        p.prop('gate', 0.0, -34.6, 470)
        p.prop('sanctuary', -15.0, -35.0, 300, True)
        p.prop('sanctuary', 15.0, -35.0, 300)
        p.prop('house_prontera', -35.0, -2.2, 330)
        p.prop('house_prontera', 34.0, 8.0, 320, True)
        p.prop('well', -8.0, 1.0, 150)
        p.prop('lantern_stone', -5.2, -30.4, 120)
        p.prop('lantern_stone', 5.2, -30.4, 120, True)
        p.prop('cart', -11.5, -25.0, 150)
        p.prop('sign', 5.6, -18.6, 120)
        p.prop('bridge', 1.2, -12.4, 150)
        p.scatter += [
            {'id': 'oak', 'count': 26, 'x': 24, 'y': 20, 'rx': 26, 'ry': 16, 'height': 300, 'spread': 1.0},
            {'id': 'tree_ancient_large', 'count': 16, 'x': -34, 'y': -20, 'rx': 20, 'ry': 26, 'height': 360, 'spread': 1.0},
            {'id': 'tree_sapling', 'count': 22, 'x': 6, 'y': 22, 'rx': 34, 'ry': 16, 'height': 150, 'spread': 1.0},
            {'id': 'tree_bush_bright', 'count': 18, 'x': -20, 'y': 26, 'rx': 28, 'ry': 12, 'height': 110, 'spread': 1.0},
        ]
        p.hill(34, 30, 30, 18, 9)
        p.hill(-44, -30, 22, 24, 12)
        return p
    if v == 1:
        p = Plan(m['id'], m['name'], 'open', 60, 46, spline_blob(rng, 0, 0, 58, 44, 16, 0.09, 1.2))
        p.entry = (-30, 20)
        p.exit = (32, -22)
        # A windmill crossroads: two lanes crossing off-centre, no circular plaza.
        p.road(smooth([(-38, 26), (-26, 18), (-14, 13), (-4, 8), (6, 2), (18, -4), (30, -10), (40, -16)]), 6.4)
        p.road(smooth([(-34, -18), (-22, -12), (-12, -6), (-4, 0), (2, 10), (8, 22), (14, 32)]), 5.4)
        p.plaza(-6, 5, 8.5, 5.5, 'cobble')
        p.river(smooth([(-46, -30), (-30, -24), (-16, -19), (-2, -15), (12, -12), (26, -9), (44, -4)]), 5.0)
        p.span(-2.5, -14.4, 0.32, 13.0, 8.0)
        p.block_build(-8, 10.5, 12, 7)
        p.block_build(20, 16, 10, 8)
        for i in range(5):
            p.block(spline_blob(rng, 12 + i * 9, 24 - i * 9, rng.uniform(5.5, 8), rng.uniform(4.5, 7), 10, 0.16, i), 'wood')
        for i in range(4):
            p.block(spline_blob(rng, -34 + i * 8, -30 + i * 5, rng.uniform(6, 9), rng.uniform(4.5, 6.5), 10, 0.18, i + 5), 'wood')
        p.landmarks = [
            {'name': 'Clover Crossroads', 'prop': 'sign', 'x': -6.0, 'y': 1.8},
            {'name': 'Windmill Rise', 'prop': 'cottage', 'x': 20.0, 'y': 16.0},
            {'name': 'Miller\'s Pond', 'prop': 'bridge', 'x': -2.5, 'y': -14.2},
        ]
        p.prop('sign', -6.0, 1.8, 130)
        p.prop('cottage', 20.0, 16.0, 340)
        p.prop('bridge', -2.5, -14.2, 140)
        p.prop('lantern_stone', -9.6, 4.2, 110)
        p.prop('lantern_stone', -2.2, 6.0, 110, True)
        p.scatter += [
            {'id': 'oak', 'count': 28, 'x': 18, 'y': 22, 'rx': 30, 'ry': 18, 'height': 300, 'spread': 1.1},
            {'id': 'birch', 'count': 18, 'x': -30, 'y': -24, 'rx': 22, 'ry': 16, 'height': 270, 'spread': 1.0},
            {'id': 'tree_bush_bright', 'count': 24, 'x': 0, 'y': -28, 'rx': 36, 'ry': 12, 'height': 105, 'spread': 1.0},
        ]
        p.hill(-44, 28, 26, 18, 8)
        p.hill(30, -32, 26, 16, 10)
        return p
    p = Plan(m['id'], m['name'], 'open', 64, 48, spline_blob(rng, 0, 0, 62, 46, 17, 0.08, 2.1))
    p.entry = (-34, -20)
    p.exit = (36, 22)
    # Izlude causeway: the canal runs the length of the map and the road crosses it.
    p.river(smooth([(-56, -14), (-40, -10), (-24, -8), (-8, -9), (6, -12), (22, -10), (38, -13), (56, -9)]), 6.4, 'canal')
    p.road(smooth([(-44, -26), (-30, -20), (-16, -14), (-6, -9), (4, -3), (16, 4), (28, 12), (42, 22)]), 6.6)
    p.road(smooth([(-6, -9), (-4, 4), (-8, 16), (-14, 28)]), 4.6)
    p.span(-6.2, -9.4, 0.86, 14.5, 9.2)
    p.span(26.6, 9.4, 0.86, 13.0, 7.2)
    p.plaza(-18, -15, 9, 6, 'stone')
    p.plaza(22, 7, 8, 5.5, 'cobble')
    for i in range(5):
        p.block_build(-40 + i * 17, 22 + rng.uniform(-2, 2), 12, 8)
    for i in range(4):
        p.block(spline_blob(rng, -38 + i * 20, -28 + rng.uniform(-3, 3), rng.uniform(6, 9), rng.uniform(4.5, 6.5), 10, 0.16, i), 'wood')
    p.landmarks = [
        {'name': 'Izlude Stone Bridge', 'prop': 'bridge', 'x': -6.2, 'y': -9.6},
        {'name': 'Canal Toll House', 'prop': 'house_prontera', 'x': 22.0, 'y': 8.0},
        {'name': 'Spore Bank Landing', 'prop': 'pier_post', 'x': 14.0, 'y': -11.4},
    ]
    p.prop('bridge', -6.2, -9.6, 160)
    p.prop('house_prontera', 22.0, 8.0, 320, True)
    p.prop('pier_post', 14.0, -11.4, 130)
    p.prop('pier_post', 34.0, -12.8, 130, True)
    p.prop('sign', -30.0, -20.6, 120)
    p.scatter += [
        {'id': 'willow', 'count': 20, 'x': -6, 'y': 18, 'rx': 34, 'ry': 14, 'height': 280, 'spread': 1.0},
        {'id': 'oak', 'count': 22, 'x': 26, 'y': -26, 'rx': 26, 'ry': 14, 'height': 300, 'spread': 1.0},
        {'id': 'flower', 'count': 30, 'x': -2, 'y': 26, 'rx': 30, 'ry': 10, 'height': 60, 'spread': 1.2},
    ]
    p.hill(-52, 30, 24, 16, 7)
    p.hill(44, -34, 26, 16, 9)
    return p


def _prontera_culvert(m, rng):
    """prt_sewb - brick aqueduct: one long channel, weirs and side galleries."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 58 if v < 2 else 62, 46, [])
    p.feature = 'water'
    if v == 0:
        # Main spillway from the north intake down to the south outfall.
        p.entry = (-24, 16)
        p.exit = (22, -18)
        main = smooth([(-4, -40), (-2, -28), (2, -18), (0, -6), (4, 4), (2, 16), (-2, 26), (0, 38)])
        for a, b in zip(main, main[1:]):
            p.room(smooth([(a[0] - 5, a[1]), (b[0] - 5, b[1]), (b[0] + 5, b[1]), (a[0] + 5, a[1])], 0.3, 1), 'brick')
        p.river(main, 4.0, 'canal')
        # Side chambers: the west intake hall, east grate hall, lower valve room.
        p.room(circle_pts(-22, 14, 10, 7), 'brick')
        p.room(circle_pts(20, -16, 9, 7), 'brick')
        p.room(circle_pts(22, 22, 8, 6), 'brick')
        p.plaza(-22, 14, 9, 6, 'brick')
        p.plaza(20, -16, 8, 6, 'brick')
        p.road(smooth([(-22, 12), (-12, 8), (-4, 4), (4, 0), (12, -6), (20, -14)]), 5.4, 'brick')
        p.road(smooth([(0, 4), (8, 12), (16, 18), (22, 22)]), 4.6, 'brick')
        p.place(-22, 14, 8.5, names_of(m, 0))
        p.place(20, -16, 8.0, names_of(m, 1))
        p.place(22, 22, 7.5, names_of(m, 2))
        p.landmarks = [
            {'name': 'North Intake Sluice', 'prop': 'sluice', 'x': 0.0, 'y': -36.0},
            {'name': 'Iron Floodgate', 'prop': 'grate', 'x': 24.0, 'y': 10.0},
            {'name': 'Main Spillway Valve', 'prop': 'valve', 'x': -20.0, 'y': 12.0},
        ]
        p.prop('sluice', 0.0, -36.0, 300)
        p.prop('grate', 24.0, 10.0, 240, True)
        p.prop('valve', -20.0, 12.0, 200)
        p.prop('brazier', -26.0, 18.0, 160)
        p.prop('brazier', 16.0, -18.0, 160)
        p.prop('crate', -14.0, 20.0, 120)
        p.prop('crate', 10.0, -20.0, 120, True)
        p.block_build(0, -38, 26, 5, 'wall')
        p.block_build(-30, 20, 16, 4, 'wall')
        p.scatter += [{'id': 'lantern_stone', 'count': 10, 'x': 0, 'y': 0, 'rx': 30, 'ry': 22, 'height': 120, 'spread': 1.4}]
        return p
    if v == 1:
        p.entry = (26, 18)
        p.exit = (-26, -18)
        # Cistern grid is *not* a grid: a chain of square tanks with crossing weirs.
        tanks = [(-26, -20, 11, 8), (-6, -24, 9, 7), (16, -20, 10, 8), (-24, 2, 10, 9), (-2, 0, 12, 9),
                 (18, 6, 9, 7), (-20, 22, 11, 8), (2, 22, 8, 6), (24, 24, 9, 7)]
        for x, y, rx, ry in tanks:
            p.room(spline_blob(rng, x, y, rx, ry, 12, 0.1), 'brick')
            p.plaza(x, y, rx * 0.8, ry * 0.7, 'brick')
        links = [(0, 1), (1, 2), (0, 3), (3, 4), (4, 5), (5, 2), (3, 6), (6, 7), (7, 8), (8, 5), (4, 7)]
        for a, b in links:
            pa, pb = tanks[a], tanks[b]
            p.road(smooth([(pa[0], pa[1]), ((pa[0] + pb[0]) / 2 + rng.uniform(-3, 3), (pa[1] + pb[1]) / 2 + rng.uniform(-3, 3)), (pb[0], pb[1])], 0.3, 2), 4.4, 'brick')
        p.river(smooth([(-36, -8), (-24, -4), (-10, 0), (4, 2), (18, 0), (32, 4)]), 4.4, 'canal')
        p.span(-2, 1.4, 0.12, 13, 7.6)
        p.place(-26, -20, 8.5, names_of(m, 0))
        p.place(18, 6, 8.0, names_of(m, 1))
        p.place(2, 22, 7.5, names_of(m, 2))
        p.landmarks = [
            {'name': 'Cistern Hall', 'prop': 'arch', 'x': -2.0, 'y': 0.0},
            {'name': 'Grate Gallery', 'prop': 'grate', 'x': 24.0, 'y': -18.0},
            {'name': 'Lower Weir', 'prop': 'valve', 'x': -20.0, 'y': 22.0},
        ]
        p.prop('arch', -2.0, 0.0, 340)
        p.prop('grate', 24.0, -18.0, 250, True)
        p.prop('valve', -20.0, 22.0, 210)
        p.prop('brazier', 8.0, -22.0, 160)
        p.prop('brazier', -22.0, 4.0, 160)
        p.scatter += [{'id': 'lantern_stone', 'count': 12, 'x': 0, 'y': 0, 'rx': 34, 'ry': 24, 'height': 120, 'spread': 1.5}]
        return p
    p.entry = (-20, 22)
    p.exit = (20, -22)
    # Lower spillway vaults: a long loop broken by a collapsed floor pit.
    p.room(smooth([(-30, 10), (-24, 2), (-12, -2), (0, -6), (12, -4), (22, -12), (30, -20), (26, -26), (12, -24), (0, -20), (-12, -18), (-24, -14), (-30, 0)], 0.35, 2), 'brick')
    p.room(circle_pts(22, 16, 9, 7), 'brick')
    p.room(circle_pts(-24, -24, 8, 6), 'brick')
    p.road(smooth([(-20, 22), (-8, 14), (2, 6), (10, -2), (18, -12), (20, -20)]), 5.2, 'brick')
    p.road(smooth([(2, 6), (10, 12), (18, 16), (22, 16)]), 4.4, 'brick')
    p.river(smooth([(-34, 6), (-20, 2), (-6, -2), (8, -2), (20, -6), (34, -4)]), 3.8, 'canal')
    p.block_disc(4, 18, 6.5, 'pit')
    p.plaza(2, 6, 9, 6, 'brick')
    p.place(-20, 22, 8.0, names_of(m, 0))
    p.place(22, 16, 8.5, names_of(m, 1))
    p.place(-24, -24, 8.0, names_of(m, 2))
    p.landmarks = [
        {'name': 'Collapsed Floor', 'prop': 'grate', 'x': 4.0, 'y': 18.0},
        {'name': 'Vault Arch', 'prop': 'arch', 'x': 2.0, 'y': 6.0},
        {'name': 'Cramp Niche', 'prop': 'brazier', 'x': -18.0, 'y': -20.0},
    ]
    p.prop('grate', 4.0, 18.0, 230)
    p.prop('arch', 2.0, 6.0, 330)
    p.prop('brazier', -18.0, -20.0, 170)
    p.prop('crate', 14.0, 20.0, 120)
    p.scatter += [{'id': 'lantern_stone', 'count': 10, 'x': 0, 'y': 0, 'rx': 30, 'ry': 22, 'height': 120, 'spread': 1.4}]
    return p


def names_of(m, index, fallback=''):
    parts = [s.strip() for s in m['subtitle'].split('·') if s.strip()]
    return parts[index] if index < len(parts) else fallback or f'Sector {index + 1}'


def _labyrinth(m, rng):
    """prt_maze - hedge lanes cut by diagonal clearings, no concentric rings."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open' if v < 2 else 'carved', 58, 46, spline_blob(rng, 0, 0, 56, 44, 15, 0.1, 0.7))
    if v == 0:
        p.entry = (-28, -20)
        p.exit = (26, 22)
        # Three lanes wander between hedge blocks; a stone circle survives off-centre.
        lane = smooth([(-34, -26), (-22, -16), (-14, -6), (-2, 0), (10, 4), (20, 12), (30, 20), (36, 26)])
        p.road(lane, 5.2)
        p.road(smooth([(-14, -6), (-8, 8), (-10, 22)]), 4.2, 'trail')
        p.road(smooth([(10, 4), (14, -8), (8, -20)]), 4.2, 'trail')
        p.plaza(-2, 0, 8, 6, 'stone')
        for i in range(9):
            cx, cy = (-34 + i * 9 + rng.uniform(-3, 3), -24 + i * 10 + rng.uniform(-4, 4))
            if math.hypot(cx, cy) < 12:
                continue
            p.block(spline_blob(rng, cx, cy, rng.uniform(4.5, 7.5), rng.uniform(4, 6.5), 10, 0.2, i), 'wood')
        p.landmarks = [
            {'name': 'Baphomet Altar', 'prop': 'altar', 'x': -2.0, 'y': 0.0},
            {'name': 'Hedge Portal', 'prop': 'arch', 'x': 24.0, 'y': 14.0},
            {'name': 'Standing Stone', 'prop': 'standing_stone', 'x': -18.0, 'y': 12.0},
        ]
        p.prop('altar', -2.0, 0.0, 220)
        p.prop('arch', 24.0, 14.0, 330, True)
        p.prop('standing_stone', -18.0, 12.0, 260)
        p.prop('standing_stone', 8.0, -18.0, 240)
        p.place(-16, -10, 8.0, names_of(m, 0))
        p.place(16, -8, 8.0, names_of(m, 1))
        p.place(6, 18, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'tree_dark_gnarled', 'count': 22, 'x': 0, 'y': 0, 'rx': 46, 'ry': 36, 'height': 340, 'spread': 1.3},
            {'id': 'fern', 'count': 30, 'x': 0, 'y': 4, 'rx': 44, 'ry': 32, 'height': 70, 'spread': 1.4},
        ]
        p.hill(-40, 30, 24, 18, 10)
        p.hill(38, -30, 26, 16, 12)
        return p
    if v == 1:
        p.entry = (24, -18)
        p.exit = (-24, 20)
        # Interlocking forest bridges: two arcs of plank walkway and a marshy middle.
        p.road(smooth([(30, -24), (18, -18), (8, -10), (0, -2), (-8, 8), (-16, 16), (-26, 22)]), 4.6)
        p.river(smooth([(-40, -6), (-26, -2), (-12, 0), (2, 4), (16, 8), (30, 14), (44, 18)]), 4.4)
        p.deck(-12.8, 0.6, 0.55, 14.0, 6.0)
        p.deck(14.2, 7.4, 0.55, 13.0, 5.6)
        p.pond(-24, -22, 9, 6, 'lagoon')
        p.pond(24, 24, 8, 6, 'lagoon')
        for i in range(7):
            p.block(spline_blob(rng, -30 + i * 11 + rng.uniform(-3, 3), 12 - i * 6 + rng.uniform(-4, 4), rng.uniform(5, 8), rng.uniform(4, 6), 10, 0.2, i + 2), 'wood')
        p.plaza(0, 2, 7.5, 5.5, 'mossy')
        p.landmarks = [
            {'name': 'Ghostring Bridge', 'prop': 'bridge', 'x': -12.8, 'y': 0.6},
            {'name': 'Mossy Causeway', 'prop': 'bridge_red_arch', 'x': 14.2, 'y': 7.4},
            {'name': 'Lost Shrine', 'prop': 'standing_stone', 'x': -26.0, 'y': -20.0},
        ]
        p.prop('bridge', -12.8, 0.6, 160)
        p.prop('bridge_red_arch', 14.2, 7.4, 220)
        p.prop('standing_stone', -26.0, -20.0, 250)
        p.place(-20, -14, 8.0, names_of(m, 0))
        p.place(20, 6, 8.0, names_of(m, 1))
        p.place(-6, 24, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'tree_ancient_large', 'count': 24, 'x': 0, 'y': 0, 'rx': 44, 'ry': 34, 'height': 360, 'spread': 1.3},
            {'id': 'willow', 'count': 14, 'x': 0, 'y': 6, 'rx': 40, 'ry': 28, 'height': 300, 'spread': 1.2},
        ]
        p.hill(34, 30, 26, 16, 11)
        p.hill(-40, -30, 22, 16, 9)
        return p
    # Arena: a boss hall inside a maze, entered from the south-east.
    p.mode = 'carved'
    p.entry = (24, -22)
    p.exit = (24, -34)
    p.room(spline_blob(rng, 0, 0, 22, 16, 14, 0.08), 'stone')
    p.room(spline_blob(rng, 22, -18, 10, 9, 10, 0.12), 'stone')
    p.road(smooth([(26, -28), (24, -22), (18, -12), (10, -4), (2, 2), (-6, 4)]), 6.0, 'stone')
    p.road(smooth([(-6, 4), (-16, 8), (-24, 4)]), 4.6, 'stone')
    p.road(smooth([(2, 2), (6, 12), (2, 18)]), 4.6, 'stone')
    p.plaza(0, 0, 15, 10, 'stone')
    p.plaza(24, -18, 7, 6, 'stone')
    for i in range(6):
        ang = i / 6 * math.tau + 0.4
        p.block_disc(math.cos(ang) * 20, math.sin(ang) * 14, 4.2, 'cliff')
    p.place(0, 0, 12.0, names_of(m, 2, 'Baphomet Shrine'), 2.0)
    p.place(-20, 6, 7.0, names_of(m, 0))
    p.place(8, 16, 7.0, names_of(m, 1))
    p.landmarks = [
        {'name': 'Baphomet Sigil', 'prop': 'altar', 'x': 0.0, 'y': -2.0},
        {'name': 'Horned Gate', 'prop': 'gothic', 'x': 24.0, 'y': -18.0},
        {'name': 'Waystone Monolith', 'prop': 'standing_stone', 'x': -18.0, 'y': 8.0},
    ]
    p.prop('altar', 0.0, -2.0, 260)
    p.prop('gothic', 24.0, -18.0, 420)
    p.prop('standing_stone', -18.0, 8.0, 280)
    p.prop('brazier', -10.0, -10.0, 170)
    p.prop('brazier', 10.0, -10.0, 170, True)
    p.scatter += [{'id': 'brazier', 'count': 8, 'x': 0, 'y': 0, 'rx': 22, 'ry': 14, 'height': 170, 'spread': 1.0}]
    return p


def _byalan(m, rng):
    """iz_dun - reef terraces that step down to water, not spokes."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open', 60, 46, spline_blob(rng, 0, 0, 58, 44, 15, 0.09, 1.8))
    if v == 0:
        p.entry = (-26, 18)
        p.exit = (28, 18)
        p.river(smooth([(-46, 6), (-30, 2), (-16, -2), (-2, -6), (12, -4), (26, 0), (42, 6)]), 8.0, 'sea')
        p.road(smooth([(-30, 20), (-18, 16), (-6, 18), (6, 20), (18, 22), (30, 18)]), 5.2, 'sand')
        p.road(smooth([(-6, 18), (-4, 8), (-2, -2)]), 4.6, 'sand')
        p.deck(-2.2, -3.4, 1.5, 16.0, 6.0)
        p.road(smooth([(-2, -6), (4, -16), (14, -22), (26, -26)]), 4.6, 'sand')
        for i in range(5):
            p.pond(-34 + i * 17 + rng.uniform(-3, 3), -26 + rng.uniform(-4, 4), rng.uniform(4, 6.5), rng.uniform(3, 5), 'tidepool')
        p.plaza(-6, 18, 9, 6, 'sand')
        p.landmarks = [
            {'name': 'Tide Sanctum', 'prop': 'pavilion', 'x': 28.0, 'y': -22.0},
            {'name': 'Coral Colonnade', 'prop': 'arch', 'x': -22.0, 'y': -20.0},
            {'name': 'Anchor Wreck', 'prop': 'ship', 'x': 34.0, 'y': 2.0},
        ]
        p.prop('pavilion', 28.0, -22.0, 330)
        p.prop('arch', -22.0, -20.0, 330, True)
        p.prop('ship', 34.0, 2.0, 320)
        p.prop('coral', -30.0, 12.0, 180)
        p.prop('coral', 18.0, 10.0, 170, True)
        p.place(-22, 14, 8.0, names_of(m, 0))
        p.place(18, -8, 8.0, names_of(m, 1))
        p.place(-26, -18, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'coral', 'count': 26, 'x': 0, 'y': -8, 'rx': 42, 'ry': 20, 'height': 170, 'spread': 1.4},
            {'id': 'crystal_cluster', 'count': 16, 'x': -14, 'y': 14, 'rx': 34, 'ry': 20, 'height': 130, 'spread': 1.2},
            {'id': 'rock_cliff_crag', 'count': 14, 'x': 0, 'y': -32, 'rx': 38, 'ry': 12, 'height': 220, 'spread': 1.1},
        ]
        p.hill(-44, -30, 24, 18, 8)
        p.hill(40, 30, 24, 16, 6)
        return p
    if v == 1:
        p.entry = (0, 34)
        p.exit = (0, -34)
        # Terraces: three broad shelves stepping down toward the trench.
        p.river(smooth([(-52, -4), (-34, -8), (-16, -10), (2, -8), (20, -10), (38, -6), (52, -8)]), 9.0, 'trench')
        p.road(smooth([(-2, 32), (2, 24), (-2, 16), (2, 8), (-2, 0), (0, -6)]), 6.2, 'sand')
        p.road(smooth([(2, 24), (14, 20), (24, 22), (34, 18)]), 4.6, 'sand')
        p.road(smooth([(-2, 8), (-14, 4), (-24, 8), (-34, 4)]), 4.6, 'sand')
        p.span(0, -7.2, 1.57, 18.0, 7.0)
        for i in range(4):
            p.pond(-30 + i * 20 + rng.uniform(-4, 4), 30 + rng.uniform(-3, 3), rng.uniform(4, 6), rng.uniform(3, 4.5), 'tidepool')
        p.plaza(0, 18, 10, 6, 'sand')
        p.landmarks = [
            {'name': 'Sunken Sea Colonnade', 'prop': 'arch', 'x': 0.0, 'y': -8.0},
            {'name': 'Mermaid Court', 'prop': 'pavilion', 'x': 30.0, 'y': 18.0},
            {'name': 'Pearl Trench', 'prop': 'crystal_cluster', 'x': -30.0, 'y': 4.0},
        ]
        p.prop('arch', 0.0, -8.0, 350)
        p.prop('pavilion', 30.0, 18.0, 340, True)
        p.prop('crystal_cluster', -30.0, 4.0, 200)
        p.place(0, 22, 8.0, names_of(m, 0))
        p.place(26, 14, 8.0, names_of(m, 1))
        p.place(-24, 2, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'coral', 'count': 30, 'x': 0, 'y': -26, 'rx': 44, 'ry': 14, 'height': 170, 'spread': 1.5},
            {'id': 'rock_cliff_crag', 'count': 18, 'x': 0, 'y': 34, 'rx': 46, 'ry': 10, 'height': 230, 'spread': 1.2},
        ]
        for i in range(5):
            p.block(spline_blob(rng, -36 + i * 18, 34 - i * 4, rng.uniform(5, 8), rng.uniform(3.5, 5), 10, 0.16, i), 'cliff')
        p.hill(-46, 26, 22, 16, 7)
        p.hill(44, -28, 24, 16, 6)
        return p
    p.entry = (-28, -18)
    p.exit = (30, -16)
    # Abyss: flooded colonnade over a dark trench, walkways on both lips.
    p.river(smooth([(-52, 10), (-34, 6), (-16, 8), (2, 4), (20, 8), (38, 4), (52, 8)]), 11.0, 'trench')
    p.road(smooth([(-32, -20), (-20, -16), (-8, -18), (4, -14), (16, -18), (28, -14), (38, -18)]), 5.0, 'stone')
    p.road(smooth([(-32, 24), (-20, 20), (-8, 22), (4, 18), (16, 22), (28, 18), (38, 22)]), 5.0, 'stone')
    p.span(-14, 8, 1.6, 20.0, 7.2)
    p.span(14, 6, 1.6, 20.0, 7.2)
    p.plaza(0, -16, 9, 6, 'stone')
    p.plaza(0, 20, 8, 5.5, 'stone')
    p.landmarks = [
        {'name': 'Trench Span', 'prop': 'bridge', 'x': -14.0, 'y': 8.0},
        {'name': 'Strouf Throne', 'prop': 'pyramid', 'x': 0.0, 'y': -16.0},
        {'name': 'Drowned Colonnade', 'prop': 'arch', 'x': 24.0, 'y': 6.0},
    ]
    p.prop('bridge', -14.0, 8.0, 170)
    p.prop('pyramid', 0.0, -16.0, 300)
    p.prop('arch', 24.0, 6.0, 360, True)
    p.place(-18, -14, 8.0, names_of(m, 0))
    p.place(18, 20, 8.0, names_of(m, 1))
    p.place(0, 6, 9.0, names_of(m, 2))
    p.scatter += [
        {'id': 'ruin_pillar', 'count': 22, 'x': 0, 'y': -22, 'rx': 44, 'ry': 14, 'height': 240, 'spread': 1.3},
        {'id': 'crystal_cluster', 'count': 18, 'x': 0, 'y': 22, 'rx': 40, 'ry': 12, 'height': 150, 'spread': 1.3},
        {'id': 'rock_cliff_crag', 'count': 14, 'x': 0, 'y': 0, 'rx': 50, 'ry': 30, 'height': 220, 'spread': 1.6},
    ]
    p.hill(-50, -34, 22, 16, 10)
    p.hill(46, 30, 24, 16, 8)
    return p


def _mjolnir(m, rng):
    """mjo_dun - coal shafts: rails, trestles and a flooded pit, no rings."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 60, 46)
    if v == 0:
        p.entry = (-26, 20)
        p.exit = (26, 22)
        # A single descender driven north-east between timbered chambers.
        p.room(smooth([(-32, 12), (-22, 10), (-12, 4), (-4, -4), (2, -14), (8, -22), (24, -24), (30, -14), (24, -6), (12, 2), (-2, 10), (-16, 16)], 0.3, 2), 'rock')
        p.road(smooth([(-28, 18), (-18, 14), (-8, 8), (0, 0), (6, -8), (12, -18), (22, -20)]), 5.2, 'gravel')
        p.road(smooth([(12, -18), (20, -8), (28, 0)]), 4.4, 'gravel')
        for i in range(3):
            p.room(circle_pts(-24 + i * 8, 22 - i * 2, 6, 4.5), 'rock')
        p.block_disc(8, 10, 7.0, 'pit')
        p.plaza(0, 0, 8, 6, 'gravel')
        p.plaza(22, -20, 7, 5, 'gravel')
        p.place(-28, 18, 8.0, names_of(m, 0))
        p.place(22, -20, 8.0, names_of(m, 1))
        p.place(24, 0, 7.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Timber Headframe', 'prop': 'mine', 'x': 22.0, 'y': -20.0},
            {'name': 'Ore Hoist', 'prop': 'gears', 'x': 0.0, 'y': 0.0},
            {'name': 'Flooded Pit', 'prop': 'minecart', 'x': 8.0, 'y': 10.0},
        ]
        p.prop('mine', 22.0, -20.0, 400)
        p.prop('gears', 0.0, 0.0, 260)
        p.prop('minecart', 8.0, 10.0, 170)
        p.prop('brazier', -18.0, 6.0, 170, True)
        p.prop('brazier', 16.0, -10.0, 170)
        p.scatter += [
            {'id': 'stalagmite', 'count': 24, 'x': 0, 'y': 0, 'rx': 48, 'ry': 36, 'height': 230, 'spread': 1.5},
            {'id': 'crystal_cluster', 'count': 14, 'x': -10, 'y': 18, 'rx': 30, 'ry': 18, 'height': 140, 'spread': 1.3},
        ]
        return p
    if v == 1:
        p.entry = (-28, -20)
        p.exit = (28, 20)
        # The dead pit: a crescent of track around a sunken mine, not a full ring.
        p.room(circle_pts(0, 2, 24, 17), 'rock')
        p.block_disc(-2, 4, 10.0, 'pit')
        p.pond(-2, 4, 8, 6, 'sump')
        track = smooth([(-26, -14), (-12, -20), (4, -18), (18, -12), (24, 0), (20, 12), (8, 18), (-6, 16), (-18, 8), (-24, -4)])
        p.road(track, 3.6, 'rail')
        p.road(smooth([(-28, -20), (-24, -10), (-16, 2), (-6, 12), (6, 18), (18, 16), (28, 20)]), 4.6, 'gravel')
        p.deck(-14, 14, 0.9, 10.0, 4.0)
        p.plaza(20, -16, 7, 5, 'gravel')
        p.plaza(-22, 16, 7, 5, 'gravel')
        p.place(-24, 16, 7.5, names_of(m, 0))
        p.place(20, -16, 7.5, names_of(m, 1))
        p.place(-16, 2, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Ore Hoist', 'prop': 'gears', 'x': 20.0, 'y': -16.0},
            {'name': 'Rail Trestle', 'prop': 'mine', 'x': -22.0, 'y': 16.0},
            {'name': 'Dead Pit', 'prop': 'minecart', 'x': -2.0, 'y': 4.0},
        ]
        p.prop('gears', 20.0, -16.0, 270)
        p.prop('mine', -22.0, 16.0, 380)
        p.prop('minecart', -2.0, 4.0, 160)
        p.prop('brazier', 10.0, -6.0, 170)
        p.prop('brazier', -12.0, -10.0, 170, True)
        p.scatter += [
            {'id': 'stalagmite', 'count': 22, 'x': 0, 'y': 0, 'rx': 40, 'ry': 30, 'height': 220, 'spread': 1.5},
            {'id': 'rock_cliff_crag', 'count': 16, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 240, 'spread': 1.6},
        ]
        return p
    p.entry = (-30, 18)
    p.exit = (30, -18)
    # Foundry: a smelter hall, slag channel and broken galleries.
    p.room(smooth([(-30, 0), (-24, -14), (-10, -20), (6, -18), (18, -10), (26, 2), (20, 14), (6, 20), (-10, 18), (-24, 12)], 0.35, 2), 'rock')
    p.room(spline_blob(rng, -20, 14, 9, 7, 10, 0.12), 'rock')
    p.room(spline_blob(rng, 20, -14, 9, 7, 10, 0.12), 'rock')
    p.road(smooth([(-30, 16), (-18, 10), (-6, 4), (6, -4), (18, -10), (28, -16)]), 5.4, 'gravel')
    p.road(smooth([(-6, 4), (-2, -8), (-6, -16)]), 4.4, 'gravel')
    p.river(smooth([(-44, -4), (-30, 0), (-16, 6), (-2, 10), (12, 12), (28, 8), (44, 10)]), 4.2, 'lava')
    p.span(4, 11, 0.3, 12.0, 6.2, 'iron')
    p.block_disc(-6, -16, 6.0, 'pit')
    p.plaza(-6, 4, 9, 6, 'gravel')
    p.place(-20, 14, 8.0, names_of(m, 0))
    p.place(20, -14, 8.0, names_of(m, 1))
    p.place(-6, -16, 7.0, names_of(m, 2))
    p.landmarks = [
        {'name': 'Deep Smelter', 'prop': 'mine', 'x': 20.0, 'y': -14.0},
        {'name': 'Slag Span', 'prop': 'bridge', 'x': 4.0, 'y': 11.0},
        {'name': 'RSX Cradle', 'prop': 'gears', 'x': -6.0, 'y': -16.0},
    ]
    p.prop('mine', 20.0, -14.0, 400, True)
    p.prop('bridge', 4.0, 11.0, 150)
    p.prop('gears', -6.0, -16.0, 280)
    p.prop('brazier', -20.0, 6.0, 170)
    p.prop('brazier', 12.0, 2.0, 170, True)
    p.scatter += [
        {'id': 'stalagmite', 'count': 20, 'x': 0, 'y': 0, 'rx': 48, 'ry': 34, 'height': 230, 'spread': 1.5},
        {'id': 'crystal_cluster', 'count': 12, 'x': 0, 'y': 0, 'rx': 30, 'ry': 22, 'height': 140, 'spread': 1.3},
    ]
    return p


def _payon_forest(m, rng):
    """pay_fild - bamboo valley, shrine terrace and a red arch bridge."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open', 62, 48, spline_blob(rng, 0, 0, 60, 46, 16, 0.085, 0.4))
    if v == 0:
        p.entry = (0, 38)
        p.exit = (0, -38)
        p.road(smooth([(-2, 42), (2, 30), (-2, 20), (0, 8), (-4, -4), (0, -16), (-2, -30), (0, -40)]), 6.0)
        p.road(smooth([(-2, 18), (-14, 12), (-26, 14), (-36, 8)]), 4.2, 'trail')
        p.road(smooth([(0, -8), (12, -12), (24, -8), (34, -14)]), 4.2, 'trail')
        p.river(smooth([(-46, 4), (-30, 2), (-16, 4), (-4, 6), (8, 6), (22, 2), (38, -2), (48, -4)]), 5.4)
        p.deck(1.2, 5.6, 1.5, 13.0, 5.6)
        p.plaza(0, 10, 9, 6, 'mossy')
        p.plaza(-6, -16, 8, 5.5, 'mossy')
        for i in range(4):
            p.block(spline_blob(rng, -34 + i * 22, -26 + rng.uniform(-4, 4), rng.uniform(6, 9), rng.uniform(5, 7), 10, 0.18, i), 'wood')
        for i in range(4):
            p.block(spline_blob(rng, -30 + i * 20, 28 + rng.uniform(-3, 3), rng.uniform(6, 8), rng.uniform(4.5, 6), 10, 0.16, i + 4), 'wood')
        p.landmarks = [
            {'name': 'Vermilion Torii', 'prop': 'torii', 'x': 0.0, 'y': -24.0},
            {'name': 'Payon Mountain Shrine', 'prop': 'shrine_stone', 'x': -26.0, 'y': 12.0},
            {'name': 'Red Arch Bridge', 'prop': 'bridge_red_arch', 'x': 1.2, 'y': 5.6},
        ]
        p.prop('torii', 0.0, -24.0, 400)
        p.prop('shrine_stone', -26.0, 12.0, 300)
        p.prop('bridge_red_arch', 1.2, 5.6, 240)
        p.prop('lantern_stone', -6.0, 14.0, 140)
        p.prop('lantern_stone', 6.0, 14.0, 140, True)
        p.place(-18, -12, 8.0, names_of(m, 0))
        p.place(18, -10, 8.0, names_of(m, 1))
        p.place(-14, 26, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'bamboo_grove', 'count': 30, 'x': 0, 'y': 0, 'rx': 50, 'ry': 40, 'height': 330, 'spread': 1.4},
            {'id': 'tree_cherry', 'count': 14, 'x': -10, 'y': 26, 'rx': 30, 'ry': 14, 'height': 300, 'spread': 1.2},
            {'id': 'fern', 'count': 30, 'x': 0, 'y': 0, 'rx': 50, 'ry': 40, 'height': 70, 'spread': 1.6},
        ]
        p.hill(-46, -30, 24, 18, 11)
        p.hill(42, 30, 26, 18, 9)
        return p
    if v == 1:
        p.entry = (-30, 22)
        p.exit = (32, 26)
        p.road(smooth([(-36, 26), (-24, 20), (-12, 22), (0, 18), (12, 22), (24, 20), (36, 24)]), 5.0)
        p.road(smooth([(-12, 22), (-10, 10), (-14, -2), (-10, -14)]), 4.2, 'trail')
        p.road(smooth([(12, 22), (14, 8), (10, -4), (14, -18)]), 4.2, 'trail')
        p.river(smooth([(-48, 8), (-32, 6), (-16, 8), (0, 10), (16, 8), (32, 10), (48, 6)]), 5.2)
        p.deck(-10.2, 8.4, 1.45, 13.0, 5.4)
        p.deck(12.4, 8.8, 1.45, 13.0, 5.4)
        p.plaza(-2, -14, 10, 6.5, 'mossy')
        p.landmarks = [
            {'name': 'Twin Red Bridges', 'prop': 'bridge_red_arch', 'x': -10.2, 'y': 8.4},
            {'name': 'Bamboo Cut Shrine', 'prop': 'torii_gate', 'x': -2.0, 'y': -14.0},
            {'name': 'Thicket Well', 'prop': 'well', 'x': 26.0, 'y': 4.0},
        ]
        p.prop('bridge_red_arch', -10.2, 8.4, 240)
        p.prop('bridge_red_arch', 12.4, 8.8, 240, True)
        p.prop('torii_gate', -2.0, -14.0, 330)
        p.prop('well', 26.0, 4.0, 160)
        p.place(-18, 16, 8.0, names_of(m, 0))
        p.place(18, -12, 8.0, names_of(m, 1))
        p.place(-12, -24, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'bamboo_grove', 'count': 34, 'x': 0, 'y': 0, 'rx': 52, 'ry': 40, 'height': 330, 'spread': 1.5},
            {'id': 'tree_cherry', 'count': 10, 'x': 0, 'y': 26, 'rx': 34, 'ry': 12, 'height': 300, 'spread': 1.2},
        ]
        p.hill(-48, -30, 24, 18, 10)
        p.hill(46, -26, 24, 18, 8)
        return p
    p.entry = (-34, 0)
    p.exit = (34, 0)
    # Mountain ridge: switchbacks climbing a shrine terrace.
    p.road(smooth([(-40, 24), (-28, 16), (-18, 6), (-24, -6), (-14, -16), (0, -20), (12, -12), (10, 0), (18, 10), (30, 16), (40, 22)]), 4.6, 'trail')
    p.plaza(0, -20, 10, 6.5, 'stone')
    p.plaza(30, 14, 8, 5.5, 'stone')
    p.road(smooth([(0, -20), (14, -26), (28, -22)]), 3.8, 'trail')
    for i in range(6):
        p.block(spline_blob(rng, -30 + i * 12, 30 - i * 2 + rng.uniform(-3, 3), rng.uniform(5.5, 8.5), rng.uniform(4, 6), 10, 0.18, i), 'wood')
    for i in range(4):
        p.block(spline_blob(rng, -34 + i * 20, -30 + rng.uniform(-3, 3), rng.uniform(6, 9), rng.uniform(4, 6), 10, 0.16, i + 6), 'cliff')
    p.landmarks = [
        {'name': 'Ridge Shrine', 'prop': 'shrine_stone', 'x': 0.0, 'y': -25.0},
        {'name': 'Eddga\'s Terrace', 'prop': 'torii', 'x': 30.0, 'y': 14.0},
        {'name': 'Switchback Well', 'prop': 'well', 'x': -18.0, 'y': 6.0},
    ]
    p.prop('shrine_stone', 0.0, -25.0, 340)
    p.prop('torii', 30.0, 14.0, 400, True)
    p.prop('well', -18.0, 6.0, 160)
    p.place(-20, 8, 8.0, names_of(m, 0))
    p.place(12, -14, 8.0, names_of(m, 1))
    p.place(14, 18, 8.0, names_of(m, 2))
    p.scatter += [
        {'id': 'pine', 'count': 28, 'x': 0, 'y': 0, 'rx': 52, 'ry': 40, 'height': 320, 'spread': 1.5},
        {'id': 'bamboo_grove', 'count': 18, 'x': 0, 'y': 10, 'rx': 44, 'ry': 26, 'height': 320, 'spread': 1.4},
    ]
    p.hill(-46, -30, 24, 18, 14)
    p.hill(44, 30, 26, 18, 12)
    return p


def _payon_cave(m, rng):
    """pay_dun - stone-lantern halls under Archer Village."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 56, 44)
    if v == 0:
        p.entry = (-24, 18)
        p.exit = (24, -18)
        p.room(smooth([(-30, 10), (-20, 4), (-10, -2), (0, -8), (12, -10), (22, -6), (28, 2), (22, 10), (10, 14), (-2, 12), (-14, 16)], 0.32, 2), 'stone')
        p.road(smooth([(-26, 16), (-14, 12), (-2, 6), (10, 0), (20, -6)]), 5.0, 'cobble')
        p.road(smooth([(-2, 6), (0, -8), (6, -18)]), 4.2, 'cobble')
        p.room(circle_pts(6, -20, 8, 6), 'stone')
        p.room(circle_pts(24, 12, 8, 6), 'stone')
        p.plaza(-2, 6, 8, 6, 'cobble')
        p.place(-26, 16, 8.0, names_of(m, 0))
        p.place(6, -20, 8.0, names_of(m, 1))
        p.place(24, 12, 7.5, names_of(m, 2))
        for i in range(5):
            p.block_disc(-20 + i * 10, -14 + (i % 2) * 6, 3.6, 'cliff')
        p.landmarks = [
            {'name': 'Stone Lantern Hall', 'prop': 'lantern_stone', 'x': -2.0, 'y': 6.0},
            {'name': 'Zombie Crypt', 'prop': 'tombstone', 'x': 6.0, 'y': -20.0},
            {'name': 'Hollow Shrine', 'prop': 'shrine_stone', 'x': 24.0, 'y': 12.0},
        ]
        p.prop('lantern_stone', -2.0, 6.0, 200)
        p.prop('tombstone', 6.0, -20.0, 140)
        p.prop('shrine_stone', 24.0, 12.0, 260)
        p.prop('brazier', -14.0, -6.0, 160)
        p.scatter += [
            {'id': 'standing_stone', 'count': 18, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 240, 'spread': 1.4},
            {'id': 'stalagmite', 'count': 20, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 210, 'spread': 1.5},
        ]
        return p
    if v == 1:
        p.entry = (22, 20)
        p.exit = (-22, -18)
        halls = [(-22, -16, 10, 7), (-4, -20, 8, 6), (16, -14, 9, 7), (-26, 2, 8, 6), (-4, 4, 11, 8), (18, 6, 9, 6), (-14, 20, 10, 7), (10, 20, 8, 6)]
        for x, y, rx, ry in halls:
            p.room(spline_blob(rng, x, y, rx, ry, 12, 0.12), 'stone')
            p.plaza(x, y, rx * 0.75, ry * 0.7, 'cobble')
        for a, b in [(0, 1), (1, 2), (0, 3), (3, 4), (4, 5), (5, 2), (3, 6), (6, 7), (7, 5), (4, 6)]:
            pa, pb = halls[a], halls[b]
            p.road(smooth([(pa[0], pa[1]), ((pa[0] + pb[0]) / 2 + rng.uniform(-4, 4), (pa[1] + pb[1]) / 2 + rng.uniform(-4, 4)), (pb[0], pb[1])], 0.3, 2), 4.0, 'cobble')
        p.place(-22, -16, 8.0, names_of(m, 0))
        p.place(18, 6, 8.0, names_of(m, 1))
        p.place(10, 20, 7.5, names_of(m, 2))
        p.landmarks = [
            {'name': 'Sohee Hall', 'prop': 'shrine_stone', 'x': -4.0, 'y': 4.0},
            {'name': 'Lantern Gallery', 'prop': 'lantern_stone', 'x': 18.0, 'y': -14.0},
            {'name': 'Bell Niche', 'prop': 'clock', 'x': -14.0, 'y': 20.0},
        ]
        p.prop('shrine_stone', -4.0, 4.0, 280)
        p.prop('lantern_stone', 18.0, -14.0, 200)
        p.prop('clock', -14.0, 20.0, 240)
        p.prop('brazier', 6.0, -8.0, 160)
        p.scatter += [
            {'id': 'standing_stone', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 240, 'spread': 1.4},
            {'id': 'stalagmite', 'count': 18, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 210, 'spread': 1.5},
        ]
        return p
    p.entry = (-26, -18)
    p.exit = (26, 18)
    # Sanctum: a bell pavilion in a flooded grotto.
    p.room(spline_blob(rng, 0, 0, 22, 16, 14, 0.1), 'stone')
    p.road(smooth([(-30, -22), (-18, -14), (-8, -6), (0, 0), (10, 8), (18, 14), (28, 20)]), 4.8, 'cobble')
    p.pond(-8, 8, 8, 6, 'pool')
    p.pond(14, -8, 7, 5, 'pool')
    p.plaza(0, 0, 12, 8, 'cobble')
    p.block_disc(-8, 8, 7.4, 'water')
    p.block_disc(14, -8, 6.4, 'water')
    p.place(-16, -12, 8.0, names_of(m, 0))
    p.place(18, 10, 8.0, names_of(m, 1))
    p.place(0, 0, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Nine Tails Bell', 'prop': 'clock', 'x': 0.0, 'y': -2.0},
        {'name': 'White Lady Shrine', 'prop': 'shrine_stone', 'x': 18.0, 'y': 12.0},
        {'name': 'Mirror Pool', 'prop': 'lantern_stone', 'x': -16.0, 'y': 10.0},
    ]
    p.prop('clock', 0.0, -2.0, 300)
    p.prop('shrine_stone', 18.0, 12.0, 290)
    p.prop('lantern_stone', -16.0, 10.0, 210)
    p.prop('brazier', -6.0, -14.0, 160)
    p.scatter += [
        {'id': 'crystal_cluster', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 150, 'spread': 1.4},
        {'id': 'standing_stone', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 240, 'spread': 1.4},
    ]
    return p


def _sunken_ship(m, rng):
    """treasure01/02 + alb2trea - flooded hold, deck and quay."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved' if v else 'open', 58, 44)
    if v == 0:
        p.mode = 'open'
        p.silhouette = spline_blob(rng, 0, 0, 56, 42, 15, 0.09, 2.4)
        p.entry = (-28, -20)
        p.exit = (28, -16)
        p.river(smooth([(-50, 8), (-34, 4), (-18, 8), (-2, 6), (14, 10), (30, 6), (50, 10)]), 8.0, 'sea')
        p.road(smooth([(-32, -22), (-20, -16), (-8, -18), (4, -14), (16, -18), (28, -14), (38, -18)]), 4.8, 'plank')
        p.road(smooth([(-8, -18), (-6, -6), (-8, 4)]), 4.2, 'plank')
        p.deck(-8, 6, 1.55, 16.0, 6.4)
        p.road(smooth([(-8, 10), (-2, 18), (8, 22), (20, 20)]), 4.2, 'plank')
        p.plaza(0, -16, 9, 6, 'plank')
        p.plaza(12, 20, 8, 5.5, 'sand')
        p.landmarks = [
            {'name': 'Galleon Stern', 'prop': 'ship', 'x': -30.0, 'y': 4.0},
            {'name': 'Quay Crane', 'prop': 'gears', 'x': 22.0, 'y': 20.0},
            {'name': 'Hull Ribs', 'prop': 'arch', 'x': 30.0, 'y': -18.0},
        ]
        p.prop('ship', -30.0, 4.0, 420)
        p.prop('ship', 34.0, 6.0, 380, True)
        p.prop('gears', 22.0, 20.0, 260)
        p.prop('arch', 30.0, -18.0, 320)
        p.prop('pier_post', -6.0, 12.0, 140)
        p.prop('pier_post', 2.0, 12.0, 140, True)
        p.place(-22, -14, 8.0, names_of(m, 0))
        p.place(18, 18, 8.0, names_of(m, 1))
        p.place(-8, 4, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'pier_post', 'count': 20, 'x': 0, 'y': 6, 'rx': 46, 'ry': 14, 'height': 150, 'spread': 1.4},
            {'id': 'crate', 'count': 20, 'x': 0, 'y': -16, 'rx': 40, 'ry': 14, 'height': 110, 'spread': 1.3},
            {'id': 'rock_cliff_crag', 'count': 12, 'x': 0, 'y': 28, 'rx': 44, 'ry': 10, 'height': 220, 'spread': 1.2},
        ]
        p.hill(-48, -30, 22, 16, 6)
        p.hill(46, -34, 24, 16, 5)
        return p
    p.mode = 'carved'
    if v == 1:
        p.bx, p.by = 56, 42
        p.entry = (24, 18)
        p.exit = (-24, -16)
        # Cargo hold: ribs of a hull, flooded bays, a central mast well.
        p.room(smooth([(-30, -12), (-16, -18), (0, -16), (16, -18), (28, -12), (30, 2), (22, 14), (6, 18), (-10, 16), (-24, 10), (-30, 0)], 0.3, 2), 'plank')
        p.road(smooth([(-30, -10), (-16, -8), (0, -6), (16, -8), (30, -10)]), 4.4, 'plank')
        p.road(smooth([(0, -6), (2, 4), (0, 14)]), 4.4, 'plank')
        p.pond(-18, 6, 7, 5, 'flood')
        p.pond(18, 8, 6, 4.5, 'flood')
        p.block_disc(-18, 6, 6.4, 'water')
        p.block_disc(18, 8, 5.6, 'water')
        p.road(smooth([(-6, 12), (-18, 6), (-30, 2)]), 3.8, 'plank')
        p.road(smooth([(8, 12), (18, 8), (28, 2)]), 3.8, 'plank')
        p.plaza(0, -6, 9, 6, 'plank')
        p.place(-20, -12, 8.0, names_of(m, 0))
        p.place(18, -12, 8.0, names_of(m, 1))
        p.place(0, 12, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Mast Well', 'prop': 'gears', 'x': 0.0, 'y': -6.0},
            {'name': 'Flooded Cargo Bay', 'prop': 'crate', 'x': 18.0, 'y': 8.0},
            {'name': 'Captain\'s Cabin', 'prop': 'arch', 'x': -20.0, 'y': -12.0},
        ]
        p.prop('gears', 0.0, -6.0, 270)
        p.prop('crate', 18.0, 8.0, 140)
        p.prop('arch', -20.0, -12.0, 320, True)
        p.prop('pier_post', -8.0, 6.0, 140)
        p.prop('pier_post', 8.0, 6.0, 140, True)
        p.scatter += [
            {'id': 'crate', 'count': 22, 'x': 0, 'y': 0, 'rx': 34, 'ry': 22, 'height': 110, 'spread': 1.4},
            {'id': 'pier_post', 'count': 16, 'x': 0, 'y': 0, 'rx': 34, 'ry': 22, 'height': 150, 'spread': 1.4},
        ]
        return p
    p.bx, p.by = 58, 44
    p.entry = (-26, 20)
    p.exit = (26, -20)
    # Captain's quarters: a great stern hall plus flooded side galleries.
    p.room(smooth([(-34, 8), (-26, -6), (-12, -12), (4, -10), (18, -16), (30, -8), (32, 6), (24, 18), (8, 22), (-8, 18), (-24, 16)], 0.34, 2), 'plank')
    p.road(smooth([(-28, 18), (-16, 12), (-4, 6), (8, 0), (18, -8), (28, -16)]), 5.0, 'plank')
    p.pond(-14, 12, 6, 4.5, 'flood')
    p.block_disc(-14, 12, 5.6, 'water')
    p.pond(18, 8, 5, 4, 'flood')
    p.block_disc(18, 8, 4.6, 'water')
    p.plaza(4, 0, 10, 6.5, 'plank')
    p.place(-24, 12, 8.0, names_of(m, 0))
    p.place(18, -10, 8.0, names_of(m, 1))
    p.place(4, 0, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Drake\'s Chair', 'prop': 'altar', 'x': 4.0, 'y': -2.0},
        {'name': 'Stern Windows', 'prop': 'arch', 'x': 24.0, 'y': -16.0},
        {'name': 'Treasure Barge', 'prop': 'ship', 'x': -26.0, 'y': 12.0},
    ]
    p.prop('altar', 4.0, -2.0, 260)
    p.prop('arch', 24.0, -16.0, 330, True)
    p.prop('ship', -26.0, 12.0, 380)
    p.prop('crate', 0.0, 10.0, 140)
    p.prop('brazier', -10.0, -6.0, 170)
    p.scatter += [
        {'id': 'crate', 'count': 20, 'x': 0, 'y': 0, 'rx': 40, 'ry': 26, 'height': 110, 'spread': 1.5},
        {'id': 'pier_post', 'count': 14, 'x': 0, 'y': 0, 'rx': 40, 'ry': 26, 'height': 150, 'spread': 1.5},
    ]
    return p


def _turtle(m, rng):
    """tur_dun - shell causeways and a palace bridge."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open' if v == 0 else 'carved', 60, 46, spline_blob(rng, 0, 0, 58, 44, 15, 0.085, 3.0))
    if v == 0:
        p.entry = (-30, -20)
        p.exit = (32, 20)
        p.river(smooth([(-52, 4), (-36, 2), (-20, 6), (-4, 4), (12, 8), (28, 4), (46, 8), (54, 6)]), 7.2, 'sea')
        p.road(smooth([(-34, -24), (-22, -18), (-10, -20), (2, -16), (14, -18), (26, -14), (36, -18)]), 5.0, 'sand')
        p.road(smooth([(2, -16), (4, -6), (2, 4)]), 4.4, 'sand')
        p.span(2, 6, 1.56, 15.0, 7.0)
        p.road(smooth([(2, 10), (10, 18), (22, 22), (32, 18)]), 4.4, 'sand')
        p.plaza(0, -16, 9, 6, 'sand')
        p.plaza(18, 20, 8, 5.5, 'stone')
        p.landmarks = [
            {'name': 'Shell Causeway', 'prop': 'bridge', 'x': 2.0, 'y': 6.0},
            {'name': 'Turtle Monolith', 'prop': 'turtle', 'x': -24.0, 'y': -16.0},
            {'name': 'Palace Steps', 'prop': 'pavilion', 'x': 24.0, 'y': 20.0},
        ]
        p.prop('bridge', 2.0, 6.0, 180)
        p.prop('turtle', -24.0, -16.0, 300)
        p.prop('pavilion', 24.0, 20.0, 360, True)
        p.place(-22, -14, 8.0, names_of(m, 0))
        p.place(16, 18, 8.0, names_of(m, 1))
        p.place(0, -6, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'palm_giant', 'count': 22, 'x': 0, 'y': -20, 'rx': 48, 'ry': 16, 'height': 320, 'spread': 1.3},
            {'id': 'coral', 'count': 18, 'x': 0, 'y': 8, 'rx': 48, 'ry': 14, 'height': 160, 'spread': 1.3},
            {'id': 'rock_cliff_crag', 'count': 14, 'x': 0, 'y': 30, 'rx': 44, 'ry': 10, 'height': 230, 'spread': 1.2},
        ]
        p.hill(-46, 30, 24, 16, 7)
        p.hill(44, -32, 24, 16, 8)
        return p
    if v == 1:
        p.entry = (0, 34)
        p.exit = (0, -34)
        # Interior shell causeways: three rings of bone arch, offset, never concentric.
        for i in range(3):
            rx, ry = 30 - i * 7, 22 - i * 5
            a0 = 0.3 + i * 1.2
            p.road(smooth(arc_pts(2 * i - 2, i * 3 - 4, rx, ry, a0, a0 + 4.4, 22)), 4.2, 'stone')
        p.road(smooth([(0, 36), (-2, 22), (2, 8), (-2, -8), (0, -24), (0, -36)]), 4.8, 'stone')
        p.plaza(0, 0, 10, 7, 'stone')
        p.room(spline_blob(rng, 0, 0, 22, 16, 14, 0.1), 'stone')
        p.place(-18, 14, 8.0, names_of(m, 0))
        p.place(20, -6, 8.0, names_of(m, 1))
        p.place(-2, -22, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Shell Nave', 'prop': 'turtle', 'x': 0.0, 'y': -2.0},
            {'name': 'Bone Causeway', 'prop': 'arch', 'x': 22.0, 'y': 10.0},
            {'name': 'Moss Throne', 'prop': 'standing_stone', 'x': -20.0, 'y': -14.0},
        ]
        p.prop('turtle', 0.0, -2.0, 320)
        p.prop('arch', 22.0, 10.0, 340, True)
        p.prop('standing_stone', -20.0, -14.0, 260)
        p.prop('brazier', 8.0, 8.0, 160)
        p.scatter += [
            {'id': 'stalagmite', 'count': 18, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 220, 'spread': 1.5},
            {'id': 'crystal_cluster', 'count': 14, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 150, 'spread': 1.4},
        ]
        return p
    p.entry = (-28, 18)
    p.exit = (28, -18)
    # Palace: long eastern bridge over the moat into a temple courtyard.
    p.room(smooth([(-30, 10), (-18, 2), (-6, -4), (6, -6), (18, -10), (28, -6), (30, 6), (22, 16), (8, 20), (-6, 18), (-20, 14)], 0.32, 2), 'stone')
    p.river(smooth([(-44, -20), (-30, -14), (-16, -12), (-2, -14), (12, -12), (28, -14), (44, -10)]), 5.6, 'moat')
    p.span(-6, -12.6, 0.16, 14.0, 7.0)
    p.road(smooth([(-30, 16), (-18, 10), (-6, 4), (6, -2), (18, -8), (26, -14)]), 5.2, 'stone')
    p.plaza(2, 2, 12, 8, 'stone')
    p.plaza(22, -8, 8, 6, 'stone')
    p.place(-20, 12, 8.0, names_of(m, 0))
    p.place(20, -8, 8.0, names_of(m, 1))
    p.place(2, 2, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Turtle Palace Gate', 'prop': 'torii', 'x': 2.0, 'y': -2.0},
        {'name': 'Eastern Bridge', 'prop': 'bridge', 'x': -6.0, 'y': -12.6},
        {'name': 'Palace Keep', 'prop': 'pavilion', 'x': 22.0, 'y': -8.0},
    ]
    p.prop('torii', 2.0, -2.0, 420)
    p.prop('bridge', -6.0, -12.6, 180)
    p.prop('pavilion', 22.0, -8.0, 380, True)
    p.prop('lantern_stone', -6.0, 6.0, 160)
    p.prop('lantern_stone', 10.0, 6.0, 160, True)
    p.scatter += [
        {'id': 'standing_stone', 'count': 18, 'x': 0, 'y': 0, 'rx': 46, 'ry': 32, 'height': 250, 'spread': 1.4},
        {'id': 'palm_giant', 'count': 12, 'x': 0, 'y': 14, 'rx': 40, 'ry': 12, 'height': 310, 'spread': 1.2},
    ]
    return p


def _sograt(m, rng):
    """moc_fild - open dunes with caravan roads and a dry riverbed."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open', 66, 50, spline_blob(rng, 0, 0, 64, 48, 15, 0.1, 1.0))
    if v == 0:
        p.entry = (-32, 28)
        p.exit = (32, -28)
        p.road(smooth([(-40, 32), (-26, 24), (-12, 18), (0, 10), (14, 4), (26, -6), (38, -18)]), 6.2, 'sand')
        p.road(smooth([(-40, -12), (-24, -8), (-8, -6), (8, -4), (24, -8), (38, -6)]), 5.0, 'sand')
        p.road(smooth([(0, 10), (2, -12), (0, -26), (2, -38)]), 4.4, 'sand')
        p.river(smooth([(-50, 0), (-34, 2), (-18, -2), (-2, 0), (14, -4), (30, 0), (46, -2)]), 4.0, 'wadi')
        p.deck(-4, -1, 1.55, 12.0, 5.0)
        p.plaza(-12, 18, 9, 6, 'sand')
        p.plaza(20, -8, 8, 5.5, 'sand')
        p.landmarks = [
            {'name': 'Caravan Well', 'prop': 'well', 'x': -12.0, 'y': 18.0},
            {'name': 'Ruin Obelisk', 'prop': 'obelisk', 'x': 30.0, 'y': -18.0},
            {'name': 'Dry Wadi', 'prop': 'desert_bone', 'x': -4.0, 'y': -1.0},
        ]
        p.prop('well', -12.0, 18.0, 180)
        p.prop('obelisk', 30.0, -18.0, 360)
        p.prop('desert_bone', -4.0, -1.0, 110)
        p.prop('sign', 4.0, 10.0, 130)
        p.prop('ruin_pillar', 24.0, -6.0, 260, True)
        p.place(-16, 20, 8.0, names_of(m, 0))
        p.place(20, -10, 8.0, names_of(m, 1))
        p.place(0, -24, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'palm_giant', 'count': 16, 'x': -6, 'y': 16, 'rx': 28, 'ry': 16, 'height': 330, 'spread': 1.2},
            {'id': 'cactus_small', 'count': 26, 'x': 0, 'y': 0, 'rx': 52, 'ry': 38, 'height': 120, 'spread': 1.5},
            {'id': 'ruin_pillar', 'count': 16, 'x': 26, 'y': -14, 'rx': 28, 'ry': 20, 'height': 250, 'spread': 1.3},
            {'id': 'rock_cliff_crag', 'count': 18, 'x': 0, 'y': 0, 'rx': 54, 'ry': 40, 'height': 230, 'spread': 1.6},
        ]
        p.hill(-46, -30, 26, 18, 8)
        p.hill(44, 32, 26, 18, 7)
        return p
    if v == 1:
        p.entry = (0, 36)
        p.exit = (0, -36)
        # Mesa: switchback road up to a flat top, cliff walls of the table.
        p.road(smooth([(0, 40), (0, 28), (-8, 20), (-8, 8), (2, 2), (12, -6), (12, -18), (2, -26), (0, -38)]), 4.8, 'sand')
        p.plaza(-8, 12, 8, 5.5, 'sand')
        p.plaza(4, -22, 9, 6, 'stone')
        for i in range(6):
            p.block(spline_blob(rng, -30 + (i % 3) * 22, -18 + (i // 3) * 34, rng.uniform(7, 10), rng.uniform(5, 8), 10, 0.2, i), 'cliff')
        p.landmarks = [
            {'name': 'Mesa Ladder', 'prop': 'ruin_pillar', 'x': -8.0, 'y': 12.0},
            {'name': 'Sun Altar', 'prop': 'obelisk', 'x': 4.0, 'y': -22.0},
            {'name': 'Dune Camp', 'prop': 'tank', 'x': 26.0, 'y': 26.0},
        ]
        p.prop('ruin_pillar', -8.0, 12.0, 280)
        p.prop('obelisk', 4.0, -22.0, 380, True)
        p.prop('tank', 26.0, 26.0, 220)
        p.place(-10, 14, 8.0, names_of(m, 0))
        p.place(6, -20, 8.0, names_of(m, 1))
        p.place(-24, -4, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'cactus_small', 'count': 30, 'x': 0, 'y': 0, 'rx': 52, 'ry': 40, 'height': 120, 'spread': 1.6},
            {'id': 'palm_giant', 'count': 14, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 330, 'spread': 1.4},
            {'id': 'ruin_column_fallen', 'count': 18, 'x': 0, 'y': 0, 'rx': 48, 'ry': 36, 'height': 130, 'spread': 1.5},
        ]
        p.hill(40, 30, 24, 16, 10)
        p.hill(-42, -34, 24, 16, 9)
        return p
    p.entry = (-34, -18)
    p.exit = (34, 16)
    # Oasis: palms around a spring, caravan ring that is not a circle.
    p.river(smooth([(-14, 40), (-10, 26), (-14, 12), (-10, 0), (-12, -12)], 5.0), 4.0, 'spring')
    p.pond(-10, 12, 9, 6.5, 'oasis')
    p.block_disc(-10, 12, 8.6, 'water')
    p.road(smooth([(-40, -22), (-26, -14), (-14, -4), (-2, 2), (12, 8), (26, 14), (40, 22)]), 5.6, 'sand')
    p.road(smooth([(-14, -4), (-10, 12), (-14, 28)]), 4.2, 'sand')
    p.road(smooth([(-10, 12), (4, 16), (18, 24)]), 4.2, 'sand')
    p.plaza(-10, 24, 8, 5.5, 'sand')
    p.plaza(20, 10, 8, 5.5, 'sand')
    p.landmarks = [
        {'name': 'Oasis Spring', 'prop': 'palm_giant', 'x': -10.0, 'y': 12.0},
        {'name': 'Caravan Ring', 'prop': 'sign', 'x': -10.0, 'y': 24.0},
        {'name': 'Sunken Cart', 'prop': 'cart', 'x': 20.0, 'y': 10.0},
    ]
    p.prop('palm_giant', -16.0, 12.0, 360)
    p.prop('sign', -10.0, 24.0, 130)
    p.prop('cart', 20.0, 10.0, 160)
    p.place(-14, 26, 8.0, names_of(m, 0))
    p.place(20, 8, 8.0, names_of(m, 1))
    p.place(-16, -6, 8.0, names_of(m, 2))
    p.scatter += [
        {'id': 'palm_tall', 'count': 24, 'x': -10, 'y': 14, 'rx': 26, 'ry': 22, 'height': 320, 'spread': 1.2},
        {'id': 'cactus_flower', 'count': 20, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 100, 'spread': 1.6},
        {'id': 'desert_bone', 'count': 16, 'x': 0, 'y': 0, 'rx': 46, 'ry': 32, 'height': 115, 'spread': 1.5},
    ]
    p.hill(-46, 30, 24, 16, 6)
    p.hill(46, -30, 24, 16, 8)
    return p


def _sograt_rift(m, rng):
    """moc_fild16/17/18 - badlands, dunes and Phreeoni's sandpit."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open', 60, 46, spline_blob(rng, 0, 0, 58, 44, 15, 0.1, 2.2))
    if v == 0:
        p.entry = (-28, 20)
        p.exit = (28, -18)
        p.road(smooth([(-34, 24), (-22, 16), (-10, 10), (2, 4), (14, -4), (26, -12), (34, -18)]), 5.4, 'sand')
        p.river(smooth([(-14, 40), (-18, 24), (-12, 10), (-16, -4), (-10, -18), (-14, -34)]), 3.6, 'rift')
        p.span(-12, 10, 0.1, 12.0, 6.0)
        p.plaza(0, 4, 9, 6, 'sand')
        for i in range(6):
            p.block(spline_blob(rng, -38 + i * 15, 26 - i * 9, rng.uniform(5, 8), rng.uniform(3.5, 6), 10, 0.2, i), 'cliff')
        p.landmarks = [
            {'name': 'Badlands Shelf', 'prop': 'rock_cliff_crag', 'x': -24.0, 'y': -14.0},
            {'name': 'Rift Crossing', 'prop': 'bridge', 'x': -12.0, 'y': 10.0},
            {'name': 'Bleached Bones', 'prop': 'desert_bone', 'x': 14.0, 'y': 18.0},
        ]
        p.prop('bridge', -12.0, 10.0, 160)
        p.prop('desert_bone', 14.0, 18.0, 120)
        p.prop('tombstone', -20.0, 2.0, 130)
        p.place(-20, 16, 8.0, names_of(m, 0))
        p.place(18, -10, 8.0, names_of(m, 1))
        p.place(-12, 10, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'cactus_small', 'count': 22, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 120, 'spread': 1.6},
            {'id': 'rock_cliff_crag', 'count': 22, 'x': 0, 'y': 0, 'rx': 52, 'ry': 38, 'height': 240, 'spread': 1.6},
            {'id': 'tombstone', 'count': 14, 'x': 0, 'y': 18, 'rx': 36, 'ry': 14, 'height': 120, 'spread': 1.3},
        ]
        p.hill(-46, -30, 24, 16, 12)
        p.hill(44, 30, 24, 16, 9)
        return p
    if v == 1:
        p.entry = (-30, 22)
        p.exit = (30, 22)
        # Dunes: long soft ridges, a buried caravan road.
        p.road(smooth([(-38, 26), (-24, 22), (-10, 24), (4, 20), (18, 22), (32, 18)]), 5.0, 'sand',)
        p.road(smooth([(-6, 22), (-8, 8), (-4, -6), (-8, -20)]), 4.2, 'sand')
        p.pond(18, -8, 8, 5, 'drylake')
        p.block_disc(18, -8, 7.6, 'water')
        p.plaza(2, 0, 10, 7, 'sand')
        for i in range(4):
            p.hill(-30 + i * 20, 34, 22, 10, 10)
        p.landmarks = [
            {'name': 'Buried Caravan', 'prop': 'cart', 'x': 2.0, 'y': 0.0},
            {'name': 'Dry Lake', 'prop': 'desert_bone', 'x': 18.0, 'y': -8.0},
            {'name': 'Dune Watch', 'prop': 'ruin_pillar', 'x': -22.0, 'y': -8.0},
        ]
        p.prop('cart', 2.0, 0.0, 170)
        p.prop('desert_bone', 18.0, -8.0, 120)
        p.prop('ruin_pillar', -22.0, -8.0, 270, True)
        p.place(-4, 20, 8.0, names_of(m, 0))
        p.place(16, -6, 8.0, names_of(m, 1))
        p.place(-22, -10, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'cactus_flower', 'count': 20, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 100, 'spread': 1.6},
            {'id': 'palm_double', 'count': 16, 'x': 16, 'y': -8, 'rx': 22, 'ry': 16, 'height': 320, 'spread': 1.2},
            {'id': 'desert_bone', 'count': 18, 'x': 0, 'y': 0, 'rx': 48, 'ry': 34, 'height': 110, 'spread': 1.5},
        ]
        p.hill(-44, -32, 26, 16, 12)
        p.hill(40, 32, 26, 16, 12)
        return p
    p.entry = (0, 30)
    p.exit = (0, -30)
    # Phreeoni's sandpit: an eroded crater with a ring of ruined pillars.
    p.road(smooth([(0, 34), (0, 22), (-6, 12), (-4, 0), (2, -10), (0, -26)]), 5.4, 'sand')
    p.block_disc(0, 2, 13.0, 'pit')
    p.pond(0, 2, 11, 8, 'sandpit')
    p.plaza(-4, 20, 9, 6, 'sand')
    p.plaza(2, -22, 8, 5.5, 'sand')
    for i in range(7):
        a = i / 7 * math.tau + 0.3
        p.prop('ruin_pillar', math.cos(a) * 16, 2 + math.sin(a) * 12, 250 + (i % 3) * 20, i % 2 == 0)
    p.landmarks = [
        {'name': 'Phreeoni Sandpit', 'prop': 'obelisk', 'x': 0.0, 'y': 2.0},
        {'name': 'Crater Rim', 'prop': 'ruin_pillar', 'x': -16.0, 'y': 2.0},
        {'name': 'Tongue Rock', 'prop': 'desert_bone', 'x': 2.0, 'y': -22.0},
    ]
    p.prop('obelisk', 0.0, 2.0, 380)
    p.prop('desert_bone', 2.0, -22.0, 130)
    p.place(-4, 20, 8.0, names_of(m, 0))
    p.place(2, -22, 8.0, names_of(m, 1))
    p.place(0, 2, 12.0, names_of(m, 2), 2.0)
    p.scatter += [
        {'id': 'cactus_small', 'count': 20, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 120, 'spread': 1.5},
        {'id': 'rock_cliff_crag', 'count': 20, 'x': 0, 'y': 0, 'rx': 52, 'ry': 38, 'height': 240, 'spread': 1.6},
    ]
    p.hill(40, 28, 24, 16, 10)
    p.hill(-42, -30, 24, 16, 11)
    return p


def _ant_hell(m, rng):
    """anthell - tunnels, not grids: a burrow that branches and dead-ends."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 56, 44)
    if v == 0:
        p.entry = (-24, 18)
        p.exit = (24, -18)
        p.room(spline_blob(rng, -20, 14, 11, 8, 12, 0.12), 'sand')
        p.room(spline_blob(rng, 18, 10, 10, 7, 12, 0.12), 'sand')
        p.room(spline_blob(rng, 0, -14, 12, 9, 12, 0.12), 'sand')
        p.room(spline_blob(rng, -22, -18, 8, 6, 10, 0.14), 'sand')
        p.road(smooth([(-24, 18), (-18, 8), (-10, 0), (2, -4), (12, 4), (18, 10)]), 4.6, 'sand')
        p.road(smooth([(-10, 0), (-2, -8), (0, -14)]), 4.6, 'sand')
        p.road(smooth([(-18, 8), (-22, 0), (-22, -14)]), 3.8, 'sand')
        p.road(smooth([(2, -4), (14, -10), (20, -16)]), 3.8, 'sand')
        p.plaza(0, -4, 8, 6, 'sand')
        p.place(-22, 16, 8.0, names_of(m, 0))
        p.place(18, 10, 8.0, names_of(m, 1))
        p.place(0, -14, 9.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Ant Hill Gate', 'prop': 'mound', 'x': -22.0, 'y': -18.0},
            {'name': 'Honeycomb Vault', 'prop': 'pods', 'x': 18.0, 'y': 10.0},
            {'name': 'Queen\'s Chamber', 'prop': 'mound', 'x': 0.0, 'y': -14.0},
        ]
        p.prop('mound', -22.0, -18.0, 300)
        p.prop('pods', 18.0, 10.0, 220)
        p.prop('mound', 0.0, -14.0, 330, True)
        p.prop('tank', -6.0, 12.0, 180)
        p.scatter += [
            {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.5},
            {'id': 'pods', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 200, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (22, 20)
        p.exit = (-24, -18)
        # 2F: a dry river of sand through the hive; passages hug it.
        p.river(smooth([(-40, 12), (-24, 6), (-8, 4), (8, 8), (24, 2), (40, 6)]), 5.0, 'channel')
        p.room(spline_blob(rng, -18, 18, 12, 8, 12, 0.1), 'sand')
        p.room(spline_blob(rng, 16, 16, 10, 8, 12, 0.1), 'sand')
        p.room(spline_blob(rng, -10, -16, 12, 9, 12, 0.1), 'sand')
        p.road(smooth([(24, 20), (12, 16), (0, 20), (-12, 18), (-18, 18)]), 4.4, 'sand')
        p.road(smooth([(-18, 18), (-16, 8), (-12, 0), (-8, -8), (-10, -16)]), 4.4, 'sand')
        p.road(smooth([(0, 20), (4, 10), (8, 0), (14, -8), (18, -16)]), 4.4, 'sand')
        p.road(smooth([(18, -16), (4, -14), (-10, -16)]), 3.8, 'sand')
        p.plaza(4, 4, 8, 6, 'sand')
        p.place(-18, 16, 8.0, names_of(m, 0))
        p.place(16, 14, 8.0, names_of(m, 1))
        p.place(-10, -16, 9.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Sand River', 'prop': 'pods', 'x': 4.0, 'y': 4.0},
            {'name': 'Hive Shelf', 'prop': 'mound', 'x': 16.0, 'y': 16.0},
            {'name': 'Nest Cavern', 'prop': 'tank', 'x': -10.0, 'y': -16.0},
        ]
        p.prop('pods', 4.0, 4.0, 240)
        p.prop('mound', 16.0, 16.0, 280, True)
        p.prop('tank', -10.0, -16.0, 200)
        p.scatter += [
            {'id': 'pods', 'count': 20, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 200, 'spread': 1.5},
            {'id': 'stalagmite', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 26)
    p.exit = (0, -28)
    # Hive: a vertical shaft of chambers around a central queen hall.
    p.room(spline_blob(rng, 0, 0, 18, 13, 14, 0.1), 'sand')
    p.road(smooth([(0, 32), (2, 22), (-2, 12), (0, 2), (4, -10), (0, -22), (0, -30)]), 5.0, 'sand')
    for i in range(4):
        a = i / 4 * math.tau + 0.5
        p.room(spline_blob(rng, math.cos(a) * 20, math.sin(a) * 14, 7, 5.5, 10, 0.14), 'sand')
        p.road(smooth([(0, 0), (math.cos(a) * 12, math.sin(a) * 9), (math.cos(a) * 18, math.sin(a) * 13)]), 3.6, 'sand')
    p.plaza(0, 0, 12, 9, 'sand')
    p.place(-20, 0, 8.0, names_of(m, 0))
    p.place(20, 0, 8.0, names_of(m, 1))
    p.place(0, 0, 11.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Queen\'s Throne', 'prop': 'mound', 'x': 0.0, 'y': -2.0},
        {'name': 'Honeycomb Gate', 'prop': 'pods', 'x': 22.0, 'y': 8.0},
        {'name': 'Burrow Mouth', 'prop': 'tank', 'x': -18.0, 'y': -10.0},
    ]
    p.prop('mound', 0.0, -2.0, 340)
    p.prop('pods', 22.0, 8.0, 240, True)
    p.prop('tank', -18.0, -10.0, 200)
    p.scatter += [
        {'id': 'pods', 'count': 22, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 200, 'spread': 1.5},
        {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.4},
    ]
    return p


def _pyramid(m, rng):
    """moc_pryd - processional axis, burial galleries, crypt."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 58, 46)
    if v == 0:
        p.entry = (0, 26)
        p.exit = (0, -24)
        p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (2, -10), (0, -20), (0, -28)]), 6.4, 'stone')
        for side in (-1, 1):
            for k in range(3):
                p.room(spline_blob(rng, side * (12 + k * 6), 18 - k * 14, 6.5, 5, 10, 0.12, k + side), 'stone')
                p.road(smooth([(0, 20 - k * 12), (side * 6, 20 - k * 12), (side * (12 + k * 6), 18 - k * 14)]), 3.6, 'stone')
        p.plaza(0, 10, 10, 7, 'stone')
        p.plaza(0, -10, 9, 6, 'stone')
        p.place(-14, 12, 8.0, names_of(m, 0))
        p.place(16, -4, 8.0, names_of(m, 1))
        p.place(0, -20, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Processional Way', 'prop': 'obelisk', 'x': 0.0, 'y': 10.0},
            {'name': 'Burial Gallery', 'prop': 'tombstone', 'x': -14.0, 'y': 12.0},
            {'name': 'Pharaoh\'s Seal', 'prop': 'pyramid', 'x': 0.0, 'y': -20.0},
        ]
        p.prop('obelisk', 0.0, 10.0, 380)
        p.prop('tombstone', -14.0, 12.0, 140)
        p.prop('pyramid', 0.0, -20.0, 360, True)
        p.scatter += [
            {'id': 'standing_stone', 'count': 16, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 240, 'spread': 1.4},
            {'id': 'tombstone', 'count': 22, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 120, 'spread': 1.5},
        ]
        return p
    if v == 1:
        p.entry = (-24, 20)
        p.exit = (24, -18)
        # 3F burial maze: broken galleries, no shared hub.
        p.road(smooth([(-30, 24), (-20, 18), (-12, 10), (-14, 0), (-6, -8), (2, -14), (10, -10), (14, 0), (20, 6), (26, 2), (28, -8)]), 4.4, 'stone')
        p.road(smooth([(-12, 10), (-2, 14), (8, 18), (16, 24)]), 3.8, 'stone')
        p.road(smooth([(-6, -8), (-10, -18), (-18, -24)]), 3.8, 'stone')
        p.plaza(-2, 4, 8, 6, 'stone')
        p.plaza(22, 4, 7, 5, 'stone')
        p.place(-18, 16, 8.0, names_of(m, 0))
        p.place(18, 4, 8.0, names_of(m, 1))
        p.place(0, -14, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Broken Gallery', 'prop': 'ruin_pillar', 'x': -2.0, 'y': 4.0},
            {'name': 'Canopic Niche', 'prop': 'tombstone', 'x': 20.0, 'y': 10.0},
            {'name': 'Sealed Door', 'prop': 'obelisk', 'x': 0.0, 'y': -14.0},
        ]
        p.prop('ruin_pillar', -2.0, 4.0, 300)
        p.prop('tombstone', 20.0, 10.0, 150, True)
        p.prop('obelisk', 0.0, -14.0, 360)
        p.prop('brazier', -12.0, -2.0, 170)
        p.scatter += [
            {'id': 'tombstone', 'count': 24, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 120, 'spread': 1.5},
            {'id': 'standing_stone', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 240, 'spread': 1.4},
        ]
        return p
    p.entry = (-26, -18)
    p.exit = (26, 20)
    # Crypt: concentric burial rings carved as broken arcs around the sarcophagus.
    p.room(spline_blob(rng, 0, 0, 20, 15, 14, 0.1), 'stone')
    for i in range(3):
        a0 = 0.4 + i * 1.5
        p.road(smooth(arc_pts(0, 0, 20 - i * 5, 15 - i * 4, a0, a0 + 3.8, 20)), 3.8, 'stone')
    p.road(smooth([(-32, -22), (-20, -14), (-10, -6), (0, 0), (10, 8), (20, 14), (30, 20)]), 4.6, 'stone')
    p.plaza(0, 0, 11, 8, 'stone')
    p.road(smooth([(0, 0), (6, -12), (2, -22)]), 3.8, 'stone')
    p.place(-16, -10, 8.0, names_of(m, 0))
    p.place(16, 12, 8.0, names_of(m, 1))
    p.place(0, 0, 11.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Sarcophagus', 'prop': 'altar', 'x': 0.0, 'y': 0.0},
        {'name': 'Anubis Gate', 'prop': 'gothic', 'x': 18.0, 'y': 14.0},
        {'name': 'Crypt Well', 'prop': 'tombstone', 'x': 2.0, 'y': -22.0},
    ]
    p.prop('altar', 0.0, 0.0, 280)
    p.prop('gothic', 18.0, 14.0, 420, True)
    p.prop('tombstone', 2.0, -22.0, 150)
    p.prop('brazier', -10.0, 6.0, 170)
    p.prop('brazier', 10.0, -6.0, 170, True)
    p.scatter += [
        {'id': 'tombstone', 'count': 22, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 120, 'spread': 1.5},
        {'id': 'standing_stone', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 240, 'spread': 1.4},
    ]
    return p


def _sphinx(m, rng):
    """in_sphinx - hypostyle halls, a desert court."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 56, 44)
    if v == 0:
        p.entry = (0, 26)
        p.exit = (0, -26)
        # Hypostyle: two parallel colonnades, deliberately unequal.
        for side in (-1, 1):
            length = 26 if side < 0 else 20
            p.road(smooth([(side * 7, 24), (side * 6, 12), (side * 7, 0), (side * 6, -12), (side * 7, -length)]), 4.4, 'sand')
        p.road(smooth([(0, 28), (0, 18), (0, 4), (2, -8), (0, -24)]), 5.2, 'stone')
        p.road(smooth([(-7, 12), (0, 10), (7, 12)]), 3.6, 'sand')
        p.road(smooth([(-6, -8), (0, -10), (7, -8)]), 3.6, 'sand')
        p.room(spline_blob(rng, 0, 16, 12, 7, 12, 0.1), 'stone')
        p.room(spline_blob(rng, 0, -14, 11, 8, 12, 0.1), 'stone')
        p.plaza(0, 4, 10, 7, 'stone')
        p.place(-8, 14, 8.0, names_of(m, 0))
        p.place(8, -6, 8.0, names_of(m, 1))
        p.place(0, -18, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Hypostyle Hall', 'prop': 'ruin_pillar', 'x': 0.0, 'y': 16.0},
            {'name': 'Sphinx Chamber', 'prop': 'sphinx', 'x': 0.0, 'y': -14.0},
            {'name': 'Sun Court', 'prop': 'obelisk', 'x': 0.0, 'y': 4.0},
        ]
        p.prop('ruin_pillar', 0.0, 16.0, 320)
        p.prop('sphinx', 0.0, -14.0, 380, True)
        p.prop('obelisk', 0.0, 4.0, 360)
        p.scatter += [
            {'id': 'ruin_pillar', 'count': 20, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 260, 'spread': 1.5},
            {'id': 'sandstone', 'count': 0, 'x': 0, 'y': 0, 'rx': 1, 'ry': 1, 'height': 1, 'spread': 1},
        ]
        return p
    if v == 1:
        p.entry = (22, 18)
        p.exit = (-22, -16)
        # 4F: a sand-choked maze with sun shafts.
        p.road(smooth([(26, 22), (14, 16), (4, 8), (-2, -2), (-8, -10), (-16, -16), (-24, -20)]), 4.6, 'sand')
        p.road(smooth([(4, 8), (10, -4), (18, -10), (26, -16)]), 4.0, 'sand')
        p.road(smooth([(-8, -10), (-16, 0), (-24, 6)]), 4.0, 'sand')
        for i in range(6):
            p.block(spline_blob(rng, -28 + i * 12, 20 - i * 8, rng.uniform(4.5, 7), rng.uniform(3.5, 5.5), 10, 0.2, i), 'cliff')
        p.plaza(0, 0, 8, 6, 'sand')
        p.place(-20, 16, 8.0, names_of(m, 0))
        p.place(20, -12, 8.0, names_of(m, 1))
        p.place(0, -6, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Sun Shaft', 'prop': 'sphinx', 'x': 0.0, 'y': 0.0},
            {'name': 'Sand Choke', 'prop': 'ruin_column_fallen', 'x': -20.0, 'y': 16.0},
            {'name': 'Sealed Stair', 'prop': 'pyramid', 'x': 20.0, 'y': -12.0},
        ]
        p.prop('sphinx', 0.0, 0.0, 380)
        p.prop('ruin_column_fallen', -20.0, 16.0, 150)
        p.prop('pyramid', 20.0, -12.0, 340, True)
        p.scatter += [
            {'id': 'ruin_pillar', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 260, 'spread': 1.5},
            {'id': 'desert_bone', 'count': 16, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 110, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 26)
    p.exit = (0, -26)
    # Sanctum: the buried inner court of the sphinx, water in the deep hall.
    p.room(spline_blob(rng, 0, 2, 20, 15, 14, 0.08), 'stone')
    p.road(smooth([(0, 30), (0, 20), (2, 10), (0, 0), (-2, -10), (0, -20), (0, -28)]), 5.6, 'stone')
    p.pond(-10, 2, 6, 4.5, 'cistern')
    p.block_disc(-10, 2, 5.6, 'water')
    p.plaza(0, 0, 12, 8, 'stone')
    p.plaza(-4, -14, 8, 5.5, 'stone')
    for i in range(3):
        p.road(smooth([(0, 10 - i * 8), (i % 2 and 8 or -8, 14 - i * 10)]), 3.4, 'stone')
    p.place(10, 8, 8.0, names_of(m, 0))
    p.place(-12, -8, 8.0, names_of(m, 1))
    p.place(0, -16, 9.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Inner Sphinx', 'prop': 'sphinx', 'x': 0.0, 'y': -16.0},
        {'name': 'Cistern Court', 'prop': 'altar', 'x': 0.0, 'y': 0.0},
        {'name': 'Sand Gate', 'prop': 'pyramid', 'x': 10.0, 'y': 8.0},
    ]
    p.prop('sphinx', 0.0, -16.0, 400)
    p.prop('altar', 0.0, 0.0, 260)
    p.prop('pyramid', 10.0, 8.0, 330, True)
    p.scatter += [
        {'id': 'ruin_pillar', 'count': 20, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 260, 'spread': 1.5},
        {'id': 'desert_bone', 'count': 14, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 110, 'spread': 1.4},
    ]
    return p


def _geffen_dungeon(m, rng):
    """gef_dun - a wizard's cellar, a nightmare void."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 56, 44)
    if v == 0:
        p.entry = (24, 18)
        p.exit = (-24, -16)
        p.road(smooth([(30, 24), (18, 16), (8, 8), (0, 0), (-8, -8), (-18, -12), (-28, -18)]), 4.8, 'slate')
        p.room(spline_blob(rng, 12, 12, 10, 7, 12, 0.1), 'slate')
        p.room(spline_blob(rng, -10, -10, 11, 8, 12, 0.1), 'slate')
        p.room(spline_blob(rng, -2, 18, 8, 6, 10, 0.12), 'slate')
        p.road(smooth([(-2, 18), (2, 10), (0, 0), (-2, -12)]), 3.8, 'slate')
        p.plaza(0, 2, 9, 6.5, 'slate')
        p.place(12, 12, 8.0, names_of(m, 0))
        p.place(-10, -12, 8.0, names_of(m, 1))
        p.place(-2, 18, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Cellar Stair', 'prop': 'arch', 'x': 12.0, 'y': 12.0},
            {'name': 'Wizard\'s Mark', 'prop': 'standing_stone', 'x': -10.0, 'y': -12.0},
            {'name': 'Doll Room', 'prop': 'tank', 'x': 0.0, 'y': 2.0},
        ]
        p.prop('arch', 12.0, 12.0, 330)
        p.prop('standing_stone', -10.0, -12.0, 280, True)
        p.prop('tank', 0.0, 2.0, 210)
        p.prop('brazier', 8.0, -6.0, 170)
        p.scatter += [
            {'id': 'stalagmite', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 210, 'spread': 1.5},
            {'id': 'crystal_cluster', 'count': 16, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 150, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (-24, 20)
        p.exit = (24, -18)
        p.river(smooth([(-38, 6), (-24, 4), (-10, 6), (4, 2), (18, 6), (34, 2)]), 4.4, 'sludge')
        p.road(smooth([(-28, 24), (-18, 16), (-10, 8), (-6, 0), (0, -8), (8, -14), (18, -16), (28, -20)]), 4.6, 'slate')
        p.road(smooth([(-6, 0), (4, 10), (14, 16)]), 3.8, 'slate')
        p.span(-6, 4.6, 0.2, 13.0, 6.4)
        p.room(spline_blob(rng, -16, 16, 10, 7, 12, 0.1), 'slate')
        p.room(spline_blob(rng, 10, -12, 10, 7, 12, 0.1), 'slate')
        p.plaza(-6, -2, 9, 6, 'slate')
        p.place(-16, 16, 8.0, names_of(m, 0))
        p.place(10, -12, 8.0, names_of(m, 1))
        p.place(-6, -2, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Sludge Channel', 'prop': 'bridge', 'x': -6.0, 'y': 4.6},
            {'name': 'Nightmare Gate', 'prop': 'gothic', 'x': 22.0, 'y': -14.0},
            {'name': 'Lost Dolls', 'prop': 'clock', 'x': -16.0, 'y': 16.0},
        ]
        p.prop('bridge', -6.0, 4.6, 160)
        p.prop('gothic', 22.0, -14.0, 400)
        p.prop('clock', -16.0, 16.0, 300, True)
        p.prop('brazier', 4.0, -6.0, 170)
        p.scatter += [
            {'id': 'stalagmite', 'count': 20, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.5},
            {'id': 'crystal_cluster', 'count': 18, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 150, 'spread': 1.5},
        ]
        return p
    p.entry = (0, 28)
    p.exit = (0, -28)
    # Nightmare: a void tear through a broken gallery.
    p.room(spline_blob(rng, 0, 0, 20, 14, 14, 0.1), 'slate')
    p.road(smooth([(0, 32), (0, 22), (-4, 12), (0, 0), (4, -12), (0, -22), (0, -30)]), 5.0, 'slate')
    p.pond(0, 0, 8, 6, 'void')
    p.block_disc(0, 0, 7.6, 'water')
    p.road(smooth([(-16, 14), (-8, 8), (0, 0), (8, -8), (16, -14)]), 3.6, 'slate')
    p.plaza(-4, 16, 8, 6, 'slate')
    p.plaza(4, -16, 8, 6, 'slate')
    p.place(-14, 14, 8.0, names_of(m, 0))
    p.place(14, -14, 8.0, names_of(m, 1))
    p.place(0, 0, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Void Tear', 'prop': 'altar', 'x': 0.0, 'y': 0.0},
        {'name': 'Nightmare Clock', 'prop': 'clock', 'x': -4.0, 'y': 16.0},
        {'name': 'Broken Gallery', 'prop': 'arch', 'x': 14.0, 'y': -14.0},
    ]
    p.prop('altar', 0.0, 0.0, 260)
    p.prop('clock', -4.0, 16.0, 300, True)
    p.prop('arch', 14.0, -14.0, 360)
    p.prop('brazier', -10.0, -10.0, 170)
    p.prop('brazier', 10.0, 10.0, 170, True)
    p.scatter += [
        {'id': 'crystal_cluster', 'count': 20, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 150, 'spread': 1.5},
        {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.4},
    ]
    return p


def _orc_village(m, rng):
    """gef_fild - kraal fields, tents, a watchtower."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open', 62, 48, spline_blob(rng, 0, 0, 60, 46, 15, 0.1, 1.6))
    if v == 0:
        p.entry = (-30, 24)
        p.exit = (30, -24)
        p.road(smooth([(-36, 28), (-24, 22), (-12, 16), (0, 10), (12, 6), (24, -2), (34, -10)]), 5.6)
        p.road(smooth([(0, 10), (-2, 22), (0, 32)]), 4.6, 'trail')
        p.road(smooth([(12, 6), (16, -6), (14, -18), (20, -28)]), 4.4, 'trail')
        p.river(smooth([(-48, -6), (-32, -4), (-16, -8), (0, -6), (16, -10), (32, -6), (48, -8)]), 4.6)
        p.deck(0, -6.6, 1.55, 12.0, 5.2)
        p.plaza(0, 10, 9, 6, 'dirt')
        p.plaza(16, -18, 8, 5.5, 'dirt')
        for i in range(4):
            p.block_build(-28 + i * 18, 30, 13, 8)
        p.landmarks = [
            {'name': 'Orc Watchtower', 'prop': 'tower_geffen', 'x': 0.0, 'y': -24.0},
            {'name': 'Kraal Gate', 'prop': 'longhouse', 'x': -24.0, 'y': 22.0},
            {'name': 'Totem Row', 'prop': 'obstacle', 'x': 14.0, 'y': 6.0},
        ]
        p.prop('tower_geffen', 0.0, -24.0, 620)
        p.prop('longhouse', -24.0, 22.0, 340)
        p.prop('pavilion', 20.0, 4.0, 320, True)
        p.prop('brazier', 6.0, 14.0, 170)
        p.prop('brazier', -8.0, 8.0, 170, True)
        p.place(-26, 20, 8.0, names_of(m, 0))
        p.place(18, -16, 8.0, names_of(m, 1))
        p.place(-4, 28, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'pine', 'count': 22, 'x': 0, 'y': 0, 'rx': 50, 'ry': 38, 'height': 320, 'spread': 1.5},
            {'id': 'tree_dead', 'count': 14, 'x': 0, 'y': 16, 'rx': 40, 'ry': 14, 'height': 240, 'spread': 1.3},
            {'id': 'longhouse', 'count': 6, 'x': 0, 'y': 26, 'rx': 34, 'ry': 10, 'height': 320, 'spread': 1.3},
        ]
        p.hill(-44, -30, 24, 18, 9)
        p.hill(42, 30, 26, 16, 8)
        return p
    if v == 1:
        p.entry = (0, 34)
        p.exit = (0, -34)
        # fild10: the village proper - huts along a crooked lane.
        p.road(smooth([(-2, 38), (2, 28), (-2, 18), (2, 8), (-2, -2), (0, -12), (-2, -24), (0, -38)]), 5.0, 'dirt')
        for i in range(5):
            x = (-26 if i % 2 == 0 else 24) + rng.uniform(-3, 3)
            y = 24 - i * 11
            p.block_build(x, y, 12, 8)
            p.road(smooth([(0, y + 2), (x * 0.6, y), (x * 0.92, y)]), 3.4, 'trail')
        p.plaza(0, 6, 10, 7, 'dirt')
        p.landmarks = [
            {'name': 'Orc Longhouse', 'prop': 'longhouse', 'x': -26.0, 'y': 24.0},
            {'name': 'Kraal Fire', 'prop': 'brazier', 'x': 0.0, 'y': 6.0},
            {'name': 'Zenorc Watchpost', 'prop': 'tower_geffen', 'x': 24.0, 'y': -20.0},
        ]
        p.prop('longhouse', -26.0, 24.0, 350)
        p.prop('longhouse', 24.0, 13.0, 340, True)
        p.prop('brazier', 0.0, 6.0, 200)
        p.prop('tower_geffen', 24.0, -20.0, 580)
        p.place(-24, 22, 8.0, names_of(m, 0))
        p.place(22, -18, 8.0, names_of(m, 1))
        p.place(0, -8, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'pine', 'count': 26, 'x': 0, 'y': 0, 'rx': 52, 'ry': 40, 'height': 320, 'spread': 1.6},
            {'id': 'tree_dead', 'count': 16, 'x': 0, 'y': 0, 'rx': 48, 'ry': 34, 'height': 240, 'spread': 1.4},
        ]
        p.hill(-44, -32, 24, 16, 10)
        p.hill(44, 32, 26, 18, 9)
        return p
    p.entry = (-30, -22)
    p.exit = (30, 20)
    # Stronghold: timber palisade broken by three gates, keep in the north.
    p.road(smooth([(-34, -26), (-22, -18), (-10, -10), (2, -2), (14, 6), (28, 14), (34, 20)]), 5.4, 'dirt')
    p.plaza(0, 6, 11, 8, 'dirt')
    p.block_build(-2, 30, 26, 10)
    for i in range(6):
        a = i / 6 * math.tau + 0.4
        if i in (2, 5):
            continue
        p.block(spline_blob(rng, math.cos(a) * 26, 4 + math.sin(a) * 20, 6.5, 5.0, 10, 0.16, i), 'wood')
    p.landmarks = [
        {'name': 'Orc Keep', 'prop': 'longhouse', 'x': -2.0, 'y': 30.0},
        {'name': 'Great Fire', 'prop': 'brazier', 'x': 0.0, 'y': 6.0},
        {'name': 'Palisade Gate', 'prop': 'tower_geffen', 'x': 26.0, 'y': -12.0},
    ]
    p.prop('longhouse', -2.0, 30.0, 380)
    p.prop('brazier', 0.0, 6.0, 210)
    p.prop('tower_geffen', 26.0, -12.0, 560, True)
    p.place(-14, -8, 8.0, names_of(m, 0))
    p.place(14, 12, 8.0, names_of(m, 1))
    p.place(0, 30, 8.0, names_of(m, 2))
    p.scatter += [
        {'id': 'tree_dead', 'count': 22, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 240, 'spread': 1.5},
        {'id': 'pine', 'count': 18, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 320, 'spread': 1.5},
    ]
    p.hill(-46, 30, 24, 16, 9)
    p.hill(46, -30, 24, 16, 10)
    return p


def _orc_dungeon(m, rng):
    """orcsdun - crypt, cellars and an altar hall."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 54, 42)
    if v == 0:
        p.entry = (0, 24)
        p.exit = (0, -22)
        p.road(smooth([(0, 28), (0, 18), (-4, 8), (0, -2), (4, -10), (0, -18), (0, -26)]), 5.0, 'brick')
        p.room(spline_blob(rng, -16, 12, 9, 7, 12, 0.1), 'brick')
        p.room(spline_blob(rng, 16, 6, 9, 7, 12, 0.1), 'brick')
        p.room(spline_blob(rng, -6, -12, 11, 8, 12, 0.1), 'brick')
        p.road(smooth([(0, 10), (-8, 12), (-16, 12)]), 3.6, 'brick')
        p.road(smooth([(0, 0), (8, 4), (16, 6)]), 3.6, 'brick')
        p.plaza(0, 0, 9, 6, 'brick')
        p.place(-16, 12, 8.0, names_of(m, 0))
        p.place(16, 6, 8.0, names_of(m, 1))
        p.place(-6, -12, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Orc Crypt', 'prop': 'tombstone', 'x': -16.0, 'y': 12.0},
            {'name': 'Cellar Arch', 'prop': 'arch', 'x': 16.0, 'y': 6.0},
            {'name': 'Altar Hall', 'prop': 'altar', 'x': -6.0, 'y': -12.0},
        ]
        p.prop('tombstone', -16.0, 12.0, 150)
        p.prop('arch', 16.0, 6.0, 330, True)
        p.prop('altar', -6.0, -12.0, 270)
        p.prop('brazier', 8.0, 8.0, 170)
        p.scatter += [
            {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 210, 'spread': 1.4},
            {'id': 'tombstone', 'count': 18, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 120, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (-22, 18)
        p.exit = (22, -16)
        p.room(smooth([(-30, 10), (-18, 4), (-6, 0), (6, -4), (18, -8), (28, -2), (26, 8), (14, 14), (0, 12), (-14, 14)], 0.32, 2), 'brick')
        p.road(smooth([(-26, 16), (-14, 10), (-2, 4), (10, 0), (20, -6)]), 4.4, 'brick')
        p.road(smooth([(-2, 4), (2, 12), (-2, 20)]), 3.6, 'brick')
        p.plaza(2, 2, 8, 6, 'brick')
        p.place(-20, 10, 8.0, names_of(m, 0))
        p.place(18, -4, 8.0, names_of(m, 1))
        p.place(0, 18, 7.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Zenorc Camp', 'prop': 'brazier', 'x': -20.0, 'y': 10.0},
            {'name': 'Orc Altar', 'prop': 'altar', 'x': 2.0, 'y': 2.0},
            {'name': 'Bone Cellar', 'prop': 'tombstone', 'x': 18.0, 'y': -4.0},
        ]
        p.prop('brazier', -20.0, 10.0, 190)
        p.prop('altar', 2.0, 2.0, 270, True)
        p.prop('tombstone', 18.0, -4.0, 150)
        p.scatter += [
            {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 210, 'spread': 1.4},
            {'id': 'tombstone', 'count': 16, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 120, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 24)
    p.exit = (0, -22)
    # 2F: rotunda is the one place a circular hall belongs - an orc altar ring.
    p.room(circle_pts(0, 2, 17, 13), 'brick')
    p.road(smooth([(0, 28), (0, 16), (2, 4), (0, -6), (0, -18), (0, -26)]), 4.8, 'brick')
    p.plaza(0, 2, 13, 10, 'brick')
    p.block_disc(-12, 10, 3.4, 'wall')
    p.block_disc(12, 10, 3.4, 'wall')
    p.block_disc(-12, -6, 3.4, 'wall')
    p.block_disc(12, -6, 3.4, 'wall')
    p.place(-10, 8, 8.0, names_of(m, 0))
    p.place(10, -4, 8.0, names_of(m, 1))
    p.place(0, -16, 8.0, names_of(m, 2))
    p.landmarks = [
        {'name': 'High Orc Altar', 'prop': 'altar', 'x': 0.0, 'y': -2.0},
        {'name': 'Chain Pillar', 'prop': 'obstacle', 'x': -12.0, 'y': 10.0},
        {'name': 'Warlord Seat', 'prop': 'gothic', 'x': 12.0, 'y': 10.0},
    ]
    p.prop('altar', 0.0, -2.0, 280)
    p.prop('gothic', 12.0, 10.0, 400, True)
    p.prop('brazier', -8.0, -10.0, 180)
    p.prop('brazier', 8.0, -10.0, 180, True)
    p.scatter += [
        {'id': 'stalagmite', 'count': 14, 'x': 0, 'y': 0, 'rx': 38, 'ry': 26, 'height': 210, 'spread': 1.4},
        {'id': 'tombstone', 'count': 14, 'x': 0, 'y': 0, 'rx': 38, 'ry': 26, 'height': 120, 'spread': 1.4},
    ]
    return p


def _clock_tower(m, rng):
    """c_tower - belfry, gear halls, a basement."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 52, 42)
    if v == 0:
        p.entry = (0, 24)
        p.exit = (0, -22)
        # Belfry: a square tower footprint, with the stairs describing a spiral.
        p.room(smooth([(-14, 18), (14, 18), (14, -18), (-14, -18)], 0.04, 1), 'wood')
        p.road(smooth([(0, 22), (-8, 16), (-8, 6), (4, 4), (8, -4), (-4, -8), (-4, -16), (0, -22)]), 3.8, 'wood')
        p.plaza(0, 0, 7, 5, 'wood')
        p.room(spline_blob(rng, 0, 0, 10, 8, 12, 0.08), 'wood')
        p.place(-8, 12, 7.0, names_of(m, 0))
        p.place(8, -10, 7.0, names_of(m, 1))
        p.place(0, 16, 7.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Bell Frame', 'prop': 'clock', 'x': 0.0, 'y': -2.0},
            {'name': 'Gear Landing', 'prop': 'gears', 'x': -8.0, 'y': 12.0},
            {'name': 'Pendulum Shaft', 'prop': 'clock', 'x': 8.0, 'y': -10.0},
        ]
        p.prop('clock', 0.0, -2.0, 420)
        p.prop('gears', -8.0, 12.0, 240)
        p.prop('clock', 8.0, -10.0, 320, True)
        p.prop('brazier', -10.0, -12.0, 160)
        p.scatter += [
            {'id': 'crate', 'count': 18, 'x': 0, 'y': 0, 'rx': 20, 'ry': 18, 'height': 110, 'spread': 1.1},
            {'id': 'gears', 'count': 10, 'x': 0, 'y': 0, 'rx': 18, 'ry': 16, 'height': 200, 'spread': 1.0},
        ]
        return p
    if v == 1:
        p.entry = (-22, -18)
        p.exit = (22, 18)
        p.room(spline_blob(rng, 0, 0, 20, 15, 14, 0.08), 'wood')
        for i in range(3):
            a0 = 0.5 + i * 1.9
            p.road(smooth(arc_pts(0, 0, 16 - i * 4, 12 - i * 3, a0, a0 + 3.4, 18)), 3.6, 'wood')
        p.road(smooth([(-26, -22), (-16, -12), (-8, -4), (0, 4), (10, 10), (24, 20)]), 4.2, 'wood')
        p.plaza(0, 0, 8, 6, 'wood')
        p.place(-12, -8, 7.5, names_of(m, 0))
        p.place(10, 8, 7.5, names_of(m, 1))
        p.place(0, 12, 7.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Time Gear', 'prop': 'gears', 'x': 0.0, 'y': 0.0},
            {'name': 'Counterweight', 'prop': 'clock', 'x': 12.0, 'y': 10.0},
            {'name': 'Cog Corridor', 'prop': 'gears', 'x': -12.0, 'y': -8.0},
        ]
        p.prop('gears', 0.0, 0.0, 260)
        p.prop('clock', 12.0, 10.0, 380, True)
        p.prop('gears', -12.0, -8.0, 240)
        p.prop('brazier', 8.0, -8.0, 160)
        p.scatter += [
            {'id': 'crate', 'count': 16, 'x': 0, 'y': 0, 'rx': 26, 'ry': 20, 'height': 110, 'spread': 1.2},
            {'id': 'gears', 'count': 12, 'x': 0, 'y': 0, 'rx': 24, 'ry': 18, 'height': 200, 'spread': 1.1},
        ]
        return p
    p.entry = (0, 24)
    p.exit = (0, -22)
    # Basement: flooded gear pit.
    p.room(smooth([(-22, 14), (-10, 18), (2, 14), (16, 16), (22, 4), (16, -10), (4, -16), (-8, -14), (-20, -6), (-24, 4)], 0.3, 2), 'brick')
    p.road(smooth([(0, 28), (0, 18), (-4, 10), (0, 0), (4, -10), (0, -20)]), 4.4, 'brick')
    p.pond(-10, 6, 7, 5, 'flood')
    p.block_disc(-10, 6, 6.4, 'water')
    p.pond(12, -6, 6, 4.5, 'flood')
    p.block_disc(12, -6, 5.6, 'water')
    p.road(smooth([(0, 8), (-6, 6), (-12, 6)]), 3.4, 'brick')
    p.road(smooth([(2, -6), (8, -6), (12, -6)]), 3.4, 'brick')
    p.plaza(0, 0, 8, 6, 'brick')
    p.place(-12, 12, 7.5, names_of(m, 0))
    p.place(12, 8, 7.5, names_of(m, 1))
    p.place(0, -12, 7.5, names_of(m, 2))
    p.landmarks = [
        {'name': 'Gear Pit', 'prop': 'gears', 'x': 0.0, 'y': 0.0},
        {'name': 'Flooded Cog', 'prop': 'clock', 'x': -10.0, 'y': 6.0},
        {'name': 'Basement Door', 'prop': 'arch', 'x': 12.0, 'y': -6.0},
    ]
    p.prop('gears', 0.0, 0.0, 280)
    p.prop('clock', -10.0, 6.0, 360, True)
    p.prop('arch', 12.0, -6.0, 340)
    p.prop('brazier', 8.0, 10.0, 160)
    p.scatter += [
        {'id': 'crate', 'count': 16, 'x': 0, 'y': 0, 'rx': 30, 'ry': 22, 'height': 110, 'spread': 1.3},
        {'id': 'gears', 'count': 12, 'x': 0, 'y': 0, 'rx': 30, 'ry': 22, 'height': 200, 'spread': 1.3},
    ]
    return p


def _glast_heim(m, rng):
    """gl_prison / gl_chyard / gl_knt02 - the ruined abbey."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 60, 46)
    if v == 0:
        p.entry = (0, 26)
        p.exit = (0, -24)
        # Prison: a long cellblock, two cross galleries, a flooded exercise yard.
        p.room(smooth([(-30, 8), (-18, 14), (-6, 10), (6, 14), (20, 10), (30, 4), (26, -6), (12, -10), (0, -6), (-12, -10), (-26, -4)], 0.3, 2), 'stone')
        p.road(smooth([(-32, 10), (-18, 6), (-6, 2), (6, -2), (18, -6), (30, -10)]), 4.8, 'cobble')
        p.road(smooth([(-6, 2), (-4, 12), (0, 18)]), 4.0, 'cobble')
        p.road(smooth([(6, -2), (8, -12), (4, -20)]), 4.0, 'cobble')
        p.plaza(-6, 2, 9, 6, 'cobble')
        p.room(spline_blob(rng, 0, 20, 10, 6, 12, 0.1), 'stone')
        p.place(-20, 6, 8.0, names_of(m, 0))
        p.place(20, -6, 8.0, names_of(m, 1))
        p.place(0, 18, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Cellblock', 'prop': 'gothic', 'x': -20.0, 'y': 6.0},
            {'name': 'Iron Gate', 'prop': 'grate', 'x': 20.0, 'y': -6.0},
            {'name': 'Exercise Yard', 'prop': 'gallows', 'x': 0.0, 'y': 18.0},
        ]
        p.prop('gothic', -20.0, 6.0, 380)
        p.prop('grate', 20.0, -6.0, 240, True)
        p.prop('brazier', -10.0, -6.0, 170)
        p.prop('brazier', 10.0, 8.0, 170, True)
        p.scatter += [
            {'id': 'ruin_pillar', 'count': 18, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 260, 'spread': 1.5},
            {'id': 'tombstone', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 120, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (-26, 20)
        p.exit = (26, -18)
        # Churchyard: rows of headstones, a ruined nave open to the sky.
        p.road(smooth([(-32, 24), (-18, 16), (-6, 8), (6, 0), (18, -8), (30, -16)]), 4.8, 'cobble')
        p.room(smooth([(-8, 16), (6, 10), (18, 2), (10, -10), (-4, -4)], 0.3, 2), 'stone')
        p.road(smooth([(0, 8), (-2, 20), (0, 28)]), 3.6, 'cobble')
        p.plaza(-4, 6, 9, 6, 'cobble')
        for i in range(5):
            p.block(spline_blob(rng, -26 + i * 13, -14 + (i % 2) * 8, rng.uniform(3.5, 5.5), rng.uniform(3, 4.5), 8, 0.14, i), 'wood')
        p.place(-18, 12, 8.0, names_of(m, 0))
        p.place(18, -6, 8.0, names_of(m, 1))
        p.place(-2, 24, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Ruined Nave', 'prop': 'gothic', 'x': 8.0, 'y': 0.0},
            {'name': 'Headstone Rows', 'prop': 'tombstone', 'x': -18.0, 'y': 12.0},
            {'name': 'Bell Gable', 'prop': 'arch', 'x': 22.0, 'y': -12.0},
        ]
        p.prop('gothic', 8.0, 0.0, 420)
        p.prop('tombstone', -18.0, 12.0, 150)
        p.prop('arch', 22.0, -12.0, 340, True)
        p.scatter += [
            {'id': 'tree_dead', 'count': 22, 'x': 0, 'y': 0, 'rx': 48, 'ry': 34, 'height': 260, 'spread': 1.5},
            {'id': 'tombstone', 'count': 26, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 120, 'spread': 1.6},
            {'id': 'ruin_pillar', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 260, 'spread': 1.4},
        ]
        p.hill(-46, -30, 24, 16, 8)
        p.hill(44, 30, 24, 16, 7)
        return p
    p.entry = (0, 26)
    p.exit = (0, -22)
    # Knight's hall: a grand pillared nave with side chapels.
    p.room(smooth([(-24, 22), (-10, 26), (6, 22), (18, 24), (24, 10), (16, -2), (20, -14), (6, -20), (-8, -16), (-20, -20), (-26, -8), (-20, 4)], 0.32, 2), 'stone')
    p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -18)]), 5.6, 'cobble')
    for side in (-1, 1):
        for k in range(2):
            p.room(spline_blob(rng, side * 14, 12 - k * 16, 6.5, 5, 10, 0.12, k + side), 'stone')
            p.road(smooth([(0, 12 - k * 16), (side * 6, 12 - k * 16), (side * 12, 12 - k * 16)]), 3.4, 'cobble')
    for i in range(6):
        p.block_disc((i - 2.5) * 7, 12 - (i % 2) * 24, 1.6, 'wall')
    p.plaza(0, 12, 9, 6, 'cobble')
    p.plaza(0, -12, 9, 6, 'cobble')
    p.place(-14, 12, 8.0, names_of(m, 0))
    p.place(14, -4, 8.0, names_of(m, 1))
    p.place(0, -16, 9.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Knight\'s Nave', 'prop': 'gothic', 'x': 0.0, 'y': -16.0},
        {'name': 'Chapel of Blood', 'prop': 'altar', 'x': -14.0, 'y': 12.0},
        {'name': 'East Chapel', 'prop': 'arch', 'x': 14.0, 'y': -4.0},
    ]
    p.prop('gothic', 0.0, -16.0, 460)
    p.prop('altar', -14.0, 12.0, 270)
    p.prop('arch', 14.0, -4.0, 360, True)
    p.prop('brazier', -6.0, 0.0, 180)
    p.prop('brazier', 6.0, 0.0, 180, True)
    p.scatter += [
        {'id': 'ruin_pillar', 'count': 22, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 280, 'spread': 1.5},
        {'id': 'tree_dead', 'count': 16, 'x': 0, 'y': 0, 'rx': 46, 'ry': 32, 'height': 260, 'spread': 1.4},
    ]
    return p


def _juno(m, rng):
    """yuno_fild / hu_fild - plateau gorge, windswept grass, forest edge."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open', 64, 48, spline_blob(rng, 0, 0, 62, 46, 16, 0.09, 1.4))
    if v == 0:
        p.entry = (-32, 24)
        p.exit = (34, -22)
        # Gorge: a deep cut with two crossings and switchback trails.
        p.river(smooth([(-10, 44), (-16, 30), (-10, 16), (-16, 2), (-10, -12), (-16, -26), (-10, -40)]), 6.0, 'gorge')
        p.block_disc(-30, 18, 9, 'cliff')
        p.block_disc(24, -16, 10, 'cliff')
        p.road(smooth([(-40, 28), (-28, 22), (-18, 16), (-12, 10), (-14, 0), (-8, -8), (2, -14), (14, -18), (26, -22), (38, -26)]), 5.2)
        p.span(-13, 9, 0.5, 14.0, 7.0)
        p.span(-9, -14, 0.4, 13.0, 6.4)
        p.plaza(-18, 16, 8, 5.5, 'grass')
        p.plaza(12, -14, 9, 6, 'grass')
        p.landmarks = [
            {'name': 'Gorge Span', 'prop': 'bridge', 'x': -13.0, 'y': 9.0},
            {'name': 'Wind Plateau', 'prop': 'standing_stone', 'x': 12.0, 'y': -14.0},
            {'name': 'Caravan Post', 'prop': 'sign', 'x': -18.0, 'y': 16.0},
        ]
        p.prop('bridge', -13.0, 9.0, 170)
        p.prop('standing_stone', 12.0, -14.0, 300, True)
        p.prop('sign', -18.0, 16.0, 140)
        p.place(-20, 18, 8.0, names_of(m, 0))
        p.place(14, -16, 8.0, names_of(m, 1))
        p.place(-8, 0, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'willow', 'count': 20, 'x': 0, 'y': 0, 'rx': 50, 'ry': 38, 'height': 300, 'spread': 1.5},
            {'id': 'birch', 'count': 18, 'x': 0, 'y': 0, 'rx': 48, 'ry': 36, 'height': 280, 'spread': 1.4},
            {'id': 'rock_cliff_crag', 'count': 18, 'x': 0, 'y': 0, 'rx': 52, 'ry': 38, 'height': 250, 'spread': 1.6},
        ]
        p.hill(-46, -32, 26, 18, 11)
        p.hill(46, 30, 26, 18, 10)
        return p
    if v == 1:
        p.entry = (0, 34)
        p.exit = (0, -32)
        p.road(smooth([(0, 38), (-4, 26), (2, 16), (-2, 4), (2, -8), (-2, -20), (0, -34)]), 5.6)
        p.road(smooth([(-2, 4), (-14, 0), (-26, 4), (-36, 0)]), 4.2)
        p.road(smooth([(2, -8), (14, -6), (26, -10), (36, -6)]), 4.2)
        p.plaza(0, 4, 10, 7, 'grass')
        p.plaza(0, -22, 8, 5.5, 'grass')
        p.river(smooth([(-46, -14), (-30, -10), (-14, -8), (0, -6), (16, -10), (32, -8), (46, -12)]), 4.6)
        p.deck(0, -6.8, 1.55, 12.0, 5.2)
        p.landmarks = [
            {'name': 'Juno Waystone', 'prop': 'standing_stone', 'x': 0.0, 'y': 4.0},
            {'name': 'Fild Stone Bridge', 'prop': 'bridge', 'x': 0.0, 'y': -6.8},
            {'name': 'Hugel Halt', 'prop': 'sign', 'x': 24.0, 'y': -10.0},
        ]
        p.prop('standing_stone', 0.0, 4.0, 300)
        p.prop('bridge', 0.0, -6.8, 160)
        p.prop('sign', 24.0, -10.0, 140)
        p.place(-12, 2, 8.0, names_of(m, 0))
        p.place(14, -8, 8.0, names_of(m, 1))
        p.place(0, -22, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'willow', 'count': 24, 'x': 0, 'y': 0, 'rx': 52, 'ry': 38, 'height': 300, 'spread': 1.5},
            {'id': 'birch', 'count': 20, 'x': 0, 'y': 20, 'rx': 48, 'ry': 16, 'height': 280, 'spread': 1.4},
        ]
        p.hill(-46, 30, 26, 18, 9)
        p.hill(44, -32, 26, 16, 10)
        return p
    p.entry = (-30, -24)
    p.exit = (30, 24)
    # Hugel woods: a lake with a long boardwalk and drowned stumps.
    p.pond(-4, 4, 20, 14, 'lake')
    p.block_disc(-4, 4, 18.5, 'water')
    p.road(smooth([(-38, -28), (-26, -22), (-18, -12), (-14, -2), (-4, 4), (6, 8), (16, 16), (28, 22), (38, 26)]), 5.0)
    p.deck(-4.0, 4.4, 1.3, 26.0, 6.4)
    p.deck(6.0, 10.0, 2.3, 18.0, 5.0)
    p.plaza(-18, -10, 8, 5.5, 'grass')
    p.plaza(18, 16, 8, 5.5, 'grass')
    p.landmarks = [
        {'name': 'Drowned Boardwalk', 'prop': 'bridge', 'x': -4.0, 'y': 4.4},
        {'name': 'Hugel Lake', 'prop': 'pier_post', 'x': 6.0, 'y': 10.0},
        {'name': 'Mossy Wayside', 'prop': 'shrine_stone', 'x': 18.0, 'y': 16.0},
    ]
    p.prop('bridge', -4.0, 4.4, 170)
    p.prop('pier_post', 6.0, 10.0, 150)
    p.prop('shrine_stone', 18.0, 16.0, 300, True)
    p.place(-22, -8, 8.0, names_of(m, 0))
    p.place(20, 16, 8.0, names_of(m, 1))
    p.place(10, 4, 8.0, names_of(m, 2))
    p.scatter += [
        {'id': 'birch', 'count': 26, 'x': 0, 'y': 0, 'rx': 52, 'ry': 40, 'height': 300, 'spread': 1.6},
        {'id': 'willow', 'count': 22, 'x': 0, 'y': 0, 'rx': 48, 'ry': 36, 'height': 290, 'spread': 1.5},
        {'id': 'tree_stump', 'count': 18, 'x': -4, 'y': 4, 'rx': 16, 'ry': 10, 'height': 90, 'spread': 1.0},
    ]
    p.hill(-48, 32, 26, 18, 8)
    p.hill(46, -32, 26, 18, 9)
    return p


def _magma(m, rng):
    """mag_dun / thor_v03 - basalt causeways over lava."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 58, 44)
    if v == 0:
        p.entry = (0, 24)
        p.exit = (0, -22)
        # A basalt spine with lava either side and two vent chambers.
        p.room(smooth([(-12, 26), (12, 22), (16, 8), (10, -6), (14, -20), (-4, -26), (-16, -18), (-12, -2), (-18, 12)], 0.3, 2), 'rock')
        p.road(smooth([(0, 28), (0, 18), (-2, 8), (2, -2), (-2, -12), (0, -22), (0, -30)]), 5.0, 'basalt')
        p.river(smooth([(-40, 12), (-26, 10), (-14, 8), (-2, 6), (12, 8), (28, 6), (42, 8)]), 5.2, 'lava')
        p.deck(0, 7.4, 1.55, 13.0, 5.6)
        p.river(smooth([(-40, -12), (-26, -10), (-14, -12), (-2, -14), (12, -10), (28, -12), (42, -10)]), 4.6, 'lava')
        p.deck(0, -13.0, 1.55, 12.0, 5.2)
        p.plaza(0, 16, 8, 5.5, 'basalt')
        p.plaza(0, -18, 8, 5.5, 'basalt')
        p.place(-8, 18, 8.0, names_of(m, 0))
        p.place(8, -16, 8.0, names_of(m, 1))
        p.place(0, -4, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Lava Causeway', 'prop': 'bridge', 'x': 0.0, 'y': 7.4},
            {'name': 'Vent Forge', 'prop': 'volcano', 'x': 0.0, 'y': 16.0},
            {'name': 'Basalt Arch', 'prop': 'arch', 'x': 8.0, 'y': -16.0},
        ]
        p.prop('bridge', 0.0, 7.4, 170)
        p.prop('volcano', 0.0, 16.0, 420)
        p.prop('arch', 8.0, -16.0, 340, True)
        p.prop('brazier', -8.0, -6.0, 180)
        p.scatter += [
            {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 210, 'spread': 1.4},
            {'id': 'basalt', 'count': 10, 'x': 0, 'y': 0, 'rx': 36, 'ry': 26, 'height': 160, 'spread': 1.3},
        ]
        return p
    if v == 1:
        p.entry = (-24, 20)
        p.exit = (24, -18)
        p.river(smooth([(-14, 40), (-18, 24), (-12, 8), (-18, -8), (-12, -24), (-16, -38)]), 5.0, 'lava')
        p.road(smooth([(-30, 24), (-20, 16), (-10, 8), (-4, 0), (4, -8), (12, -14), (22, -20), (30, -26)]), 4.8, 'basalt')
        p.deck(-13, 8, 0.1, 13.0, 5.0)
        p.deck(-15, -12, 0.1, 13.0, 5.0)
        p.room(spline_blob(rng, -18, 16, 9, 7, 12, 0.1), 'rock')
        p.room(spline_blob(rng, 10, -10, 10, 7, 12, 0.1), 'rock')
        p.plaza(-2, 0, 9, 6, 'basalt')
        p.place(-18, 16, 8.0, names_of(m, 0))
        p.place(10, -10, 8.0, names_of(m, 1))
        p.place(-2, 0, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Lava Rift', 'prop': 'volcano', 'x': -13.0, 'y': 8.0},
            {'name': 'Magma Forge', 'prop': 'gears', 'x': -18.0, 'y': 16.0},
            {'name': 'Basalt Shelf', 'prop': 'bridge', 'x': -15.0, 'y': -12.0},
        ]
        p.prop('volcano', -13.0, 8.0, 430)
        p.prop('gears', -18.0, 16.0, 250)
        p.prop('bridge', -15.0, -12.0, 170, True)
        p.prop('brazier', 4.0, 6.0, 180)
        p.scatter += [
            {'id': 'stalagmite', 'count': 18, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.5},
            {'id': 'basalt', 'count': 12, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 160, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 26)
    p.exit = (0, -24)
    # Thor's crater: a huge caldera hall, the boss arena.
    p.room(spline_blob(rng, 0, 0, 22, 17, 14, 0.08), 'rock')
    p.road(smooth([(0, 30), (0, 20), (-2, 10), (2, 0), (0, -10), (0, -22)]), 5.4, 'basalt')
    p.river(smooth([(-34, -18), (-22, -14), (-10, -18), (2, -14), (14, -18), (26, -14), (36, -18)]), 5.2, 'lava')
    p.deck(0, -16, 1.55, 14.0, 6.0)
    p.plaza(0, 2, 14, 10, 'basalt')
    for i in range(6):
        a = i / 6 * math.tau + 0.5
        p.block_disc(math.cos(a) * 18, math.sin(a) * 13, 3.2, 'cliff')
    p.place(-12, 4, 8.0, names_of(m, 0))
    p.place(12, -4, 8.0, names_of(m, 1))
    p.place(0, 0, 12.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Thor\'s Altar', 'prop': 'volcano', 'x': 0.0, 'y': -2.0},
        {'name': 'Caldera Rim', 'prop': 'basalt', 'x': -16.0, 'y': 8.0},
        {'name': 'Lava Fall', 'prop': 'bridge', 'x': 0.0, 'y': -16.0},
    ]
    p.prop('volcano', 0.0, -2.0, 480)
    p.prop('bridge', 0.0, -16.0, 180)
    p.prop('brazier', -8.0, -8.0, 190)
    p.prop('brazier', 8.0, -8.0, 190, True)
    p.scatter += [
        {'id': 'stalagmite', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 210, 'spread': 1.5},
        {'id': 'basalt', 'count': 14, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 160, 'spread': 1.4},
    ]
    return p


def _abyss(m, rng):
    """abyss - shore, lake, sanctum: black water and pale reeds."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open' if v == 0 else 'carved', 60, 46, spline_blob(rng, 0, 0, 58, 44, 15, 0.09, 2.8))
    if v == 0:
        p.entry = (-30, 22)
        p.exit = (30, 20)
        p.river(smooth([(-50, -6), (-34, -2), (-18, 2), (-2, -2), (14, 2), (30, -2), (48, 2)]), 9.0, 'blackwater')
        p.road(smooth([(-36, 26), (-24, 18), (-12, 12), (0, 6), (12, 10), (24, 16), (36, 20)]), 5.0, 'sand')
        p.road(smooth([(-4, 8), (-4, -2)]), 4.2, 'sand')
        p.deck(-4, -2, 1.55, 17.0, 6.0)
        p.road(smooth([(-4, -6), (2, -14), (12, -20), (24, -24)]), 4.2, 'sand')
        p.plaza(0, 8, 9, 6, 'sand')
        p.plaza(16, -20, 8, 5.5, 'sand')
        p.landmarks = [
            {'name': 'Blackwater Pier', 'prop': 'pier_post', 'x': -4.0, 'y': -2.0},
            {'name': 'Reed Cape', 'prop': 'crystal_cluster', 'x': 16.0, 'y': -20.0},
            {'name': 'Wreck Point', 'prop': 'ship', 'x': 30.0, 'y': 4.0},
        ]
        p.prop('pier_post', -4.0, -2.0, 160)
        p.prop('crystal_cluster', 16.0, -20.0, 180)
        p.prop('ship', 30.0, 4.0, 400)
        p.place(-22, 14, 8.0, names_of(m, 0))
        p.place(18, -18, 8.0, names_of(m, 1))
        p.place(-4, -2, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'willow', 'count': 22, 'x': 0, 'y': -24, 'rx': 48, 'ry': 14, 'height': 300, 'spread': 1.4},
            {'id': 'crystal_cluster', 'count': 18, 'x': 0, 'y': 24, 'rx': 48, 'ry': 14, 'height': 150, 'spread': 1.4},
            {'id': 'rock_cliff_crag', 'count': 14, 'x': 0, 'y': 0, 'rx': 50, 'ry': 36, 'height': 230, 'spread': 1.5},
        ]
        p.hill(-48, 32, 26, 18, 7)
        p.hill(46, -32, 26, 18, 8)
        return p
    if v == 1:
        p.entry = (0, 28)
        p.exit = (0, -26)
        # Lake: broad water, three narrow isthmuses, a drowned shrine.
        p.pond(0, 4, 24, 16, 'lake')
        p.block_disc(0, 4, 22.5, 'water')
        p.road(smooth([(0, 32), (0, 22), (-2, 14), (2, 6), (-4, -2), (0, -12), (0, -20), (0, -30)]), 4.6, 'stone')
        p.deck(-2, 12, 1.5, 22.0, 5.4)
        p.deck(2, -6, 1.5, 20.0, 5.0)
        p.room(spline_blob(rng, 0, 2, 9, 7, 12, 0.1), 'stone')
        p.plaza(0, 22, 8, 5.5, 'stone')
        p.plaza(0, -18, 8, 5.5, 'stone')
        p.place(-8, 18, 8.0, names_of(m, 0))
        p.place(8, -14, 8.0, names_of(m, 1))
        p.place(0, 2, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Drowned Shrine', 'prop': 'arch', 'x': 0.0, 'y': 2.0},
            {'name': 'Abyss Bridge', 'prop': 'bridge', 'x': -2.0, 'y': 12.0},
            {'name': 'Water Gate', 'prop': 'gothic', 'x': 0.0, 'y': -18.0},
        ]
        p.prop('arch', 0.0, 2.0, 360)
        p.prop('bridge', -2.0, 12.0, 180)
        p.prop('gothic', 0.0, -18.0, 420, True)
        p.prop('brazier', -8.0, -8.0, 180)
        p.scatter += [
            {'id': 'crystal_cluster', 'count': 20, 'x': 0, 'y': 0, 'rx': 50, 'ry': 38, 'height': 150, 'spread': 1.6},
            {'id': 'standing_stone', 'count': 16, 'x': 0, 'y': 0, 'rx': 48, 'ry': 36, 'height': 260, 'spread': 1.5},
        ]
        return p
    p.entry = (0, 28)
    p.exit = (0, -26)
    # Sanctum: a drowned cathedral, flooded nave.
    p.room(smooth([(-20, 20), (-6, 24), (10, 20), (20, 12), (16, -2), (20, -14), (6, -20), (-8, -18), (-20, -12), (-24, 0)], 0.32, 2), 'stone')
    p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -18)]), 5.6, 'stone')
    p.pond(-12, 6, 7, 5, 'flood')
    p.block_disc(-12, 6, 6.4, 'water')
    p.pond(12, -6, 7, 5, 'flood')
    p.block_disc(12, -6, 6.4, 'water')
    for side in (-1, 1):
        for k in range(2):
            p.room(spline_blob(rng, side * 16, 10 - k * 16, 6, 5, 10, 0.12, k + side), 'stone')
            p.road(smooth([(0, 10 - k * 16), (side * 8, 10 - k * 16), (side * 15, 10 - k * 16)]), 3.4, 'stone')
    p.plaza(0, 10, 10, 7, 'stone')
    p.plaza(0, -12, 9, 6, 'stone')
    p.place(-16, 10, 8.0, names_of(m, 0))
    p.place(16, -6, 8.0, names_of(m, 1))
    p.place(0, -14, 9.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Drowned Altar', 'prop': 'gothic', 'x': 0.0, 'y': -14.0},
        {'name': 'Cloister Pool', 'prop': 'arch', 'x': -16.0, 'y': 10.0},
        {'name': 'Abyss Gate', 'prop': 'altar', 'x': 16.0, 'y': -6.0},
    ]
    p.prop('gothic', 0.0, -14.0, 450)
    p.prop('arch', -16.0, 10.0, 350, True)
    p.prop('altar', 16.0, -6.0, 270)
    p.prop('brazier', -8.0, -4.0, 180)
    p.prop('brazier', 8.0, 4.0, 180, True)
    p.scatter += [
        {'id': 'standing_stone', 'count': 18, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 260, 'spread': 1.5},
        {'id': 'crystal_cluster', 'count': 16, 'x': 0, 'y': 0, 'rx': 46, 'ry': 34, 'height': 150, 'spread': 1.4},
    ]
    return p


def _thanatos(m, rng):
    """tha_t - gallery, choir, tower: a vertical cathedral."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 56, 46)
    if v == 0:
        p.entry = (0, 28)
        p.exit = (0, -26)
        # Gallery: a long colonnade with chambers opening off it.
        p.room(smooth([(-8, 26), (6, 24), (10, 12), (8, 0), (10, -12), (6, -24), (-8, -22), (-10, -10), (-8, 2), (-10, 14)], 0.3, 2), 'stone')
        p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -20), (0, -28)]), 5.0, 'stone')
        for side in (-1, 1):
            for k in range(2):
                y = 14 - k * 22
                p.room(spline_blob(rng, side * 17, y, 7, 5.5, 10, 0.12, k + side), 'stone')
                p.road(smooth([(0, y), (side * 8, y), (side * 14, y)]), 3.2, 'stone')
        p.plaza(0, 0, 8, 6, 'stone')
        p.place(-16, 12, 8.0, names_of(m, 0))
        p.place(16, -10, 8.0, names_of(m, 1))
        p.place(0, -14, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Thanatos Gallery', 'prop': 'arch', 'x': 0.0, 'y': 0.0},
            {'name': 'Clockwork Saint', 'prop': 'clock', 'x': 16.0, 'y': -10.0},
            {'name': 'Silent Choir', 'prop': 'gothic', 'x': -16.0, 'y': 12.0},
        ]
        p.prop('arch', 0.0, 0.0, 380)
        p.prop('clock', 16.0, -10.0, 340, True)
        p.prop('gothic', -16.0, 12.0, 420)
        p.prop('brazier', -8.0, -8.0, 180)
        p.scatter += [
            {'id': 'standing_stone', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 260, 'spread': 1.5},
            {'id': 'ruin_pillar', 'count': 14, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 260, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (-24, 18)
        p.exit = (24, -18)
        # Choir: two arcs of stalls around an organ dais, water in the crypt stair.
        p.room(spline_blob(rng, 0, 0, 21, 15, 14, 0.08), 'stone')
        for i in range(2):
            a0 = 0.6 + i * 2.4
            p.road(smooth(arc_pts(0, 0, 17 - i * 4, 12 - i * 3, a0, a0 + 3.6, 18)), 3.8, 'stone')
        p.road(smooth([(-28, 22), (-16, 14), (-6, 6), (2, -2), (12, -10), (24, -16), (32, -22)]), 4.4, 'stone')
        p.pond(0, 0, 8, 6, 'flood')
        p.block_disc(0, 0, 7.6, 'water')
        p.plaza(-6, 8, 9, 6, 'stone')
        p.place(-12, 10, 8.0, names_of(m, 0))
        p.place(14, -8, 8.0, names_of(m, 1))
        p.place(0, 0, 9.0, names_of(m, 2), 2.0)
        p.landmarks = [
            {'name': 'Organ Dais', 'prop': 'altar', 'x': 0.0, 'y': 0.0},
            {'name': 'Choir Stalls', 'prop': 'arch', 'x': -12.0, 'y': 10.0},
            {'name': 'Belfry Stair', 'prop': 'gothic', 'x': 14.0, 'y': -8.0},
        ]
        p.prop('altar', 0.0, 0.0, 280)
        p.prop('arch', -12.0, 10.0, 350)
        p.prop('gothic', 14.0, -8.0, 430, True)
        p.prop('brazier', 8.0, 6.0, 180)
        p.scatter += [
            {'id': 'ruin_pillar', 'count': 20, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 270, 'spread': 1.5},
            {'id': 'standing_stone', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 260, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 28)
    p.exit = (0, -26)
    # Tower: a grand stair rising through three tiers of arcade.
    p.room(smooth([(-22, 22), (-8, 26), (8, 22), (22, 12), (18, -2), (22, -14), (8, -22), (-8, -20), (-20, -12), (-24, 2)], 0.32, 2), 'stone')
    p.road(smooth([(0, 30), (-6, 20), (6, 12), (-6, 2), (6, -8), (-2, -18), (0, -28)]), 5.0, 'stone')
    for i in range(3):
        p.plaza(-2 + i * 2, 14 - i * 12, 9, 6, 'stone')
        p.road(smooth([(-2 + i * 2, 14 - i * 12), (i % 2 and 10 or -10, 16 - i * 12)]), 3.4, 'stone')
    for i in range(6):
        a = i / 6 * math.tau + 0.6
        p.block_disc(math.cos(a) * 17, math.sin(a) * 13, 3.0, 'wall')
    p.place(-12, 14, 8.0, names_of(m, 0))
    p.place(12, -2, 8.0, names_of(m, 1))
    p.place(0, -16, 9.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Thanatos Throne', 'prop': 'gothic', 'x': 0.0, 'y': -16.0},
        {'name': 'Grand Stair', 'prop': 'clock', 'x': 0.0, 'y': 8.0},
        {'name': 'Tower Arch', 'prop': 'arch', 'x': 12.0, 'y': -2.0},
    ]
    p.prop('gothic', 0.0, -16.0, 500)
    p.prop('clock', 0.0, 8.0, 380, True)
    p.prop('arch', 12.0, -2.0, 360)
    p.prop('brazier', -8.0, 0.0, 190)
    p.prop('brazier', 8.0, 0.0, 190, True)
    p.scatter += [
        {'id': 'ruin_pillar', 'count': 22, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 280, 'spread': 1.5},
        {'id': 'standing_stone', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 260, 'spread': 1.4},
    ]
    return p


def _ice(m, rng):
    """ra_fild01 / ice_dun - tundra, frozen river, ice sanctum."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'open' if v == 0 else 'carved', 62, 48, spline_blob(rng, 0, 0, 60, 46, 15, 0.09, 1.9))
    if v == 0:
        p.entry = (-30, -22)
        p.exit = (32, 22)
        p.river(smooth([(-50, 2), (-34, 0), (-18, 4), (-2, 0), (14, 4), (30, 0), (48, 4)]), 7.0, 'frozen')
        p.road(smooth([(-36, -26), (-24, -18), (-12, -10), (0, -2), (12, 6), (24, 14), (36, 22)]), 5.0, 'snow')
        p.road(smooth([(0, -2), (0, 8), (-4, 18)]), 4.2, 'snow')
        p.deck(0, 2, 1.55, 15.0, 6.0)
        p.plaza(-2, 12, 9, 6, 'snow')
        p.plaza(-20, -18, 8, 5.5, 'stone')
        p.landmarks = [
            {'name': 'Frozen Ford', 'prop': 'bridge', 'x': 0.0, 'y': 2.0},
            {'name': 'Tundra Cairn', 'prop': 'standing_stone', 'x': -20.0, 'y': -18.0},
            {'name': 'Snow Shrine', 'prop': 'shrine_stone', 'x': 18.0, 'y': 24.0},
        ]
        p.prop('bridge', 0.0, 2.0, 170)
        p.prop('standing_stone', -20.0, -18.0, 280)
        p.prop('shrine_stone', 18.0, 18.0, 300, True)
        p.place(-20, -16, 8.0, names_of(m, 0))
        p.place(16, 14, 8.0, names_of(m, 1))
        p.place(0, 2, 8.0, names_of(m, 2))
        p.scatter += [
            {'id': 'pine', 'count': 24, 'x': 0, 'y': -24, 'rx': 50, 'ry': 16, 'height': 320, 'spread': 1.4},
            {'id': 'crystal_cluster', 'count': 20, 'x': 0, 'y': 22, 'rx': 50, 'ry': 16, 'height': 160, 'spread': 1.4},
            {'id': 'rock_cliff_crag', 'count': 16, 'x': 0, 'y': 0, 'rx': 52, 'ry': 38, 'height': 240, 'spread': 1.6},
        ]
        p.hill(-46, 34, 26, 18, 8)
        p.hill(46, -34, 26, 18, 9)
        return p
    if v == 1:
        p.entry = (0, 28)
        p.exit = (0, -26)
        # Ice cave: a frozen river through a cavern, shelves on both banks.
        p.river(smooth([(-14, 40), (-18, 24), (-12, 8), (-18, -8), (-12, -24), (-16, -38)]), 6.0, 'frozen')
        p.room(smooth([(-28, 20), (-14, 24), (-2, 18), (10, 22), (24, 16), (26, 4), (12, -2), (2, -10), (12, -18), (24, -24), (8, -28), (-8, -22), (-20, -12), (-28, 0)], 0.3, 2), 'ice')
        p.road(smooth([(-26, 18), (-14, 12), (-10, 2), (-14, -8), (-6, -16), (6, -20), (18, -16), (24, -6)]), 4.4, 'ice')
        p.deck(-13, 8, 0.1, 13.0, 5.4)
        p.deck(-15, -12, 0.1, 13.0, 5.0)
        p.plaza(-10, 2, 9, 6, 'ice')
        p.plaza(16, -14, 8, 5.5, 'ice')
        p.place(-16, 12, 8.0, names_of(m, 0))
        p.place(16, -14, 8.0, names_of(m, 1))
        p.place(-6, -18, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Frozen River', 'prop': 'bridge', 'x': -13.0, 'y': 8.0},
            {'name': 'Ice Shelf', 'prop': 'crystal_cluster', 'x': 16.0, 'y': -14.0},
            {'name': 'Glacier Gate', 'prop': 'arch', 'x': -16.0, 'y': 12.0},
        ]
        p.prop('bridge', -13.0, 8.0, 170)
        p.prop('crystal_cluster', 16.0, -14.0, 210)
        p.prop('arch', -16.0, 12.0, 350, True)
        p.prop('brazier', 6.0, 8.0, 180)
        p.scatter += [
            {'id': 'crystal_cluster', 'count': 24, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 170, 'spread': 1.5},
            {'id': 'stalagmite', 'count': 16, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 28)
    p.exit = (0, -26)
    # Ice sanctum: a frozen cathedral ringed by crystal spires.
    p.room(spline_blob(rng, 0, 0, 21, 15, 14, 0.08), 'ice')
    p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -20), (0, -28)]), 5.2, 'ice')
    p.pond(0, 0, 8, 6, 'frozenlake')
    p.block_disc(0, 0, 7.6, 'water')
    p.deck(0, 0, 0, 18.0, 5.6)
    for i in range(6):
        a = i / 6 * math.tau + 0.35
        p.room(spline_blob(rng, math.cos(a) * 16, math.sin(a) * 12, 5, 4, 8, 0.14), 'ice')
    p.plaza(-10, 10, 8, 6, 'ice')
    p.plaza(10, -10, 8, 6, 'ice')
    p.place(-10, 12, 8.0, names_of(m, 0))
    p.place(10, -12, 8.0, names_of(m, 1))
    p.place(0, 0, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Frost Altar', 'prop': 'altar', 'x': 0.0, 'y': -2.0},
        {'name': 'Crystal Choir', 'prop': 'crystal_cluster', 'x': 16.0, 'y': 6.0},
        {'name': 'Glacier Throne', 'prop': 'gothic', 'x': -14.0, 'y': -8.0},
    ]
    p.prop('altar', 0.0, -2.0, 280)
    p.prop('crystal_cluster', 16.0, 6.0, 220, True)
    p.prop('gothic', -14.0, -8.0, 430)
    p.prop('brazier', -8.0, 8.0, 190)
    p.prop('brazier', 8.0, -8.0, 190, True)
    p.scatter += [
        {'id': 'crystal_cluster', 'count': 26, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 170, 'spread': 1.5},
        {'id': 'stalagmite', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 210, 'spread': 1.4},
    ]
    return p


def _rachel(m, rng):
    """ra_san - cloister, nave, inner sanctuary."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 58, 46)
    if v == 0:
        p.entry = (0, 28)
        p.exit = (0, -26)
        # Nave: processional aisle, side chapels, a rose window courtyard.
        p.room(smooth([(-10, 26), (8, 24), (12, 12), (10, 0), (12, -12), (8, -24), (-10, -22), (-12, -10), (-10, 2), (-12, 14)], 0.3, 2), 'stone')
        p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -20), (0, -28)]), 5.4, 'stone')
        for i in range(3):
            y = 14 - i * 14
            p.room(spline_blob(rng, i % 2 and 18 or -18, y, 7, 5.5, 10, 0.12, i), 'stone')
            p.road(smooth([(0, y), (i % 2 and 10 or -10, y), (i % 2 and 15 or -15, y)]), 3.2, 'stone')
        p.plaza(0, 0, 9, 6, 'stone')
        p.place(-16, 14, 8.0, names_of(m, 0))
        p.place(16, -2, 8.0, names_of(m, 1))
        p.place(0, -14, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Rose Window', 'prop': 'arch', 'x': 0.0, 'y': 0.0},
            {'name': 'Rachel Cloister', 'prop': 'altar', 'x': 16.0, 'y': -2.0},
            {'name': 'Sanctuary Nave', 'prop': 'gothic', 'x': -16.0, 'y': 14.0},
        ]
        p.prop('arch', 0.0, 0.0, 380)
        p.prop('altar', 16.0, -2.0, 270, True)
        p.prop('gothic', -16.0, 14.0, 430)
        p.prop('brazier', -6.0, -10.0, 180)
        p.scatter += [
            {'id': 'ruin_pillar', 'count': 18, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 270, 'spread': 1.5},
            {'id': 'standing_stone', 'count': 14, 'x': 0, 'y': 0, 'rx': 42, 'ry': 30, 'height': 260, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (-26, 20)
        p.exit = (26, -18)
        # Twin wings: mirrored courts but with unequal lengths and a water court.
        p.room(smooth([(-30, 12), (-16, 18), (-2, 12), (10, 16), (22, 10), (28, 0), (18, -10), (4, -14), (-10, -10), (-24, -14), (-30, -2)], 0.32, 2), 'stone')
        p.road(smooth([(-32, 18), (-18, 12), (-4, 6), (8, 0), (20, -8), (30, -16)]), 4.6, 'stone')
        p.road(smooth([(-4, 6), (-2, 16), (2, 26)]), 3.6, 'stone')
        p.river(smooth([(-40, -6), (-24, -4), (-8, -6), (8, -2), (24, -6), (40, -2)]), 4.0, 'canal')
        p.span(0, -4, 0.16, 13.0, 6.4)
        p.plaza(0, 6, 9, 6, 'stone')
        p.place(-18, 10, 8.0, names_of(m, 0))
        p.place(18, -6, 8.0, names_of(m, 1))
        p.place(0, 16, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Mirror Court', 'prop': 'arch', 'x': 0.0, 'y': 6.0},
            {'name': 'Sanctuary Cloister', 'prop': 'gothic', 'x': 18.0, 'y': -6.0},
            {'name': 'Rachel Canal', 'prop': 'bridge', 'x': 0.0, 'y': -4.0},
        ]
        p.prop('arch', 0.0, 6.0, 370)
        p.prop('gothic', 18.0, -6.0, 430, True)
        p.prop('bridge', 0.0, -4.0, 170)
        p.prop('brazier', -8.0, 0.0, 180)
        p.scatter += [
            {'id': 'ruin_pillar', 'count': 20, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 270, 'spread': 1.5},
            {'id': 'willow', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 300, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 28)
    p.exit = (0, -26)
    # Inner: the sanctuary heart, a fountain court ringed with arcades.
    p.room(spline_blob(rng, 0, 0, 22, 16, 14, 0.08), 'stone')
    p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -20), (0, -28)]), 5.4, 'stone')
    p.pond(0, 0, 9, 6.5, 'fountain')
    p.block_disc(0, 0, 8.6, 'water')
    for i in range(6):
        a = i / 6 * math.tau + 0.4
        if i == 0:
            continue
        p.room(spline_blob(rng, math.cos(a) * 16, math.sin(a) * 12, 5.5, 4.5, 8, 0.14), 'stone')
        p.road(smooth([(math.cos(a) * 10, math.sin(a) * 7), (math.cos(a) * 14, math.sin(a) * 11)]), 3.0, 'stone')
    p.plaza(-8, 12, 8, 6, 'stone')
    p.plaza(8, -12, 8, 6, 'stone')
    p.place(-8, 12, 8.0, names_of(m, 0))
    p.place(8, -12, 8.0, names_of(m, 1))
    p.place(0, 0, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Sanctuary Fountain', 'prop': 'altar', 'x': 0.0, 'y': -2.0},
        {'name': 'Inner Cloister', 'prop': 'arch', 'x': 12.0, 'y': 6.0},
        {'name': 'Veiled Gate', 'prop': 'gothic', 'x': -12.0, 'y': -6.0},
    ]
    p.prop('altar', 0.0, -2.0, 290)
    p.prop('arch', 12.0, 6.0, 370, True)
    p.prop('gothic', -12.0, -6.0, 440)
    p.prop('brazier', -8.0, 8.0, 190)
    p.prop('brazier', 8.0, -8.0, 190, True)
    p.scatter += [
        {'id': 'ruin_pillar', 'count': 20, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 280, 'spread': 1.5},
        {'id': 'standing_stone', 'count': 14, 'x': 0, 'y': 0, 'rx': 44, 'ry': 32, 'height': 260, 'spread': 1.4},
    ]
    return p


def _biolabs(m, rng):
    """lhz_dun - specimen halls, crucible, stasis bays."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 58, 44)
    if v == 0:
        p.entry = (0, 26)
        p.exit = (0, -24)
        # 1F: specimen bays off a service corridor, fluid channels.
        p.room(smooth([(-7, 26), (7, 26), (8, 12), (6, 0), (8, -12), (7, -24), (-7, -24), (-8, -12), (-6, 0), (-8, 12)], 0.2, 2), 'tile')
        p.road(smooth([(0, 30), (0, 18), (0, 6), (0, -6), (0, -18), (0, -28)]), 5.0, 'tile')
        for side in (-1, 1):
            for k in range(2):
                y = 14 - k * 20
                p.room(spline_blob(rng, side * 18, y, 8, 5.5, 10, 0.1, k + side), 'tile')
                p.road(smooth([(0, y), (side * 10, y), (side * 14, y)]), 3.2, 'tile')
        p.river(smooth([(-40, 6), (-24, 4), (-10, 2), (4, 4), (20, 2), (36, 4)]), 3.2, 'fluid')
        p.span(0, 3, 1.56, 11.0, 6.0)
        p.plaza(0, 8, 9, 6, 'tile')
        p.place(-18, 12, 8.0, names_of(m, 0))
        p.place(18, -8, 8.0, names_of(m, 1))
        p.place(0, -14, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Specimen Bay', 'prop': 'tank', 'x': -18.0, 'y': 12.0},
            {'name': 'Sluice Gate', 'prop': 'grate', 'x': 0.0, 'y': 3.0},
            {'name': 'Culture Vat', 'prop': 'tank', 'x': 18.0, 'y': -8.0},
        ]
        p.prop('tank', -18.0, 12.0, 300)
        p.prop('grate', 0.0, 3.0, 250, True)
        p.prop('tank', 18.0, -8.0, 310)
        p.prop('brazier', -8.0, -6.0, 170)
        p.scatter += [
            {'id': 'crate', 'count': 18, 'x': 0, 'y': 0, 'rx': 36, 'ry': 26, 'height': 110, 'spread': 1.4},
            {'id': 'gears', 'count': 12, 'x': 0, 'y': 0, 'rx': 36, 'ry': 26, 'height': 200, 'spread': 1.3},
        ]
        return p
    if v == 1:
        p.entry = (-24, 20)
        p.exit = (24, -18)
        # 2F: specimen cells, a long gallery, a stasis chamber.
        p.room(smooth([(-26, 10), (-12, 14), (2, 10), (14, 14), (26, 8), (24, -4), (10, -10), (0, -16), (-12, -12), (-24, -16), (-30, -4)], 0.3, 2), 'tile')
        p.road(smooth([(-28, 14), (-14, 10), (0, 4), (12, 0), (24, -6), (30, -12)]), 4.6, 'tile')
        p.road(smooth([(0, 4), (2, -8), (0, -18)]), 3.8, 'tile')
        for i in range(5):
            x, y = (-22 + i * 11, 18 - (i % 2) * 6)
            p.room(spline_blob(rng, x, y, 5.0, 4.0, 8, 0.12), 'tile')
            p.road(smooth([(x * 0.4, y - 4), (x, y)]), 2.8, 'tile')
        p.plaza(0, 4, 9, 6, 'tile')
        p.place(-20, 12, 8.0, names_of(m, 0))
        p.place(20, -6, 8.0, names_of(m, 1))
        p.place(0, -14, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Stasis Pods', 'prop': 'tank', 'x': 0.0, 'y': 4.0},
            {'name': 'Observation Gallery', 'prop': 'arch', 'x': 20.0, 'y': -6.0},
            {'name': 'Clone Vats', 'prop': 'pods', 'x': -20.0, 'y': 12.0},
        ]
        p.prop('tank', 0.0, 4.0, 320)
        p.prop('arch', 20.0, -6.0, 360, True)
        p.prop('pods', -20.0, 12.0, 240)
        p.prop('brazier', 10.0, -10.0, 170)
        p.scatter += [
            {'id': 'tank', 'count': 16, 'x': 0, 'y': 0, 'rx': 38, 'ry': 26, 'height': 300, 'spread': 1.4},
            {'id': 'crate', 'count': 14, 'x': 0, 'y': 0, 'rx': 38, 'ry': 26, 'height': 110, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 26)
    p.exit = (0, -24)
    # Arcane: a burned-out lab ring around a ruptured core.
    p.room(spline_blob(rng, 0, 0, 22, 16, 14, 0.08), 'tile')
    p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -20), (0, -28)]), 5.0, 'tile')
    p.pond(0, 0, 9, 6.5, 'coolant')
    p.block_disc(0, 0, 8.6, 'water')
    for i in range(5):
        a = i / 5 * math.tau + 0.3
        p.room(spline_blob(rng, math.cos(a) * 17, math.sin(a) * 12, 5.5, 4.5, 8, 0.14), 'tile')
        p.road(smooth([(math.cos(a) * 10, math.sin(a) * 7), (math.cos(a) * 15, math.sin(a) * 11)]), 3.2, 'tile')
    p.plaza(-10, 12, 8, 6, 'tile')
    p.plaza(10, -12, 8, 6, 'tile')
    p.place(-10, 12, 8.0, names_of(m, 0))
    p.place(10, -12, 8.0, names_of(m, 1))
    p.place(0, 0, 10.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Ruptured Core', 'prop': 'gears', 'x': 0.0, 'y': -2.0},
        {'name': 'Coolant Pool', 'prop': 'tank', 'x': 12.0, 'y': 6.0},
        {'name': 'Arcane Lab', 'prop': 'arch', 'x': -12.0, 'y': -6.0},
    ]
    p.prop('gears', 0.0, -2.0, 300)
    p.prop('tank', 12.0, 6.0, 320, True)
    p.prop('arch', -12.0, -6.0, 370)
    p.prop('brazier', -8.0, 8.0, 190)
    p.scatter += [
        {'id': 'tank', 'count': 18, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 300, 'spread': 1.5},
        {'id': 'crate', 'count': 14, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 110, 'spread': 1.4},
    ]
    return p


def _biolabs_core(m, rng):
    """lhz_dun03 - the vanguard, the crucible."""
    v = m['variant']
    p = Plan(m['id'], m['name'], 'carved', 60, 46)
    if v == 0:
        p.entry = (-24, 20)
        p.exit = (24, -18)
        # Vanguard: security checkpoints, a courtyard, containment cells.
        p.room(smooth([(-28, 12), (-14, 18), (0, 12), (14, 16), (28, 10), (26, -2), (12, -8), (0, -14), (-14, -10), (-28, -6)], 0.3, 2), 'tile')
        p.road(smooth([(-30, 16), (-16, 12), (-2, 6), (10, 2), (22, -4), (30, -10)]), 4.8, 'tile')
        p.road(smooth([(-2, 6), (0, -6), (-4, -16)]), 3.8, 'tile')
        p.plaza(0, 6, 9, 6, 'tile')
        for i in range(4):
            p.block_disc(-18 + i * 12, -14 + (i % 2) * 6, 4.0, 'wall')
        p.place(-20, 12, 8.0, names_of(m, 0))
        p.place(20, -4, 8.0, names_of(m, 1))
        p.place(0, -14, 8.0, names_of(m, 2))
        p.landmarks = [
            {'name': 'Checkpoint', 'prop': 'grate', 'x': 0.0, 'y': 6.0},
            {'name': 'Containment Cells', 'prop': 'tank', 'x': -20.0, 'y': 12.0},
            {'name': 'Security Post', 'prop': 'arch', 'x': 20.0, 'y': -4.0},
        ]
        p.prop('grate', 0.0, 6.0, 260)
        p.prop('tank', -20.0, 12.0, 320)
        p.prop('arch', 20.0, -4.0, 370, True)
        p.prop('brazier', 8.0, -8.0, 180)
        p.scatter += [
            {'id': 'crate', 'count': 16, 'x': 0, 'y': 0, 'rx': 36, 'ry': 26, 'height': 110, 'spread': 1.4},
            {'id': 'tank', 'count': 14, 'x': 0, 'y': 0, 'rx': 36, 'ry': 26, 'height': 300, 'spread': 1.4},
        ]
        return p
    if v == 1:
        p.entry = (0, 28)
        p.exit = (0, -26)
        # Crucible: a blast furnace ring with catwalks.
        p.room(spline_blob(rng, 0, 0, 22, 16, 14, 0.08), 'tile')
        p.road(smooth([(0, 30), (0, 20), (0, 10), (0, 0), (0, -10), (0, -20), (0, -28)]), 5.0, 'tile')
        p.river(smooth([(-36, 8), (-22, 6), (-8, 8), (6, 4), (20, 8), (34, 4)]), 4.0, 'coolant')
        p.deck(-6, 7, 0.16, 11.0, 5.2)
        p.deck(12, 5.4, 0.16, 11.0, 5.2)
        p.pond(0, -2, 7, 5, 'core')
        p.block_disc(0, -2, 6.4, 'water')
        for i in range(4):
            p.room(spline_blob(rng, -18 + i * 12, 16 - (i % 2) * 32, 5.5, 4.5, 8, 0.12), 'tile')
        p.plaza(-8, 12, 8, 6, 'tile')
        p.plaza(8, -12, 8, 6, 'tile')
        p.place(-8, 12, 8.0, names_of(m, 0))
        p.place(8, -12, 8.0, names_of(m, 1))
        p.place(0, -2, 9.0, names_of(m, 2), 2.0)
        p.landmarks = [
            {'name': 'The Crucible', 'prop': 'gears', 'x': 0.0, 'y': -2.0},
            {'name': 'Coolant Run', 'prop': 'bridge', 'x': -6.0, 'y': 7.0},
            {'name': 'Catwalk', 'prop': 'arch', 'x': 12.0, 'y': 5.4},
        ]
        p.prop('gears', 0.0, -2.0, 330)
        p.prop('bridge', -6.0, 7.0, 170)
        p.prop('arch', 12.0, 5.4, 370, True)
        p.prop('brazier', -10.0, -8.0, 180)
        p.scatter += [
            {'id': 'tank', 'count': 16, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 300, 'spread': 1.5},
            {'id': 'crate', 'count': 14, 'x': 0, 'y': 0, 'rx': 40, 'ry': 28, 'height': 110, 'spread': 1.4},
        ]
        return p
    p.entry = (0, 28)
    p.exit = (0, -26)
    # 3F: a sealed vault of stasis pods around a central column.
    p.room(spline_blob(rng, 0, 0, 22, 17, 14, 0.09), 'tile')
    p.road(smooth([(0, 32), (0, 22), (0, 12), (0, 2), (0, -8), (0, -18), (0, -28)]), 5.2, 'tile')
    p.block_disc(0, 0, 6.0, 'wall')
    for i in range(8):
        a = i / 8 * math.tau + 0.2
        p.block_disc(math.cos(a) * 12, math.sin(a) * 9, 2.6, 'wall')
    p.plaza(0, 12, 9, 6, 'tile')
    p.plaza(0, -12, 9, 6, 'tile')
    p.place(-12, 10, 8.0, names_of(m, 0))
    p.place(12, -10, 8.0, names_of(m, 1))
    p.place(0, -18, 9.0, names_of(m, 2), 2.0)
    p.landmarks = [
        {'name': 'Stasis Core', 'prop': 'tank', 'x': 0.0, 'y': -2.0},
        {'name': 'Vault Door', 'prop': 'grate', 'x': 12.0, 'y': -10.0},
        {'name': 'Specimen Zero', 'prop': 'tank', 'x': -12.0, 'y': 10.0},
    ]
    p.prop('tank', 0.0, -2.0, 340)
    p.prop('grate', 12.0, -10.0, 260, True)
    p.prop('tank', -12.0, 10.0, 320)
    p.prop('brazier', -8.0, -10.0, 190)
    p.prop('brazier', 8.0, 10.0, 190, True)
    p.scatter += [
        {'id': 'tank', 'count': 18, 'x': 0, 'y': 0, 'rx': 40, 'ry': 30, 'height': 320, 'spread': 1.5},
        {'id': 'crate', 'count': 12, 'x': 0, 'y': 0, 'rx': 40, 'ry': 30, 'height': 110, 'spread': 1.4},
    ]
    return p


# --------------------------------------------------------------------------
# theme table
# --------------------------------------------------------------------------

PLANNERS = {
    'prontera-fields': _prontera_fields,
    'prontera-culvert': _prontera_culvert,
    'labyrinth-forest': _labyrinth,
    'byalan-dungeon': _byalan,
    'mjolnir-dead-pit': _mjolnir,
    'payon-forest': _payon_forest,
    'payon-cave': _payon_cave,
    'sunken-ship': _sunken_ship,
    'turtle-island': _turtle,
    'sograt-desert': _sograt,
    'phreeoni-sandpit': _sograt_rift,
    'ant-hell': _ant_hell,
    'pyramid-dungeon': _pyramid,
    'sphinx': _sphinx,
    'geffen-dungeon': _geffen_dungeon,
    'orc-village': _orc_village,
    'orc-dungeon': _orc_dungeon,
    'clock-tower': _clock_tower,
    'glast-heim': _glast_heim,
    'juno-field': _juno,
    'magma-dungeon': _magma,
    'abyss-lake': _abyss,
    'thanatos-tower': _thanatos,
    'ice-dungeon': _ice,
    'rachel-sanctuary': _rachel,
    'biolabs-2f': _biolabs,
    'biolabs-3f': _biolabs_core,
}

MATERIALS = {
    'prontera_meadow': FIELD_GROUND,
    'prontera_culvert': CISTERN_GROUND,
    'labyrinth_forest': ['lush', 'moss', 'forest_floor', 'mossy_cobblestone', 'cobble', 'stone'],
    'byalan_reef': SEA_GROUND,
    'mjolnir_mine': ['rocky_terrain_02', 'gravel', 'dirt', 'plank', 'clay', 'slate'],
    'payon_forest': FOREST_GROUND,
    'payon_cave': ['cobble', 'slate', 'dirt', 'stone', 'ashrock', 'limestone'],
    'sunken_ship': PLANK_GROUND,
    'turtle_island': ['coast_sand_01', 'limestone', 'cobble', 'stone', 'shallows', 'deep'],
    'sograt_desert': DESERT_GROUND,
    'sograt_rift': ['sand', 'clay', 'gravel', 'sandstone', 'coast_sand_01', 'water'],
    'ant_hell': ['clay', 'sand', 'dirt', 'gravel', 'ashrock', 'water'],
    'morroc_pyramid': ['sandstone', 'sand', 'cobble', 'stone', 'gravel', 'water'],
    'morroc_sphinx': ['sandstone', 'coast_sand_01', 'stone', 'sand', 'gravel', 'water'],
    'geffen_dungeon': ['slate', 'cobble', 'dirt', 'stone', 'moss', 'water'],
    'orc_village': ['dirt', 'grass', 'clay', 'plank', 'gravel', 'water'],
    'orc_dungeon': ['brick', 'cobble', 'slate', 'dirt', 'ashrock', 'water'],
    'clock_tower': ['plank', 'cobble', 'wood', 'stone', 'gravel', 'water'],
    'glast_heim': RUIN_GROUND,
    'juno_plateau': ['lush', 'grass', 'rocky_terrain_02', 'dirt', 'gravel', 'water'],
    'magma_volcano': ASH_GROUND,
    'abyss_lake': ['coast_sand_01', 'slate', 'stone', 'sand', 'shallows', 'deep'],
    'thanatos_tower': ['cobble', 'slate', 'stone', 'plank', 'gravel', 'water'],
    'ice_dungeon': SNOW_GROUND,
    'rachel_sanctuary': ['cobble', 'stone', 'sandstone', 'marble', 'gravel', 'water'],
    'biolabs_wing': ['stone', 'metal', 'cobble', 'tile', 'gravel', 'water'],
    'biolabs_core': ['metal', 'stone', 'cobble', 'tile', 'gravel', 'water'],
}

# Theme fallbacks keep every map renderable even before a bespoke plan lands.
DEFAULT_BIOME = {
    'prontera_meadow': 'prontera', 'prontera_culvert': 'cave', 'labyrinth_forest': 'labyrinth',
    'byalan_reef': 'cave', 'mjolnir_mine': 'cave', 'payon_forest': 'payon', 'payon_cave': 'cave',
    'sunken_ship': 'cave', 'turtle_island': 'payon', 'sograt_desert': 'sograt', 'sograt_rift': 'dune',
    'ant_hell': 'cave', 'morroc_pyramid': 'dune', 'morroc_sphinx': 'dune', 'geffen_dungeon': 'cave',
    'orc_village': 'payon', 'orc_dungeon': 'cave', 'clock_tower': 'cave', 'glast_heim': 'cave',
    'juno_plateau': 'prontera', 'magma_volcano': 'dune', 'abyss_lake': 'cave', 'thanatos_tower': 'cave',
    'ice_dungeon': 'cave', 'rachel_sanctuary': 'cave', 'biolabs_wing': 'cave', 'biolabs_core': 'cave',
}

FEATURE = {
    'prontera_meadow': 'water', 'prontera_culvert': 'water', 'labyrinth_forest': 'none',
    'byalan_reef': 'water', 'mjolnir_mine': 'none', 'payon_forest': 'water', 'payon_cave': 'none',
    'sunken_ship': 'water', 'turtle_island': 'water', 'sograt_desert': 'water', 'sograt_rift': 'water',
    'ant_hell': 'none', 'morroc_pyramid': 'none', 'morroc_sphinx': 'water', 'geffen_dungeon': 'water',
    'orc_village': 'water', 'orc_dungeon': 'water', 'clock_tower': 'water', 'glast_heim': 'water',
    'juno_plateau': 'water', 'magma_volcano': 'lava', 'abyss_lake': 'water', 'thanatos_tower': 'water',
    'ice_dungeon': 'ice', 'rachel_sanctuary': 'water', 'biolabs_wing': 'water', 'biolabs_core': 'water',
}


def make_plan(m):
    """Build the authored plan for one OVERHAUL_MAPS entry."""
    theme = m['theme']
    planner = PLANNERS.get(theme)
    if planner is None:
        raise SystemExit(f'No landscape planner for theme {theme} ({m["id"]})')
    seed = int.from_bytes(__import__('hashlib').sha256(m['id'].encode()).digest()[:4], 'little')
    rng = random.Random(seed)
    plan = planner(m, rng)
    plan.id = m['id']
    # Hunt pockets double as hunt-target labels; every destination names three.
    labels = [x.strip() for x in m['subtitle'].split('·') if x.strip()]
    while len(plan.places) < 3 and labels:
        label = labels[len(plan.places)]
        plan.places.append({'x': 0.0, 'y': 0.0, 'r': 9.0, 'label': label, 'weight': 1.0})
    plan.places = plan.places[:3]
    plan.name = m['name']
    plan.accent = MATERIALS.get(m['biome'], FIELD_GROUND)[5]
    plan.feature = FEATURE.get(m['biome'], 'water')
    plan.memo['seed'] = seed
    return plan


# --------------------------------------------------------------------------
# landscape -> geometry
# --------------------------------------------------------------------------


def silhouette_mask(plan, x, y, inflate=0.0):
    """Inside the field's outer silhouette (fields only)."""
    return point_in_poly(x, y, plan.silhouette)


def water_distance(plan, x, y):
    """Signed-ish distance to authored water bodies. 0 inside, grows outward."""
    best = 1e9
    for band in plan.water:
        d = dist_to_polyline(x, y, band['pts'])
        best = min(best, d - band['width'] / 2)
    for basin in plan.basins:
        dx = (x - basin['x']) / max(0.01, basin['rx'])
        dy = (y - basin['y']) / max(0.01, basin['ry'])
        k = math.hypot(dx, dy)
        # Approximate ellipse distance in world units.
        best = min(best, (k - 1) * min(basin['rx'], basin['ry']))
    return best


def bridge_cover(plan, x, y):
    """True when a deck or span covers this point, making water walkable."""
    for deck in list(plan.decks) + list(plan.spans):
        c, s = math.cos(-deck['angle']), math.sin(-deck['angle'])
        dx, dy = x - deck['x'], y - deck['y']
        lx = dx * c - dy * s
        ly = dx * s + dy * c
        if abs(lx) <= deck['length'] / 2 and abs(ly) <= deck['width'] / 2:
            return True
    return False


def road_distance(plan, x, y):
    best = 1e9
    for road in plan.roads:
        best = min(best, dist_to_polyline(x, y, road['pts']) - road['width'] / 2)
    return best


def obstacle_hit(plan, x, y, pad=0.0):
    for ob in plan.obstacles:
        kind = ob['kind']
        if 'circle' in ob:
            cx, cy, r = ob['circle']
            if math.hypot(x - cx, y - cy) <= r + pad:
                return kind
        elif 'rect' in ob:
            x0, y0, w, h = ob['rect']
            if x0 - pad <= x <= x0 + w + pad and y0 - pad <= y <= y0 + h + pad:
                return kind
        else:
            if point_in_poly(x, y, ob['pts']):
                return kind
    return None


def room_hit(plan, x, y, pad=0.0):
    for room in plan.rooms:
        if pad == 0:
            if point_in_poly(x, y, room['pts']):
                return True
        else:
            for px, py in room['pts']:
                if math.hypot(px - x, py - y) <= pad:
                    return True
            if point_in_poly(x, y, room['pts']):
                return True
    return False


def flood_fill(cells, sx, sy):
    """4-connected flood over a set of (x, y) cells."""
    seen = {(sx, sy)} if (sx, sy) in cells else set()
    stack = list(seen)
    while stack:
        x, y = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nxt = (x + dx, y + dy)
            if nxt in cells and nxt not in seen:
                seen.add(nxt)
                stack.append(nxt)
    return seen
