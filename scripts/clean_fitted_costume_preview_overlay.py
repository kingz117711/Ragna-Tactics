"""Clean the confirmed preview-lettering pass from fitted wardrobe source assets.

The imported preview renderer put glyphs on transparent regions in one exact
RGBA value. Keep every other pixel unchanged; do not infer opaque pixels or
attempt to reconstruct parts of translucent artwork beneath an overlay. The
fitting coordinates and animation tracks are not modified.
"""
import argparse
import base64
from collections import defaultdict
import hashlib
import io
import json
from pathlib import Path
import re

from PIL import Image

MARK = (254, 254, 254, 45)
CLEAR = (0, 0, 0, 0)
FITTED = Path("public/assets/cosmetic-wardrobe")
TAVERN = Path("public/assets/tavern-37ce29448945")


def load_rgba(data):
    with Image.open(io.BytesIO(data)) as im:
        return im.convert("RGBA")


def strip_preview_letters(image):
    raw = image.tobytes()
    # Only 4-byte aligned RGBA pixels are candidates.
    pixels = memoryview(raw).cast("I")
    needle = memoryview(bytes(MARK)).cast("I")[0]
    hits = [i for i, value in enumerate(pixels) if value == needle]
    if not hits:
        return image, 0
    output = bytearray(raw)
    result = memoryview(output).cast("I")
    for i in hits:
        result[i] = 0
    return Image.frombytes("RGBA", image.size, bytes(output)), len(hits)


def encode(image, kind="PNG"):
    out = io.BytesIO()
    if kind == "WEBP":
        image.save(out, format=kind, lossless=True, exact=True, method=6)
    else:
        image.save(out, format=kind, optimize=True)
    return out.getvalue()


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def front_thumbnail(metadata, image):
    for key in ("6:idle0", "0:idle0", "6:idle1", "0:idle1"):
        action = metadata.get("actions", {}).get(key) or {}
        frames = action.get("frames") or []
        if action.get("framesByHost"):
            track = next((v for v in action["framesByHost"] if v is not None), None)
            frames = metadata["phaseTracks"][track][1] if track is not None else []
        candidates = []
        for index in dict.fromkeys(frames):
            if index is None or not metadata["poses"][index]:
                continue
            layers = [metadata["layers"][i] for i in metadata["poses"][index]]
            left = min(x for _, _, _, _, x, *_ in layers)
            top = min(y for _, _, _, _, _, y, *_ in layers)
            right = max(x + w for _, _, w, _, x, *_ in layers)
            bottom = max(y + h for _, _, _, h, _, y, *_ in layers)
            icon = Image.new("RGBA", (right - left, bottom - top))
            for sx, sy, w, h, x, y, *_ in layers:
                icon.alpha_composite(image.crop((sx, sy, sx + w, sy + h)), (x - left, y - top))
            # A hero thumbnail should show the main sprite, not a blank or very faint phase.
            alpha = icon.getchannel("A")
            crop = alpha.getbbox()
            if crop:
                candidates.append((sum(alpha.histogram()[96:]), icon.crop(crop)))
        if candidates:
            res = max(candidates, key=lambda c: c[0])[1]
            res.thumbnail((34, 34), Image.Resampling.LANCZOS)
            return res
    return None


def main(root, output):
    plan = defaultdict(int)

    def read(path):
        return (root / path).read_bytes()

    def write(path, data):
        dest = output / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)

    def edit_text(path, transform):
        prior = read(path).decode()
        update = transform(prior)
        if prior != update:
            write(path, update.encode())

    collection_src = read(Path("src/costume-collection.js")).decode()
    collection, _ = json.JSONDecoder().raw_decode(collection_src.split("Object.freeze(", 1)[1])
    registry_path = FITTED / "extra-accessories-v1.json"
    registry = json.loads(read(registry_path))
    records = registry["assets"]
    item_keys = {c["equippedKey"] for c in collection} | {key[6:-2] for key in records if key.startswith("piece-")}
    picker_map = json.loads(read(Path("src/wardrobe-picker-atlas.json")))
    picker_path = FITTED / "wardrobe-picker.webp"
    picker = load_rgba(read(picker_path))
    atlas_updates = {}
    cleaned_keys = set()

    for key in sorted(item_keys):
        for sex in ("m", "f"):
            layer_key = f"piece-{key}-{sex}"
            rec = records.get(layer_key)
            if rec is None:
                continue
            original = rec["image"]
            if original not in atlas_updates:
                old = load_rgba(read(FITTED / original))
                cleaned, removed = strip_preview_letters(old)
                update = None
                if removed:
                    png = encode(cleaned)
                    digest = hashlib.sha256(png).hexdigest()
                    name = f"atlas-{digest[:20]}.png"
                    write(FITTED / name, png)
                    update = (name, digest, len(png), removed, cleaned)
                atlas_updates[original] = update
            update = atlas_updates[original]
            if update is None:
                continue
            name, digest, length, removed, image = update
            rec.update(image=name, imageSha256=digest, imageBytes=length)
            plan["fieldRecords"] += 1
            cleaned_keys.add(key)
            tile = picker_map["icons"].get(layer_key)
            if tile is not None:
                md = json.loads(read(FITTED / rec["meta"]))
                art = front_thumbnail(md, image)
                if art is None:
                    raise ValueError(f"No front thumbnail for {layer_key}")
                size, columns = picker_map["tile"], picker_map["columns"]
                x, y = (tile % columns) * size, (tile // columns) * size
                picker.paste(CLEAR, (x, y, x + size, y + size))
                picker.alpha_composite(art, (x + (size - art.width) // 2, y + (size - art.height) // 2))
                plan["pickerTiles"] += 1

    swaps = {old: val[0] for old, val in atlas_updates.items() if val}
    plan["fieldAtlases"] = len(swaps)
    plan["fieldCostumes"] = len(cleaned_keys)
    plan["fieldPixels"] = sum(v[3] for v in atlas_updates.values() if v)
    if plan["fieldAtlases"]:
        write(registry_path, compact(registry).encode())
    if plan["pickerTiles"]:
        write(picker_path, encode(picker, "WEBP"))

    for path in sorted((root / TAVERN).glob("tavern-costum*.js")) + [root / TAVERN / "tavern-selected-costumes-v1.js"]:
        rel = path.relative_to(root)
        prior = read(rel).decode()
        src = re.search(r'"src":"data:image/png;base64,([A-Za-z0-9+/=]+)"', prior)
        updated = prior
        if src:
            old = load_rgba(base64.b64decode(src[1]))
            cleaned, removed = strip_preview_letters(old)
            if removed:
                plan["tavernEmbeddedAtlases"] += 1
                plan["tavernEmbeddedPixels"] += removed
                updated = updated[:src.start(1)] + base64.b64encode(encode(cleaned)).decode() + updated[src.end(1):]
        else:
            for old, new in swaps.items():
                if f'"sharedAtlas":"{old}"' in updated:
                    plan["tavernSharedAtlases"] += 1
                    updated = updated.replace(f'"sharedAtlas":"{old}"', f'"sharedAtlas":"{new}"')
        if updated != prior:
            write(rel, updated.encode())

    if plan["fieldAtlases"]:
        def headers(s):
            for old, new in swaps.items():
                s = s.replace("/assets/cosmetic-wardrobe/" + old, "/assets/cosmetic-wardrobe/" + new)
            return s
        edit_text(Path("public/_headers"), headers)
        edit_text(Path("src/styles/wardrobe.css"), lambda s: re.sub(r"wardrobe-picker\.webp\?v=(?:17|18)\b", "wardrobe-picker.webp?v=19", s))
        edit_text(Path("src/tavern.js"), lambda s: s.replace("costumeBatch=13", "costumeBatch=14"))
        edit_text(TAVERN / "map-v1.html", lambda s: s.replace("tavern-accessory-render-v2.js?costumes=16", "tavern-accessory-render-v2.js?costumes=17"))
        edit_text(TAVERN / "tavern-accessory-render-v2.js", lambda s: s.replace("fittedIds[name]+'.js';", "fittedIds[name]+'.js?v=2';")
                  .replace("tavern-costumes-batch-1.js';", "tavern-costumes-batch-1.js?v=2';"))
        # Old content-addressed files no longer referenced by any field catalog or
        # Tavern asset are reported so this migration doesn't leave duplicate payloads.
        other = set()
        for catalog in ("catalog.json", "source-catalog.json"):
            p = root / FITTED / catalog
            if p.exists():
                other.update(re.findall(r"atlas-[a-f0-9]{20}\.png", p.read_text()))
        remaining = {record["image"] for record in records.values()} | other
        removable = sorted(set(swaps) - remaining)
        print("removable", *removable, sep="\n")
    print(compact(dict(plan)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source_root", type=Path)
    parser.add_argument("output_root", type=Path)
    a = parser.parse_args()
    main(a.source_root, a.output_root)
