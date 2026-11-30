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

const FADE = 6;

const Loop: React.FC<{ name: SfxName; volume: number }> = ({
  name,
  volume,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fade = interpolate(
    frame,
    [0, FADE, durationInFrames - FADE, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return <Audio src={staticFile(SFX[name].file)} loop volume={volume * fade} />;
};

/** Plays the sounds of the whole episode; frames are absolute. */
export const Sounds: React.FC<ShotSound> = ({ cues, loops }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {loops.map((loop, i) => (
        <Sequence
          key={`loop-${i}`}
          name={`loop: ${loop.name}`}
          layout="none"
          from={Math.max(0, loop.from)}
          durationInFrames={Math.max(FADE * 2 + 1, loop.to - loop.from)}
        >
          <Loop name={loop.name} volume={loop.volume ?? 0.4} />
        </Sequence>
      ))}
      {cues.map((cue, i) => (
        <Sequence
          key={`cue-${i}`}
          name={`sfx: ${cue.name}`}
          layout="none"
          from={Math.max(0, cue.at)}
          durationInFrames={
            Math.ceil((SFX[cue.name].seconds / (cue.rate ?? 1)) * fps) + 2
          }
        >
          <Audio
            src={staticFile(SFX[cue.name].file)}
            volume={cue.volume ?? 0.6}
            playbackRate={cue.rate ?? 1}
          />
        </Sequence>
      ))}
    </>
  );
};
