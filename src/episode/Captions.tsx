import React, { useMemo } from "react";
import {
  AbsoluteFill,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { cast, SpeakerId } from "./script";
import { normalize } from "./stage";
import { TimedLine, Word } from "./timeline";

const INK = "#0b0a0d";
export const YELLOW = "#ffd60a";
export const RED = "#ff3b30";

const SPEAKER: Record<SpeakerId, string> = {
  narrator: "#fff",
  egor: "#5ad1ff",
  stepan: "#ff8a5c",
  director: "#c3b5ff",
  teacher: "#f6a6ff",
};

const MAX_WORDS = 4;
const MAX_CHARS = 22;

type Page = { words: Word[]; from: number };

/** Short pages that break at punctuation, so each one reads at a glance. */
const paginate = (words: Word[]): Page[] => {
  const pages: Page[] = [];
  let current: Word[] = [];
  const flush = () => {
    if (current.length > 0) {
      pages.push({ words: current, from: current[0].from });
      current = [];
    }
  };

  // A dash is spoken as a pause; it rides along with the word before it.
  const merged: Word[] = [];
  for (const word of words) {
    const previous = merged.at(-1);
    if (/^[—–-]$/.test(word.text) && previous) {
      merged[merged.length - 1] = { ...previous, text: `${previous.text} —` };
    } else {
      merged.push(word);
    }
  }

  for (const word of merged) {
    const chars = current.reduce((sum, w) => sum + w.text.length + 1, 0);
    if (
      current.length >= MAX_WORDS ||
      (current.length > 0 && chars + word.text.length > MAX_CHARS)
    ) {
      flush();
    }
    current.push(word);
    if (
      /[.!?…:]$/.test(word.text) ||
      (/[,—]$/.test(word.text) && current.length >= 2)
    ) {
      flush();
    }
  }
  flush();
  return pages;
};

const matches = (word: string, starts: string[] | undefined) => {
  const plain = normalize(word);
  return (starts ?? []).some((start) =>
    start.length <= 2 ? plain === start : plain.startsWith(start),
  );
};

/** The line being spoken, a few big words at a time, key words in colour. */
export const Captions: React.FC<{ line: TimedLine }> = ({ line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pages = useMemo(() => paginate(line.words), [line]);
  const page = pages.filter((p) => p.from <= frame + 1).at(-1) ?? pages[0];
  if (!page) {
    return null;
  }

  const enter = spring({
    frame: frame - page.from + 1,
    fps,
    config: { damping: 14, stiffness: 260 },
    durationInFrames: 8,
  });
  const voiced = line.speaker !== "narrator";
  const base = SPEAKER[line.speaker];

  return (
    <AbsoluteFill
      style={{ top: 1150, height: 420, alignItems: "center", gap: 14 }}
    >
      {voiced ? (
        <div
          style={{
            padding: "6px 26px 8px",
            borderRadius: 999,
            backgroundColor: base,
            color: INK,
            fontSize: 38,
            fontWeight: 800,
            letterSpacing: 1,
            textTransform: "uppercase",
            boxShadow: `0 6px 0 ${INK}`,
          }}
        >
          {cast[line.speaker].name}
        </div>
      ) : null}
      <div
        style={{
          maxWidth: 940,
          textAlign: "center",
          fontSize: voiced ? 92 : 88,
          fontWeight: 900,
          lineHeight: 1.1,
          textTransform: "uppercase",
          color: base,
          WebkitTextStroke: `18px ${INK}`,
          paintOrder: "stroke fill",
          textWrap: "balance",
          // The outline eats into the gaps between words, so they are widened.
          wordSpacing: "0.22em",
          filter: "drop-shadow(0 8px 0 rgba(0,0,0,0.55))",
          scale: 0.84 + 0.16 * enter,
          opacity: Math.min(1, enter * 1.6),
        }}
      >
        {page.words.map((word, i) => {
          const active = frame >= word.from && frame < word.to + 2;
          const color = matches(word.text, line.hot?.red)
            ? RED
            : matches(word.text, line.hot?.yellow)
              ? YELLOW
              : base;
          return (
            <React.Fragment key={word.from}>
              {i > 0 ? " " : null}
              <span
                style={{
                  display: "inline-block",
                  color,
                  scale: active ? 1.07 : 1,
                }}
              >
                {voiced && i === 0 ? "«" : null}
                {word.text}
                {voiced && i === page.words.length - 1 ? "»" : null}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
