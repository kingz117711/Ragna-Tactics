"""Offline integrity check for the committed imported map pilot."""
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/'tools/imported-maps/assets.json').read_text())
for entry in manifest['files']:
    file=ROOT/entry['path']
    raw=file.read_bytes()
    if len(raw)!=entry['bytes'] or hashlib.sha256(raw).hexdigest()!=entry['sha256']:
        raise SystemExit('Imported asset mismatch: '+entry['path'])
fields=json.loads((ROOT/'src/imported-map-data.json').read_text())
for id,source in manifest['sources'].items():
    scene=json.loads((ROOT/'public/assets/imported-maps'/id/'scene.json').read_text())
    field=fields[id]
    if scene['source']!=source or not field['walk'] or len({len(row) for row in field['walk']})!=1:
        raise SystemExit('Invalid source registration: '+id)
    if (ROOT/'public/assets/imported-maps'/id/'ground.bin').stat().st_size!=scene['groundVertices']*32:
        raise SystemExit('Invalid triangle buffer: '+id)
print(f"Verified {len(manifest['files'])} imported assets across {len(fields)} pilot maps.")
