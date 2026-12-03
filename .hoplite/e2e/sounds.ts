import { normalizeConfig } from "../../clipper/config.ts";
import { interestCurve } from "../../clipper/story.ts";
import { transcribeClip } from "../../clipper/subtitles.ts";

const { captions, sounds } = await transcribeClip("/tmp/pp/b.wav", normalizeConfig({}).subtitles);
console.log("sounds:", JSON.stringify(sounds));
console.log(captions.map((c) => `${(c.startMs / 1000).toFixed(1)}${c.text}`).join(" |"));
const { parts } = interestCurve({ windowMs: 14_000, captions, chat: [], loudness: [], sounds });
for (const [k, v] of Object.entries(parts)) console.log(k, v.map((x) => x.toFixed(1)).join(" "));
