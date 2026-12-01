import path from "node:path";
import * as ort from "onnxruntime-node";
import { run } from "./tools.ts";

// Ultra-Light-Fast-Generic-Face-Detector-1MB (MIT), 640x480 input.
const MODEL = path.join(import.meta.dirname, "models", "face-rfb-640.onnx");
const W = 640;
const H = 480;

// Everything is in fractions of the source frame (0..1), so crops work for
// any stream resolution.
export type Box = { x: number; y: number; w: number; h: number; score: number };

let session: Promise<ort.InferenceSession> | null = null;
const getSession = () => (session ??= ort.InferenceSession.create(MODEL, { logSeverityLevel: 3 }));

const iou = (a: Box, b: Box) => {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  return inter / (a.w * a.h + b.w * b.h - inter);
};

function nms(boxes: Box[], threshold = 0.3) {
  const kept: Box[] = [];
  for (const box of [...boxes].sort((a, b) => b.score - a.score)) {
    if (kept.every((k) => iou(k, box) < threshold)) kept.push(box);
  }
  return kept;
}

// The frame is scaled to fit 640x480 without stretching (faces would get
// squashed) and padded below; `contentH` is the height the frame occupies.
async function detectInFrame(rgb: Uint8Array, contentH: number, minScore = 0.75) {
  const input = new Float32Array(3 * W * H);
  for (let i = 0; i < W * H; i++) {
    for (let c = 0; c < 3; c++) input[c * W * H + i] = (rgb[i * 3 + c] - 127) / 128;
  }
  const s = await getSession();
  const out = await s.run({ input: new ort.Tensor("float32", input, [1, 3, H, W]) });
  const scores = out.scores.data as Float32Array;
  const boxes = out.boxes.data as Float32Array;
  const found: Box[] = [];
  const yScale = H / contentH;
  for (let i = 0; i < scores.length / 2; i++) {
    const score = scores[i * 2 + 1];
    if (score < minScore) continue;
    const [x1, y1, x2, y2] = boxes.subarray(i * 4, i * 4 + 4);
    found.push({ x: x1, y: y1 * yScale, w: x2 - x1, h: (y2 - y1) * yScale, score });
  }
  return nms(found);
}

// Grabs `count` evenly spaced frames from the clip and finds faces on each.
export async function facesInClip(opts: {
  ffmpeg: string;
  cwd: string;
  input: string;
  offset: number;
  duration: number;
  count?: number;
}) {
  const count = opts.count ?? 8;
  const { stdout, stderr } = await run(
    opts.ffmpeg,
    [
      "-hide_banner",
      "-i", opts.input,
      "-ss", opts.offset.toFixed(2),
      "-t", opts.duration.toFixed(2),
      "-vf", `fps=${(count / opts.duration).toFixed(4)},scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:0:0`,
      "-frames:v", String(count),
      "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
    ],
    { cwd: opts.cwd, binary: true },
  );
  const size = /Video: .*?(\d{2,5})x(\d{2,5})/.exec(stderr);
  if (!size) throw new Error("не удалось узнать размер кадра");
  const sourceW = Number(size[1]);
  const sourceH = Number(size[2]);
  const contentH = Math.min(H, Math.round((W * sourceH) / sourceW));
  const frameBytes = W * H * 3;
  const frames: Box[][] = [];
  for (let at = 0; at + frameBytes <= stdout.length; at += frameBytes) {
    frames.push(await detectInFrame(stdout.subarray(at, at + frameBytes), contentH));
  }
  return { frames, aspect: sourceW / sourceH };
}

// The webcam is where faces stay put for the whole clip. Faces in the game or
// in passing video move around and show up in only some frames.
export function findWebcamFaces(frames: Box[][]): Box[] {
  type Track = { boxes: Box[] };
  const tracks: Track[] = [];
  for (const faces of frames) {
    for (const face of faces) {
      const track = tracks.find((t) => iou(t.boxes.at(-1)!, face) > 0.3);
      if (track) track.boxes.push(face);
      else tracks.push({ boxes: [face] });
    }
  }
  const steady = tracks
    .filter((t) => t.boxes.length >= Math.max(2, frames.length * 0.5))
    .map((t) => {
      const avg = (k: "x" | "y" | "w" | "h" | "score") =>
        t.boxes.reduce((sum, b) => sum + b[k], 0) / t.boxes.length;
      return { x: avg("x"), y: avg("y"), w: avg("w"), h: avg("h"), score: avg("score") * t.boxes.length };
    })
    .sort((a, b) => b.score - a.score);
  const main = steady[0];
  if (!main) return [];
  // Co-streamers sitting next to the main face share the webcam.
  return steady.filter(
    (f) =>
      f.h > main.h * 0.5 &&
      f.h < main.h * 2 &&
      Math.abs(f.x + f.w / 2 - (main.x + main.w / 2)) < main.w * 4 &&
      Math.abs(f.y + f.h / 2 - (main.y + main.h / 2)) < main.h * 2,
  );
}
