import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Egor, EGOR_HEIGHT_CM } from "../characters/Egor";
import { Stepan, STEPAN_HEIGHT_CM } from "../characters/Stepan";
import { View } from "../characters/svg";
import { TimedLine } from "./timeline";

/** The sets are drawn 1920×1080; the video is a 1080×1920 window into them. */
export const W = 1920;
export const H = 1080;
export const SCREEN_W = 1080;
export const SCREEN_H = 1920;
/** Scale at which a set fills the height of the screen. */
const COVER = SCREEN_H / H;
/** Where on the screen the camera's focus point sits: above the captions. */
export const FOCUS_Y = 800;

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

export const Bg: React.FC<{ name: BgName; blur?: number }> = ({
  name,
  blur = 0,
}) => (
  <Img
    src={staticFile(`backgrounds/${name}.jpg`)}
    style={{
      position: "absolute",
      width: W,
      height: H,
      filter: blur ? `blur(${blur}px)` : undefined,
    }}
  />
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

/** 0 → 1 in a few frames: the snap used for punch-ins and whip moves. */
export const snap = (frame: number, at: number, length = 5) =>
  tween(frame, at, at + length, 0, 1, Easing.out(Easing.exp));

/** A zoom kick that jumps to `amount` at `at` and settles back. */
export const punch = (
  frame: number,
  at: number,
  amount = 0.12,
  settle = 14,
) => {
  const t = frame - at;
  if (t < 0 || t > settle) {
    return 0;
  }
  return t < 2
    ? (amount * (t + 1)) / 2
    : amount * (1 - Easing.out(Easing.cubic)((t - 1) / (settle - 1)));
};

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
  shakes.reduce((sum, s) => sum + s[0], 0),
  shakes.reduce((sum, s) => sum + s[1], 0),
];

export const endOf = (line: TimedLine) => line.from + line.durationInFrames;

/** Length of a sequence from `from` to `to`, never shorter than one frame. */
export const span = (from: number, to: number) => Math.max(1, to - from);

export const normalize = (word: string) =>
  word.toLowerCase().replace(/[^a-zа-яё0-9]/g, "");

/** Frame within the shot at which a word of the line is spoken. */
export const cue = (line: TimedLine, word: string, fallback = 0.5) => {
  const spoken = line.words.find((w) => normalize(w.text).startsWith(word));
  return (
    line.from +
    Math.round(spoken ? spoken.from : line.durationInFrames * fallback)
  );
};

/**
 * The vertical camera. `fx`, `fy` is the point of the set held at the focus
 * point of the screen; `zoom` 1 fits the set's height. The view never leaves the set.
 */
export const Camera: React.FC<{
  zoom?: number;
  fx?: number;
  fy?: number;
  /** Screen y of the focus point. */
  at?: number;
  shake?: Vec;
  /** Dutch tilt, in degrees. */
  tilt?: number;
  children: React.ReactNode;
}> = ({
  zoom = 1,
  fx = W / 2,
  fy = H / 2,
  at = FOCUS_Y,
  shake = [0, 0],
  tilt = 0,
  children,
}) => {
  // A little overscan leaves room for shakes and tilts without showing the edge of the set.
  const s = COVER * Math.max(zoom, 1.04) * (1 + Math.abs(tilt) * 0.032);
  const clamp = (v: number, screen: number, set: number) =>
    Math.min(-24, Math.max(screen - set * s + 24, v));
  const tx = clamp(SCREEN_W / 2 - fx * s, SCREEN_W, W) + shake[0];
  const ty = clamp(at - fy * s, SCREEN_H, H) + shake[1];

  return (
    <AbsoluteFill style={{ rotate: tilt ? `${tilt}deg` : undefined }}>
      <div
        style={{
          position: "absolute",
          width: W,
          height: H,
          transformOrigin: "0 0",
          translate: `${tx}px ${ty}px`,
          scale: s,
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};

const CAST = {
  egor: { Body: Egor, heightCm: EGOR_HEIGHT_CM },
  stepan: { Body: Stepan, heightCm: STEPAN_HEIGHT_CM },
} as const;

export type Who = keyof typeof CAST;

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

const speaking = (line: TimedLine | null | undefined, frame: number) => {
  if (!line || frame < line.from || frame > endOf(line)) {
    return 0;
  }
  if (line.words.length === 0) {
    return 1;
  }
  const t = frame - line.from;
  return line.words.some((w) => t >= w.from - 1 && t <= w.to + 2) ? 1 : 0;
};

/** `floorY` for a close-up that puts the top of a head at `crownY`. */
export const closeUp = (crownY: number, heightCm: number, pxPerCm: number) =>
  crownY + heightCm * pxPerCm;

/**
 * A character standing with their feet at (`x`, `floorY`) of the set. While
 * `talk` is being spoken they bob on every word.
 */
export const Actor: React.FC<{
  who: Who;
  view?: View;
  x: number;
  floorY: number;
  pxPerCm: number;
  flip?: boolean;
  talk?: TimedLine | null;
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
  flip = false,
  talk,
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
  // Only the part inside the set is drawn; close-ups would otherwise paint a 2000px body.
  const visible = Math.max(
    10,
    Math.min(bodyHeight + 10, Math.ceil((H + 60 - top) / k)),
  );
  const amount =
    (speaking(talk, frame) +
      speaking(talk, frame - 1) +
      speaking(talk, frame - 2)) /
    3;
  const beat = Math.sin(frame * 0.55);
  const bob = Math.abs(beat) * amount * pxPerCm * 0.9;
  const breathe = Math.sin(frame * 0.08 + x) * 0.004;

  return (
    <div
      style={{
        position: "absolute",
        left: x - 230 * k,
        top,
        width: 460 * k,
        transformOrigin: `${230 * k}px ${Math.min(bodyHeight * k, H - top)}px`,
        translate: `${dx}px ${dy - bob}px`,
        rotate: `${rotate + beat * amount * 0.7}deg`,
        scale: scale * (1 + breathe + amount * 0.012),
        opacity,
        filter,
      }}
    >
      <div style={{ scale: flip ? "-1 1" : undefined }}>
        <Sprite who={who} view={view} scale={k} visible={visible} />
      </div>
    </div>
  );
};
