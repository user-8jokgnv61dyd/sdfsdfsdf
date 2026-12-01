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
import { countdownSpan, ShotDef, SHOTS } from "./shots";
import { ShotSound, Sounds } from "./sound";
import { EpisodeProps, TimedShot } from "./timeline";
import { Countdown, Flash, Hud, Shades } from "./ui";

/** What differs between episodes; everything else is shared. */
export type EpisodeSetup = {
  /** Shown in the HUD. */
  badge: string;
  defs: Record<string, ShotDef>;
  countdown: {
    /** Episode frames between which it runs. */
    span: (shots: TimedShot[]) => [number, number];
    seconds: number;
    /** Shown when it stops, and whether stopping is good news. */
    label: string;
    made: boolean;
  };
  /** Clock and lesson in the HUD at a frame; null hides the HUD. */
  hud: (
    shots: TimedShot[],
    frame: number,
  ) => { clock: string; lesson: string } | null;
  /** Shots that draw their own text instead of captions. */
  ownText: string[];
};

/** Frame at which a shot of the episode starts. */
export const startOf = (shots: TimedShot[], id: string, fallback: number) =>
  shots.find((shot) => shot.id === id)?.start ?? fallback;

const Shot: React.FC<{
  shot: TimedShot;
  first: boolean;
  setup: EpisodeSetup;
}> = ({ shot, first, setup }) => {
  const Direct = setup.defs[shot.id]?.Direct;

  return (
    <AbsoluteFill>
      {Direct ? <Direct shot={shot} /> : null}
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
              />
            </Sequence>
          ))}
          {setup.ownText.includes(shot.id) ? null : <Captions line={line} />}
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
const mix = (
  shots: TimedShot[],
  countdown: [number, number],
  defs: Record<string, ShotDef>,
): ShotSound => {
  const total = shots.reduce((sum, shot) => sum + shot.durationInFrames, 0);
  const sound: ShotSound = {
    cues: [],
    loops: [
      { name: "pulse", from: countdown[0], to: total, volume: 0.22 },
      { name: "ticking", from: countdown[0], to: countdown[1], volume: 0.3 },
    ],
  };
  for (const shot of shots) {
    const own = defs[shot.id]?.sound(shot) ?? { cues: [], loops: [] };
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

export const EpisodeView: React.FC<EpisodeProps & { setup: EpisodeSetup }> = ({
  shots,
  setup,
}) => {
  const frame = useCurrentFrame();
  const countdown = useMemo(
    () => setup.countdown.span(shots),
    [shots, setup],
  );
  const sound = useMemo(
    () => mix(shots, countdown, setup.defs),
    [shots, countdown, setup],
  );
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
  const timer: Countdown | null =
    frame < from || frame > to + 80
      ? null
      : {
          seconds: Math.ceil(
            setup.countdown.seconds * (1 - (frame - from) / (to - from)),
          ),
          done: frame >= to,
          label: setup.countdown.label,
          made: setup.countdown.made,
        };
  const hud = setup.hud(shots, frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#07070b", fontFamily }}>
      <Series>
        {shots.map((shot, index) => (
          <Series.Sequence
            key={shot.id}
            name={shot.title}
            durationInFrames={shot.durationInFrames}
          >
            <Shot shot={shot} first={index === 0} setup={setup} />
          </Series.Sequence>
        ))}
      </Series>
      {hud ? (
        <Hud
          badge={setup.badge}
          clock={hud.clock}
          lesson={hud.lesson}
          countdown={timer}
        />
      ) : null}
      <Sounds cues={sound.cues} loops={sound.loops} speech={speech} />
    </AbsoluteFill>
  );
};

const FIRST: EpisodeSetup = {
  badge: "СЕРИЯ 1",
  defs: SHOTS,
  countdown: { span: countdownSpan, seconds: 60, label: "УСПЕЛ", made: true },
  hud: (shots, frame) => {
    if (
      frame < startOf(shots, "class", 0) ||
      frame >= startOf(shots, "cta", Infinity)
    ) {
      return null;
    }
    return frame >= startOf(shots, "final", Infinity)
      ? { clock: "11:35", lesson: "4-Й УРОК" }
      : { clock: "10:42", lesson: "3-Й УРОК" };
  },
  ownText: ["cta"],
};

export const Episode: React.FC<EpisodeProps> = ({ shots }) => (
  <EpisodeView shots={shots} setup={FIRST} />
);
