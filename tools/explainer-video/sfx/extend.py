"""Extends sfx.wav (the 8.7 s original) to 15 s with synthesized pops, a riser and a chime, in the same rhythm. python3 sfx/extend.py"""
import numpy as np, wave, sys, os
d = os.path.dirname(os.path.abspath(__file__)); SR = 44100; TOTAL = 15.0
src = os.path.join(d, 'sfx-original.wav')
if not os.path.exists(src): os.rename(os.path.join(d, 'sfx.wav'), src)
w = wave.open(src); n = w.getnframes(); orig = np.frombuffer(w.readframes(n), np.int16).astype(np.float32) / 32768; w.close()
out = np.zeros(int(TOTAL * SR), np.float32); out[:len(orig)] = orig
rms = np.sqrt(np.mean(orig[int(0.3*SR):int(8*SR)] ** 2)); peak = 0.55 * np.max(np.abs(orig))
rng = np.random.default_rng(7)
def add(t, x, g=1.0):
    i = int(t * SR); out[i:i + len(x)] += (x * g)[:len(out) - i]
def env(n, a=0.002, r=8.0): t = np.arange(n) / SR; return np.minimum(t / a, 1) * np.exp(-t * r)
def pop(f0=520, f1=180, dur=0.28):
    n = int(dur * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 30)) / SR
    x = np.sin(ph) * env(n, 0.001, 14); c = rng.standard_normal(n) * env(n, 0.0005, 90) * 0.35
    return (x + c) * 0.9
def whoosh(dur, up=True):
    n = int(dur * SR); x = rng.standard_normal(n); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR)
    t = np.linspace(0, 1, len(f)); c = (400 + 5000 * (np.linspace(0, 1, n)[-1] ** 1)) ; X *= np.exp(-(f / 3500) ** 2) * (f > 300)
    y = np.fft.irfft(X, n); e = (np.linspace(0, 1, n) ** 2.2 if up else np.linspace(1, 0, n) ** 2.2); return y / np.max(np.abs(y)) * e * 0.6
def chime(freqs, dur=1.4):
    n = int(dur * SR); t = np.arange(n) / SR; x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * (3 + i)) for i, f in enumerate(freqs)); return x / len(freqs) * 1.6 * np.minimum(t / 0.003, 1)
for t, (a, b) in zip([9.1, 9.8, 10.5, 11.2], [(560, 200), (620, 220), (700, 250), (780, 280)]): add(t, pop(a, b), peak)
add(8.95, whoosh(0.28, True), peak * 0.5)
add(12.0, whoosh(0.5, True), peak * 0.7); add(12.5, pop(900, 300, .22), peak * 0.9)
add(13.1, chime([659.3, 830.6, 987.8, 1318.5]), peak * 0.8); add(13.1, pop(420, 120, .35), peak)
add(13.6, chime([1568, 2093], 0.6), peak * 0.35)
out *= np.minimum(1, (TOTAL - np.arange(len(out)) / SR) / 0.4)   # fade end
out = np.clip(out / max(1, np.max(np.abs(out)) / 0.98), -1, 1)
w = wave.open(os.path.join(d, 'sfx.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
print('ok', len(out) / SR)
