// End-to-end: the user's bratishkinoff clip as a recorded stream, chat
// spamming "УВОЛЕН" after his remark, swears beeped, words highlighted.
import { readdirSync } from "node:fs";
import path from "node:path";
import { normalizeConfig } from "../../clipper/config.ts";
import { cutClip } from "../../clipper/cutter.ts";

const dir = path.join(import.meta.dirname, "buf2");
const files = readdirSync(dir).filter((f) => f.endsWith(".ts")).sort();
const t0 = 1_000_000;
const segments = files.map((f, i) => ({ file: path.join(dir, f), session: 0, wallStart: t0 + i * 2000, wallEnd: t0 + (i + 1) * 2000 }));
const end = t0 + segments.length * 2000;
const chat: { at: number; text: string }[] = [];
for (let t = 0; t < end - t0; t += 3000) chat.push({ at: t0 + t, text: "привет" });
for (let i = 0; i < 30; i++) chat.push({ at: t0 + 6_000 + i * 100, text: "УВОЛЕН" });
const config = normalizeConfig({
  workDir: path.join(import.meta.dirname, "work"),
  clip: { layout: "auto", smartCut: true, title: true, minSeconds: 10, titleText: process.argv[3] ?? "" },
  subtitles: { enabled: true, censor: process.argv[2] === "censor", highlight: true },
});
const out = path.join(import.meta.dirname, `clip-${process.argv[2] ?? "plain"}.mp4`);
const res = await cutClip({
  ffmpeg: path.join(import.meta.dirname, "ffmpeg-capped"),
  segments,
  history: segments,
  from: t0,
  to: end,
  at: t0 + 5_000,
  out,
  config,
  chat,
  loudness: [],
  log: (m) => console.log("log:", m),
});
console.log("result:", res.title, res.duration.toFixed(2), res.layout.kind);
