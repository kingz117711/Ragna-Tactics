"""Guard the task-01 "clear actor visibility" rule for authored world-art fields.

The renderer depth-sorts scenery and actors by world x+y, so a prop that sits
*in front of* an anchor (larger x+y) and is tall enough to cover it on screen
will hide the actor that hunts there. This verifier reproduces the renderer's own
iso projection and prop width (height * sprite aspect) and fails if any tall prop
covers an anchor cell, so a sightline regression cannot ship silently.

    python3 scripts/verify_world_art_sightlines.py            # check all assigned
    python3 scripts/verify_world_art_sightlines.py meadow-west
"""
import argparse
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WORLD_ART = ROOT / 'public/assets/world-art'
PROPS = WORLD_ART / 'props'

# Assigned task-01 fields that are authored world-art (imported fields are covered
# by tests/prontera-fields.test.js). meadow-west is the West Prontera Cloverfield.
ASSIGNED = ['meadow-west']

# Tall props start around this height; shorter ones cannot cover a standing actor.
TALL = 120


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def relief_sampler(relief):
    nx, ny = relief['nx'], relief['ny']
    ex, ey = relief['extent']
    step_x = 2 * ex / (nx - 1)
    step_y = 2 * ey / (ny - 1)

    def elevation(x, y):
        ix = int(round((x + ex) / step_x))
        iy = int(round((y + ey) / step_y))
        ix = max(0, min(nx - 1, ix))
        iy = max(0, min(ny - 1, iy))
        return relief['tenths'][iy * nx + ix] / 10

    return elevation


def aspect(prop_id, cache):
    if prop_id not in cache:
        with Image.open(PROPS / f'{prop_id}.webp') as im:
            cache[prop_id] = im.width / im.height
    return cache[prop_id]


def project(x, y, elevation):
    return (x - y) * 22, (x + y) * 11 - elevation(x, y)


def prop_covers(prop, anchor, elevation, aspect_cache):
    """True if a prop drawn after (in front of) the anchor covers its screen point."""
    prop_depth = prop['x'] + prop['y']
    anchor_depth = anchor[0] + anchor[1]
    if prop_depth - anchor_depth <= 0.9:
        return False  # prop is behind the anchor; the anchor is drawn last
    px, py = project(prop['x'], prop['y'], elevation)
    qx, qy = project(anchor[0], anchor[1], elevation)
    height = prop['height']
    width = height * aspect(prop['id'], aspect_cache)
    left, right = px - width * 0.5, px + width * 0.5
    top, bottom = py - height * 0.94, py + height * 0.06
    return left <= qx <= right and top <= qy <= bottom


def anchors_for(map_id, layout, fields):
    anchors = [('arrival', layout['entry']['x'], layout['entry']['y'])]
    for hunt in layout['hunts']:
        anchors.append((hunt['label'], hunt['x'], hunt['y']))
    field = fields.get(map_id)
    if field:
        anchors.append(('camp', field['deploy']['x'], field['deploy']['y']))
    return anchors


def verify_map(map_id):
    art = WORLD_ART / map_id
    layout = load(art / 'layout.json')
    recipe = load(art / 'surface.json')
    fields = load(ROOT / 'src/dungeon-fields.json')
    elevation = relief_sampler(recipe['relief'])
    aspect_cache = {}
    anchors = anchors_for(map_id, layout, fields)
    offenders = []
    for prop in recipe['objects']:
        if not prop.get('id') or prop['height'] < TALL:
            continue
        for label, ax, ay in anchors:
            if prop_covers(prop, (ax, ay), elevation, aspect_cache):
                offenders.append({
                    'map': map_id,
                    'anchor': label,
                    'prop': prop['id'],
                    'x': round(prop['x'], 1),
                    'y': round(prop['y'], 1),
                    'height': round(prop['height'], 1),
                })
    return map_id, anchors, offenders


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('ids', nargs='*', default=ASSIGNED)
    args = parser.parse_args()
    total = 0
    for map_id in args.ids:
        map_id, anchors, offenders = verify_map(map_id)
        total += len(offenders)
        status = 'OK' if not offenders else f'{len(offenders)} occluding prop(s)'
        print(f'{map_id}: {len(anchors)} anchors checked, {status}')
        for off in offenders:
            print(f"   {off['anchor']} hidden by {off['prop']} "
                  f"@({off['x']},{off['y']}) h={off['height']}")
    if total:
        raise SystemExit(f'Sightline check failed: {total} prop(s) hide an anchor.')
    print(f'Verified sightlines for {len(args.ids)} authored field(s).')


if __name__ == '__main__':
    main()
