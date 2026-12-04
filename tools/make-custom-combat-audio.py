#!/usr/bin/env python3
"""Synthesize distinct Ragna Tactics-only cues; uses no recordings or input media."""
import hashlib
import json
import math
from pathlib import Path
import random
import struct
import wave

RATE = 22050
TAU = math.tau
ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'public/assets/ro-combat-audio/custom'

class Mix:
    def __init__(self, seconds, seed):
        self.seconds = seconds
        self.values = [0.] * round(seconds * RATE)
        self.random = random.Random(seed)

    def layer(self, onset, duration, sample, *, attack=.004, release=.046):
        lo = round(onset * RATE)
        for i in range(min(len(self.values)-lo, round(duration * RATE))):
            t = i/RATE
            fade = min(1., t/attack, (duration-t)/release)
            self.values[lo+i] += sample(t) * max(0., fade)

    def tone(self, start, duration, freq, end, gain, decay, index=.0, ratio=2.1):
        def synth(t):
            phase = TAU * (freq*t + .5*(end-freq)/duration*t*t)
            mod = index * math.exp(-3*t/duration) * math.sin(phase * ratio)
            return gain * math.sin(phase + mod) * math.exp(-decay*t)
        self.layer(start,duration,synth)

    def air(self, start, duration, gain, low, high, sweep=0.):
        slow = fast = 0.
        def synth(t):
            nonlocal slow, fast
            w = self.random.uniform(-1,1)
            progress = t/duration
            cut_l = low * (1. + sweep * progress)
            cut_h = high * (1. + sweep * progress)
            slow += (1-math.exp(-TAU*cut_l/RATE))*(w-slow)
            fast += (1-math.exp(-TAU*cut_h/RATE))*(w-fast)
            return gain*(fast-slow)*math.sin(math.pi*progress)**1.2
        self.layer(start,duration,synth)

    def bell(self, at, freq, strength, duration=.32, gloss=1.25):
        self.tone(at,duration,freq,freq*.997,strength,7.8,index=gloss,ratio=2.76)
        self.tone(at,duration*.67,freq*1.995,freq*2.01,strength*.22,12,index=.4)

    def encode(self, path, peak):
        n=len(self.values)
        # Remove DC, smooth only the cut edges, then normalize to a fixed -dB cap.
        mean=sum(self.values)/n
        data=[]
        for i,y in enumerate(self.values):
            gate=min(1.,i/(.007*RATE),(n-1-i)/(.027*RATE))
            data.append(math.tanh((y-mean)*1.33)*gate)
        target=peak/max(abs(x) for x in data)
        pcm=struct.pack('<'+'h'*n,*[round(y*target*32767) for y in data])
        with wave.open(str(path),'wb') as out:
            out.setnchannels(1); out.setsampwidth(2); out.setframerate(RATE); out.writeframes(pcm)

def flying_knee():
    m=Mix(.37,47)
    m.air(.01,.18,.75,130,5200,.45)
    m.tone(.045,.15,165,370,.23,9,index=2.2)
    m.tone(.143,.16,133,42,.85,22,index=2.3,ratio=1.8)
    m.tone(.148,.095,400,148,.32,24,index=1.1)
    m.air(.140,.11,1.3,600,5800,-.22)
    return m

def frost_weave():
    m=Mix(.72,113)
    m.air(0,.58,.28,750,5000,.25)
    m.tone(0,.28,188,138,.17,7,index=1.6)
    for i,(at,f) in enumerate([(.085,880),(.136,1175),(.199,1568),(.273,2093),(.342,2637)]):
        m.bell(at,f,.41 - i*.032,duration=.31,gloss=2.8)
    m.air(.2,.38,.15,5700,9300,-.28)
    return m

def kiss_stun():
    m=Mix(.50,521)
    m.air(.02,.09,.43,1000,3700,-.3)
    m.tone(.025,.12,255,480,.33,7,index=1.8,ratio=2)
    for at,f,amp in [(0.115,659,.31),(.17,987,.25),(.221,932,.21),(.275,784,.20)]:
        m.bell(at,f,amp,.19,.7)
    return m

def kaina():
    m=Mix(.66,947)
    m.air(.01,.49,.26,250,3250,.3)
    m.tone(.022,.50,145,242,.26,2.9,index=.92,ratio=2)
    m.tone(.061,.50,217,364,.19,3.8,index=.56)
    m.bell(.18,484,.28,.38,.9)
    m.bell(.28,727,.18,.31,.9)
    return m

def stars_union():
    m=Mix(.77,307)
    m.air(0,.50,.37,80,2500,.55)
    m.tone(.012,.63,138,55,.39,4.9,index=.6,ratio=1.9)
    m.tone(.05,.47,277,461,.23,3.4,index=1.6,ratio=2.7)
    m.tone(.07,.42,430,310,.19,4.6,index=1.1)
    for at,f in [(0.224,698),(.278,1047),(.353,1397)]:
        m.bell(at,f,.33,.37,1.7)
    return m

def shadow_shuriken():
    m=Mix(.49,811)
    for i,at in enumerate((.014,.083,.17)):
        m.air(at,.138,.7-i*.12,750,7800,-.4)
        m.tone(at,.12,1650-i*230,500-i*58,.41,14,index=1.8,ratio=2.87)
        m.tone(at+.045,.085,395-i*44,231-i*27,.24,16,index=1.7)
    m.air(.235,.18,.30,260,3100,-.35)
    return m

def pickypet_bite():
    m=Mix(.30,2141)
    m.tone(.014,.125,405,781,.54,11,index=.86,ratio=2)
    m.air(.059,.13,.94,185,4600,-.23)
    m.tone(.118,.142,302,109,.51,17,index=2.75,ratio=1.38)
    m.air(.119,.077,.33,1400,7000,-.2)
    m.bell(.135,948,.16,.118,1.6)
    return m

def novice_sword():
    m=Mix(.25,533)
    m.air(.007,.139,.82,370,7400,-.23)
    m.tone(.052,.09,714,286,.36,17,index=2.1,ratio=2.24)
    m.tone(.107,.116,165,89,.54,21,index=1.04)
    m.air(.114,.105,.66,900,3800,-.24)
    return m

def novice_guard():
    m=Mix(.31,731)
    m.air(.011,.09,.86,590,6600,-.28)
    m.tone(.031,.14,326,115,.53,11,index=1.7)
    m.tone(.04,.18,580,465,.38,11,index=2.8,ratio=1.42)
    m.bell(.112,513,.19,.18,2.2)
    return m

def smith_hammer():
    m=Mix(.42,919)
    m.air(.04,.138,.67,320,5200,.4)
    m.tone(.118,.132,160,55,.59,23,index=2.0)
    for f,amp in [(689,.42),(1307,.29),(2009,.18)]:
        m.bell(.127,f,amp,.28,2.8)
    m.air(.13,.135,.54,2800,8800,-.31)
    return m

def veil_dance():
    m=Mix(.64,139)
    for at in [0.,.121,.265]:
        m.air(at,.27,.31,440,5100,.23)
    m.tone(.025,.35,515,317,.22,4.5,index=.96)
    m.tone(.094,.39,347,575,.20,3.2,index=.65,ratio=3.1)
    m.bell(.230,1175,.28,.30,1.45)
    m.bell(.327,784,.19,.28,.9)
    return m

def star_mark():
    m=Mix(.35,127)
    m.air(.025,.14,.33,1200,8100,-.2)
    m.bell(.077,1568,.53,.258,2.3)
    m.bell(.134,2350,.20,.18,1.6)
    m.tone(.114,.17,784,971,.15,6,index=.54)
    return m

def solar_wrath():
    m=Mix(.64,377)
    m.air(.015,.35,.54,170,4800,.9)
    m.tone(.021,.28,82,263,.39,3.1,index=2.3,ratio=1.38)
    m.tone(.228,.34,270,65,.62,9.9,index=3.4)
    m.air(.226,.32,.9,270,7600,-.36)
    m.bell(.302,987,.20,.245,2.7)
    return m

def nova_kick():
    m=Mix(.40,2129)
    m.air(.013,.154,.70,340,3700,.23)
    m.tone(.071,.13,377,125,.43,13,index=2.4)
    m.tone(.133,.174,146,43,.73,16,index=2.6)
    m.bell(.138,1267,.34,.234,2.6)
    m.air(.139,.182,.56,880,6550,-.44)
    return m

def tail_swing():
    m=Mix(.32,43)
    m.air(.013,.233,.80,380,6200,.35)
    m.tone(.034,.127,252,534,.45,9,index=1.0)
    m.tone(.132,.11,758,301,.38,21,index=1.37)
    m.air(.166,.096,.72,2010,9000,-.18)
    return m

def spirit_beast():
    m=Mix(.62,977)
    m.tone(0,.45,101,67,.39,3.4,index=5,ratio=1.17)
    m.tone(.022,.395,147,97,.31,3.7,index=4.1,ratio=2.1)
    m.air(.017,.49,.59,210,4800,.4)
    m.tone(.24,.26,115,42,.59,14,index=2.5)
    m.air(.241,.30,.69,490,3800,-.25)
    return m

def spirit_mend():
    m=Mix(.67,4657)
    m.air(.0,.45,.19,470,4300,.12)
    m.tone(.02,.38,220,293,.15,3.8,index=.44)
    for at,f,amp in [(.073,524,.30),(.136,659,.34),(.205,784,.36),(.264,1048,.24)]:
        m.bell(at,f,amp,.33,.55)
    m.bell(.33,1318,.16,.30,.66)
    return m

def dance_vigour():
    m=Mix(.60,1663)
    for at, f in [(.014,185),(.157,232),(.309,284)]:
        m.tone(at,.125,f,f*.74,.49,13,index=1.4,ratio=1.6)
        m.air(at+.016,.122,.46,1000,6250,.24)
    m.bell(.218,620,.26,.28,.84)
    m.bell(.339,931,.31,.237,1.16)
    return m

def sorrow_dance():
    m=Mix(.74,367)
    m.air(0,.61,.38,310,3550,-.38)
    m.tone(.014,.57,440,277,.26,3.1,index=1.71)
    m.tone(.05,.53,349,233,.27,3.3,index=1.90,ratio=2.3)
    m.bell(.155,659,.29,.47,2.65)
    m.bell(.264,466,.21,.39,2.1)
    m.tone(.252,.41,136,73,.35,6.8,index=1.1)
    return m

# Only explicitly reviewed, custom gameplay identities; no Ragnarok recordings.
CUES = {
    'meteor_assault': (flying_knee,.58,.76,'air sweep with close flying-knee contact'),
    'ninja_ice': (frost_weave,.49,.73,'crystalline ascending weave and ice scatter'),
    'gypsy_card': (kiss_stun,.48,.72,'quick flutter into paired dizzy-chime accents'),
    'sl_kaina': (kaina,.50,.77,'soft rising spirit resonance'),
    'se_union': (stars_union,.56,.77,'astral converge, low pulse, and harmonized star bloom'),
    'kagerou_shuriken': (shadow_shuriken,.52,.75,'three staggered shadow blade passes'),
    'doram_bite': (pickypet_bite,.52,.75,'nimble chirp, air snap and softened chomp'),
    'novice_sword': (novice_sword,.50,.75,'short practice-blade sweep and point of contact'),
    'novice_guard': (novice_guard,.51,.75,'wooden block and compact guard resonance'),
    'smith_hammer': (smith_hammer,.56,.76,'hammer windup and three ringing metal partials'),
    'oboro_dance': (veil_dance,.50,.74,'layered silk air passes with veiled glints'),
    'star_mark': (star_mark,.49,.75,'focused star-stamp ping'),
    'solar_wrath': (solar_wrath,.58,.78,'surging flare windup and warm crack'),
    'sg_nova': (nova_kick,.56,.77,'close kick hit and quickly spreading astral rim'),
    'doram_tail': (tail_swing,.52,.75,'quick curled tail swing and whip snap'),
    'sh_beast': (spirit_beast,.55,.76,'gravelly spectral surge and low rush impact'),
    'sh_mend': (spirit_mend,.48,.73,'soft joined restoration chords and bright resolve'),
    'dance_of_vigour': (dance_vigour,.49,.75,'three rising dance steps with bright party accents'),
    'sorrow_dance': (sorrow_dance,.51,.74,'descending minor-turn dance and low curse bloom'),
}

def main():
    TARGET.mkdir(parents=True,exist_ok=True)
    assets=[]
    for id,(render,peak,gain,description) in CUES.items():
        mix=render()
        path=TARGET / (id+'.wav')
        mix.encode(path,peak)
        data=path.read_bytes()
        assets.append(dict(id=id,file=path.name,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),
          durationSeconds=len(mix.values)/RATE, gain=gain, description=description, origin='Ragna Tactics-only original synthesis'))
    (TARGET/'manifest.json').write_text(json.dumps(dict(origin='ragna-tactics-custom',format='PCM16 mono 22050 Hz',
      generator='tools/make-custom-combat-audio.py',inputs=[],assets=assets),indent=2)+'\n')
    # Runtime metadata lives outside public/ to remain importable in Node tests and Vite-free static builds.
    catalog={a['id']:dict(source='custom',description=a['description'],samples=[
      dict(file='custom/'+a['file'],delay=0,gain=a['gain'])]) for a in assets}
    (ROOT/'src/custom-combat-audio.json').write_text(json.dumps(catalog,indent=2)+'\n')

if __name__ == '__main__':
    main()
