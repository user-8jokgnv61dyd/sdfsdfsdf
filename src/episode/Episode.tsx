import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Sequence, Series, staticFile } from "remotion";
import { fontFamily } from "../fonts";
import { BottomShade, CutFlash, Hud } from "./fx";
import { cast } from "./script";
import { DIRECTORS, PlainShot } from "./shots";
import { cue, Sfx } from "./stage";
import { Subtitle } from "./Subtitles";
import { EpisodeProps, TimedShot } from "./timeline";

const MUSIC_VOLUME = 0.14;

const Shot: React.FC<{ shot: TimedShot; first: boolean }> = ({
  shot,
  first,
}) => {
  const Direct = DIRECTORS[shot.id] ?? PlainShot;

  return (
    <AbsoluteFill>
      <Direct shot={shot} />
      <BottomShade />
      {shot.lines.map((line) => (
        <Sequence
          key={line.id}
          name={`${cast[line.speaker].name}: ${line.id}`}
          from={line.from}
          durationInFrames={line.durationInFrames + 4}
        >
          {line.voiceover ? (
            <Audio src={staticFile(line.voiceover.file)} />
          ) : null}
          <Subtitle line={line} />
        </Sequence>
      ))}
      {first ? null : (
        <>
          <CutFlash />
          <Sfx name="whoosh" at={0} volume={0.22} />
        </>
      )}
    </AbsoluteFill>
  );
};

/** Frame of the whole episode at which something inside a shot happens. */
const moment = (
  shots: TimedShot[],
  shotId: string,
  within: (shot: TimedShot) => number,
) => {
  let start = 0;
  for (const shot of shots) {
    if (shot.id === shotId) {
      return start + within(shot);
    }
    start += shot.durationInFrames;
  }
  return start;
};

const lineOf = (shot: TimedShot, id: string) =>
  shot.lines.find((line) => line.id === id) ?? shot.lines[0];

export const Episode: React.FC<EpisodeProps> = ({ shots }) => (
  <AbsoluteFill style={{ backgroundColor: "#0e0c0b", fontFamily }}>
    <Audio src={staticFile("sfx/music.wav")} loop volume={MUSIC_VOLUME} />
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
    {shots.length > 0 ? (
      <Hud
        seconds={90}
        from={moment(shots, "s1", (s) => cue(lineOf(s, "s1-01"), "полторы", 0.45))}
        zeroAt={moment(shots, "s4b", (s) => cue(lineOf(s, "s4-04"), "сел", 0.1))}
        lostAt={moment(shots, "s5", (s) => lineOf(s, "s5-01").from)}
        until={moment(shots, "s6", (s) => cue(lineOf(s, "s6-02"), "егор", 0.6))}
      />
    ) : null}
  </AbsoluteFill>
);
