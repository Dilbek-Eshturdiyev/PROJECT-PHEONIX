"""Soundtrack for the explainer: music bed + sound design, all synthesised here (no samples, no voice).

usage: python3 audio.py cues.json out.wav
cues.json comes from `node render.js cues cues.json` and holds the scene's timing, so every whoosh,
hit and click lands on the frame it belongs to.
"""
import json
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
rng = np.random.default_rng(7)


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def env_ad(n, a, d, curve=4.0):
    """attack (s), exponential decay (s) envelope of n samples"""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), np.exp(-(t - a) * curve / max(d, 1e-4)))
    return e


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)


def svf_sweep(x, f0, f1, q=0.7, curve=1.0):
    """state-variable band-pass whose centre moves f0 -> f1 (exponential), per sample"""
    n = len(x)
    k = (np.arange(n) / max(n - 1, 1)) ** curve
    f = f0 * (f1 / f0) ** k
    g = 2 * np.sin(np.pi * np.minimum(f, SR / 6) / SR)
    damp = 1 / q
    low = band = 0.0
    out = np.empty(n)
    for i in range(n):
        high = x[i] - low - damp * band
        band += g[i] * high
        low += g[i] * band
        out[i] = band
    return out


def pan(x, p):
    """p in -1..1 (scalar or array) -> stereo (n,2) with constant power"""
    a = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1)


# ------------------------------------------------------------------ sound effects
def sfx_whoosh(dur=0.6, f0=300, f1=4500, hi=False):
    n = int(dur * SR)
    noise = rng.standard_normal(n)
    up = svf_sweep(noise, f0, f1, q=1.4, curve=0.8)
    t = np.linspace(0, 1, n)
    e = np.sin(np.pi * t ** 0.75) ** 2.2
    x = up * e
    x = x / (np.abs(x).max() + 1e-9)
    return pan(x, np.linspace(-0.7, 0.7, n)) * (0.55 if not hi else 0.4)


def sfx_swish():
    return sfx_whoosh(0.32, 1200, 7000, hi=True) * 0.8


def sfx_hit(vol=1.0):
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    f = 42 + 110 * np.exp(-t * 28)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2)
    click = hp(rng.standard_normal(n), 2500) * np.exp(-t * 90) * 0.5
    crack = bp(rng.standard_normal(n), 400, 3000) * np.exp(-t * 18) * 0.35
    x = np.tanh((body + click + crack) * 1.6)
    return pan(x, 0) * 0.8 * vol


def sfx_boom():
    n = int(3.0 * SR)
    t = np.arange(n) / SR
    f = 30 + 45 * np.exp(-t * 6)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, 0.01, 2.6, 3.5)
    air = lp(rng.standard_normal(n), 900) * env_ad(n, 0.02, 1.4, 4) * 0.5
    return pan(np.tanh((body + air) * 1.4), 0) * 0.85


def sfx_down():
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 2.4) + 28
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, 0.005, 1.1, 3)
    return pan(np.tanh(x * 1.5), 0) * 0.7


def sfx_riser(dur=1.5):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    noise = rng.standard_normal(n)
    sw = svf_sweep(noise, 400, 9000, q=2.0, curve=2.0)
    sw /= np.abs(sw).max() + 1e-9
    tone_f = 180 * (4 ** (t ** 2))
    tone = np.sin(2 * np.pi * np.cumsum(tone_f) / SR) * 0.25 + np.sin(2 * np.pi * np.cumsum(tone_f * 1.5) / SR) * 0.12
    e = t ** 2.4
    x = (sw * 0.7 + tone) * e
    # tremolo that speeds up, a classic build
    trem = 0.75 + 0.25 * np.sin(2 * np.pi * np.cumsum(4 + 20 * t) / SR)
    x = x * trem
    return pan(x, np.sin(t * 9) * 0.3) * 0.55


def sfx_click(vol=1.0):
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 120) * 0.6
    x += hp(rng.standard_normal(n), 3000) * np.exp(-t * 600) * 0.6
    x += np.sin(2 * np.pi * 520 * t) * np.exp(-t * 70) * 0.35
    return pan(x, 0.1) * 0.55 * vol


def sfx_tick(vol=1.0):
    n = int(0.03 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (3600 + rng.uniform(-300, 300)) * t) * np.exp(-t * 300)
    x += hp(rng.standard_normal(n), 5000) * np.exp(-t * 900) * 0.4
    return pan(x, rng.uniform(-0.4, 0.4)) * 0.28 * vol


def sfx_pop(vol=1.0):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    f = 380 + 700 * (1 - np.exp(-t * 40))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, 0.004, 0.16, 5)
    x += np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * env_ad(n, 0.002, 0.08, 6) * 0.25
    return pan(x, rng.uniform(-0.3, 0.3)) * 0.42 * vol


def sfx_shimmer(vol=1.0):
    n = int(2.2 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for i, f in enumerate([1318.5, 1760, 2637, 3520, 1975.5]):
        x += np.sin(2 * np.pi * f * t + i) * np.exp(-t * (2.2 + i * 0.6)) * (0.5 / (1 + i * 0.4))
    x *= np.minimum(1, t / 0.01)
    st = np.stack([x, np.roll(x, 240)], axis=1)
    return st * 0.22 * vol


def layer(*clips):
    n = max(len(c) for c in clips)
    out = np.zeros((n, 2))
    for c in clips:
        out[: len(c)] += c
    return out


SFX = {
    "whoosh": lambda c: sfx_whoosh(),
    "swish": lambda c: sfx_swish(),
    "hit": lambda c: sfx_hit(),
    "boom": lambda c: sfx_boom(),
    "down": lambda c: sfx_down(),
    "riser": lambda c: sfx_riser(c.get("dur", 1.5)),
    "click": lambda c: sfx_click(),
    "tick": lambda c: sfx_tick(),
    "pop": lambda c: sfx_pop(),
    "shimmer": lambda c: sfx_shimmer(),
    "end": lambda c: layer(sfx_boom(), sfx_hit() * 1.1, sfx_shimmer()),
}


# ------------------------------------------------------------------ music
NOTE = lambda m: 440.0 * 2 ** ((m - 69) / 12)
# A minor: Am - F - C - G, one chord per bar (2 s at 120 bpm)
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
ROOTS = [45, 41, 48, 43]


def intensity_curve(sections, n):
    t = np.arange(n) / SR
    v = np.zeros(n)
    for a, b, k in sections:
        v[(t >= a) & (t < b)] = k
    # smooth so sections glide into each other (0.5 s)
    w = int(0.5 * SR)
    ker = np.hanning(w)
    ker /= ker.sum()
    return np.convolve(v, ker, mode="same")


def pad_voice(freq, dur):
    t = t_axis(dur)
    x = np.zeros_like(t)
    for det in (-0.12, 0.0, 0.11):
        f = freq * 2 ** (det / 12)
        for h in range(1, 7):
            x += np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6.28)) / h ** 1.3
    return x


def music(dur, bpm, sections, end_t):
    n = int(dur * SR)
    beat = 60 / bpm
    bar = beat * 4
    inten = intensity_curve(sections, n)
    out = np.zeros((n, 2))
    nbars = int(np.ceil(dur / bar))
    # pad (overlapping bars with crossfades), low-passed, brightness follows intensity
    pad = np.zeros(n)
    for b in range(nbars):
        ch = CHORDS[b % 4]
        s0 = int(b * bar * SR)
        L = int((bar + 0.6) * SR)
        x = sum(pad_voice(NOTE(m), L / SR) for m in ch) + pad_voice(NOTE(ch[0] + 12), L / SR) * 0.4
        e = np.minimum(1, np.arange(L) / (0.35 * SR)) * np.minimum(1, (L - np.arange(L)) / (0.6 * SR))
        seg = x * e
        e1 = min(n, s0 + L)
        pad[s0:e1] += seg[: e1 - s0]
    pad = lp(pad, 1400) * 0.6 + lp(hp(pad, 1400), 4000) * 0.12
    pad /= np.abs(pad).max() + 1e-9
    # kick / sub / hats / clap / arp, sidechain
    kick = np.zeros(n)
    sub = np.zeros(n)
    hats = np.zeros(n)
    clap = np.zeros(n)
    arp = np.zeros(n)
    duck = np.ones(n)
    kL = int(0.45 * SR)
    kt = np.arange(kL) / SR
    kick_s = np.sin(2 * np.pi * np.cumsum(48 + 140 * np.exp(-kt * 35)) / SR) * np.exp(-kt * 9)
    kick_s = np.tanh(kick_s * 2.0)
    hL = int(0.06 * SR)
    hat_s = hp(rng.standard_normal(hL), 7000) * np.exp(-np.arange(hL) / SR * 70)
    cL = int(0.25 * SR)
    clap_s = bp(rng.standard_normal(cL), 900, 4000) * np.exp(-np.arange(cL) / SR * 22)
    duck_s = 1 - 0.55 * np.exp(-np.arange(int(0.3 * SR)) / SR * 12)
    nbeats = int(dur / beat)
    for i in range(nbeats):
        ts = i * beat
        if ts >= end_t:
            break
        s = int(ts * SR)
        k = inten[min(s, n - 1)]
        if k >= 0.5:
            e = min(n, s + kL)
            kick[s:e] += kick_s[: e - s] * min(1, (k - 0.45) * 4)
            e2 = min(n, s + len(duck_s))
            duck[s:e2] = np.minimum(duck[s:e2], duck_s[: e2 - s])
        if k >= 0.62:
            so = int((ts + beat / 2) * SR)
            e = min(n, so + hL)
            if so < n:
                hats[so:e] += hat_s[: e - so]
            if k >= 0.85:
                for q in (0.25, 0.75):
                    sq = int((ts + beat * q) * SR)
                    e = min(n, sq + hL)
                    if sq < n:
                        hats[sq:e] += hat_s[: e - sq] * 0.35
        if k >= 0.85 and i % 2 == 1:
            e = min(n, s + cL)
            clap[s:e] += clap_s[: e - s]
        # sub bass: root on every 8th, follows chord
        bidx = int(ts // bar) % 4
        for q in (0, 0.5):
            sq = int((ts + beat * q) * SR)
            L = int(beat * 0.45 * SR)
            if sq + L >= n or k < 0.3:
                continue
            tt = np.arange(L) / SR
            sub[sq:sq + L] += np.sin(2 * np.pi * NOTE(ROOTS[bidx] - 12) * tt) * np.minimum(1, tt / 0.005) * np.exp(-tt * 5) * min(1, k * 1.3)
        # arpeggio pluck (16ths) when energy is high
        if k >= 0.7:
            ch = CHORDS[bidx]
            seq = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24]
            for q in range(4):
                sq = int((ts + beat * q / 4) * SR)
                L = int(0.18 * SR)
                if sq + L >= n:
                    continue
                tt = np.arange(L) / SR
                f = NOTE(seq[(i * 4 + q) % 4])
                p = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 22)
                arp[sq:sq + L] += p * min(1, (k - 0.65) * 4)
    arp = lp(arp, 5000)
    padg = 0.32 + 0.1 * inten
    mono_bus = pad * padg * duck + sub * 0.45 * duck
    out += pan(mono_bus, 0)
    out += pan(kick * 0.62, 0)
    out += np.stack([hats * 0.11, np.roll(hats, 90) * 0.11], axis=1)
    out += pan(clap * 0.16, 0)
    out += np.stack([arp * 0.10, np.roll(arp, int(0.18 * SR)) * 0.07], axis=1) * duck[:, None]
    return out


def reverb(x, secs=2.2, wet=0.25):
    L = int(secs * SR)
    t = np.arange(L) / SR
    irs = []
    for ch in range(2):
        ir = rng.standard_normal(L) * np.exp(-t * 6.9 / secs)
        ir = lp(ir, 6000)
        ir[: int(0.012 * SR)] = 0
        irs.append(ir / np.sqrt((ir ** 2).sum()))
    y = np.stack([fftconvolve(x[:, c], irs[c])[: len(x)] for c in range(2)], axis=1)
    return x * (1 - wet) + y * wet * 1.6


def main():
    data = json.load(open(sys.argv[1]))
    dur = data["duration"] + 1.5
    n = int(dur * SR)
    end_t = next((c["t"] for c in data["cues"] if c["type"] == "end"), dur)
    mus = music(dur, data["music"]["bpm"], data["music"]["sections"], end_t)
    # final chord rings out after the last hit
    sfx = np.zeros((n, 2))
    for c in data["cues"]:
        s = int(c["t"] * SR)
        clip = SFX[c["type"]](c) * c.get("vol", 1.0)
        if c["type"] == "riser":
            s = int((c["t"] + c.get("dur", 1.5) - len(clip) / SR) * SR)
        e = min(n, s + len(clip))
        if s < 0 or s >= n:
            continue
        sfx[s:e] += clip[: e - s]
    sfx = reverb(sfx, 1.8, 0.22)
    mix = reverb(mus, 2.6, 0.18) * 0.8 + sfx
    # fade out last 2.5 s
    fo = int(2.5 * SR)
    mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
    # glue: soft clip + normalise to -1 dBFS peak
    mix = np.tanh(mix * 1.1)
    mix /= np.abs(mix).max() / 0.89
    pcm = (mix * 32767).astype(np.int16)
    import wave

    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("wrote", sys.argv[2], round(dur, 2), "s")


if __name__ == "__main__":
    main()
