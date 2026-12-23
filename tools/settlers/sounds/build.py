#!/usr/bin/env python3
"""Settlers — builds the tablet's sound effects (web/games/settlers/sounds/*.mp3).

Each effect is layered from free recordings and sampled acoustic instruments; the list of
who made what is in web/games/settlers/sounds/CREDITS.md. The sources aren't kept in the
repo. To run this again (Ubuntu, Python with numpy + scipy, ffmpeg):

  apt-get install fluidsynth fluid-soundfont-gm sonic-pi-samples
  mkdir src && cd src
  npm pack com.mavrodiev.asset-library@1.4.0   # Freesound recordings -> unpack into mav/
  npm pack @fastmotion/sfx@0.7.0               # SFX Kit by Wyzowl    -> unpack into fm/
  python3 build.py <src folder> [only these sounds]
"""
import os, struct, subprocess, sys, tempfile
import numpy as np
from scipy import signal

SR = 44100
SRC = sys.argv[1]
ONLY = set(sys.argv[2:])
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/sounds')
MAV = os.path.join(SRC, 'mav/package/Sounds/')
FM = os.path.join(SRC, 'fm/package/sounds/')
SP = '/usr/share/sonic-pi/samples/'
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
rnd = np.random.default_rng(7)

# ---- tools: every clip is a stereo array [samples, 2] ------------------------------------
_cache = {}
def load(f):
    if f not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        _cache[f] = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
    return _cache[f]
mav = lambda f: load(MAV + f + '.ogg')
fm = lambda f: load(FM + f + '.flac')
sp = lambda f: load(SP + f + '.flac')

def cut(x, a, b, fin=0.002, fout=0.03):
    y = x[int(a * SR):int(b * SR)].copy()
    y = np.pad(y, ((0, int(b * SR) - int(a * SR) - len(y)), (0, 0)))
    n, m = int(fin * SR), int(fout * SR)
    y[:n] *= np.linspace(0, 1, n)[:, None]
    y[-m:] *= (np.linspace(1, 0, m) ** 2)[:, None]
    return y
def pitch(x, semis):  # like playing the tape faster or slower
    n = max(2, int(len(x) / 2 ** (semis / 12)))
    at = np.linspace(0, len(x) - 1, n)
    return np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def filt(x, kind, f, order=2):
    return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
lo = lambda x, f: filt(x, 'low', f)
hi = lambda x, f: filt(x, 'high', f)
def unit(x, db=0): return x / (np.abs(x).max() + 1e-9) * 10 ** (db / 20)
def fade(x, tail): return x * np.exp(-np.arange(len(x)) / SR / tail)[:, None]
def pan(x, p): return x * np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 1.414
def mix(length, *layers):  # layers: (at seconds, clip, dB)
    y = np.zeros((int(length * SR), 2))
    for at, x, db in layers:
        a = int(at * SR); n = min(len(x), len(y) - a)
        if n > 0: y[a:a + n] += x[:n] * 10 ** (db / 20)
    return y
def room(x, wet=0.12, size=0.25, bright=5000, tail=None):
    """a small wooden room (or a hall, with a bigger size)"""
    n = int(size * 3 * SR)
    ir = rnd.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR / size * 2.3)[:, None]
    ir = lo(hi(ir, 180), bright); ir[:int(0.004 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(0))
    y = np.pad(x, ((0, int((tail if tail is not None else size) * SR)), (0, 0)))
    w = np.stack([signal.fftconvolve(y[:, c], ir[:, c])[:len(y)] for c in (0, 1)], 1)
    return y + w * wet

# ---- acoustic instruments, sampled (FluidR3), played from a little list of notes ----------
PROG = dict(harp=46, guitar=24, glock=9, celesta=8, horn=60, tuba=58, strings=48, tremolo=44, pizz=45,
            cello=42, bass=43, timpani=47, taiko=116, bassoon=70, oboe=68, flute=73, marimba=12, sea=122, woodblock=115)
def notes(length, *ns, hall=0.35):  # ns: (at, length, instrument or 'drums', midi note, velocity 1-127)
    with tempfile.TemporaryDirectory() as tmp:
        chans, ev = {}, []
        for at, d, ins, n, v in ns:
            if ins != 'drums' and ins not in chans:
                chans[ins] = [c for c in range(16) if c != 9][len(chans)]
            c = 9 if ins == 'drums' else chans[ins]
            ev += [(int(at * 960), 1, bytes([0x90 | c, n, v])), (int((at + d) * 960), 0, bytes([0x80 | c, n, 0]))]
        head = [(0, -1, bytes([0xC0 | c, PROG[i]])) for i, c in chans.items()]
        head += [(0, -1, bytes([0xB0 | c, 91, 0])) for c in list(chans.values()) + [9]]  # our own room instead
        def var(n):
            out = [n & 127]
            while n > 127: n >>= 7; out.insert(0, (n & 127) | 128)
            return bytes(out)
        body, t = b'\0\xff\x51\x03' + (500000).to_bytes(3, 'big'), 0
        for at, _, b in sorted(head + ev, key=lambda e: e[:2]): body += var(at - t) + b; t = at
        body += b'\0\xff\x2f\0'
        mid, wav = tmp + '/a.mid', tmp + '/a.wav'
        open(mid, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(body)) + body)
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-r', str(SR), '-R', '0', '-C', '0', '-F', wav, SF2, mid], check=True, capture_output=True)
        x = load(wav); del _cache[wav]
    y = np.zeros((int(length * SR), 2)); n = min(len(x), len(y)); y[:n] = x[:n]
    m = int(min(0.35, length * 0.3) * SR); y[-m:] *= (np.linspace(1, 0, m) ** 2)[:, None]
    return room(y, hall, 1.1, 6500, 0.9) if hall else y

# ---- wood: a real knock on floorboards for the body, a struck block for the "tock" --------
BLOCKS = {k: notes(0.4, (0, 0.3, 'drums', n, 110), hall=0) for k, n in dict(stick=37, clave=75, high=76, low=77).items()}
BOARDS = [cut(mav('Effects/Footsteps/Footsteps-Floorboards'), t - 0.02, t + 0.2, fout=0.1) for t in (0.71, 1.84, 2.48, 3.02, 3.66)]
def knock(size=0.0, k=0):
    """a wooden game piece set down on a wooden board. size: 0 a small one, 1 a big one"""
    body = unit(hi(BOARDS[k % len(BOARDS)], 100 + 60 * (1 - size)), -4 + 4 * size)
    tock = unit(fade(pitch(BLOCKS['low'], -5 - 7 * size + rnd.uniform(-0.7, 0.7)), 0.045), -5)
    skin = unit(fade(pitch(fm('impacts/impact-light-firm' if size < 0.5 else 'impacts/impact-medium-firm'), -2 * size + rnd.uniform(-1, 1)), 0.08), -5)
    tick = unit(fade(lo(pitch(BLOCKS['stick'], -3 + rnd.uniform(-1, 1)), 5000), 0.012), -13)
    return mix(0.35, (0, body, 0), (0.0, tock, 0), (0, skin, 0), (0, tick, 0))
def die(v=0.0):
    """one die (small, hard) touching the table"""
    a = unit(fade(pitch(BLOCKS['clave'], -9 + rnd.uniform(-2.5, 2.5)), 0.012), -8)
    b = unit(fade(pitch(BLOCKS['low'], 2 + rnd.uniform(-2, 2)), 0.02), -7)
    c = unit(pitch(fm('foley/foley-plastic-touch'), rnd.uniform(-3, 1)), -5)
    d = unit(fade(pitch(fm('impacts/impact-light-firm'), rnd.uniform(-2, 2)), 0.05), -3)
    return mix(0.2, (0, a, 0), (0, b, 0), (0.001, c, 0), (0, d, 0)) * 10 ** (v / 20)
def card(s=0, quick=0.05):  # one card sliding off another: a quick start that dies away, so each is heard on its own
    x = pitch(fm('foley/foley-card-slide'), s)[int(0.03 * SR):]
    return unit(cut(x, 0, 0.26, 0.006, 0.08) * np.minimum(1, np.exp(-(np.arange(int(0.26 * SR)) / SR - 0.05) / quick))[:, None], -4)
flick = lambda s=0: unit(pitch(fm('foley/foley-card-touch'), s), -8)
paper = lambda s=0: unit(pitch(fm('foley/foley-paper-slide'), s), -6)

# ---- the sounds ---------------------------------------------------------------------------
SOUNDS = {}
def sound(name, loud, n=1, kbps=80):  # loud: target loudness (dB); n: how many takes
    def add(f): SOUNDS[name] = (loud, n, kbps, f); return f
    return add

@sound('tap', -27, 3)
def _(i): return room(unit(fade(knock(0.0, i), 0.05)), 0.06, 0.12)

@sound('road', -21, 4)       # a stick laid along the edge: one end, then the other
def _(i): return room(mix(0.4, (0, knock(0.1, i), -3), (0.055 + 0.012 * i, pitch(knock(0.0, i + 2), 2), -8)), 0.1, 0.16)

@sound('build', -19, 4)      # a house set down firmly, and settling
def _(i): return room(mix(0.5, (0, knock(0.8, i), 0), (0.075 + 0.01 * i, knock(0.3, i + 1), -13)), 0.12, 0.2)

@sound('ship', -21, 3)       # a wooden hull and a little water
def _(i): return room(mix(1.1, (0, knock(0.6, i), -2), (0.03, unit(lo(pitch(fm('everyday-props/props-splash'), -2 - i), 5200)), -9),
                           (0.12, unit(cut(mav('Soundscape/Bed/Bed-Stream'), 3 + 4 * i, 3.9 + 4 * i, 0.12, 0.6)), -15)), 0.1, 0.25)

@sound('hammer', -20, 4)     # a mallet on a wooden peg
def _(i):
    peg = unit(fade(pitch(BLOCKS['high'], -9 + i * 0.5), 0.05), -4)
    return room(mix(0.4, (0, knock(0.9, i), 0), (0, peg, 0), (0, unit(fade(pitch(BLOCKS['stick'], -2), 0.02), -9), 0)), 0.13, 0.22)

# the tumble is always the same length (js/dicepath.js): the dice touch down at these moments
TOUCH = [(0.578, 0), (1.02, -5), (1.326, -9), (1.53, -13)]
@sound('dice', -19, 4)
def _(i):
    ls = [(t, die(), -13 - rnd.uniform(0, 4)) for t in (0.02, 0.085, 0.13, 0.205, 0.26, 0.33)]  # shaken out of the hand
    for t, db in TOUCH:
        ls += [(t, die(), db), (t + rnd.uniform(0.018, 0.045), die(), db - 1.5), (t, unit(BOARDS[i], -8), db)]
        if db > -12: ls.append((t + rnd.uniform(0.09, 0.17), die(), db - 8))       # a corner catching
    ls.append((0.6, unit(lo(fm('foley/foley-wood-slide'), 3500)), -21))
    return room(mix(1.75, *ls), 0.12, 0.2)
@sound('land', -26, 3)       # they rock once more and lie still
def _(i): return room(mix(0.3, (0, die(), 0), (0.06 + 0.012 * i, die(), -7)), 0.1, 0.16)

@sound('card', -23, 3)       # drawn off the pile and laid down
def _(i): return room(mix(0.6, (0, card(-i, 0.07), 0), (0.27, unit(pitch(fm('appear-and-vanish/appear-flip-quick'), -2 - i)), -9), (0.33, flick(-3), 2)), 0.07, 0.14)
@sound('gain', -24, 3)       # cards dealt round the table
def _(i): return room(mix(0.75, *[x for k in range(3) for x in ((k * 0.15, card(1.5 - k + i * 0.4, 0.03), -k), (k * 0.15 + 0.075, flick(-2 - k), 1 - k))]), 0.07, 0.14)
@sound('steal', -22, 2)      # snatched, on tiptoe
def _(i):
    tip = notes(0.7, (0, 0.2, 'pizz', 55, 80), (0.13, 0.2, 'pizz', 51 - i, 74), hall=0.2)
    return mix(1.0, (0, card(3 + i), 0), (0.03, unit(pitch(fm('foley/foley-fabric-slide'), 3)), -6), (0.16, unit(tip), -7))
@sound('trade', -22, 3)      # cards both ways, and a knock to seal it
def _(i): return room(mix(0.85, (0, card(i * 0.5), 0), (0.21, card(-2.5), 0), (0.43, knock(0.35, i), -4)), 0.08, 0.16)
@sound('coin', -23, 2)
def _(i): return room(mix(1.0, (0, unit(pitch(fm('money/money-coin-drop'), -2 - i)), 0), (0.14, unit(pitch(fm('money/money-coin-drop'), -4)), -5), (0.24, card(-1), -4)), 0.08, 0.16)
@sound('offer', -23, 2)      # a polite knock-knock
def _(i): return room(mix(0.55, (0, knock(0.45, i), -1), (0.17, knock(0.45, i + 2), 0)), 0.14, 0.24)

@sound('turn', -25)          # a soft strum
def _(i): return notes(1.8, (0, 1.5, 'guitar', 55, 62), (0.07, 1.4, 'guitar', 60, 62), (0.14, 1.4, 'guitar', 64, 66), (0.21, 1.4, 'harp', 72, 60))
@sound('robber', -21)        # heavy feet and a grumble from the basses
def _(i): return mix(2.1, (0, notes(1.3, (0, 0.3, 'bass', 38, 100), (0, 0.3, 'bassoon', 38, 84), (0.3, 0.75, 'bass', 37, 104), (0.3, 0.7, 'bassoon', 37, 88), hall=0.25), 4),
                     (0, unit(BOARDS[1]), -10), (0.3, unit(BOARDS[2]), -8))

CHORD = [60, 64, 67]
@sound('start', -21, kbps=96)
def _(i): return notes(2.6, *[(k * 0.09, 2, 'harp', n, 74 + 3 * k) for k, n in enumerate([48, 55, 60, 64, 67, 72])],
                       *[(0.5, 1.4, 'horn', n, 62) for n in (55, 60, 64)], (0.5, 1.4, 'strings', 48, 60))
@sound('fanfare', -21, kbps=96)   # two horns
def _(i): return notes(2.0, (0, 0.17, 'horn', 60, 88), (0, 0.17, 'horn', 55, 80), (0.2, 0.17, 'horn', 60, 88), (0.4, 1.1, 'horn', 67, 96), (0.4, 1.1, 'horn', 64, 88), (0.4, 1.1, 'horn', 60, 80),
                       (0.4, 0.8, 'timpani', 48, 74), (0.4, 1.2, 'harp', 72, 70), (0.48, 1.1, 'harp', 76, 70), (0.56, 1, 'harp', 79, 70))
@sound('award', -20, kbps=96)
def _(i): return notes(3.3, (0, 0.2, 'horn', 55, 88), (0.2, 0.2, 'horn', 60, 90), (0.4, 0.2, 'horn', 64, 94), (0.6, 0.42, 'horn', 67, 98), (0.6, 0.42, 'horn', 60, 84),
                       (1.05, 0.2, 'horn', 65, 92), (1.05, 0.2, 'horn', 60, 80), (1.28, 1.6, 'horn', 72, 100), (1.28, 1.6, 'horn', 67, 90), (1.28, 1.6, 'horn', 64, 86),
                       *[(1.28, 1.6, 'strings', n, 82) for n in (48, 55, 60, 64)], (0.6, 0.4, 'timpani', 43, 72), (1.28, 1.2, 'timpani', 48, 92),
                       *[(1.32 + k * 0.07, 1.4, 'harp', n, 78) for k, n in enumerate((60, 64, 67, 72, 76, 79, 84))])
@sound('win', -19, kbps=96)
def _(i): return notes(5.6, *[(t, d, 'horn', n, v) for t, d, ns, v in ((0, .28, (55, 60), 90), (.3, .28, (60, 64), 92), (.6, .28, (64, 67), 96), (.9, .85, (67, 72), 102), (1.8, .28, (65, 69), 94), (2.1, .28, (67, 71), 98), (2.4, 2.4, (64, 67, 72), 106)) for n in ns],
                       *[(0.9, .85, 'strings', n, 84) for n in (48, 55, 64)], *[(1.8, .58, 'strings', n, 84) for n in (53, 57, 65)], *[(2.4, 2.5, 'strings', n, 92) for n in (48, 55, 60, 64, 72)],
                       (.9, .8, 'timpani', 48, 88), (1.8, .5, 'timpani', 43, 84), *[(2.1 + k * .06, .1, 'timpani', 43, 62 + 7 * k) for k in range(5)], (2.4, 1.6, 'timpani', 48, 104),
                       *[(2.45 + k * .075, 2, 'harp', n, 82) for k, n in enumerate((60, 64, 67, 72, 76, 79, 84, 88))])

SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
@sound('chime', -23, 11)     # harp, climbing: play('chime', 0..10)
def _(i): n = 60 + SCALE[i]; return notes(1.3, (0, 1.1, 'harp', n, 84), (0.0, 1.0, 'celesta', n, 42), (0.02, 1.1, 'harp', n + 7, 34), hall=0.3)

air = lambda s=0: unit(pitch(fm('whooshes/whoosh-slow-medium'), s))
@sound('whoosh', -24, 2)     # the camera taking off: wind, not a synth sweep
def _(i):
    gust = unit(cut(mav('Effects/Weather/Wind-Gust-Corridor'), 1 + i, 2.6 + i, 0.5, 0.9))
    return mix(1.7, (0, lo(air(-3 - i), 3800), 0), (0, lo(gust, 2500), -5))
@sound('slam', -14, 2, 96)   # something heavy hits the ground, and the ground answers
def _(i):
    return room(mix(2.4, (0, unit(cut(mav('Effects/Impacts/Thud-Heavy-Dirt'), 0.12, 0.42, fout=0.2)), 0), (0, unit(hi(pitch(BOARDS[i], -4), 60)), -2),
                    (0, unit(pitch(sp('drum_tom_lo_hard'), -3 - i)), -5), (0.02, unit(hi(cut(mav('Effects/Impacts/Rubble-Debris-Crash'), 0.02, 2.2, fout=1.6), 90)), -9)), 0.18, 0.45)
@sound('lurk', -20, 1, 96)   # something is coming
def _(i): return notes(2.7, (0, 0.5, 'tremolo', 43, 84), (0.45, 0.5, 'tremolo', 42, 88), (0.9, 1.3, 'tremolo', 39, 96), (0, 2.2, 'bass', 31, 88),
                       (0, 0.45, 'cello', 55, 66), (0.45, 0.45, 'cello', 54, 70), (0.9, 1.3, 'cello', 51, 80), (0, 0.5, 'taiko', 43, 62), (0.9, 0.8, 'taiko', 41, 80))
@sound('warhorn', -18, 1, 96)     # raiders off the coast
def _(i): return notes(2.8, (0, 0.55, 'horn', 45, 104), (0, 0.55, 'tuba', 38, 100), (0.5, 1.7, 'horn', 52, 116), (0.5, 1.7, 'horn', 45, 104), (0.5, 1.7, 'tuba', 38, 108), (0.5, 0.8, 'taiko', 41, 84), hall=0.5)
@sound('drum', -19, 3)       # a marching drum, boots under it
def _(i): return room(mix(0.6, (0, unit(cut(sp('drum_tom_lo_soft'), 0, 0.55, fout=0.3)), 0), (0.01, unit(BOARDS[i]), -7), (0, unit(fade(sp('drum_tom_mid_soft'), 0.12)), -9)), 0.16, 0.3)
@sound('pop', -18, 3, 96)    # a firework: the thump, then the crackle raining down
def _(i):
    crack = unit(hi(cut(mav('Soundscape/Details/Detail-Fire-Crackles'), 5.5 + 5 * i, 7.3 + 5 * i, 0.15, 1.1), 1200))
    boom = unit(hi(cut(mav('Effects/Moments/Boom-Low-Distant'), 0.02, 1.6, fout=1.2), 45))
    return room(mix(2.0, (0, boom, -4), (0, unit(pitch(sp('drum_tom_mid_hard'), -5 - i)), -6), (0, unit(pitch(cut(fm('celebration/celebration-fireworks'), 0.98, 2.6, fout=1.0), -i)), -2), (0.12, crack, -10)), 0.2, 0.6)

# ---- the island, all the time: two loops of different lengths, so it never quite repeats ----
def loop(x, length, lap):  # the end laps over the start, then a bit of both sides again so an mp3's padding can't be heard
    n, m, e = int(length * SR), int(lap * SR), int(0.5 * SR)
    y = x[:n].copy(); w = np.linspace(0, np.pi / 2, m)[:, None]
    y[:m] = y[:m] * np.sin(w) + x[n:n + m] * np.cos(w)
    return np.concatenate([y[-e:], y, y[:e]])
@sound('sea', -40, 1, 80)
def _(i):
    x = notes(40, (0, 40, 'sea', 60, 100), (0, 40, 'sea', 53, 80), hall=0)[int(2 * SR):]
    t = np.arange(len(x)) / SR
    swell = 0.78 + 0.15 * np.sin(2 * np.pi * t / 8.67) + 0.07 * np.sin(2 * np.pi * t / 5.2 + 1)  # both fit 26 s
    return loop(lo(hi(x, 90), 3200) * swell[:, None], 26, 3)
@sound('birds', -43, 1, 80)
def _(i): return loop(filt(mav('Soundscape/Bed/Bed-Forest-Birds-Wind'), 'high', 1900, 6), 27, 2)

# ---- even out the loudness (as an ear on a small speaker hears it) and write the files -----
def loudness(x):
    y = hi(x, 200) + 0.6 * hi(x, 1800)
    n = int(0.1 * SR); p = signal.fftconvolve((y ** 2).mean(1), np.ones(n) / n)
    return 10 * np.log10(p.max() + 1e-12)
def main():
    os.makedirs(OUT, exist_ok=True)
    for name, (loud, n, kbps, f) in SOUNDS.items():
        if ONLY and name not in ONLY: continue
        for i in range(n):
            x = f(i)
            x = x - x.mean(0)
            x = x * 10 ** ((loud - loudness(x)) / 20)
            top = np.abs(x).max()
            if top > 0.84: x = np.tanh(x / top * 1.3) / np.tanh(1.3) * 0.84      # keep the thump, round the peak
            e = np.where(np.abs(x).max(1) > 10 ** (-66 / 20))[0]
            if name not in ('sea', 'birds'):
                x = x[:e[-1] + 1]; m = min(len(x), int(0.02 * SR)); x[-m:] *= np.linspace(1, 0, m)[:, None]
            out = os.path.join(OUT, f'{name}{i + 1 if n > 1 else ""}.mp3')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', f'{kbps}k', out],
                           input=x.astype(np.float32).tobytes(), check=True)
            print(f'{os.path.basename(out):14} {len(x) / SR:5.2f}s  peak {np.abs(x).max():.2f}  loud {loudness(x):.0f}  {os.path.getsize(out) // 1024} KB')
main()
