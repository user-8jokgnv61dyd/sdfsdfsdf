import { Audio } from "@remotion/media";
import React from "react";
import {
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SFX, SfxName } from "./sfxList";

/** A one-shot sound; `at` is a frame of the shot. */
export type SoundCue = {
  name: SfxName;
  at: number;
  volume?: number;
  /** Playback speed; below 1 also lowers the pitch. */
  rate?: number;
};

/** A bed that loops between two frames of the shot. */
export type SoundLoop = {
  name: SfxName;
  from: number;
  to: number;
  volume?: number;
};

export type ShotSound = { cues: SoundCue[]; loops: SoundLoop[] };

/** Episode frames between which somebody is speaking. */
export type Speech = [from: number, to: number][];

const FADE = 6;
// Under a voice the effects drop to this share of their volume, so every word stays clear.
const CUE_UNDER_VOICE = 0.42;
const LOOP_UNDER_VOICE = 0.5;
const DUCK_RAMP = 5;

/** 1 while somebody speaks at `frame`, easing to 0 in the pauses. */
const voiceAt = (speech: Speech, frame: number) =>
  speech.reduce((most, [from, to]) => {
    const outside = Math.max(from - frame, frame - to, 0);
    return Math.max(most, 1 - Math.min(1, outside / DUCK_RAMP));
  }, 0);

const Loop: React.FC<{
  name: SfxName;
  volume: number;
  speech: Speech;
  start: number;
}> = ({ name, volume, speech, start }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fade = interpolate(
    frame,
    [0, FADE, durationInFrames - FADE, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const duck = 1 - (1 - LOOP_UNDER_VOICE) * voiceAt(speech, start + frame);
  return (
    <Audio
      src={staticFile(SFX[name].file)}
      loop
      volume={volume * fade * duck}
    />
  );
};

const OneShot: React.FC<{ cue: SoundCue; speech: Speech; start: number }> = ({
  cue,
  speech,
  start,
}) => {
  const frame = useCurrentFrame();
  const duck = 1 - (1 - CUE_UNDER_VOICE) * voiceAt(speech, start + frame);
  return (
    <Audio
      src={staticFile(SFX[cue.name].file)}
      volume={(cue.volume ?? 0.6) * duck}
      playbackRate={cue.rate ?? 1}
    />
  );
};

/** Plays the sounds of the whole episode; frames are absolute. */
export const Sounds: React.FC<ShotSound & { speech: Speech }> = ({
  cues,
  loops,
  speech,
}) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {loops.map((loop, i) => {
        const from = Math.max(0, loop.from);
        return (
          <Sequence
            key={`loop-${i}`}
            name={`loop: ${loop.name}`}
            layout="none"
            from={from}
            durationInFrames={Math.max(FADE * 2 + 1, loop.to - loop.from)}
          >
            <Loop
              name={loop.name}
              volume={loop.volume ?? 0.4}
              speech={speech}
              start={from}
            />
          </Sequence>
        );
      })}
      {cues.map((cue, i) => {
        const from = Math.max(0, cue.at);
        return (
          <Sequence
            key={`cue-${i}`}
            name={`sfx: ${cue.name}`}
            layout="none"
            from={from}
            durationInFrames={
              Math.ceil((SFX[cue.name].seconds / (cue.rate ?? 1)) * fps) + 2
            }
          >
            <OneShot cue={cue} speech={speech} start={from} />
          </Sequence>
        );
      })}
    </>
  );
};
