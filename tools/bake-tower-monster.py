"""Losslessly remove unused atlas rows for the Tower's first-wave monster."""
from pathlib import Path
import json
from PIL import Image

root = Path(__file__).resolve().parent.parent
assets = root / "public/assets/dungeon-mobs"
record = json.loads((assets / "catalog.json").read_text())["1149"]
indices = {index for action in record["actions"][:24] for index in action["frames"]}
frames = [record["frames"][index] for index in indices]
w = max(frame["x"] + frame["width"] for frame in frames)
h = max(frame["y"] + frame["height"] for frame in frames)
assert (w, h) == (4069, 818)
original = Image.open(assets / "1149.webp").convert("RGBA")
out = root / "src/challenger-tower/baked/monster-1149.webp"
original.crop((0, 0, w, h)).save(out, "WEBP", lossless=True, method=5, exact=True)
cropped = Image.open(out).convert("RGBA")
for frame in frames:
    x, y = frame["x"], frame["y"]
    box = (x, y, x + frame["width"], y + frame["height"])
    assert original.crop(box).tobytes() == cropped.crop(box).tobytes()
print(f"{len(frames)} exact native frames verified; {original.size} -> {cropped.size}.")
