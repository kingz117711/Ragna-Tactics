#!/usr/bin/env python3
"""Compose deterministic, original PCM cues. No sample or melody inputs."""
from pathlib import Path
from math import pi, sin, exp
import hashlib, json, random, struct, wave

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/assets/ro-combat-audio/synthesized"
RATE = 22050
# (timbre, onset seconds, duration seconds, start/finish Hz, linear mix level)
# Retained original audio routes take precedence. These are not retouched RO clips.
SCORES = {
 "ac_owl": ("focused bow and precise stop",[("air",0,.15,830,225,.30),("wood",.15,.11,230,97,.62)]),
 "holy_light": ("small luminous pulse with three bright partials",[("bell",0,.39,784,784,.42),("bell",.091,.43,1174,1174,.25),("bell",.21,.39,1568,1568,.18)]),
 "th_throw_stone": ("audible pebbled contact after the 200ms arc",[("air",0,.16,370,110,.22),("earth",.20,.15,177,64,.71),("wood",.238,.091,260,142,.24)]),
 "pierce": ("lean steel shot through one target",[("air",0,.105,420,1250,.38),("metal",.105,.17,572,298,.68)]),
 "rune_mastery": ("etched rune tick and short controlled burst",[("glass",0,.11,658,920,.40),("bell",.09,.24,920,470,.36),("earth",.27,.22,124,47,.64)]),
 "shield_charge": ("armored rush followed by a broad rim clunk",[("air",0,.15,260,690,.41),("metal",.15,.19,220,75,.66),("wood",.169,.15,132,53,.41)]),
 "divine_protection_crusader": ("upright open shield chord",[("bell",0,.37,426,435,.40),("reed",.057,.58,572,575,.35),("bell",.12,.43,851,850,.26)]),
 "devotion": ("soft joined-tone tether",[("reed",0,.51,315,330,.49),("reed",.15,.55,441,485,.35),("bell",.29,.55,630,653,.19)]),
 "basilica": ("low sanctuary chord and short dome resonance",[("reed",0,.68,175,174,.40),("reed",.06,.64,266,263,.30),("bell",.18,.70,520,522,.31)]),
 "comet": ("descending body, heavy landing and ember tail",[("air",0,.37,1560,170,.38),("earth",.315,.42,145,31,.71),("spark",.43,.36,560,120,.42)]),
 "cast_cancel": ("brief rising cast cut sharply short",[("reed",0,.175,350,1230,.58),("wood",.17,.046,270,102,.55)]),
 "dispell": ("descending seal breaking into two dry particles",[("reed",0,.24,1080,530,.53),("glass",.15,.156,1390,738,.43),("air",.254,.13,740,250,.34)]),
 "magnetic_earth": ("low gathering field and gravel lock",[("reed",0,.37,64,170,.47),("earth",.13,.26,152,52,.59),("wood",.39,.11,120,73,.23)]),
 "double_casting": ("two paired arcane flicks, not extra damage events",[("glass",0,.30,790,1010,.44),("glass",.13,.32,906,1172,.55)]),
 "ankle_snare": ("corded setup and small spring closure",[("air",0,.09,340,160,.37),("metal",.13,.11,1180,390,.59),("wood",.158,.09,250,92,.40)]),
 "aimed_bolt": ("bow tension, release and one defined impact",[("reed",0,.13,530,737,.24),("air",.09,.19,1250,560,.44),("wood",.23,.13,292,109,.70)]),
 "mado_gear": ("distinct servo engagement with a rail catch",[("reed",0,.36,95,314,.50),("metal",.20,.16,258,138,.59),("metal",.36,.11,403,142,.33)]),
 "dark_illusion": ("vanish and reappear accent followed by blade contact",[("air",0,.16,990,141,.36),("reed",.05,.16,320,110,.28),("metal",.14,.14,620,252,.61)]),
 "venom_impression": ("radioed low toxin fizz, no weapon hit",[("reed",0,.38,192,176,.33),("spark",.062,.32,477,670,.42),("spark",.22,.18,330,125,.34)]),
 "cross_impact": ("two rapid blade edges, no copied Sonic Blow",[("metal",0,.15,511,270,.58),("air",.03,.14,1310,471,.37),("metal",.115,.162,777,318,.65)]),
 "rolling_cutter": ("three close spinning steel slices",[("air",0,.15,540,1360,.37),("metal",.09,.11,500,296,.49),("air",.14,.154,490,1172,.31),("metal",.247,.13,637,290,.56)]),
 "cross_ripper_slasher": ("charged blade release, travel low whistle and wide hit",[("metal",0,.15,381,225,.52),("air",.08,.31,180,1100,.48),("metal",.348,.23,540,145,.71)]),
 "raid": ("cloth rush and muted smoke contact",[("air",0,.23,331,73,.52),("earth",.08,.176,140,42,.48),("air",.145,.21,648,171,.36)]),
 "triangle_shot": ("three swift releases and closely staged contacts",[("air",0,.11,1112,437,.33),("air",.066,.11,1030,411,.33),("air",.132,.11,943,374,.33),("wood",.19,.091,318,109,.46),("wood",.256,.091,294,101,.44),("wood",.322,.11,252,98,.51)]),
 "full_strip": ("three different small metal clasps unseating",[("metal",0,.1,804,340,.47),("metal",.08,.14,594,363,.52),("metal",.178,.20,401,163,.62)]),
 "dissonance": ("deliberately clashing accord that resolves into noise",[("reed",0,.40,312,306,.50),("reed",.025,.37,341,344,.46),("air",.14,.30,720,280,.30)]),
 "tarot_card": ("paper flip and bright uncertain glint",[("air",0,.14,650,1292,.42),("wood",.12,.105,444,151,.42),("bell",.17,.39,1037,1037,.36)]),
 "echo_song": ("original gentle answering arpeggio, not the archived melody",[("reed",0,.38,311,311,.49),("reed",.145,.37,415,415,.42),("bell",.29,.42,466,466,.28)]),
 "slinging_arrow": ("sweeping wrist release, light shaft impact",[("air",0,.24,625,1430,.46),("wood",.22,.14,338,149,.61)]),
 "ugly_dance": ("off-beat heel shuffle with a rough flat accent",[("wood",0,.13,134,80,.55),("air",.078,.15,544,253,.41),("reed",.23,.33,217,198,.48)]),
 "swing_dance": ("original paired rhythmic accents following the bright rises",[("wood",0,.095,245,130,.39),("bell",0,.31,650,650,.36),("bell",.40,.31,973,973,.31),("wood",.49,.11,298,105,.51),("bell",.50,.36,817,817,.32)]),
 "acid_terror": ("one light vial break and a compact acidic sizzle",[("air",0,.17,483,612,.29),("glass",.155,.19,1600,400,.57),("spark",.205,.36,534,176,.63)]),
 "demonstration": ("cork, flask contact and a wider crackling burn",[("wood",0,.098,390,132,.54),("glass",.10,.22,928,372,.48),("earth",.22,.28,140,52,.57),("spark",.24,.49,688,195,.49)]),
 "summon_flora": ("leafy unfolding with a low growth chime",[("air",0,.47,355,677,.35),("earth",.065,.28,98,141,.42),("bell",.22,.47,564,581,.41)]),
 "cart_tornado": ("cart rattles through a turning air sweep",[("wood",0,.17,182,113,.46),("air",.06,.33,290,1100,.55),("metal",.175,.16,363,197,.53),("wood",.34,.15,172,93,.5)]),
 "cart_boost": ("wheel picks up speed in three spaced clicks",[("wood",0,.10,210,124,.41),("wood",.106,.09,259,146,.47),("wood",.175,.09,311,167,.52),("reed",.207,.266,96,273,.39)]),
 "cart_cannon": ("cart recoil and short ranged burst",[("metal",0,.095,450,210,.39),("earth",.075,.256,231,34,.81),("air",.105,.24,1025,400,.48),("earth",.275,.22,116,44,.48)]),
 "tiger_knuckle": ("paired fast knuckle cuts and a palm strike, not Fury",[("air",0,.115,431,894,.34),("wood",.07,.13,259,97,.49),("earth",.16,.22,191,55,.67)]),
 "tk_kick": ("sharp kick release and heel contact",[("air",0,.125,470,1069,.42),("wood",.103,.17,234,77,.67)]),
 "tk_roundhouse": ("wider circular whoosh and firm body impact",[("air",0,.248,360,1490,.51),("earth",.171,.18,301,62,.68)]),
 "gunslinger_pistol": ("isolated arcade attack burst with a dry mechanical tail",[("spark",0,.09,1610,270,.68),("earth",0,.14,259,62,.54),("metal",.125,.105,660,179,.25)]),
 "sn_bolt": ("uneven tiny bolt crackling up then dropping",[("spark",0,.20,510,1440,.45),("reed",.05,.172,361,645,.26),("spark",.20,.14,990,212,.43)]),
 "sn_heal": ("simple warm two-note recovery cue",[("bell",0,.31,494,494,.47),("bell",.127,.37,660,660,.38)]),
 "gun_tracking": ("quiet aiming latch and deep precision burst",[("metal",0,.088,718,217,.47),("metal",.16,.11,396,231,.32),("earth",.35,.28,202,33,.75),("spark",.35,.20,1190,271,.44)]),
 "ninja_kagebunshin": ("two soft mirror swaps and trailing air",[("air",0,.30,393,938,.48),("reed",.073,.25,457,285,.24),("air",.18,.29,692,179,.4)]),
 "tk_counter": ("planted leg tick and rising heel return",[("wood",0,.087,205,103,.41),("air",.08,.16,351,1200,.39),("earth",.203,.17,263,74,.72)]),
 "sl_eske": ("low spirit bond with an upward warped close",[("reed",0,.37,203,289,.47),("bell",.114,.39,415,349,.35),("air",.20,.24,775,465,.27)]),
 "sr_soulcollect": ("three small spirit pulls drawn into lower resonance",[("glass",0,.18,1263,543,.35),("glass",.115,.18,1065,485,.36),("glass",.23,.19,922,395,.38),("reed",.34,.43,308,184,.45)]),
}

def render(skill, notes):
    rng = random.Random(int(hashlib.sha256(skill.encode()).hexdigest()[:16], 16))
    length = round((max(t + d for _,t,d,*_ in notes)+.025) * RATE)
    buf = [0.0] * length
    for kind, at, duration, f0, f1, amp in notes:
        prev = phase = 0.
        for j in range(round(duration * RATE)):
            t = j/RATE
            q = t/duration
            phase += 2*pi*(f0+(f1-f0)*q)/RATE
            noise = rng.uniform(-1,1)
            prev += .115*(noise-prev)
            if kind=="air": raw=.62*(noise-prev)+.36*sin(phase)*prev+.17*sin(phase)
            elif kind=="spark": raw=(noise-prev)*(.62+.35*sin(phase))+.22*sin(phase*1.7)
            elif kind=="wood": raw=.62*sin(phase)+.24*sin(phase*1.77)+.23*prev+noise*.09
            elif kind=="earth": raw=.68*sin(phase)+.33*prev+.11*(noise-prev)
            elif kind=="metal": raw=.43*sin(phase)+.22*sin(phase*2.37)+.21*sin(phase*3.09)+.18*noise
            elif kind=="reed": raw=.65*sin(phase)+.17*sin(phase*2)+.12*sin(phase*3)
            elif kind=="glass": raw=.44*sin(phase)+.22*sin(phase*2.03)+.25*sin(phase*3.73)+.1*noise
            else: raw=.68*sin(phase)+.23*sin(phase*2.01)+.12*sin(phase*4.16)
            fade_in = min(1, t/(.015 if kind=="reed" else .008 if kind=="air" else .003))
            decay = exp(-q*(3.15 if kind in {"earth","metal","wood","spark"} else 1.65))
            buf[round(at*RATE)+j] += amp*fade_in*decay*min(1,(1-q)*13)*raw
    peak = max(abs(x) for x in buf)
    pcm = struct.pack("<"+"h"*length, *(round(32767*.67*x/peak) for x in buf))
    return pcm,length

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    manifest={"origin":"ragna-tactics-synthesized-skill-cues","sourceInputs":[],"sampleRate":RATE,"assets":[]}
    catalog={}
    for skill,(label,notes) in SCORES.items():
        name=skill+".wav"
        path=OUT/name
        pcm,length=render(skill,notes)
        with wave.open(str(path),"wb") as out:
            out.setnchannels(1);out.setsampwidth(2);out.setframerate(RATE);out.writeframes(pcm)
        data=path.read_bytes()
        manifest["assets"].append({"skill":skill,"file":name,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest(),
            "durationSeconds":round(length/RATE,6)})
        catalog[skill]={"description":label,"samples":[{"file":"synthesized/"+name,"delay":0,"gain":.67}]}
    (OUT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    (ROOT/"src/synthesized-skill-audio.json").write_text(json.dumps(catalog,indent=2)+"\n")

if __name__=="__main__": main()
