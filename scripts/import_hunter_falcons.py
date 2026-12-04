"""Bake original Hunter/Sniper SPR+ACT into lossless 8-direction falcon sheets.

Run: python scripts/import_hunter_falcons.py --source-dir /path/to/four-files
Expected names: hunter.spr, hunter.act, sniper.spr, sniper.act.
The pinned source URLs are in the shipped metadata. Source originals are not
bundled or downloaded by the game.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import quote
from PIL import Image
from ro_sprite import paint, read_act, read_spr

SOURCE="https://raw.githubusercontent.com/linhan85/rAthenaCN_LeeClient/bc268afe2d9686a8d61c87d1821e0c75d1b6431d/data/sprite/"
PINS={
    "hunter": ("概", {"spr":"dce42bfa285251f17b7bd05ad824cb5f9f329ebf62ac1f0eb7f082f2e788dfae","act":"ac258085c313b566aa004a5a536a73578bd6a32033b7fb99331b2057dd83ad87"}),
    "sniper": ("概2", {"spr":"bb8e1419773b733e24ee26db3f646137885d3609dd78d4bd5a01d58d78af02f6","act":"8de02b554a4f618376377cfedbbf16d4050228ffd356577ffd46e7708b3971c6"}),
}
CELL=128
ORIGIN=(CELL//2,CELL//2)
RO=Path(__file__).resolve().parent.parent

def bake(key, source, output):
    asset, expected=PINS[key]
    parts={kind:(source/f"{key}.{kind}").read_bytes() for kind in expected}
    for kind, data in parts.items():
        if sha256(data).hexdigest()!=expected[kind]:
            raise ValueError(f"Unexpected {key}.{kind} hash")
    indexed, rgba=read_spr(parts["spr"])
    act=read_act(parts["act"])
    if list(map(len,act["actions"])) != [8]*8+[1]*8:
        raise ValueError(f"Unexpected {key} action layout")
    atlas=Image.new("RGBA", (CELL*8,CELL*9))
    for action, frames in enumerate(act["actions"]):
        for frame, pose in enumerate(frames):
            sprite=paint(pose,indexed,rgba,(CELL,CELL),ORIGIN)
            box=sprite.getbbox()
            if not box or any(n in (0,CELL) for n in box):
                raise ValueError(f"Falcon art is empty or clipped: {key} {action} {frame}")
            atlas.alpha_composite(sprite,((action%8)*CELL,(frame if action<8 else 8)*CELL))
    path=output/f"{key}-falcon.webp"
    atlas.save(path,lossless=True,method=6)
    return {"path":f"/assets/ro-companions/{path.name}","sha256":sha256(path.read_bytes()).hexdigest(),
        "idleFrameDelayMs":[int(d*25) for d in act["delays"][:8]],"idleFrames":8,"glideRow":8,
        "sources":{k:{"url":SOURCE+quote(f"捞蒲飘/{asset}.{k}"),"sha256":expected[k]} for k in expected}}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir",required=True,type=Path)
    parser.add_argument("--asset-dir",default=RO/"public/assets/ro-companions",type=Path)
    parser.add_argument("--manifest",default=RO/"src/hunter-falcon-atlas.json",type=Path)
    args=parser.parse_args()
    args.asset_dir.mkdir(parents=True,exist_ok=True)
    args.manifest.write_text(json.dumps({"cell":CELL,"origin":list(ORIGIN),
        "jobs":{k:bake(k,args.source_dir,args.asset_dir) for k in PINS}},indent=2)+"\n")

if __name__=="__main__":
    main()
