// Synthesizes the episode's sound effects into public/sfx and regenerates
// src/episode/sfxList.ts and public/sfx/CREDITS.md. Run `pnpm sfx`.
// Everything is deterministic (seeded PRNG). The recordings listed in
// DOWNLOADED and GENERATED are never touched; only their duration is read for the list.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const SR = 44100;
const TAU = Math.PI * 2;
const root = path.join(import.meta.dirname, "..");
const outDir = path.join(root, "public", "sfx");

type Buf = Float64Array;
type Freq = number | ((t: number) => number);

// ---------------------------------------------------------------- basics

const len = (sec: number) => Math.round(sec * SR);
const zeros = (sec: number): Buf => new Float64Array(len(sec));

const makeRng = (seed: number) => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo: number, hi: number) => lo + (hi - lo) * next(),
    gauss: () => {
      const u = Math.max(next(), 1e-12);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * next());
    },
  };
};
type Rng = ReturnType<typeof makeRng>;

const white = (n: number, rng: Rng): Buf => {
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) y[i] = rng.next() * 2 - 1;
  return y;
};

const pink = (n: number, rng: Rng): Buf => {
  const y = new Float64Array(n);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rng.next() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    y[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return y;
};

const brown = (n: number, rng: Rng): Buf => {
  const y = new Float64Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = (s + 0.02 * (rng.next() * 2 - 1)) / 1.02;
    y[i] = s * 3.5;
  }
  return y;
};

const rms = (x: Buf) => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, x.length));
};

const peakOf = (x: Buf) => {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
};

const scale = (x: Buf, g: number): Buf => {
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
};

const unit = (x: Buf): Buf => scale(x, 1 / Math.max(rms(x), 1e-12));

const dbToLin = (db: number) => Math.pow(10, db / 20);

// State-variable filter (TPT); unity gain at the band-pass centre.
const svf = (x: Buf, mode: "lp" | "bp" | "hp", fc: Freq, q = 0.707): Buf => {
  const n = x.length;
  const y = new Float64Array(n);
  const k = 1 / q;
  const fn = typeof fc === "number" ? null : fc;
  let a1 = 0,
    a2 = 0,
    a3 = 0;
  const setup = (f: number) => {
    const g = Math.tan((Math.PI * Math.min(Math.max(f, 5), SR * 0.45)) / SR);
    a1 = 1 / (1 + g * (g + k));
    a2 = g * a1;
    a3 = g * a2;
  };
  if (!fn) setup(fc as number);
  let ic1 = 0,
    ic2 = 0;
  for (let i = 0; i < n; i++) {
    if (fn) setup(fn(i / SR));
    const v3 = x[i] - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    y[i] = mode === "lp" ? v2 : mode === "bp" ? k * v1 : x[i] - k * v1 - v2;
  }
  return y;
};

// Schroeder/Freeverb-style room. Input should already include tail padding.
const reverb = (
  x: Buf,
  rt60: number,
  wet: number,
  damp = 0.3,
  size = 1,
): Buf => {
  const n = x.length;
  const acc = new Float64Array(n);
  for (const base of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
    const d = Math.round(base * size);
    const g = Math.pow(10, (-3 * d) / (SR * rt60));
    const line = new Float64Array(d);
    let idx = 0,
      store = 0;
    for (let i = 0; i < n; i++) {
      const y = line[idx];
      store = y * (1 - damp) + store * damp;
      line[idx] = x[i] + store * g;
      idx = (idx + 1) % d;
      acc[i] += y;
    }
  }
  let sig: Buf = acc;
  for (const base of [556, 441, 341, 225]) {
    const d = Math.round(base * size);
    const line = new Float64Array(d);
    const next = new Float64Array(n);
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const y = line[idx];
      next[i] = y - sig[i];
      line[idx] = sig[i] + y * 0.5;
      idx = (idx + 1) % d;
    }
    sig = next;
  }
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = x[i] + (wet * sig[i]) / 4;
  return out;
};

const padded = (x: Buf, sec: number): Buf => {
  const y = new Float64Array(x.length + len(sec));
  y.set(x);
  return y;
};

const gen = (sec: number, f: (t: number, i: number) => number): Buf => {
  const y = zeros(sec);
  for (let i = 0; i < y.length; i++) y[i] = f(i / SR, i);
  return y;
};

// Adds src into dst at `at` seconds; with wrap, the tail re-enters at the start.
const addAt = (dst: Buf, src: Buf, at: number, gain = 1, wrap = false) => {
  const s0 = Math.round(at * SR);
  for (let i = 0; i < src.length; i++) {
    let j = s0 + i;
    if (j >= dst.length) {
      if (!wrap) break;
      j %= dst.length;
    }
    dst[j] += src[i] * gain;
  }
};

const sum = (...bufs: Buf[]): Buf => {
  const n = Math.max(...bufs.map((b) => b.length));
  const y = new Float64Array(n);
  for (const b of bufs) for (let i = 0; i < b.length; i++) y[i] += b[i];
  return y;
};

const smooth = (u: number) => {
  const c = Math.min(1, Math.max(0, u));
  return c * c * (3 - 2 * c);
};

const softClip = (x: Buf, drive: number): Buf => {
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive);
  return x;
};

const harmonics = (phase: number, count: number, rolloff: number) => {
  let s = 0;
  for (let k = 1; k <= count; k++)
    s += Math.sin(k * phase) / Math.pow(k, rolloff);
  return s;
};

// ------------------------------------------------------------ finishing

const removeMean = (x: Buf) => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i];
  const m = s / Math.max(1, x.length);
  for (let i = 0; i < x.length; i++) x[i] -= m;
};

// Starts a loop whose first event begins at t=0 from silence (0.4 ms ramp).
const softHead = (x: Buf) => {
  const m = len(0.0004);
  for (let i = 0; i < m; i++) x[i] *= i / m;
};

const oneShot = (
  x: Buf,
  { peak = -3, fadeOut = 0.02, fadeIn = 0.0005 } = {},
): Buf => {
  removeMean(x);
  const nIn = len(fadeIn);
  for (let i = 0; i < nIn && i < x.length; i++) x[i] *= i / nIn;
  const nOut = len(fadeOut);
  for (let i = 0; i < nOut && i < x.length; i++) {
    const w = Math.cos(((i / nOut) * Math.PI) / 2);
    x[x.length - nOut + i] *= w * w;
  }
  return scale(x, dbToLin(peak) / Math.max(peakOf(x), 1e-12));
};

const loop = (x: Buf, rmsDb = -20, peakCapDb = -3): Buf => {
  removeMean(x);
  scale(x, dbToLin(rmsDb) / Math.max(rms(x), 1e-12));
  const cap = dbToLin(peakCapDb);
  if (peakOf(x) > cap) scale(x, cap / peakOf(x));
  return x;
};

// Noise that loops seamlessly: render extra, then crossfade the overshoot into
// the head (equal power, since the two parts are uncorrelated).
const loopNoise = (
  secs: number,
  seed: number,
  shape: (x: Buf) => Buf,
  source: (n: number, rng: Rng) => Buf = white,
  xfade = 1.5,
): Buf => {
  const rng = makeRng(seed);
  const pre = len(0.6);
  const n = len(secs);
  const xf = len(xfade);
  const raw = shape(source(pre + n + xf, rng)).subarray(pre);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = raw[i];
  for (let i = 0; i < xf; i++) {
    const a = (i / xf) * (Math.PI / 2);
    out[i] = raw[i] * Math.sin(a) + raw[n + i] * Math.cos(a);
  }
  return unit(out);
};

// ---------------------------------------------------------- one-shots

const boom = (): Buf => {
  const n = len(1.6);
  const rng = makeRng(101);
  const rumble = unit(svf(brown(n, rng), "lp", 220, 0.7));
  const burst = unit(
    svf(white(n, rng), "lp", (t) => 4000 * Math.exp(-t / 0.08) + 250, 0.7),
  );
  const out = new Float64Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (TAU * (34 + 62 * Math.exp(-t / 0.17))) / SR;
    const att = 1 - Math.exp(-t / 0.002);
    const sub =
      Math.tanh(1.8 * Math.sin(ph)) *
      att *
      (0.65 * Math.exp(-t / 0.5) + 0.35 * Math.exp(-t / 1.1));
    out[i] =
      sub +
      0.55 * burst[i] * Math.exp(-t / 0.045) +
      0.3 * rumble[i] * Math.exp(-t / 0.55);
  }
  return oneShot(reverb(padded(out, 0), 1.1, 0.25, 0.5, 0.8), {
    fadeOut: 0.12,
  });
};

const hit = (): Buf => {
  const n = len(0.3);
  const rng = makeRng(102);
  const click = unit(svf(white(n, rng), "lp", 3500, 0.7));
  let ph = 0;
  const out = gen(0.3, (t, i) => {
    ph += (TAU * (52 + 110 * Math.exp(-t / 0.028))) / SR;
    return (
      Math.tanh(1.6 * Math.sin(ph)) * Math.exp(-t / 0.075) +
      0.5 * click[i] * Math.exp(-t / 0.01)
    );
  });
  return oneShot(out, { fadeOut: 0.04 });
};

const whooshLong = (): Buf => {
  const n = len(0.9);
  const rng = makeRng(103);
  const bell = (t: number) => Math.sin(Math.PI * Math.pow(t / 0.9, 0.8));
  const body = unit(
    svf(pink(n, rng), "bp", (t) => 300 * Math.pow(12, bell(t)), 1.4),
  );
  const air = unit(svf(white(n, rng), "hp", (t) => 1500 + 3500 * bell(t), 0.7));
  const out = gen(0.9, (t, i) => {
    const a = Math.pow(bell(t), 1.3) + 0.12 * Math.pow(1 - t / 0.9, 2);
    return (body[i] + 0.25 * air[i]) * a;
  });
  return oneShot(out, { fadeOut: 0.03 });
};

const riser = (): Buf => {
  const dur = 2.0;
  const n = len(dur);
  const rng = makeRng(104);
  const noise = unit(
    svf(
      white(n, rng),
      "bp",
      (t) => 200 * Math.pow(30, Math.pow(t / dur, 1.4)),
      2.5,
    ),
  );
  let ph = 0;
  let lfo = 0;
  const out = gen(dur, (t, i) => {
    const u = t / dur;
    ph += (TAU * 120 * Math.pow(10, u)) / SR;
    lfo += (TAU * (6 + 14 * u)) / SR;
    const tone = Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph);
    const trem = 1 - 0.3 * (0.5 + 0.5 * Math.sin(lfo));
    return (
      noise[i] * (0.05 + Math.pow(u, 2.2)) * 0.9 +
      tone * trem * (0.05 + 0.5 * Math.pow(u, 2.2))
    );
  });
  return oneShot(out, { fadeOut: 0.004 });
};

const sting = (): Buf => {
  const dur = 1.8;
  const n = len(dur);
  const rng = makeRng(105);
  const notes = [220, 233.08, 329.63, 349.23, 466.16, 493.88];
  const out = new Float64Array(n);
  const tails = [0.55, 0.45, 0.5, 0.5, 0.35, 0.35];
  notes.forEach((f, v) => {
    const vph = rng.range(0, TAU);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (TAU * f * (1 + 0.004 * Math.sin(TAU * 5.3 * t + vph))) / SR;
      const trem = 1 - 0.22 * (0.5 + 0.5 * Math.sin(TAU * 7.5 * t + vph));
      out[i] += harmonics(ph, 7, 1) * trem * tails[v] * 0.35;
    }
  });
  const env = gen(
    dur,
    (t) =>
      (0.55 * Math.exp(-t / 0.12) + 0.45 * Math.exp(-t / 0.75)) *
      (1 - Math.exp(-t / 0.002)),
  );
  for (let i = 0; i < n; i++) out[i] *= env[i];
  const bright = svf(out, "lp", (t) => 700 + 5500 * Math.exp(-t / 0.35), 0.9);
  const hitNoise = unit(svf(white(n, rng), "bp", 3200, 1.2));
  const sub = gen(dur, (t) => Math.sin(TAU * 55 * t) * Math.exp(-t / 0.3));
  const mix = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    mix[i] = bright[i] + 0.5 * hitNoise[i] * Math.exp(-t / 0.03) + 0.9 * sub[i];
  }
  return oneShot(reverb(mix, 1.4, 0.35, 0.4, 0.9), { fadeOut: 0.15 });
};

const stamp = (): Buf => {
  const n = len(0.35);
  const rng = makeRng(106);
  const slap = unit(svf(white(n, rng), "bp", 900, 1.2));
  const paper = unit(svf(white(n, rng), "hp", 3000, 0.7));
  const low = unit(svf(white(n, rng), "lp", 400, 0.7));
  let ph = 0;
  const out = gen(0.35, (t, i) => {
    ph += (TAU * (68 + 80 * Math.exp(-t / 0.03))) / SR;
    return (
      Math.sin(ph) * Math.exp(-t / 0.06) +
      0.7 * slap[i] * Math.exp(-t / 0.008) +
      0.18 * paper[i] * Math.exp(-t / 0.02) +
      0.35 * low[i] * Math.exp(-t / 0.07)
    );
  });
  return oneShot(out, { fadeOut: 0.04 });
};

const pop = (): Buf => {
  const n = len(0.12);
  const rng = makeRng(107);
  const click = unit(svf(white(n, rng), "bp", 2500, 1));
  let ph = 0;
  const out = gen(0.12, (t, i) => {
    ph += (TAU * (350 + 750 * Math.exp(-t / 0.022))) / SR;
    return (
      Math.sin(ph) * Math.exp(-t / 0.026) +
      0.25 * click[i] * Math.exp(-t / 0.002)
    );
  });
  return oneShot(out, { fadeOut: 0.025 });
};

const tickSig = (kind: 0 | 1, seed: number): Buf => {
  const n = len(0.08);
  const rng = makeRng(seed);
  const f = kind === 0 ? 1900 : 1350;
  const click = unit(svf(white(n, rng), "bp", f * 1.6, 2));
  return gen(
    0.08,
    (t, i) =>
      0.9 * click[i] * Math.exp(-t / 0.0014) +
      Math.sin(TAU * f * t) * Math.exp(-t / 0.006) * 0.7 +
      Math.sin(TAU * f * 0.37 * t) * Math.exp(-t / 0.011) * 0.4,
  );
};

const tick = (): Buf => oneShot(tickSig(0, 108), { fadeOut: 0.01 });

const buzzer = (): Buf => {
  const n = len(0.5);
  let p1 = 0,
    p2 = 0;
  const raw = gen(0.5, (t) => {
    const f = 140 - 14 * smooth((t - 0.25) / 0.25);
    p1 += (TAU * f) / SR;
    p2 += (TAU * f * 1.035) / SR;
    let s = 0;
    for (let k = 1; k <= 25; k += 2)
      s += (Math.sin(k * p1) + 0.8 * Math.sin(k * p2)) / k;
    return s;
  });
  const filtered = svf(raw, "lp", 3200, 0.8);
  for (let i = 0; i < n; i++) filtered[i] *= 1 - Math.exp(-(i / SR) / 0.004);
  return oneShot(filtered, { fadeOut: 0.04 });
};

// Irregular low "wet" stomach rumble: wobbling resonances plus bubble bursts.
const gurgle = (
  seed: number,
  dur: number,
  bursts: number,
  size: number,
): Buf => {
  const rng = makeRng(seed);
  const n = len(dur);
  const wins: { tc: number; w: number; a: number }[] = [];
  for (let b = 0; b < bursts; b++) {
    wins.push({
      tc: dur * (0.08 + (0.84 * (b + rng.range(0.1, 0.9))) / bursts),
      w: rng.range(0.035, 0.1) * (dur > 2 ? 1.3 : 1),
      a: rng.range(0.45, 1),
    });
  }
  const env = gen(dur, (t) => {
    let e = 0.07;
    for (const { tc, w, a } of wins)
      e += a * Math.exp(-0.5 * ((t - tc) / w) ** 2);
    return Math.pow(e, 1.5);
  });
  const p1 = rng.range(0, TAU),
    p2 = rng.range(0, TAU),
    p3 = rng.range(0, TAU);
  const f0 = (t: number) =>
    (110 * size +
      32 * Math.sin(TAU * 0.9 * t + p1) +
      24 * Math.sin(TAU * 2.3 * t + p2) +
      14 * Math.sin(TAU * 4.1 * t + p3)) *
    (1 + 0.12 * Math.sin(TAU * 9.5 * t + p1));
  const res1 = unit(svf(white(n, rng), "bp", f0, 4));
  const res2 = unit(svf(white(n, rng), "bp", (t) => f0(t) * 1.85 + 30, 5));
  const wet = unit(
    svf(
      white(n, rng),
      "bp",
      (t) => 520 + 260 * Math.sin(TAU * 3.1 * t + p2),
      2.2,
    ),
  );
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++)
    out[i] = env[i] * (res1[i] + 0.5 * res2[i] + 0.22 * wet[i]);

  const count = Math.round(bursts * 4.5);
  for (let j = 0; j < count; j++) {
    const w = wins[Math.floor(rng.next() * wins.length)];
    const tb = Math.min(
      dur - 0.12,
      Math.max(0, w.tc + rng.gauss() * w.w * 0.7),
    );
    const fb = rng.range(85, 230) * size;
    const glide = rng.range(0.3, 0.8);
    const tauB = rng.range(0.03, 0.08);
    const amp = rng.range(0.4, 1.1) * (0.5 + w.a);
    const m = len(tauB * 6);
    const bub = new Float64Array(m);
    let ph = 0;
    for (let i = 0; i < m; i++) {
      const t = i / SR;
      ph += (TAU * fb * (1 + glide * (1 - Math.exp(-t / 0.025)))) / SR;
      bub[i] = Math.sin(ph) * Math.exp(-t / tauB) * (1 - Math.exp(-t / 0.004));
    }
    addAt(out, bub, tb, amp);
  }
  const smoothed = softClip(svf(out, "lp", 1100, 0.7), 0.9);
  return oneShot(smoothed, { fadeOut: 0.12, fadeIn: 0.01 });
};

const knockHit = (seed: number, gain: number): Buf => {
  const n = len(0.45);
  const rng = makeRng(seed);
  const click = unit(svf(white(n, rng), "bp", 1800, 1.5));
  const body = unit(svf(white(n, rng), "lp", 700, 0.7));
  const modes: [number, number, number][] = [
    [95, 0.05, 1],
    [190, 0.035, 0.6],
    [330, 0.02, 0.35],
    [520, 0.012, 0.2],
  ];
  return gen(0.45, (t, i) => {
    let s = 0;
    for (const [f, tau, a] of modes)
      s += a * Math.sin(TAU * f * t) * Math.exp(-t / tau);
    return (
      gain *
      (s +
        0.55 * click[i] * Math.exp(-t / 0.003) +
        0.45 * body[i] * Math.exp(-t / 0.02))
    );
  });
};

const knock = (): Buf => {
  const mix = zeros(1.0);
  addAt(mix, knockHit(111, 1), 0);
  addAt(mix, knockHit(112, 0.85), 0.32);
  addAt(mix, knockHit(113, 1.0), 0.64);
  return oneShot(reverb(mix, 0.35, 0.15, 0.5, 0.5), { fadeOut: 0.06 });
};

const clink = (rng: Rng, pitch: number, big: boolean): Buf => {
  const n = len(big ? 0.2 : 0.1);
  const modes: [number, number, number][] = big
    ? [
        [900, 0.05, 1],
        [1700, 0.035, 0.8],
        [2900, 0.02, 0.5],
        [4300, 0.012, 0.3],
      ]
    : [
        [1750, 0.018, 1],
        [2900, 0.014, 0.7],
        [4300, 0.01, 0.5],
        [5900, 0.007, 0.3],
        [520, 0.025, 0.45],
      ];
  const click = unit(svf(white(n, rng), "bp", 4000, 1));
  return gen(big ? 0.2 : 0.1, (t, i) => {
    let s = 0;
    for (const [f, tau, a] of modes)
      s += a * Math.sin(TAU * f * pitch * t) * Math.exp(-t / tau);
    return s + 0.5 * click[i] * Math.exp(-t / 0.0015);
  });
};

const rattle = (): Buf => {
  const rng = makeRng(114);
  const mix = zeros(0.8);
  const times = [0, 0.07, 0.13, 0.21, 0.27, 0.34, 0.43, 0.5];
  times.forEach((t) =>
    addAt(mix, clink(rng, rng.range(0.9, 1.15), false), t, rng.range(0.6, 1)),
  );
  addAt(mix, clink(rng, 1, true), 0.6, 1.3);
  return oneShot(mix, { fadeOut: 0.05 });
};

const footstep = (rng: Rng, pitch: number): Buf => {
  const n = len(0.5);
  const heel = unit(svf(white(n, rng), "bp", 1500, 1));
  const scuff = unit(svf(white(n, rng), "lp", 900, 0.7));
  let ph = 0;
  let ph2 = 0;
  return gen(0.5, (t, i) => {
    ph += (TAU * pitch * (55 + 85 * Math.exp(-t / 0.025))) / SR;
    ph2 += (TAU * pitch * (45 + 70 * Math.exp(-(t - 0.09) / 0.025))) / SR;
    const toe =
      t > 0.09 ? 0.45 * Math.sin(ph2) * Math.exp(-(t - 0.09) / 0.05) : 0;
    const toeClick =
      t > 0.09 ? 0.25 * heel[i] * Math.exp(-(t - 0.09) / 0.004) : 0;
    return (
      Math.sin(ph) * Math.exp(-t / 0.07) +
      0.7 * heel[i] * Math.exp(-t / 0.004) +
      0.3 * scuff[i] * Math.exp(-t / 0.03) +
      toe +
      toeClick
    );
  });
};

const stepsSlow = (): Buf => {
  const rng = makeRng(115);
  const mix = zeros(3.2);
  [0, 0.8, 1.6, 2.4].forEach((t, k) =>
    addAt(mix, footstep(rng, k % 2 ? 0.92 : 1), t, 1 - 0.05 * k),
  );
  const hp = svf(mix, "hp", 60, 0.7);
  return oneShot(reverb(hp, 1.3, 0.55, 0.35, 1), { fadeOut: 0.15 });
};

const stepsAway = (): Buf => {
  const rng = makeRng(116);
  const mix = zeros(3.0);
  const gains = [1, 0.55, 0.3, 0.15];
  [0, 0.75, 1.5, 2.25].forEach((t, k) => {
    const dull = svf(
      footstep(rng, 1),
      "lp",
      3500 * Math.pow(0.5, k * 1.1),
      0.7,
    );
    addAt(mix, dull, t, gains[k]);
  });
  return oneShot(reverb(svf(mix, "hp", 50, 0.7), 1.6, 0.8, 0.5, 1.1), {
    fadeOut: 0.2,
  });
};

// Open-voiced C major "aah" with formant-shaped partials and vibrato.
const choir = (): Buf => {
  const dur = 3.5;
  const n = len(dur);
  const rng = makeRng(117);
  const formants: [number, number, number][] = [
    [800, 120, 1],
    [1150, 140, 0.55],
    [2900, 200, 0.2],
    [3900, 250, 0.1],
  ];
  const vowel = (f: number) => {
    let g = 0.12;
    for (const [fc, bw, a] of formants)
      g += a * Math.exp(-0.5 * ((f - fc) / bw) ** 2);
    return g;
  };
  const voices: [number, number][] = [
    [130.81, 0.8],
    [196, 0.7],
    [261.63, 0.9],
    [329.63, 0.9],
    [392, 0.8],
    [523.25, 0.5],
  ];
  const out = new Float64Array(n);
  for (const [f, level] of voices) {
    for (const cents of [-5, 5]) {
      const base = f * Math.pow(2, cents / 1200);
      const nh = Math.min(40, Math.floor(5000 / base));
      const amps: number[] = [];
      for (let k = 1; k <= nh; k++) amps.push(vowel(k * base) / k);
      const phases = amps.map(() => rng.range(0, TAU));
      const vibRate = rng.range(5.2, 6);
      const vibPh = rng.range(0, TAU);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const vib =
          0.006 * smooth((t - 0.5) / 1.2) * Math.sin(TAU * vibRate * t + vibPh);
        ph += (TAU * base * (1 + vib)) / SR;
        let s = 0;
        for (let k = 0; k < nh; k++)
          s += amps[k] * Math.sin((k + 1) * ph + phases[k]);
        out[i] += s * level * 0.5;
      }
    }
  }
  const breath = unit(svf(white(n, rng), "bp", 1100, 0.8));
  const mix = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const r = Math.cos(
      (Math.PI / 2) * Math.min(1, Math.max(0, (t - 1.7) / 1.4)),
    );
    mix[i] = (out[i] + 0.05 * breath[i]) * smooth(t / 1.0) * r * r;
  }
  return oneShot(reverb(mix, 2.6, 0.4, 0.45, 1.3), { fadeOut: 0.2 });
};

const flush = (): Buf => {
  const dur = 3.5;
  const n = len(dur);
  const rng = makeRng(118);
  const rush = unit(svf(svf(pink(n, rng), "hp", 250, 0.7), "lp", 4500, 0.7));
  const swirl = unit(
    svf(white(n, rng), "bp", (t) => 500 + 250 * Math.sin(TAU * 3.2 * t), 1.2),
  );
  const hiss = unit(
    svf(white(n, rng), "bp", (t) => 3500 + 1500 * smooth((t - 2) / 1.5), 1.5),
  );
  const rushEnv = (t: number) =>
    (1 - Math.exp(-t / 0.12)) *
    (t < 1.5 ? 1 : 0.1 + 0.9 * Math.exp(-(t - 1.5) / 0.5));
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const am = 0.85 + 0.15 * Math.sin(TAU * 3.2 * t + 1);
    const hissEnv =
      smooth((t - 2.0) / 0.4) * Math.pow(Math.max(0, 1 - (t - 2.4) / 1.3), 1.2);
    out[i] =
      rushEnv(t) * (rush[i] * am + 0.45 * swirl[i]) + 0.3 * hiss[i] * hissEnv;
  }
  const click = unit(svf(white(len(0.03), rng), "bp", 2500, 1.2));
  const clickSig = gen(
    0.03,
    (t, i) =>
      click[i] * Math.exp(-t / 0.004) +
      Math.sin(TAU * 150 * t) * Math.exp(-t / 0.01),
  );
  addAt(out, clickSig, 0, 0.9);
  for (let g = 0; g < 7; g++) {
    const tb = 1.9 + 0.14 * g + rng.range(0, 0.1);
    const fb = rng.range(130, 230);
    const m = len(0.12);
    const bub = new Float64Array(m);
    let ph = 0;
    for (let i = 0; i < m; i++) {
      const t = i / SR;
      ph += (TAU * fb * (1 + 0.6 * (1 - Math.exp(-t / 0.02)))) / SR;
      bub[i] = Math.sin(ph) * Math.exp(-t / 0.035);
    }
    addAt(out, bub, tb, rng.range(0.5, 0.9) * (g < 5 ? 1 : 0.6));
  }
  return oneShot(reverb(out, 0.8, 0.3, 0.4, 0.7), { fadeOut: 0.2 });
};

const slide = (): Buf => {
  const dur = 1.2;
  const n = len(dur);
  const rng = makeRng(119);
  const v = (t: number) => Math.pow(Math.max(0, 1 - t / 1.1), 1.5);
  const grit = unit(svf(white(n, rng), "bp", (t) => 1200 + 2600 * v(t), 0.9));
  const crinkle = new Float64Array(n);
  for (let i = 0; i < n; i++)
    if (rng.next() < 0.004 + 0.012 * v(i / SR))
      crinkle[i] = rng.range(-1, 1) * 4;
  const crack = unit(svf(crinkle, "bp", 4500, 1.2));
  // Stick-slip: random amplitude jitter smoothed to ~50 Hz.
  const jitter = svf(white(n, rng), "lp", 50, 0.7);
  const jit = unit(jitter);
  const out = gen(dur, (t, i) => {
    const a = (1 - Math.exp(-t / 0.02)) * Math.pow(v(t), 0.7);
    const stick = Math.max(0.15, 0.7 + 0.35 * jit[i]);
    return a * (grit[i] * stick + 0.35 * crack[i]);
  });
  return oneShot(out, { fadeOut: 0.06, fadeIn: 0.002 });
};

const toot = (): Buf => {
  const dur = 0.4;
  const n = len(dur);
  const rng = makeRng(120);
  const imp = new Float64Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f =
      (170 - 75 * smooth(t / 0.32)) * (1 + 0.06 * Math.sin(TAU * 9 * t));
    phase += (f * rng.range(0.9, 1.1)) / SR;
    if (phase >= 1) {
      phase -= 1;
      const att = smooth(t / 0.015);
      const rel = 1 - smooth((t - 0.3) / 0.09);
      imp[i] =
        att * rel * (1 + 0.3 * Math.sin(TAU * 22 * t)) * rng.range(0.7, 1.3);
    }
  }
  const voiced = unit(
    sum(
      svf(imp, "bp", (t) => 260 - 80 * smooth(t / 0.35), 2),
      scale(svf(imp, "bp", 650, 2), 0.5),
    ),
  );
  const air = unit(svf(white(n, rng), "bp", 1500, 0.8));
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] =
      voiced[i] +
      0.12 * air[i] * smooth(t / 0.02) * (1 - smooth((t - 0.3) / 0.1));
  }
  return oneShot(svf(out, "lp", 1800, 0.7), { fadeOut: 0.03, fadeIn: 0.002 });
};

const bell = (): Buf => {
  const dur = 1.8;
  const n = len(dur);
  const rng = makeRng(121);
  const modes: [number, number, number][] = [
    [1, 0.18, 1],
    [1.504, 0.14, 0.7],
    [2.093, 0.1, 0.5],
    [2.76, 0.08, 0.35],
    [3.41, 0.06, 0.2],
  ];
  const out = new Float64Array(n);
  const strikeLen = len(0.9);
  for (let t = 0; t < 1.35; t += 0.034 + rng.range(-0.003, 0.003)) {
    const s0 = Math.round(t * SR);
    const amp = rng.range(0.85, 1.15);
    for (const [ratio, tau, a] of modes) {
      const w = (TAU * 1050 * ratio) / SR;
      for (let i = 0; i < strikeLen && s0 + i < n; i++) {
        out[s0 + i] += amp * a * Math.sin(w * i) * Math.exp(-i / SR / tau);
      }
    }
  }
  return oneShot(svf(out, "hp", 300, 0.7), { fadeOut: 0.05 });
};

const exhale = (): Buf => {
  const dur = 1.2;
  const n = len(dur);
  const rng = makeRng(122);
  const fc = (t: number) => 1400 - 600 * smooth(t / 1.0);
  const broad = unit(svf(pink(n, rng), "bp", fc, 0.9));
  const f1 = unit(svf(white(n, rng), "bp", (t) => 700 - 100 * smooth(t), 4));
  const f2 = unit(svf(white(n, rng), "bp", 1100, 5));
  const out = gen(dur, (t, i) => {
    const env = (1 - Math.exp(-t / 0.05)) * (0.25 + 0.75 * Math.exp(-t / 0.45));
    return env * (broad[i] + 0.5 * f1[i] + 0.35 * f2[i]);
  });
  return oneShot(out, { fadeOut: 0.15, fadeIn: 0.004 });
};

const dripDry = (f0: number, seed: number): Buf => {
  const n = len(0.3);
  const rng = makeRng(seed);
  const click = unit(svf(white(n, rng), "bp", 3000, 1));
  let ph = 0;
  let ph2 = 0;
  return gen(0.3, (t, i) => {
    ph += (TAU * f0 * (1 + 0.85 * (1 - Math.exp(-t / 0.02)))) / SR;
    ph2 += (TAU * f0 * 0.5 * (1 + 0.5 * (1 - Math.exp(-t / 0.03)))) / SR;
    return (
      Math.sin(ph) * Math.exp(-t / 0.035) * (1 - Math.exp(-t / 0.001)) +
      0.3 * (t > 0.02 ? Math.sin(ph2) * Math.exp(-(t - 0.02) / 0.05) : 0) +
      0.15 * click[i] * Math.exp(-t / 0.002)
    );
  });
};

const drip = (): Buf =>
  oneShot(reverb(padded(dripDry(1300, 123), 0.3), 0.5, 0.5, 0.4, 0.6), {
    fadeOut: 0.12,
  });

// ----------------------------------------------------------------- loops

const ambClassroom = (): Buf => {
  const secs = 10;
  const n = len(secs);
  const rng = makeRng(201);
  const room = loopNoise(
    secs,
    2011,
    (x) => svf(svf(x, "lp", 1200, 0.7), "hp", 60, 0.7),
    pink,
  );
  const hiss = loopNoise(secs, 2012, (x) => svf(x, "hp", 3500, 0.7));
  const hum = gen(secs, (t) => {
    const amps = [1, 0.25, 0.12, 0.08, 0.04];
    let s = 0;
    amps.forEach(
      (a, k) => (s += a * Math.sin(TAU * 100 * (k + 1) * t + k * 0.7)),
    );
    return s * (1 + 0.05 * Math.sin(TAU * 0.1 * t));
  });
  const rustle = new Float64Array(n);
  for (let j = 0; j < 28; j++) {
    const m = len(rng.range(0.04, 0.12));
    const tau = rng.range(0.02, 0.05);
    const noise = unit(svf(white(m, rng), "bp", rng.range(3000, 6000), 1.5));
    const piece = gen(
      m / SR,
      (t, i) => noise[i] * Math.exp(-t / tau) * (1 - Math.exp(-t / 0.005)),
    );
    addAt(rustle, piece, rng.range(0, secs), rng.range(0.4, 1), true);
  }
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++)
    out[i] = room[i] + 0.45 * hum[i] + 0.06 * hiss[i] + 0.35 * rustle[i];
  return loop(out);
};

const ambCorridor = (): Buf => {
  const secs = 10;
  const air = loopNoise(
    secs,
    2021,
    (x) => svf(svf(x, "lp", 350, 0.7), "lp", 500, 0.7),
    brown,
  );
  const dark = loopNoise(secs, 2022, (x) => svf(x, "lp", 2000, 0.7), pink);
  const breath = loopNoise(secs, 2023, (x) => svf(x, "bp", 250, 0.8));
  const out = gen(secs, (t, i) => {
    const rumble =
      Math.sin(TAU * 48 * t) * (1 + 0.4 * Math.sin(TAU * 0.3 * t)) +
      0.15 * Math.sin(TAU * 96 * t + 1);
    return (
      air[i] +
      0.45 * rumble +
      0.12 * dark[i] +
      0.4 * breath[i] * (0.6 + 0.4 * Math.sin(TAU * 0.1 * t))
    );
  });
  return loop(out);
};

const ambRestroom = (): Buf => {
  const secs = 10;
  const n = len(secs);
  const vent = loopNoise(secs, 2031, (x) => svf(x, "bp", 500, 0.7));
  const ventHiss = loopNoise(secs, 2032, (x) => svf(x, "bp", 2500, 0.9));
  const out = gen(secs, (t, i) => {
    let buzz = 0;
    for (let k = 1; k <= 16; k++)
      buzz += Math.sin(TAU * 100 * k * t + k * 0.5) / Math.pow(k, 0.8);
    buzz += 0.25 * Math.sin(TAU * 50 * t);
    const fan = 1 + 0.1 * Math.sin(TAU * 14 * t);
    return 0.16 * buzz + vent[i] * fan + 0.15 * ventHiss[i];
  });
  const bedRms = rms(out);
  const drips = new Float64Array(n);
  [1.0, 1.0 + secs / 3, 1.0 + (2 * secs) / 3].forEach((t, k) => {
    const d = reverb(
      padded(dripDry(1100 + 250 * k, 2040 + k), 0.7),
      0.7,
      0.5,
      0.4,
      0.7,
    );
    addAt(drips, d, t, 0.8 + 0.1 * k, true);
  });
  const dripPeak = peakOf(drips);
  for (let i = 0; i < n; i++) out[i] += (drips[i] / dripPeak) * bedRms * 1.2;
  return loop(out);
};

const ticking = (): Buf => {
  const out = zeros(4);
  for (let k = 0; k < 8; k++)
    addAt(out, tickSig((k % 2) as 0 | 1, 300 + k), k * 0.5, 1, true);
  removeMean(out);
  softHead(out);
  return scale(out, dbToLin(-14) / peakOf(out));
};

const heartbeat = (): Buf => {
  const out = zeros(2.4);
  const thump = (f0: number, tau: number): Buf => {
    let ph = 0;
    return gen(0.4, (t) => {
      ph += (TAU * f0 * (1 + 0.5 * Math.exp(-t / 0.03))) / SR;
      return Math.sin(ph) * (1 - Math.exp(-t / 0.008)) * Math.exp(-t / tau);
    });
  };
  const lub = thump(52, 0.07);
  const dub = thump(66, 0.055);
  for (let k = 0; k < 4; k++) {
    addAt(out, lub, k * 0.6, 1, true);
    addAt(out, dub, k * 0.6 + 0.21, 0.7, true);
  }
  return loop(svf(out, "lp", 160, 0.7));
};

const flies = (): Buf => {
  const secs = 3;
  const rng = makeRng(204);
  const flyDefs = [
    { base: 183, m: [1, 8, 17], d: [18, 8, 4], ampM: 1 },
    { base: 207, m: [2, 7, 19], d: [14, 9, 3], ampM: 2 },
    { base: 231, m: [3, 9, 13], d: [12, 7, 4], ampM: 1 },
  ];
  const out = zeros(secs);
  for (const fly of flyDefs) {
    const ph = fly.m.map(() => rng.range(0, TAU));
    const ampPh = rng.range(0, TAU);
    const partPh = Array.from({ length: 10 }, () => rng.range(0, TAU));
    for (let i = 0; i < out.length; i++) {
      const t = i / SR;
      let phi = TAU * fly.base * t;
      fly.m.forEach((m, k) => {
        phi += fly.d[k] * (secs / m) * Math.sin(TAU * (m / secs) * t + ph[k]);
      });
      let s = 0;
      for (let k = 1; k <= 10; k++)
        s += Math.sin(k * phi + partPh[k - 1]) / Math.pow(k, 0.6);
      const a =
        0.3 +
        0.7 *
          Math.pow(
            0.5 + 0.5 * Math.cos(TAU * (fly.ampM / secs) * t + ampPh),
            1.5,
          );
      out[i] += s * a;
    }
  }
  const body = svf(out, "lp", 2500, 0.7);
  const air = loopNoise(secs, 2041, (x) => svf(x, "bp", 3000, 1), white, 0.8);
  for (let i = 0; i < body.length; i++) body[i] += 0.5 * air[i];
  return loop(body);
};

const pulse = (): Buf => {
  const secs = 8;
  const n = len(secs);
  const rng = makeRng(205);
  const note = gen(0.28, (t) => {
    const env = (1 - Math.exp(-t / 0.006)) * Math.exp(-t / 0.09);
    return (
      env *
      (Math.sin(TAU * 55 * t) +
        0.5 * Math.sin(TAU * 110 * t) +
        0.15 * Math.sin(TAU * 165 * t) +
        0.12 * Math.sin(TAU * 130.81 * t))
    );
  });
  const bed = new Float64Array(n);
  for (let k = 0; k < 32; k++)
    addAt(bed, note, k * 0.25, k % 2 ? 0.7 : 1, true);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const sinceBeat = t % 0.5;
    let swell = 1 - 0.65 * Math.exp(-sinceBeat / 0.12);
    // The duck starts 10 ms before each beat so the loop seam stays continuous.
    const lead = smooth((sinceBeat - 0.49) / 0.01);
    swell = swell * (1 - lead) + 0.35 * lead;
    const drone = 0.35 * Math.sin(TAU * 55 * t);
    out[i] = (bed[i] + drone) * swell;
  }
  const tickClick = unit(svf(white(len(0.04), rng), "hp", 5500, 0.7));
  const tickSigBuf = gen(0.04, (t, i) => tickClick[i] * Math.exp(-t / 0.004));
  for (let k = 0; k < 16; k++)
    addAt(out, tickSigBuf, k * 0.5 + 0.25, 0.06, true);
  return loop(out);
};

const stepsPenguin = (): Buf => {
  const rng = makeRng(206);
  const sneaker = (squeakUp: boolean): Buf => {
    const n = len(0.2);
    const click = unit(svf(white(n, rng), "bp", 2200, 1));
    let ph = 0;
    let sph = 0;
    return gen(0.2, (t, i) => {
      ph += (TAU * (240 + 180 * Math.exp(-t / 0.012))) / SR;
      const u = Math.min(1, t / 0.05);
      const sf =
        (squeakUp ? 1900 + 600 * u : 2600 - 700 * u) *
        (1 + 0.02 * Math.sin(TAU * 40 * t));
      sph += (TAU * sf) / SR;
      const sq =
        t > 0.012
          ? 0.35 *
            Math.sin(sph) *
            Math.exp(-(t - 0.012) / 0.035) *
            (1 - Math.exp(-(t - 0.012) / 0.005))
          : 0;
      return (
        Math.sin(ph) * Math.exp(-t / 0.014) +
        0.5 * click[i] * Math.exp(-t / 0.004) +
        sq
      );
    });
  };
  const a = sneaker(true);
  const b = sneaker(false);
  const out = zeros(1);
  [0, 0.25, 0.5, 0.75].forEach((t, k) => addAt(out, k % 2 ? b : a, t, 1, true));
  softHead(out);
  return loop(out, -20, -6);
};

// ------------------------------------------------------------- registry

type Entry = { make: (() => Buf) | null; loop: boolean; source: string };

const DOWNLOADED: Record<string, string> = {
  "vine-boom": "https://remotion.media/vine-boom.wav",
  whoosh: "https://remotion.media/whoosh.wav",
  whip: "https://remotion.media/whip.wav",
  ding: "https://remotion.media/ding.wav",
  shutter: "https://remotion.media/shutter-modern.wav",
  "record-scratch": "https://remotion.media/record-scratch.wav",
};

const synth = (make: () => Buf, isLoop = false): Entry => ({
  make,
  loop: isLoop,
  source: "",
});
const downloaded = (name: string): Entry => ({
  make: null,
  loop: false,
  source: DOWNLOADED[name],
});

// Recorded-sounding takes made with ElevenLabs Sound Effects. They are kept as
// they are; the synthesized version is only a fallback when the file is deleted.
const GENERATED = new Set([
  "boom",
  "riser",
  "sting",
  "gurgle",
  "gurgle-big",
  "knock",
  "rattle",
  "steps-slow",
  "steps-away",
  "choir",
  "slide",
  "toot",
  "bell",
  "exhale",
  "flies",
]);

const REGISTRY: Record<string, Entry> = {
  boom: synth(boom),
  hit: synth(hit),
  whoosh: downloaded("whoosh"),
  "whoosh-long": synth(whooshLong),
  whip: downloaded("whip"),
  riser: synth(riser),
  sting: synth(sting),
  stamp: synth(stamp),
  pop: synth(pop),
  tick: synth(tick),
  ding: downloaded("ding"),
  buzzer: synth(buzzer),
  shutter: downloaded("shutter"),
  "record-scratch": downloaded("record-scratch"),
  "vine-boom": downloaded("vine-boom"),
  gurgle: synth(() => gurgle(110, 1.6, 4, 1)),
  "gurgle-big": synth(() => gurgle(119, 2.6, 7, 0.9)),
  knock: synth(knock),
  rattle: synth(rattle),
  "steps-slow": synth(stepsSlow),
  "steps-away": synth(stepsAway),
  choir: synth(choir),
  flush: synth(flush),
  slide: synth(slide),
  toot: synth(toot),
  bell: synth(bell),
  exhale: synth(exhale),
  drip: synth(drip),
  "amb-classroom": synth(ambClassroom, true),
  "amb-corridor": synth(ambCorridor, true),
  "amb-restroom": synth(ambRestroom, true),
  ticking: synth(ticking, true),
  heartbeat: synth(heartbeat, true),
  flies: synth(flies, true),
  pulse: synth(pulse, true),
  "steps-penguin": synth(stepsPenguin, true),
};

// ------------------------------------------------------------------ I/O

const writeWav = (file: string, x: Buf) => {
  const data = Buffer.alloc(x.length * 2);
  for (let i = 0; i < x.length; i++) {
    const v = Math.max(-1, Math.min(1, x[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "ascii");
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8, "ascii");
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(SR, 24);
  head.writeUInt32LE(SR * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36, "ascii");
  head.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([head, data]));
};

const wavSeconds = (file: string): number => {
  const buf = readFileSync(file);
  let p = 12;
  let rate = 0;
  let frame = 0;
  while (p + 8 <= buf.length) {
    const id = buf.toString("ascii", p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    if (id === "fmt ") {
      rate = buf.readUInt32LE(p + 12);
      frame = (buf.readUInt16LE(p + 22) / 8) * buf.readUInt16LE(p + 10);
    } else if (id === "data") {
      return Math.min(size, buf.length - p - 8) / frame / rate;
    }
    p += 8 + size + (size & 1);
  }
  throw new Error(`No data chunk in ${file}`);
};

mkdirSync(outDir, { recursive: true });

const list: { name: string; seconds: number; loop: boolean; source: string }[] =
  [];
for (const [name, entry] of Object.entries(REGISTRY)) {
  const file = path.join(outDir, `${name}.wav`);
  const kept = GENERATED.has(name) && existsSync(file);
  let seconds: number;
  if (entry.make && !kept) {
    const buf = entry.make();
    writeWav(file, buf);
    seconds = buf.length / SR;
  } else {
    if (!existsSync(file)) throw new Error(`Missing downloaded file ${file}`);
    seconds = wavSeconds(file);
  }
  list.push({
    name,
    seconds: Math.round(seconds * 1000) / 1000,
    loop: entry.loop,
    source: kept ? "ElevenLabs" : entry.source,
  });
}

const key = (name: string) =>
  /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
const listSource = [
  "// Generated by scripts/make-sfx.ts. Do not edit; run `pnpm sfx`.",
  "export const SFX = {",
  ...list.flatMap((s) => [
    `  ${key(s.name)}: {`,
    `    file: "sfx/${s.name}.wav",`,
    `    seconds: ${s.seconds},`,
    `    loop: ${s.loop},`,
    "  },",
  ]),
  "} as const;",
  "",
  "export type SfxName = keyof typeof SFX;",
  "",
].join("\n");
writeFileSync(path.join(root, "src", "episode", "sfxList.ts"), listSource);

const credits = [
  "# Sound effect credits",
  "",
  ...list.map((s) =>
    s.source === "ElevenLabs"
      ? `- ${s.name}.wav: generated with ElevenLabs Sound Effects; converted to 44.1 kHz 16-bit mono and peak-normalized`
      : s.source
        ? `- ${s.name}.wav: downloaded from ${s.source} (Remotion sound effects, MIT license, no attribution required, https://www.remotion.dev/docs/sfx); converted to 44.1 kHz 16-bit, leading silence trimmed, peak-normalized to -3 dBFS`
        : `- ${s.name}.wav: synthesized by scripts/make-sfx.ts`,
  ),
  "",
].join("\n");
writeFileSync(path.join(outDir, "CREDITS.md"), credits);

console.log(`Wrote ${list.length} entries to ${path.relative(root, outDir)}`);
