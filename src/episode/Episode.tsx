import { Audio } from "@remotion/media";
import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Sequence,
  Series,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { fontFamily } from "../fonts";
import { Captions } from "./Captions";
import { cast } from "./script";
import { countdownSpan, SHOTS } from "./shots";
import { ShotSound, Sounds } from "./sound";
import { EpisodeProps, TimedShot } from "./timeline";
import { Countdown, Flash, Hud, Shades } from "./ui";

const Shot: React.FC<{ shot: TimedShot; first: boolean }> = ({
  shot,
  first,
}) => {
  const { Direct } = SHOTS[shot.id];

  return (
    <AbsoluteFill>
      <Direct shot={shot} />
      <Shades />
      {shot.lines.map((line) => (
        <Sequence
          key={line.id}
          name={`${cast[line.speaker].name}: ${line.id}`}
          from={line.from}
          durationInFrames={line.durationInFrames + 5}
        >
          {/* The audio is played in pieces to skip the long pauses of the take. */}
          {line.segments.map((segment) => (
            <Sequence
              key={segment.at}
              layout="none"
              from={segment.at}
              durationInFrames={segment.durationInFrames}
            >
              <Audio
                src={staticFile(line.voiceover?.file ?? "")}
                trimBefore={segment.trimBefore}
                toneFrequency={line.speaker === "egor" ? 0.86 : 1}
              />
            </Sequence>
          ))}
          {/* The end card writes its own text. */}
          {shot.id === "cta" ? null : <Captions line={line} />}
        </Sequence>
      ))}
      {first ? null : (
        <Sequence durationInFrames={5}>
          <Flash peak={0.3} length={5} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};

/** Every sound of the episode on one timeline, plus the beds that span shots. */
const mix = (shots: TimedShot[], countdown: [number, number]): ShotSound => {
  const total = shots.reduce((sum, shot) => sum + shot.durationInFrames, 0);
  const sound: ShotSound = {
    cues: [],
    loops: [
      { name: "pulse", from: countdown[0], to: total, volume: 0.5 },
      { name: "ticking", from: countdown[0], to: countdown[1], volume: 0.3 },
    ],
  };
  for (const shot of shots) {
    const own = SHOTS[shot.id].sound(shot);
    sound.cues.push(
      ...own.cues.map((cue) => ({ ...cue, at: cue.at + shot.start })),
    );
    sound.loops.push(
      ...own.loops.map((loop) => ({
        ...loop,
        from: loop.from + shot.start,
        to: loop.to + shot.start,
      })),
    );
  }
  return sound;
};

export const Episode: React.FC<EpisodeProps> = ({ shots }) => {
  const frame = useCurrentFrame();
  const countdown = useMemo(() => countdownSpan(shots), [shots]);
  const sound = useMemo(() => mix(shots, countdown), [shots, countdown]);
  const speech = useMemo(
    () =>
      shots.flatMap((shot) =>
        shot.lines.map((line): [number, number] => [
          shot.start + line.from,
          shot.start + line.from + line.durationInFrames,
        ]),
      ),
    [shots],
  );

  const [from, to] = countdown;
  const hudFrom = shots.find((shot) => shot.id === "class")?.start ?? 0;
  const lastLesson = shots.find((shot) => shot.id === "final");
  const hudTo = shots.find((shot) => shot.id === "cta")?.start ?? Infinity;
  const timer: Countdown | null =
    frame < from || frame > to + 80
      ? null
      : {
          seconds: Math.ceil(60 * (1 - (frame - from) / (to - from))),
          done: frame >= to,
        };
  const later = lastLesson !== undefined && frame >= lastLesson.start;

  return (
    <AbsoluteFill style={{ backgroundColor: "#07070b", fontFamily }}>
      <Series>
        {shots.map((shot, index) => (
          <Series.Sequence
            key={shot.id}
            name={shot.title}
            durationInFrames={shot.durationInFrames}
          >
            <Shot shot={shot} first={index === 0} />
          </Series.Sequence>
        ))}
      </Series>
      {frame >= hudFrom && frame < hudTo ? (
        <Hud
          clock={later ? "11:35" : "10:42"}
          lesson={later ? "4-Й УРОК" : "3-Й УРОК"}
          countdown={timer}
        />
      ) : null}
      <Sounds cues={sound.cues} loops={sound.loops} speech={speech} />
    </AbsoluteFill>
  );
};
