// End-to-end check of cutClip on a fake 60 s stream: a loud stretch at
// 30-36 s, a chat burst right after, and a banner before the clip.
// ffmpeg runs under a memory cap through the "ffmpeg-capped" wrapper.
import { readdirSync } from "node:fs";
import path from "node:path";
import { cutClip } from "../../clipper/cutter.ts";
import { normalizeConfig } from "../../clipper/config.ts";

const dir = path.join(import.meta.dirname, "buf");
const files = readdirSync(dir).filter((f) => f.endsWith(".ts")).sort();
const t0 = 1_000_000;
const segments = files.map((f, i) => ({ file: path.join(dir, f), session: 0, wallStart: t0 + i * 2000, wallEnd: t0 + (i + 1) * 2000 }));
const chat: { at: number; text: string }[] = [];
for (let t = 0; t < 60_000; t += 4000) chat.push({ at: t0 + t, text: "привет" });
for (let i = 0; i < 40; i++) chat.push({ at: t0 + 33_000 + i * 120, text: i % 2 ? "КЛАТЧЧЧ" : "клатч" });
const loudness = segments.map((s, i) => ({ at: (s.wallStart + s.wallEnd) / 2, db: i >= 15 && i < 18 ? -10 : -30 }));

const banner = process.argv[2] ?? "";
const config = normalizeConfig({
  workDir: path.join(import.meta.dirname, "work"),
  clip: { layout: "blur", banner, bannerSeconds: 2.5, hook: true, smartCut: true, title: true },
  subtitles: { enabled: false },
});
const out = path.join(import.meta.dirname, `clip-${banner ? banner.replace(/\W/g, "_") : "plain"}.mp4`);
const res = await cutClip({
  ffmpeg: path.join(import.meta.dirname, "ffmpeg-capped"),
  segments,
  history: segments,
  from: t0,
  to: t0 + 60_000,
  at: t0 + 31_000,
  out,
  config,
  chat,
  loudness,
  log: (m) => console.log("log:", m),
});
console.log("result:", res.title, res.duration.toFixed(2), out);
