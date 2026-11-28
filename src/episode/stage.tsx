import { Audio } from "@remotion/media";
import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Egor } from "../characters/Egor";
import { Stepan } from "../characters/Stepan";
import { View } from "../characters/svg";
import { FPS, TimedLine } from "./timeline";

/** The video is vertical (9:16). */
export const W = 1080;
export const H = 1920;
/** The sets are drawn 16:9; the camera shows a vertical slice of them. */
export const SET_W = 1920;
export const SET_H = 1080;
const FIT = H / SET_H;

/** Pre-rendered sets in `public/backgrounds`, made by `pnpm backgrounds`. */
export type BgName =
  | "classroom"
  | "classroom-empty-desk"
  | "corridor"
  | "corridor-open"
  | "restroom"
  | "booth1"
  | "booth2"
  | "booth3"
  | "booth3-open"
  | "teacher-toilet";

export const Bg: React.FC<{ name: BgName }> = ({ name }) => (
  <Img
    src={staticFile(`backgrounds/${name}.jpg`)}
    style={{ position: "absolute", width: SET_W, height: SET_H }}
  />
);

/** Sounds in `public/sfx`, made by `pnpm sound`. */
export type SfxName =
  | "whoosh"
  | "boom"
  | "pop"
  | "ding"
  | "knock"
  | "tick"
  | "gurgle"
  | "fart"
  | "scratch"
  | "alarm"
  | "fail"
  | "choir"
  | "drip"
  | "buzz"
  | "rip"
  | "bell"
  | "riser";

/** Plays a sound effect at frame `at` of the shot. Keep these outside conditional branches. */
export const Sfx: React.FC<{ name: SfxName; at: number; volume?: number }> = ({
  name,
  at,
  volume = 0.45,
}) => (
  <Sequence
    from={Math.max(0, Math.round(at))}
    layout="none"
    name={`звук: ${name}`}
  >
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
  </Sequence>
);

export const tween = (
  frame: number,
  from: number,
  to: number,
  a: number,
  b: number,
  easing: (t: number) => number = Easing.inOut(Easing.cubic),
) =>
  interpolate(frame, [from, Math.max(to, from + 1)], [a, b], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

export type Vec = [number, number];

/** A shake that starts at `start` and dies out over `duration` frames. */
export const shakeAt = (
  frame: number,
  start: number,
  duration: number,
  amplitude: number,
): Vec => {
  const t = frame - start;
  if (t < 0 || t > duration) {
    return [0, 0];
  }
  const k = amplitude * (1 - t / duration);
  return [Math.sin(t * 2.7) * k, Math.cos(t * 3.9) * k * 0.7];
};

export const addShake = (...shakes: Vec[]): Vec => [
  shakes.reduce((total, s) => total + s[0], 0),
  shakes.reduce((total, s) => total + s[1], 0),
];

export const endOf = (line: TimedLine) => line.from + line.durationInFrames;

/** Length of a sequence from `from` to `to`, never shorter than one frame. */
export const span = (from: number, to: number) => Math.max(1, to - from);

/** Frame within the shot at which a word of the line is spoken. */
export const cue = (line: TimedLine, word: string, fallback = 0.5) => {
  const caption = line.voiceover?.captions.find((c) =>
    c.text
      .toLowerCase()
      .replace(/[^a-zа-яё0-9]/g, "")
      .startsWith(word),
  );
  return (
    line.from +
    Math.round(
      caption
        ? (caption.startMs / 1000) * FPS
        : line.durationInFrames * fallback,
    )
  );
};

/**
 * Shows a vertical slice of a set. Children are placed in set coordinates
 * (1920×1080); `fx`, `fy` is the point kept in the middle of the frame and
 * `zoom` 1 fits the set's height. The view never leaves the set.
 */
export const Camera: React.FC<{
  zoom?: number;
  fx?: number;
  fy?: number;
  shake?: Vec;
  blur?: number;
  children: React.ReactNode;
}> = ({
  zoom = 1,
  fx = SET_W / 2,
  fy = SET_H / 2,
  shake = [0, 0],
  blur = 0,
  children,
}) => {
  // A little overscan leaves room for shakes without showing the edge of the set.
  const z = FIT * Math.max(zoom, 1.03);
  const clamp = (v: number, screen: number, set: number) =>
    Math.min(-12, Math.max(screen - set * z + 12, v));
  const tx = clamp(W / 2 - fx * z, W, SET_W) + shake[0];
  const ty = clamp(H / 2 - fy * z, H, SET_H) + shake[1];

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: SET_W,
          height: SET_H,
          transformOrigin: "0 0",
          translate: `${tx}px ${ty}px`,
          scale: z,
          filter: blur ? `blur(${blur}px)` : undefined,
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};

type FaceSpec = {
  /** Head origin relative to the body's centre line, in body units. */
  hx: number;
  /** x, y and horizontal squash of each eye, in head units. */
  eyes: [number, number, number][];
  /** Centre x, y and half-width of the mouth, in head units. */
  mouth: [number, number, number];
};

const EGOR_HEAD = 925 / 6.8 / 407;
const STEPAN_HEAD = 850 / 6.6 / 407;

// Where the eyes and mouth are in each drawing, so they can be animated on top of it.
const CAST = {
  egor: {
    Body: Egor,
    heightCm: 185,
    headK: EGOR_HEAD,
    skin: "#efc4a2",
    brow: "#8a6236",
    faces: {
      front: {
        hx: 0,
        eyes: [
          [-58, 6, 1],
          [58, 6, 1],
        ],
        mouth: [0, 140, 36],
      },
      threeQuarter: {
        hx: 8.6,
        eyes: [
          [36, 6, 0.92],
          [121, 6, 0.5],
        ],
        mouth: [85, 139, 28],
      },
    } as Partial<Record<View, FaceSpec>>,
  },
  stepan: {
    Body: Stepan,
    heightCm: 170,
    headK: STEPAN_HEAD,
    skin: "#e8b994",
    brow: "#18171c",
    faces: {
      front: {
        hx: 0,
        eyes: [
          [-58, 6, 1],
          [58, 6, 1],
        ],
        mouth: [0, 140, 34],
      },
      threeQuarter: {
        hx: 8.1,
        eyes: [
          [36, 6, 0.92],
          [121, 6, 0.5],
        ],
        mouth: [86, 139, 27],
      },
    } as Partial<Record<View, FaceSpec>>,
  },
};

export type Who = keyof typeof CAST;
export type Mood = "neutral" | "shock" | "angry" | "happy";

// Memoised so the heavy character SVG is not rebuilt on every frame.
const Sprite = React.memo(function Sprite({
  who,
  view,
  scale,
  visible,
}: {
  who: Who;
  view: View;
  scale: number;
  visible: number;
}) {
  const { Body, heightCm } = CAST[who];
  return (
    <Body
      view={view}
      scale={scale}
      crop={{ x: -230, y: -(heightCm * 5 + 80), width: 460, height: visible }}
    />
  );
});

const LASH = "#2a1d18";

/** Moving mouth, blinks and expressions, drawn over the character's face. */
const Face: React.FC<{
  who: Who;
  view: View;
  scale: number;
  visible: number;
  open: number;
  blink: boolean;
  mood: Mood;
}> = ({ who, view, scale, visible, open, blink, mood }) => {
  const actor = CAST[who];
  const spec = actor.faces[view];
  if (!spec) {
    return null;
  }

  const bodyTop = -(actor.heightCm * 5 + 80);
  const headY = -actor.heightCm * 5 + 205 * actor.headK;
  const [mx, my, mw] = spec.mouth;
  const middle = (spec.eyes[0][0] + spec.eyes[1][0]) / 2;
  const ry = 5 + 20 * open;
  const closed = blink || mood === "happy";

  return (
    <svg
      width={460 * scale}
      height={visible * scale}
      viewBox={`-230 ${bodyTop} 460 ${visible}`}
      style={{ position: "absolute", left: 0, top: 0 }}
    >
      <g transform={`translate(${spec.hx} ${headY}) scale(${actor.headK})`}>
        {spec.eyes.map(([ex, ey, sx]) => {
          const inner = Math.sign(middle - ex) || 1;
          return (
            <g key={ex}>
              {mood === "shock" ? (
                <>
                  <ellipse
                    cx={ex}
                    cy={ey}
                    rx={33 * sx}
                    ry={33}
                    fill="#ffffff"
                    stroke={LASH}
                    strokeWidth={5}
                  />
                  <circle
                    cx={ex + 2 * inner}
                    cy={ey + 2}
                    r={8 * Math.max(sx, 0.7)}
                    fill="#141010"
                  />
                </>
              ) : closed ? (
                <>
                  <ellipse
                    cx={ex}
                    cy={ey - 2}
                    rx={37 * sx}
                    ry={20}
                    fill={actor.skin}
                  />
                  <path
                    d={`M ${ex - 30 * sx} ${ey + 5} Q ${ex} ${ey + (mood === "happy" ? -20 : 13)} ${ex + 30 * sx} ${ey + 5}`}
                    stroke={LASH}
                    strokeWidth={6}
                    strokeLinecap="round"
                    fill="none"
                  />
                </>
              ) : null}
              {mood === "angry" ? (
                <path
                  d={`M ${ex - inner * 36 * sx} ${ey - 54} L ${ex + inner * 30 * sx} ${ey - 24}`}
                  stroke={actor.brow}
                  strokeWidth={14}
                  strokeLinecap="round"
                />
              ) : null}
            </g>
          );
        })}
        {open > 0.05 ? (
          <>
            <ellipse
              cx={mx}
              cy={my + 2}
              rx={mw}
              ry={ry}
              fill="#4a1512"
              stroke="#8a4a3a"
              strokeWidth={3}
            />
            <ellipse
              cx={mx}
              cy={my + 2 - ry * 0.55}
              rx={mw * 0.62}
              ry={ry * 0.28}
              fill="#f4efe6"
            />
            <ellipse
              cx={mx}
              cy={my + 2 + ry * 0.5}
              rx={mw * 0.5}
              ry={ry * 0.35}
              fill="#d9675f"
            />
          </>
        ) : null}
      </g>
    </svg>
  );
};

const speaking = (line: TimedLine | null | undefined, frame: number) => {
  if (!line || frame < line.from || frame > endOf(line)) {
    return 0;
  }
  const captions = line.voiceover?.captions ?? [];
  if (captions.length === 0) {
    return 1;
  }
  const ms = ((frame - line.from) / FPS) * 1000;
  return captions.some((c) => ms >= c.startMs - 40 && ms <= c.endMs + 60)
    ? 1
    : 0;
};

/**
 * A character with their feet at (`x`, `floorY`). While `talk` is being spoken
 * the mouth moves and the body bobs on every word. Works on screen, or inside
 * a `Camera` with `space="set"`.
 */
export const Actor: React.FC<{
  who: Who;
  view?: View;
  x: number;
  floorY: number;
  pxPerCm: number;
  space?: "screen" | "set";
  flip?: boolean;
  talk?: TimedLine | null;
  mood?: Mood;
  dx?: number;
  dy?: number;
  rotate?: number;
  scale?: number;
  opacity?: number;
  filter?: string;
}> = ({
  who,
  view = "front",
  x,
  floorY,
  pxPerCm,
  space = "screen",
  flip = false,
  talk,
  mood = "neutral",
  dx = 0,
  dy = 0,
  rotate = 0,
  scale = 1,
  opacity,
  filter,
}) => {
  const frame = useCurrentFrame();
  const k = pxPerCm / 5;
  const bodyHeight = CAST[who].heightCm * 5 + 80;
  const top = floorY - bodyHeight * k;
  const limit = space === "set" ? SET_H : H;
  // Only the part inside the frame is drawn; close-ups would otherwise paint a 3000px body.
  const visible = Math.max(
    10,
    Math.min(bodyHeight + 10, Math.ceil((limit + 80 - top) / k)),
  );
  const now = speaking(talk, frame);
  const amount = (now + speaking(talk, frame - 1) + speaking(talk, frame - 2)) / 3;
  const beat = Math.sin(frame * 0.55);
  const bob = Math.abs(beat) * amount * pxPerCm * 0.7;
  const breathe = Math.sin(frame * 0.08 + x) * 0.004;
  const open = now ? 0.3 + 0.7 * Math.abs(Math.sin(frame * 1.15 + x)) : 0;
  const blink = (frame + Math.round(x)) % 84 < 3;
  // Close-ups scale and tilt around the face, full figures around the feet.
  const originY =
    pxPerCm >= 8 ? 150 * k : Math.min(bodyHeight * k, limit - top);

  return (
    <div
      style={{
        position: "absolute",
        left: x - 230 * k,
        top,
        width: 460 * k,
        transformOrigin: `${230 * k}px ${originY}px`,
        translate: `${dx}px ${dy - bob}px`,
        rotate: `${rotate + beat * amount * 0.8}deg`,
        scale: scale * (1 + breathe + amount * 0.012),
        opacity,
        filter,
      }}
    >
      <div style={{ position: "relative", scale: flip ? "-1 1" : undefined }}>
        <Sprite who={who} view={view} scale={k} visible={visible} />
        <Face
          who={who}
          view={view}
          scale={k}
          visible={visible}
          open={open}
          blink={blink}
          mood={mood}
        />
      </div>
    </div>
  );
};
