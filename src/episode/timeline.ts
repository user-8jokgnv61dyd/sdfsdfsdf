import { CalculateMetadataFunction, staticFile } from "remotion";
import { LineVoiceover, VoiceoverManifest } from "../voiceover/types";
import { episode, EpisodeLine, EpisodeShot } from "./script";

export const FPS = 30;
const LEAD_IN_SECONDS = 0.12;
const GAP_SECONDS = 0.14;
const TAIL_SECONDS = 0.3;
// Used to time lines that have no audio yet.
const ESTIMATED_WORDS_PER_SECOND = 2.6;

// The voice model likes dramatic pauses; TikTok does not. Silences inside a
// line longer than MAX_PAUSE_MS are shortened to KEEP_PAUSE_MS, and the
// silence before the first and after the last word is dropped.
const MAX_PAUSE_MS = 250;
const KEEP_PAUSE_MS = 140;
const HEAD_MS = 50;
const TAIL_MS = 110;

/** A spoken word; frames are relative to the start of its line. */
export type Word = { text: string; from: number; to: number };

/** A stretch of the line's audio file that is played without a cut. */
export type Segment = {
  /** Frame within the line. */
  at: number;
  trimBefore: number;
  durationInFrames: number;
};

export type TimedLine = EpisodeLine & {
  voiceover: LineVoiceover | null;
  /** Frame within the shot at which the line starts. */
  from: number;
  durationInFrames: number;
  words: Word[];
  segments: Segment[];
};

export type TimedShot = Omit<EpisodeShot, "lines"> & {
  lines: TimedLine[];
  /** Frame of the episode at which the shot starts. */
  start: number;
  durationInFrames: number;
};

export type EpisodeProps = {
  shots: TimedShot[];
};

const loadManifest = async (
  abortSignal: AbortSignal,
): Promise<VoiceoverManifest | null> => {
  const response = await fetch(staticFile("voiceover/manifest.json"), {
    signal: abortSignal,
  });
  if (!response.ok) {
    return null;
  }

  try {
    const manifest = await response.json();
    return Array.isArray(manifest.lines) ? manifest : null;
  } catch {
    return null;
  }
};

const spokenWords = (text: string) =>
  text
    .replace(/\[[^\]]*\]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

const frames = (seconds: number) => Math.round(seconds * FPS);
const msToFrames = (ms: number) => (ms / 1000) * FPS;

/** Timing for a line without audio: every word gets the same share. */
const estimate = (text: string) => {
  const tokens = spokenWords(text);
  const perWord = FPS / ESTIMATED_WORDS_PER_SECOND;
  return {
    words: tokens.map((token, i) => ({
      text: token,
      from: i * perWord,
      to: (i + 1) * perWord,
    })),
    segments: [],
    durationInFrames: Math.ceil(tokens.length * perWord),
  };
};

const compact = (voiceover: LineVoiceover) => {
  const { captions } = voiceover;
  if (captions.length === 0) {
    return {
      words: [],
      segments: [
        {
          at: 0,
          trimBefore: 0,
          durationInFrames: Math.ceil(voiceover.durationInSeconds * FPS),
        },
      ],
      durationInFrames: Math.ceil(voiceover.durationInSeconds * FPS),
    };
  }

  const fileMs = voiceover.durationInSeconds * 1000;
  const words: Word[] = [];
  const segments: Segment[] = [];
  let cursor = 0;
  let first = 0;

  captions.forEach((caption, i) => {
    const next = captions[i + 1];
    const cut = next ? next.startMs - caption.endMs > MAX_PAUSE_MS : true;
    if (!cut) {
      return;
    }

    const startMs = Math.max(
      0,
      captions[first].startMs - (first === 0 ? HEAD_MS : KEEP_PAUSE_MS / 2),
    );
    const endMs = Math.min(
      fileMs,
      caption.endMs + (next ? KEEP_PAUSE_MS / 2 : TAIL_MS),
    );
    const trimBefore = Math.floor(msToFrames(startMs));
    const durationInFrames = Math.max(
      1,
      Math.ceil(msToFrames(endMs)) - trimBefore,
    );
    for (const word of captions.slice(first, i + 1)) {
      words.push({
        text: word.text.trim(),
        from: cursor + msToFrames(word.startMs) - trimBefore,
        to: cursor + msToFrames(word.endMs) - trimBefore,
      });
    }
    segments.push({ at: cursor, trimBefore, durationInFrames });
    cursor += durationInFrames;
    first = i + 1;
  });

  return { words, segments, durationInFrames: cursor };
};

// Every shot is as long as its voiceover, so the picture always follows the audio.
export const metadataFor =
  (script: EpisodeShot[]): CalculateMetadataFunction<EpisodeProps> =>
  async ({ abortSignal }) => {
    const manifest = await loadManifest(abortSignal);
    let start = 0;

    const shots = script.map((shot): TimedShot => {
      let cursor = frames(shot.leadIn ?? LEAD_IN_SECONDS);
      const lines = shot.lines.map((line): TimedLine => {
        // Audio made from an older version of the text is ignored until `pnpm voiceover` runs again.
        const voiceover =
          manifest?.lines.find(
            (entry) => entry.id === line.id && entry.text === line.text,
          ) ?? null;
        const timing = voiceover ? compact(voiceover) : estimate(line.text);
        const timed = { ...line, voiceover, from: cursor, ...timing };
        cursor +=
          timing.durationInFrames +
          frames(GAP_SECONDS + (line.pauseAfter ?? 0));
        return timed;
      });

      const timedShot = {
        ...shot,
        lines,
        start,
        durationInFrames: cursor + frames(shot.tail ?? TAIL_SECONDS),
      };
      start += timedShot.durationInFrames;
      return timedShot;
    });

    return { durationInFrames: start, props: { shots } };
  };

export const calculateEpisodeMetadata = metadataFor(episode);
