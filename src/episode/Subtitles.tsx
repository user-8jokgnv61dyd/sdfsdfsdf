import { createTikTokStyleCaptions } from "@remotion/captions";
import React, { useMemo } from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { cast, SpeakerId } from "./script";
import { TimedLine } from "./timeline";

const INK = "#16120f";

const ACCENT: Record<SpeakerId, string> = {
  narrator: "#ffe14a",
  egor: "#5ad1ff",
  stepan: "#ff6a5c",
  director: "#b0b7ff",
  teacher: "#f6a6ff",
};

// Delivery cues from the script, shown next to the speaker's name.
const CUES: Record<string, string> = {
  whispers: "шёпотом",
  shouting: "орёт",
  mocking: "с издёвкой",
  "deep voice": "басом",
};

// Words closer together than this share one subtitle page: two to four words at a time.
const PAGE_MS = 1100;

/**
 * Speaker chip and the line's words, lighting up as they are spoken. Sits in
 * the lower middle of the frame, clear of the TikTok and Shorts interface.
 */
export const Subtitle: React.FC<{ line: TimedLine }> = ({ line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeMs = (frame / fps) * 1000;
  const accent = ACCENT[line.speaker];

  const pages = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions: line.voiceover?.captions ?? [],
        combineTokensWithinMilliseconds: PAGE_MS,
      }).pages,
    [line],
  );
  // Keep the last page on screen through pauses instead of flickering off.
  const page = pages.filter((p) => p.startMs <= timeMs).at(-1) ?? pages[0];
  const pageFrame = page ? frame - Math.round((page.startMs / 1000) * fps) : frame;
  const pop = spring({
    frame: Math.max(0, pageFrame),
    fps,
    config: { damping: 13, stiffness: 240 },
    durationInFrames: 8,
  });

  const cueName = /\[([^\]]+)\]/.exec(line.text)?.[1] ?? "";

  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top: 1180,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div
        style={{
          marginBottom: 14,
          padding: "4px 22px 6px",
          borderRadius: 999,
          backgroundColor: accent,
          border: `5px solid ${INK}`,
          color: INK,
          fontSize: 32,
          fontWeight: 800,
          whiteSpace: "nowrap",
        }}
      >
        {cast[line.speaker].name}
        {CUES[cueName] ? (
          <span style={{ fontWeight: 500 }}> · {CUES[cueName]}</span>
        ) : null}
      </div>
      <div
        style={{
          textAlign: "center",
          fontSize: 82,
          fontWeight: 800,
          lineHeight: 1.16,
          color: "#fff",
          textTransform: "uppercase",
          WebkitTextStroke: `14px ${INK}`,
          paintOrder: "stroke fill",
          textWrap: "balance",
          // The outline eats into the gaps between words, so they are widened.
          wordSpacing: "0.22em",
          scale: 0.9 + 0.1 * pop,
        }}
      >
        {page
          ? page.tokens.map((token, i) => {
              const active = timeMs >= token.fromMs && timeMs < token.toMs;
              return (
                <React.Fragment key={token.fromMs}>
                  {i > 0 ? " " : null}
                  <span
                    style={{
                      display: "inline-block",
                      color: active ? accent : "#fff",
                      opacity: timeMs >= token.fromMs ? 1 : 0.75,
                      scale: active ? 1.06 : 1,
                    }}
                  >
                    {token.text.trim()}
                  </span>
                </React.Fragment>
              );
            })
          : line.text.replace(/\[[^\]]*\]\s*/g, "")}
      </div>
    </div>
  );
};
