"""Bake the original class falcons and Ranger Warg into lossless 8-direction sheets.

Run: python scripts/import_hunter_falcons.py --source-dir /path/to/source-files
Expected paired .spr/.act names: hunter, sniper, ranger, ranger-warg.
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
    "ranger": ("owl", {"spr":"b447d7808d17b92e9a72f98a5c031e59508f026db88e90026d7e774bbb154a1b","act":"e7db2292f526f9a9baf5896c7aeb69b56ac2f018c1564cf4e6ec761a1cf1b6ff"}),
    "ranger-warg": ("况弊", {"spr":"939b2c8b2e96ac5d2a475c4cce0d3f129764426bea163f18c51b6e12104feaae","act":"c3a3930ad716bcb8392128e280ba0b1e810fb8ddb80bc10ca90c53a61a25d5d2"}),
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
    is_warg=key=="ranger-warg"
    layout=[6]*16+[10]*8+[7]*8+[1]*8 if is_warg else [8]*8+[1]*8
    if list(map(len,act["actions"])) != layout:
        raise ValueError(f"Unexpected {key} action layout")
    # Pinned EntityAction sets Warg IDLE=0, WALK=1, ATTACK=2.
    groups={"idle":(0,6,0),"walk":(1,6,6),"attack":(2,10,12)} if is_warg else {"idle":(0,8,0),"glide":(1,1,8)}
    w,h,origin=(240,136,(120,122)) if is_warg else (CELL,CELL,ORIGIN)
    atlas=Image.new("RGBA", (w*8,h*(22 if is_warg else 9)))
    for group,frames,row in groups.values():
        for direction in range(8):
            action=group*8+direction
            for frame, pose in enumerate(act["actions"][action]):
                sprite=paint(pose,indexed,rgba,(w,h),origin)
                box=sprite.getbbox()
                if not box or box[0]==0 or box[1]==0 or box[2]==w or box[3]==h:
                    raise ValueError(f"Companion art is empty or clipped: {key} {action} {frame}")
                atlas.alpha_composite(sprite,(direction*w,(row+frame)*h))
    path=output/(f"{key}.webp" if is_warg else f"{key}-falcon.webp")
    atlas.save(path,lossless=True,method=6)
    folder="阁胶磐" if is_warg else "捞蒲飘"
    data={"path":f"/assets/ro-companions/{path.name}","sha256":sha256(path.read_bytes()).hexdigest()}
    if is_warg:
        data.update(cell=[w,h],origin=list(origin))
        data["motions"]={name:{"row":row,"frames":frames,
            "frameDelayMs":[int(d*25) for d in act["delays"][group*8:(group+1)*8]]}
            for name,(group,frames,row) in groups.items()}
    else:
        data.update(idleFrameDelayMs=[int(d*25) for d in act["delays"][:8]],idleFrames=8,glideRow=8)
    data["sources"]={k:{"url":SOURCE+quote(f"{folder}/{asset}.{k}"),"sha256":expected[k]} for k in expected}
    return data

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
