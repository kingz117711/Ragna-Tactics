"""Pack Blender-rendered RGBA frames into a lossless WebP sheet (Pillow)."""
from pathlib import Path
from PIL import Image
import sys

root = Path(sys.argv[1])
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("public/assets/renewal-blender")
out.mkdir(parents=True, exist_ok=True)
for cue in ("frost", "cloud", "solar"):
    sheet = Image.new("RGBA", (768, 768))
    for index in range(16):
        frame = Image.open(root / cue / f"{index:02}.png")
        if frame.mode != "RGBA" or frame.size != (192, 192):
            raise ValueError(f"Unexpected {cue} frame format")
        sheet.paste(frame, ((index % 4) * 192, (index // 4) * 192))
    sheet.save(out / f"{cue}.webp", format="WEBP", lossless=True, method=6)
