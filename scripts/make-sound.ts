// Synthesises the sound effects and the music loop into public/sfx.
// No samples and no dependencies: every sound is built from oscillators and noise.
// Run `pnpm sound` after changing anything here.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const SR = 44100;
const TAU = Math.PI * 2;
const OUT = path.join(import.meta.dirname, "..", "public", "sfx");

type Buf = Float32Array;
type Curve = number | ((t: number) => number);
const at = (c: Curve, t: number) => (typeof c === "number" ? c : c(t));

// Seeded, so every run produces identical files.
let seed = 20261128;
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};

const make = (seconds: number, fn: (t: number) => number): Buf => {
  const b = new Float32Array(Math.ceil(seconds * SR));
  for (let i = 0; i < b.length; i++) {
    b[i] = fn(i / SR);
  }
  return b;
};

const lowpass = (b: Buf, cutoff: Curve): Buf => {
  const o = new Float32Array(b.length);
  let y = 0;
  for (let i = 0; i < b.length; i++) {
    const a = 1 - Math.exp((-TAU * at(cutoff, i / SR)) / SR);
    y += a * (b[i] - y);
    o[i] = y;
  }
  return o;
};

const highpass = (b: Buf, cutoff: Curve): Buf => {
  const low = lowpass(b, cutoff);
  return b.map((v, i) => v - low[i]);
};

const band = (b: Buf, center: Curve, width = 1.6): Buf => {
  const high = (t: number) => at(center, t) * width;
  return highpass(lowpass(lowpass(b, high), high), (t) => at(center, t) / width);
};

/** Oscillator with a time-varying frequency. */
const osc = (
  seconds: number,
  freq: Curve,
  shape: (phase: number) => number = Math.sin,
): Buf => {
  let phase = 0;
  return make(seconds, (t) => {
    phase += (TAU * at(freq, t)) / SR;
    return shape(phase);
  });
};

const saw = (p: number) => ((p / TAU) % 1) * 2 - 1;
const square = (p: number) => (Math.sin(p) >= 0 ? 1 : -1);
const decay = (rate: number) => (t: number) => Math.exp(-t * rate);
const mul = (b: Buf, env: (t: number) => number): Buf =>
  b.map((v, i) => v * env(i / SR));
const gain = (b: Buf, g: number): Buf => b.map((v) => v * g);

const sum = (...parts: Buf[]): Buf => {
  const o = new Float32Array(Math.max(...parts.map((b) => b.length)));
  for (const b of parts) {
    for (let i = 0; i < b.length; i++) {
      o[i] += b[i];
    }
  }
  return o;
};

/** Mixes `src` into `dst`; with `wrap` the tail continues at the start, for seamless loops. */
const place = (dst: Buf, src: Buf, atSec: number, g = 1, wrap = false) => {
  const start = Math.round(atSec * SR);
  for (let i = 0; i < src.length; i++) {
    let j = start + i;
    if (j >= dst.length) {
      if (!wrap) {
        break;
      }
      j %= dst.length;
    }
    dst[j] += src[i] * g;
  }
};

const write = (name: string, b: Buf, loop = false) => {
  let max = 0;
  for (const v of b) {
    max = Math.max(max, Math.abs(v));
  }
  const g = max > 0 ? 0.8 / max : 1;
  // Short fades stop clicks at the edges; a loop must not fade.
  const fade = loop ? 0 : Math.min(220, b.length >> 1);
  const data = Buffer.alloc(44 + b.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + b.length * 2, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(b.length * 2, 40);
  for (let i = 0; i < b.length; i++) {
    const edge = fade ? Math.min(1, i / fade, (b.length - 1 - i) / fade) : 1;
    const v = Math.max(-1, Math.min(1, b[i] * g * edge));
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(path.join(OUT, `${name}.wav`), data);
  console.log(`✓ ${name} (${(b.length / SR).toFixed(2)}s)`);
};

const arc = (t: number, len: number) => Math.sin(Math.PI * Math.min(1, t / len));

const whoosh = () =>
  mul(
    band(make(0.4, noise), (t) => 500 + 5000 * arc(t, 0.4) ** 2, 1.5),
    (t) => arc(t, 0.4) ** 2,
  );

const boom = () =>
  sum(
    mul(
      osc(0.9, (t) => 38 + 110 * Math.exp(-t * 9)),
      decay(5),
    ),
    gain(mul(lowpass(make(0.9, noise), 500), decay(22)), 0.7),
  ).map((v) => Math.tanh(v * 1.6));

const pop = () =>
  mul(
    osc(0.12, (t) => 320 + 900 * Math.min(1, t / 0.05)),
    decay(38),
  );

const ding = () =>
  mul(
    sum(
      osc(1.3, 1568),
      gain(osc(1.3, 1568 * 2.76), 0.35),
      gain(osc(1.3, 1568 * 5.4), 0.15),
    ),
    decay(4.5),
  );

const knock = () =>
  sum(
    mul(osc(0.2, 165), decay(38)),
    gain(mul(osc(0.2, 340), decay(55)), 0.6),
    gain(mul(make(0.2, noise), decay(400)), 0.5),
  );

const tick = () =>
  mul(sum(osc(0.06, 2200), gain(osc(0.06, 1100), 0.6)), decay(160));

// Stomach trouble: rising bubbles over a low rumble.
const gurgle = () => {
  const o = new Float32Array(Math.ceil(1.5 * SR));
  for (let i = 0; i < 9; i++) {
    const start = 0.05 + i * 0.15 + (noise() + 1) * 0.03;
    const f0 = 70 + (noise() + 1) * 40;
    const len = 0.13 + (noise() + 1) * 0.04;
    place(
      o,
      mul(
        osc(len, (t) => f0 * (1 + (1.6 * t) / len)),
        (t) => arc(t, len),
      ),
      start,
      0.8,
    );
  }
  const rumble = mul(
    lowpass(make(1.5, noise), 110),
    (t) => (0.6 + 0.4 * Math.sin(TAU * 5 * t)) * arc(t, 1.5),
  );
  return sum(o, gain(rumble, 2.5));
};

const fart = () => {
  const len = 0.75;
  const tone = osc(
    len,
    (t) => 105 - (45 * t) / len + 8 * Math.sin(TAU * 9 * t),
    (p) => ((p / TAU) % 1 < 0.22 ? 1 : -0.3),
  );
  return mul(
    lowpass(sum(tone, gain(make(len, noise), 0.25)), 900),
    (t) =>
      Math.min(1, t / 0.02) *
      Math.min(1, (len - t) / 0.15) *
      (0.75 + 0.25 * Math.sin(TAU * 23 * t)),
  );
};

// Record scratch for freeze-frames.
const scratch = () =>
  mul(
    sum(
      band(make(0.35, noise), (t) => 2600 * Math.exp(-t * 7) + 250, 1.4),
      gain(
        osc(0.35, (t) => 1100 * Math.exp(-t * 6) + 120, saw),
        0.5,
      ),
    ),
    (t) => arc(t, 0.35) ** 0.5 * (0.6 + 0.4 * Math.sin(TAU * 38 * t)),
  );

const alarm = () =>
  mul(
    lowpass(
      osc(0.9, (t) => (Math.floor(t / 0.15) % 2 ? 660 : 880), square),
      2600,
    ),
    (t) => (t % 0.15 < 0.12 ? 0.8 : 0),
  );

// Sad trombone: four falling notes.
const fail = () => {
  const o = new Float32Array(Math.ceil(1.75 * SR));
  let start = 0;
  for (const [f, len] of [
    [233.1, 0.3],
    [220, 0.3],
    [207.7, 0.3],
    [196, 0.8],
  ]) {
    const last = len > 0.5;
    const tone = osc(
      len,
      (t) =>
        f *
        (last ? 1 - (0.05 * t) / len + 0.012 * Math.sin(TAU * 6 * t) : 1),
      saw,
    );
    const wah = lowpass(tone, (t) => 350 + 1300 * arc(t, len) ** 0.6);
    place(
      o,
      mul(wah, (t) => Math.min(1, t / 0.02) * Math.min(1, (len - t) / 0.05)),
      start,
    );
    start += len + 0.02;
  }
  return o;
};

const choir = () => {
  const len = 2.4;
  const o = new Float32Array(Math.ceil(len * SR));
  for (const f of [261.6, 329.6, 392, 523.3]) {
    for (const detune of [0.996, 1, 1.005]) {
      const vibrato = (t: number) =>
        f * detune * (1 + 0.006 * Math.sin(TAU * 5.3 * t + f));
      for (const [harmonic, level] of [
        [1, 1],
        [2, 0.5],
        [3, 0.35],
        [4, 0.15],
        [5, 0.1],
      ]) {
        place(o, osc(len, (t) => vibrato(t) * harmonic), 0, level);
      }
    }
  }
  return mul(
    lowpass(o, 2400),
    (t) => Math.min(1, t / 0.35) * Math.min(1, (len - t) / 0.7),
  );
};

const drip = () => {
  const o = new Float32Array(Math.ceil(0.6 * SR));
  for (const [start, f] of [
    [0, 1500],
    [0.24, 1250],
  ]) {
    place(
      o,
      mul(
        osc(0.09, (t) => f * (1 - (0.5 * t) / 0.09)),
        decay(30),
      ),
      start,
    );
  }
  return o;
};

const buzz = () =>
  mul(
    band(
      osc(
        1.6,
        (t) =>
          185 + 22 * Math.sin(TAU * 11 * t) + 10 * Math.sin(TAU * 3.1 * t),
        saw,
      ),
      1400,
      2.4,
    ),
    (t) =>
      (0.6 + 0.4 * Math.sin(TAU * 31 * t)) *
      Math.min(1, t / 0.15) *
      Math.min(1, (1.6 - t) / 0.3),
  );

const rip = () => {
  const len = 0.55;
  let hold = 0;
  let n = 0;
  const crackle = make(len, () => {
    if (n++ % 110 === 0) {
      hold = Math.abs(noise());
    }
    return hold;
  });
  return highpass(make(len, noise), 1800).map(
    (v, i) =>
      v *
      (0.35 + crackle[i]) *
      Math.min(1, i / SR / 0.03) *
      Math.min(1, (len - i / SR) / 0.06),
  );
};

// School bell: a metallic tone hammered 24 times a second.
const bell = () =>
  make(
    1.5,
    (t) =>
      Math.sin(TAU * 2093 * t + 2.2 * Math.sin(TAU * 2093 * 1.41 * t)) *
      (0.55 + 0.45 * square(TAU * 24 * t)) *
      Math.min(1, t / 0.01) *
      Math.min(1, (1.5 - t) / 0.5),
  );

const riser = () =>
  mul(
    sum(
      band(make(1, noise), (t) => 300 + 5500 * t ** 2, 1.5),
      gain(
        osc(1, (t) => 180 + 1100 * t ** 2),
        0.4,
      ),
    ),
    (t) => t ** 2,
  );

/** Karplus–Strong plucked string. */
const pluck = (freq: number, seconds: number, damp = 0.996): Buf => {
  const n = Math.max(2, Math.round(SR / freq));
  const line = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    line[i] = noise();
  }
  const o = new Float32Array(Math.ceil(seconds * SR));
  let idx = 0;
  for (let i = 0; i < o.length; i++) {
    const next = (idx + 1) % n;
    o[i] = line[idx];
    line[idx] = damp * 0.5 * (line[idx] + line[next]);
    idx = next;
  }
  return o;
};

const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

// Eight bars of tiptoeing pizzicato in A minor at 112 BPM. Notes are MIDI numbers, 0 is a rest.
const music = () => {
  const step = 60 / 112 / 2;
  const o = new Float32Array(Math.round(64 * step * SR));
  const melody = [
    [69, 0, 72, 0, 76, 0, 72, 0],
    [69, 0, 72, 0, 76, 75, 76, 0],
    [74, 0, 77, 0, 81, 0, 77, 0],
    [76, 0, 72, 0, 69, 0, 0, 0],
    [65, 0, 69, 0, 72, 0, 69, 0],
    [64, 0, 68, 0, 71, 0, 68, 0],
    [69, 72, 76, 81, 76, 72, 69, 0],
    [76, 0, 0, 0, 64, 0, 68, 71],
  ];
  const bass = [
    [45, 52],
    [45, 52],
    [50, 45],
    [45, 52],
    [41, 48],
    [40, 47],
    [45, 52],
    [40, 44],
  ];

  melody.flat().forEach((note, i) => {
    if (note) {
      place(o, mul(pluck(midi(note), 0.5), decay(7)), i * step, 0.55, true);
    }
  });
  bass.forEach((notes, bar) => {
    notes.forEach((note, half) => {
      place(
        o,
        lowpass(mul(pluck(midi(note), 0.9, 0.998), decay(3)), 600),
        (bar * 8 + half * 4) * step,
        0.9,
        true,
      );
    });
  });
  for (let i = 0; i < 64; i++) {
    const beat = i % 8;
    place(
      o,
      mul(highpass(make(0.05, noise), 6000), decay(90)),
      i * step,
      i % 2 ? 0.16 : 0.09,
      true,
    );
    if (beat === 0 || beat === 4) {
      place(
        o,
        mul(
          osc(0.2, (t) => 50 + 90 * Math.exp(-t * 30)),
          decay(16),
        ),
        i * step,
        0.55,
        true,
      );
    }
    if (beat === 2 || beat === 6) {
      place(o, mul(osc(0.06, 1250), decay(70)), i * step, 0.2, true);
    }
  }
  return o;
};

mkdirSync(OUT, { recursive: true });
const sounds: Record<string, () => Buf> = {
  whoosh,
  boom,
  pop,
  ding,
  knock,
  tick,
  gurgle,
  fart,
  scratch,
  alarm,
  fail,
  choir,
  drip,
  buzz,
  rip,
  bell,
  riser,
};
for (const [name, build] of Object.entries(sounds)) {
  write(name, build());
}
write("music", music(), true);
