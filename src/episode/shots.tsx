import React from "react";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { EGOR_HEIGHT_CM } from "../characters/Egor";
import { View } from "../characters/svg";
import { YELLOW } from "./Captions";
import * as FX from "./fx";
import { ShotId } from "./script";
import { ShotSound } from "./sound";
import {
  Actor,
  addShake,
  Bg,
  Camera,
  closeUp,
  cue,
  endOf,
  punch,
  shakeAt,
  snap,
  span,
  tween,
} from "./stage";
import { TimedLine, TimedShot } from "./timeline";
import * as UI from "./ui";

// One director per shot: where the camera is, who stands where, and which gag
// and sound fires on which word. Timings follow the voiceover, so re-recording
// a line moves its gags with it.

export type ShotDef = {
  Direct: React.FC<{ shot: TimedShot }>;
  sound: (shot: TimedShot) => ShotSound;
};

const NO_LINE: TimedLine = {
  id: "",
  speaker: "narrator",
  text: "",
  voiceover: null,
  from: 0,
  durationInFrames: 30,
  words: [],
  segments: [],
};

export const lineOf = (shot: TimedShot, id: string) =>
  shot.lines.find((line) => line.id === id) ?? NO_LINE;

// Close-ups: 7 px per cm makes a head a third of the screen wide. Both boys
// share one floor, so Stepan stays 15 cm shorter than Egor.
export const BUST = 7;
export const BUST_FLOOR = closeUp(250, EGOR_HEIGHT_CM, BUST);
export const EGOR_FACE_Y = 345;
export const STEPAN_FACE_Y = 450;

// Where things are in the sets.
export const DESK_EGOR_X = 760;
export const DESK_STEPAN_X = 1240;
export const TOILET_X = 1047;
const HOLDER: [number, number] = [1155, 645];
// The handle of the teachers' door, seen from the corridor.
const DOOR_HANDLE: [number, number] = [1035, 640];

/** The headmaster seen from behind, standing at the teachers' door. */
const AtTheDoor: React.FC<{ dx: number; knock: number; dy?: number }> = ({
  dx,
  knock,
  dy = 0,
}) => (
  <div
    style={{
      position: "absolute",
      width: 1920,
      height: 1080,
      transformOrigin: "960px 1080px",
      scale: 0.75,
      translate: `${dx}px ${dy}px`,
    }}
  >
    <FX.Headmaster x={900} knock={knock} />
  </div>
);

// ───────────────────────────── hook ─────────────────────────────

const hookPlan = (shot: TimedShot) => {
  const h1 = lineOf(shot, "h-01");
  const h2 = lineOf(shot, "h-02");
  return {
    grab: cue(h1, "прихватило", 0.3),
    scary: cue(h1, "школьный", 0.6),
    worse: cue(h1, "страшнее", 0.75),
    timer: h2.from - 2,
  };
};

const Hook: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const { grab, scary, worse, timer } = hookPlan(shot);

  if (frame >= timer) {
    return (
      <Sequence from={timer}>
        <UI.TimerCard />
      </Sequence>
    );
  }

  if (frame >= scary) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            1.05 +
            snap(frame, scary, 12) * 0.4 +
            tween(frame, scary, timer, 0, 0.3) +
            punch(frame, worse, 0.2)
          }
          fx={962}
          fy={600}
          tilt={-4}
          shake={addShake(
            shakeAt(frame, scary, 14, 18),
            shakeAt(frame, worse, 12, 14),
          )}
        >
          <Bg name="booth3-open" />
          <Sequence from={scary}>
            <FX.Stink x={962} y={880} />
            <FX.Flies x={962} y={430} />
          </Sequence>
        </Camera>
        <UI.Tint color="#3c7a12" opacity={0.22} />
        <UI.Vignette strength={0.8} />
        <Sequence from={scary} durationInFrames={8}>
          <UI.Flash color="#b6ff5c" peak={0.55} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 1.67);
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          tween(frame, 0, scary, 1.3, 1.95, Easing.linear) +
          punch(frame, grab, 0.2)
        }
        fx={DESK_EGOR_X}
        fy={tween(frame, 0, scary, 430, 372)}
        shake={shakeAt(frame, grab, 14, 14)}
      >
        <Bg name="classroom" blur={5} />
        <Actor
          who="egor"
          x={DESK_EGOR_X}
          floorY={BUST_FLOOR}
          pxPerCm={BUST}
          dx={Math.sin(frame * 2.3) * 3}
        />
        <UI.Sweat x={DESK_EGOR_X} y={EGOR_FACE_Y} />
      </Camera>
      <UI.Tint color="#d11f1f" opacity={0.1 + 0.14 * pulse} />
      <UI.Vignette strength={0.85} color="80,0,0" />
    </AbsoluteFill>
  );
};

const hookSound: ShotDef["sound"] = (shot) => {
  const { grab, scary, worse, timer } = hookPlan(shot);
  return {
    loops: [
      { name: "heartbeat", from: 0, to: scary, volume: 0.75 },
      { name: "flies", from: scary, to: timer, volume: 0.2 },
    ],
    cues: [
      { name: "gurgle", at: grab + 2, volume: 0.7 },
      { name: "hit", at: grab, volume: 0.7 },
      { name: "riser", at: scary - 60, volume: 0.45 },
      { name: "whoosh-long", at: scary - 4, volume: 0.6 },
      { name: "sting", at: scary, volume: 0.6 },
      { name: "hit", at: worse, volume: 0.6 },
      { name: "boom", at: timer, volume: 0.95 },
      { name: "tick", at: timer + 15, volume: 0.8 },
      { name: "tick", at: timer + 30, volume: 0.8 },
      { name: "tick", at: timer + 45, volume: 0.8 },
    ],
  };
};

// ───────────────────────────── class ─────────────────────────────

const classPlan = (shot: TimedShot) => {
  const c1 = lineOf(shot, "c-01");
  const c2 = lineOf(shot, "c-02");
  const c3 = lineOf(shot, "c-03");
  const c4 = lineOf(shot, "c-04");
  return {
    c2,
    c3,
    c4,
    algebra: cue(c1, "алгебра", 0.25),
    cutlet: cue(c1, "столовская", 0.45),
    back: cue(c1, "обратно", 0.9),
    belly: c2.from,
    everyone: cue(c2, "его", 0.5),
    whole: cue(c2, "весь", 0.75),
    stepan: c3.from - 2,
    slowly: cue(c3, "медленно", 0.6),
    turned: endOf(c3) - 4,
  };
};

const EYES: [number, number][] = [
  [330, 650],
  [560, 610],
  [720, 570],
  [1180, 600],
  [1330, 565],
  [1450, 650],
  [1620, 720],
  [860, 700],
  [1060, 690],
];

const ClassShot: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = classPlan(shot);

  if (frame < p.cutlet) {
    const board = snap(frame, p.algebra, 6);
    return (
      <AbsoluteFill>
        <Camera
          zoom={tween(frame, 0, p.algebra, 1.04, 1.14) + board * 0.95}
          fx={tween(frame, 0, p.algebra, 900, 960) + board * 115}
          fy={540 - board * 35}
        >
          <Bg name="classroom" />
        </Camera>
        <UI.Vignette strength={0.45} />
      </AbsoluteFill>
    );
  }

  if (frame < p.everyone) {
    const toBelly = snap(frame, p.belly, 6);
    const quake = addShake(
      shakeAt(frame, p.back, 22, 18),
      shakeAt(frame, p.belly + 4, span(p.belly, p.everyone), 9),
    );
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            tween(frame, p.cutlet, p.belly, 1.12, 1.28) +
            punch(frame, p.back, 0.25) +
            toBelly * 0.6
          }
          fx={DESK_EGOR_X + (1 - toBelly) * 40}
          fy={470 + toBelly * 330}
          shake={quake}
        >
          <Bg name="classroom" blur={4} />
          <Actor
            who="egor"
            x={DESK_EGOR_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
            dx={frame > p.back ? Math.sin(frame * 2.1) * 3 : 0}
          />
          <Sequence
            from={p.cutlet + 3}
            durationInFrames={span(p.cutlet, p.belly)}
          >
            <FX.CutletInset x={905} y={600} />
          </Sequence>
          <Sequence
            from={p.belly + 2}
            durationInFrames={span(p.belly, p.everyone)}
          >
            <UI.Rings x={DESK_EGOR_X} y={820} color={YELLOW} />
          </Sequence>
        </Camera>
        <UI.Tint
          color="#d11f1f"
          opacity={0.3 * Math.max(0, 1 - Math.abs(frame - p.back - 3) / 14)}
        />
        <UI.Vignette strength={0.5} />
      </AbsoluteFill>
    );
  }

  if (frame < p.stepan) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.04 + punch(frame, p.whole, 0.14)}
          fx={tween(frame, p.everyone, p.stepan, 940, 1010, Easing.linear)}
          fy={540}
          shake={shakeAt(frame, p.whole, 12, 12)}
        >
          <Bg name="classroom" />
          <Sequence from={p.everyone + 2}>
            <UI.Eyes spots={EYES} lookAt={[960, 1500]} />
          </Sequence>
        </Camera>
        <UI.Tint color="#000" opacity={0.25} />
        <UI.Vignette strength={0.6} />
      </AbsoluteFill>
    );
  }

  // Stepan turns round in three steps, like the killer in the hood.
  const view: View =
    frame < p.slowly
      ? "back"
      : frame < p.slowly + Math.round((p.turned - p.slowly) / 2)
        ? "side"
        : frame < p.turned
          ? "threeQuarter"
          : "front";
  const talking = frame >= p.c4.from;
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          tween(frame, p.stepan, p.c4.from, 1.12, 1.5, Easing.linear) +
          (talking ? 0.25 : 0) +
          punch(frame, p.c4.from, 0.2)
        }
        fx={DESK_STEPAN_X}
        fy={STEPAN_FACE_Y + 70}
        tilt={talking ? 3 : 0}
      >
        <Bg name="classroom" blur={5} />
        <Actor
          who="stepan"
          view={view}
          flip={view === "side" || view === "threeQuarter"}
          x={DESK_STEPAN_X}
          floorY={BUST_FLOOR}
          pxPerCm={BUST}
          talk={p.c4}
        />
        <FX.Desk />
      </Camera>
      <UI.Tint color="#07122e" opacity={talking ? 0.42 : 0.3} />
      <UI.Vignette strength={0.8} />
      <Sequence
        from={p.stepan + 6}
        durationInFrames={span(p.stepan + 6, p.c4.from - 2)}
      >
        <UI.NameTag text="СТЕПАН" note="подстрекатель, мудак" x={540} y={430} />
      </Sequence>
    </AbsoluteFill>
  );
};

const classSound: ShotDef["sound"] = (shot) => {
  const p = classPlan(shot);
  return {
    loops: [],
    cues: [
      { name: "chalk", at: p.algebra + 2, volume: 0.8 },
      { name: "gasp", at: p.everyone + 2, volume: 0.7 },
      { name: "giggle", at: p.whole + 8, volume: 0.5 },
      { name: "creak", at: p.slowly, volume: 0.9 },
      { name: "whoosh-long", at: 0, volume: 0.5 },
      { name: "whip", at: p.algebra, volume: 0.6 },
      { name: "whoosh", at: p.cutlet - 1, volume: 0.8 },
      { name: "pop", at: p.cutlet + 4, volume: 0.7 },
      { name: "gurgle", at: p.back - 2, volume: 0.95 },
      { name: "hit", at: p.back, volume: 0.7 },
      { name: "gurgle-big", at: p.belly + 2, volume: 1 },
      { name: "whoosh", at: p.everyone - 1, volume: 0.8 },
      { name: "pop", at: p.everyone + 3, volume: 0.6 },
      { name: "pop", at: p.everyone + 7, volume: 0.6 },
      { name: "vine-boom", at: p.whole, volume: 0.55 },
      { name: "whoosh-long", at: p.stepan - 3, volume: 0.6 },
      { name: "riser", at: p.c4.from - 60, volume: 0.35 },
      { name: "hit", at: p.c4.from, volume: 0.7 },
    ],
  };
};

// ───────────────────────────── rule 1 ─────────────────────────────

const rule1Plan = (shot: TimedShot) => {
  const a = lineOf(shot, "r1-01");
  const b = lineOf(shot, "r1-02");
  const c = lineOf(shot, "r1-03");
  const d = lineOf(shot, "r1-04");
  return {
    a,
    c,
    d,
    dont: cue(a, "не", 0.6),
    map: b.from - 2,
    alert: cue(b, "завуча", 0.4),
    faster: cue(b, "ускоряет", 0.7),
    penguin: c.from - 2,
    words: [
      cue(c, "быстро", 0.45),
      cue(c, "мелко", 0.65),
      cue(c, "сжато", 0.85),
    ],
    route: d.from - 2,
  };
};

const Rule1: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = rule1Plan(shot);
  const header = (
    <>
      <Sequence from={p.a.from}>
        <UI.RuleStamp n={1} />
      </Sequence>
      <Sequence from={p.dont} durationInFrames={span(p.dont, p.penguin)}>
        <UI.Tip bad text="НЕ БЕГИ" />
      </Sequence>
      <Sequence from={p.words[0] - 6}>
        <UI.Tip text="ИДИ КАК ПИНГВИН" />
      </Sequence>
    </>
  );

  if (frame < p.map) {
    // He sprints in and is frozen mid-stride on "не беги".
    const frozen = frame >= p.dont;
    const run = tween(frame, 0, p.dont, 0, 1, Easing.out(Easing.quad));
    const x = 380 + run * 560;
    return (
      <AbsoluteFill>
        <AbsoluteFill
          style={{
            filter: frozen ? "grayscale(0.9) contrast(1.2)" : undefined,
          }}
        >
          <Camera
            zoom={1.12 + punch(frame, p.dont, 0.22)}
            fx={x + 60}
            fy={650}
            shake={shakeAt(frame, p.dont, 12, 14)}
          >
            <Bg name="corridor" />
            <Actor
              who="egor"
              view="side"
              x={x}
              floorY={962}
              pxPerCm={3}
              rotate={frozen ? 14 : 9}
              dy={frozen ? -14 : -Math.abs(Math.sin(frame * 0.9)) * 22}
            />
          </Camera>
        </AbsoluteFill>
        {frozen ? null : <UI.SpeedStreaks />}
        <UI.Vignette strength={0.55} />
        <Sequence from={p.dont} durationInFrames={7}>
          <UI.Flash color="#ff3b30" peak={0.45} />
        </Sequence>
        {header}
      </AbsoluteFill>
    );
  }

  if (frame < p.penguin || frame >= p.route) {
    const routing = frame >= p.route;
    const drawn = tween(frame, p.route + 4, endOf(p.d) - 4, 0, 1);
    return (
      <AbsoluteFill>
        <AbsoluteFill
          style={{
            translate: routing
              ? undefined
              : `${shakeAt(frame, p.alert, 14, 16)[0]}px 0`,
          }}
        >
          <UI.RouteMap
            you={routing ? drawn : tween(frame, p.map, p.map + 16, 0, 0.42)}
            route={routing ? drawn : 0}
            alert={routing ? 0 : snap(frame, p.alert, 6)}
            pressure={
              !routing && frame >= p.faster
                ? tween(frame, p.faster, p.faster + 16, 0.25, 1)
                : null
            }
            meters={routing ? drawn * 40 : null}
          />
        </AbsoluteFill>
        {routing ? null : (
          <Sequence from={p.alert} durationInFrames={7}>
            <UI.Flash color="#ff3b30" peak={0.4} />
          </Sequence>
        )}
        {header}
      </AbsoluteFill>
    );
  }

  // The penguin walk: every word punches the camera in closer.
  const step = p.words.filter((at) => frame >= at).length;
  const waddle = Math.sin(frame * 1.05);
  const x = 720 + tween(frame, p.penguin, p.route, 0, 240, Easing.linear);
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          1.15 +
          step * 0.28 +
          p.words.reduce((sum, at) => sum + punch(frame, at, 0.16, 10), 0)
        }
        fx={x + 20}
        fy={650 + step * 40}
      >
        <Bg name="corridor" />
        <Actor
          who="egor"
          view="side"
          x={x}
          floorY={962}
          pxPerCm={3}
          rotate={waddle * 6}
          dy={-Math.abs(waddle) * 7}
        />
      </Camera>
      <UI.Vignette strength={0.5} />
      {header}
    </AbsoluteFill>
  );
};

const rule1Sound: ShotDef["sound"] = (shot) => {
  const p = rule1Plan(shot);
  return {
    loops: [
      { name: "steps-penguin", from: p.penguin, to: p.route, volume: 0.55 },
    ],
    cues: [
      { name: "skid", at: p.dont - 3, volume: 0.8 },
      { name: "whistle", at: p.alert + 3, volume: 0.45 },
      { name: "blip", at: p.map + 4, volume: 0.6 },
      { name: "blip", at: p.route + 4, volume: 0.6 },
      { name: "blip", at: p.route + 16, volume: 0.6 },
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "stamp", at: p.a.from + 3, volume: 0.9 },
      { name: "boom", at: p.a.from + 3, volume: 0.6 },
      { name: "buzzer", at: p.dont, volume: 0.25 },
      { name: "whoosh", at: p.map - 1, volume: 0.8 },
      { name: "sting", at: p.alert, volume: 0.45 },
      { name: "hit", at: p.alert, volume: 0.7 },
      { name: "gurgle", at: p.faster, volume: 0.8 },
      { name: "whoosh", at: p.penguin - 1, volume: 0.8 },
      { name: "pop", at: p.words[0] - 6, volume: 0.6 },
      ...p.words.map((at) => ({ name: "hit" as const, at, volume: 0.55 })),
      { name: "whoosh", at: p.route - 1, volume: 0.8 },
      { name: "ding", at: endOf(p.d) - 4, volume: 0.5 },
    ],
  };
};

// ───────────────────────────── booths ─────────────────────────────

const boothsPlan = (shot: TimedShot) => {
  const b1 = lineOf(shot, "b-01");
  const b2 = lineOf(shot, "b-02");
  const b3 = lineOf(shot, "b-03");
  const b4 = lineOf(shot, "b-04");
  const b5 = lineOf(shot, "b-05");
  return {
    b2,
    b4,
    first: cue(b1, "двери", 0.5) - 2,
    none: cue(b1, "нет", 0.8),
    rule: b2.from,
    noDoor: cue(b2, "нет", 0.3),
    sit: cue(b2, "садись", 0.45),
    meme: cue(b2, "через", 0.55),
    memeWord: cue(b2, "мем", 0.8),
    second: b3.from - 2,
    wet: cue(b3, "мокрый", 0.8),
    culprit: b4.from - 2,
    third: b5.from - 2,
    open: cue(b5, "кто", 0.2),
    smell: cue(b5, "судя", 0.5),
    year: cue(b5, "прошлой", 0.8),
  };
};

const Booths: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = boothsPlan(shot);

  if (frame < p.first) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={tween(frame, 0, p.first, 1.04, 1.4, Easing.out(Easing.quad))}
          fx={tween(frame, 0, p.first, 780, 1240, Easing.out(Easing.quad))}
          fy={640}
        >
          <Bg name="restroom" />
        </Camera>
        <UI.Vignette strength={0.6} />
        <Sequence from={2}>
          <UI.PlaceTag
            title="ШКОЛЬНЫЙ ТУАЛЕТ"
            note="уровень сложности: кошмар"
          />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.second) {
    const framed = frame >= p.sit && frame < p.meme;
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            tween(frame, p.first, p.rule, 1.06, 1.16, Easing.linear) +
            punch(frame, p.none, 0.2) +
            snap(frame, p.sit, 6) * 0.3
          }
          fx={962}
          fy={640 + snap(frame, p.sit, 6) * 60}
          shake={shakeAt(frame, p.none, 12, 12)}
        >
          <Bg name="booth1" />
          <Sequence from={p.none} durationInFrames={span(p.none, p.sit)}>
            <div
              style={{
                position: "absolute",
                left: 700,
                top: 80,
                width: 520,
                height: 860,
                border: "10px dashed #ff3b30",
                borderRadius: 8,
              }}
            />
          </Sequence>
        </Camera>
        <UI.Vignette strength={0.6} />
        <Sequence from={p.none} durationInFrames={span(p.none, p.rule)}>
          <UI.Tip bad text="ДВЕРЬ: 0 ШТ." y={360} />
        </Sequence>
        {framed ? (
          <Sequence from={p.sit}>
            <UI.Viewfinder x={540} y={760} width={620} height={700} />
          </Sequence>
        ) : null}
        {[p.sit + 7, p.sit + 17].map((at) => (
          <Sequence key={at} from={at} durationInFrames={6}>
            <UI.Flash peak={0.9} length={6} />
          </Sequence>
        ))}
        <UI.Tint
          color="#000"
          opacity={tween(frame, p.meme, p.meme + 6, 0, 0.62)}
        />
        <Sequence from={p.meme}>
          <UI.MemeCard />
        </Sequence>
        <Sequence from={p.rule}>
          <UI.RuleStamp n={2} />
        </Sequence>
        <Sequence from={p.noDoor} durationInFrames={span(p.noDoor, p.meme)}>
          <UI.Tip bad text="НЕТ ДВЕРИ — НЕ САДИСЬ" />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.third) {
    const popIn = spring({
      frame: frame - p.culprit,
      fps,
      config: { damping: 11, stiffness: 190 },
    });
    const caught = frame >= p.culprit;
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            caught
              ? 1.2 + punch(frame, p.culprit, 0.16)
              : tween(frame, p.second, p.wet, 1.15, 1.6) +
                punch(frame, p.wet, 0.2)
          }
          fx={caught ? 1010 : 955}
          fy={caught ? 600 : tween(frame, p.second, p.wet, 700, 900)}
          tilt={caught ? -3 : 0}
        >
          <Bg name="booth2" />
          <Sequence from={p.wet}>
            <FX.WetSign x={1150} y={930} />
          </Sequence>
          {caught ? (
            <Actor
              who="stepan"
              view="threeQuarter"
              flip
              x={1130}
              floorY={closeUp(380, EGOR_HEIGHT_CM, BUST)}
              pxPerCm={BUST}
              talk={p.b4}
              dx={(1 - popIn) * 520}
              rotate={(1 - popIn) * 12}
            />
          ) : null}
        </Camera>
        <UI.Vignette strength={0.6} />
        <Sequence
          from={p.culprit + 5}
          durationInFrames={span(p.culprit + 5, p.third)}
        >
          <UI.NameTag
            text="ВИНОВНИК"
            note="найден за 0,3 секунды"
            x={540}
            y={410}
          />
        </Sequence>
      </AbsoluteFill>
    );
  }

  const opened = frame >= p.open;
  const toYear = snap(frame, p.year, 6);
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          (opened
            ? 1.12 + tween(frame, p.open, p.year, 0, 0.2, Easing.linear)
            : tween(frame, p.third, p.open, 1.1, 1.5)) +
          punch(frame, p.open, 0.2) +
          toYear * 1.5
        }
        fx={962 + toYear * 68}
        fy={(opened ? 620 : 520) - toYear * 420}
        tilt={opened ? 4 * (1 - toYear) : 0}
        shake={addShake(
          shakeAt(frame, p.open, 16, 18),
          shakeAt(frame, p.year, 10, 10),
        )}
      >
        <Bg name={opened ? "booth3-open" : "booth3"} />
        <Sequence from={p.open}>
          <FX.Stink x={962} y={880} />
          <FX.Flies x={962} y={430} />
        </Sequence>
      </Camera>
      <UI.Tint
        color="#3c7a12"
        opacity={opened ? tween(frame, p.open, p.smell, 0.08, 0.26) : 0}
      />
      <UI.Vignette strength={0.7} />
      <Sequence from={p.open} durationInFrames={7}>
        <UI.Flash color="#b6ff5c" peak={0.5} />
      </Sequence>
    </AbsoluteFill>
  );
};

const boothsSound: ShotDef["sound"] = (shot) => {
  const p = boothsPlan(shot);
  return {
    loops: [
      {
        name: "heartbeat",
        from: p.rule,
        to: shot.durationInFrames,
        volume: 0.45,
      },
      { name: "flies", from: p.open, to: shot.durationInFrames, volume: 0.2 },
    ],
    cues: [
      { name: "door-creak", at: p.first - 2, volume: 0.8 },
      { name: "notify", at: p.meme + 6, volume: 0.7 },
      { name: "laugh", at: p.memeWord + 4, volume: 0.55 },
      { name: "door-creak", at: p.second, volume: 0.7 },
      { name: "squelch", at: p.wet - 4, volume: 0.9 },
      { name: "door-creak", at: p.open - 10, volume: 0.9 },
      { name: "gag", at: p.smell - 4, volume: 0.7 },
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "drip", at: 12, volume: 0.6 },
      { name: "whip", at: p.first, volume: 0.7 },
      { name: "buzzer", at: p.none, volume: 0.25 },
      { name: "hit", at: p.none, volume: 0.6 },
      { name: "stamp", at: p.rule + 3, volume: 0.9 },
      { name: "boom", at: p.rule + 3, volume: 0.6 },
      { name: "pop", at: p.noDoor, volume: 0.6 },
      { name: "shutter", at: p.sit + 6, volume: 0.8 },
      { name: "shutter", at: p.sit + 16, volume: 0.8 },
      { name: "whoosh", at: p.meme - 1, volume: 0.8 },
      { name: "pop", at: p.meme + 14, volume: 0.5 },
      { name: "pop", at: p.meme + 23, volume: 0.5 },
      { name: "pop", at: p.meme + 32, volume: 0.5 },
      { name: "vine-boom", at: p.memeWord, volume: 0.55 },
      { name: "whip", at: p.second, volume: 0.7 },
      { name: "drip", at: p.second + 8, volume: 0.7 },
      { name: "hit", at: p.wet, volume: 0.6 },
      { name: "record-scratch", at: p.culprit, volume: 0.45 },
      { name: "pop", at: p.culprit + 5, volume: 0.6 },
      { name: "whip", at: p.third, volume: 0.7 },
      { name: "riser", at: p.open - 60, volume: 0.35 },
      { name: "sting", at: p.open, volume: 0.6 },
      { name: "hit", at: p.open, volume: 0.7 },
      { name: "whoosh", at: p.year - 1, volume: 0.8 },
      { name: "stamp", at: p.year + 5, volume: 0.8 },
    ],
  };
};

// ───────────────────────────── rule 3 ─────────────────────────────

const rule3Plan = (shot: TimedShot) => {
  const a = lineOf(shot, "r3-01");
  const b = lineOf(shot, "r3-02");
  const c = lineOf(shot, "r3-03");
  return {
    a,
    b,
    c,
    verdict: cue(a, "учитель", 0.8),
    corridor: b.from - 2,
    door: cue(b, "дверь", 0.5),
    named: cue(b, "учительский", 0.65),
    inside: c.from - 2,
    perks: [
      cue(c, "бумага", 0.05),
      cue(c, "мыло", 0.2),
      cue(c, "щеколда", 0.35),
      cue(c, "никто", 0.5),
    ],
    flower: cue(c, "ромашкой", 0.85),
  };
};

const Rule3: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = rule3Plan(shot);
  const stamp = (
    <Sequence from={p.a.from} durationInFrames={span(p.a.from, p.inside)}>
      <UI.RuleStamp n={3} />
    </Sequence>
  );

  if (frame < p.corridor) {
    return (
      <AbsoluteFill>
        <UI.Compare verdictAt={p.verdict} />
        <Sequence
          from={p.a.from + 8}
          durationInFrames={span(p.a.from, p.corridor)}
        >
          <UI.Tip text="ДУМАЙ КАК УЧИТЕЛЬ" />
        </Sequence>
        {stamp}
      </AbsoluteFill>
    );
  }

  if (frame < p.inside) {
    const open = frame >= p.named + 5;
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            tween(
              frame,
              p.corridor,
              p.named,
              1.04,
              1.4,
              Easing.out(Easing.quad),
            ) +
            punch(frame, p.named, 0.2) +
            tween(frame, p.named, p.inside, 0, 0.5, Easing.in(Easing.quad))
          }
          fx={960}
          fy={tween(frame, p.corridor, p.named, 600, 640)}
        >
          <Bg name={open ? "corridor-open" : "corridor"} />
          <Sequence from={p.door} durationInFrames={span(p.door, p.inside)}>
            <FX.GodRays x={960} y={600} r={560} />
            <FX.Sparkles box={[760, 300, 400, 560]} />
          </Sequence>
          <Actor
            who="egor"
            view="back"
            x={960}
            floorY={tween(frame, p.corridor, p.inside, 1040, 950)}
            pxPerCm={3}
            scale={tween(frame, p.corridor, p.inside, 1.05, 0.82)}
            dy={-Math.abs(Math.sin(frame * 1.05)) * 6}
            rotate={Math.sin(frame * 1.05) * 4}
            opacity={1 - tween(frame, p.inside - 8, p.inside - 2, 0, 1)}
          />
        </Camera>
        <UI.Vignette strength={0.5} />
        <Sequence from={p.named} durationInFrames={span(p.named, p.inside)}>
          <UI.Tip text="ТОЛЬКО ДЛЯ УЧИТЕЛЕЙ" />
        </Sequence>
        {stamp}
      </AbsoluteFill>
    );
  }

  const toFlower = snap(frame, p.flower, 6);
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          tween(frame, p.inside, p.flower, 1.04, 1.22, Easing.linear) +
          toFlower * 1.5
        }
        fx={TOILET_X - 40 + toFlower * 85}
        fy={600 - toFlower * 165}
      >
        <Bg name="teacher-toilet" />
        <Sequence from={p.inside}>
          <FX.Sparkles box={[620, 160, 860, 760]} n={14} />
        </Sequence>
      </Camera>
      <UI.Tint color="#ffd66b" opacity={0.14} />
      <Sequence from={p.inside} durationInFrames={6}>
        <UI.Flash color="#fff3c4" peak={0.7} />
      </Sequence>
      <Sequence from={p.inside} durationInFrames={span(p.inside, p.flower - 2)}>
        <UI.Checklist
          y={330}
          items={["БУМАГА", "МЫЛО", "ЩЕКОЛДА", "НИКТО НЕ СРЁТ МИМО"].map(
            (text, i) => ({
              text,
              at: p.perks[i] - p.inside,
            }),
          )}
        />
      </Sequence>
    </AbsoluteFill>
  );
};

const rule3Sound: ShotDef["sound"] = (shot) => {
  const p = rule3Plan(shot);
  return {
    loops: [],
    cues: [
      { name: "door-creak", at: p.named + 3, volume: 0.7 },
      { name: "harp", at: p.inside, volume: 0.6 },
      { name: "sniff", at: p.flower + 6, volume: 0.9 },
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "stamp", at: p.a.from + 3, volume: 0.9 },
      { name: "boom", at: p.a.from + 3, volume: 0.6 },
      { name: "buzzer", at: 12, volume: 0.2 },
      { name: "ding", at: p.verdict, volume: 0.6 },
      { name: "whoosh", at: p.corridor - 1, volume: 0.8 },
      { name: "choir", at: p.door, volume: 0.6 },
      { name: "hit", at: p.named, volume: 0.6 },
      { name: "whoosh-long", at: p.inside - 4, volume: 0.6 },
      ...p.perks.map((at) => ({ name: "pop" as const, at, volume: 0.7 })),
      { name: "whoosh", at: p.flower - 1, volume: 0.7 },
      { name: "ding", at: p.flower + 2, volume: 0.5 },
    ],
  };
};

// ───────────────────────────── bliss ─────────────────────────────

const blissPlan = (shot: TimedShot) => {
  const t1 = lineOf(shot, "t-01");
  const t2 = lineOf(shot, "t-02");
  const t3 = lineOf(shot, "t-03");
  const joy = cue(t1, "четыре", 0.45);
  const steps = t2.from - 3;
  return {
    t3,
    sit: cue(t1, "садишься", 0.2),
    joy,
    steps,
    tick: Math.max(5, Math.floor((steps - joy) / 4)),
    handle: cue(t2, "ручка", 0.5) - 2,
    shout: t3.from - 2,
  };
};

const Bliss: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = blissPlan(shot);

  if (frame >= p.shout) {
    const first = p.shout + 3;
    const second = p.shout + 11;
    const swing = (at: number) =>
      tween(frame, at - 3, at, 0, 1) - tween(frame, at, at + 5, 0, 1);
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.35 + punch(frame, first, 0.14) + punch(frame, second, 0.18)}
          fx={1040}
          fy={620}
          shake={addShake(
            shakeAt(frame, first, 9, 20),
            shakeAt(frame, second, 14, 26),
          )}
        >
          <Bg name="corridor" />
          <AtTheDoor dx={0} knock={Math.max(swing(first), swing(second))} />
        </Camera>
        <UI.Tint color="#1a0505" opacity={0.3} />
        <UI.Vignette strength={0.75} color="60,0,0" />
        <Sequence from={second - 2}>
          <UI.BigWord text="ЗАНЯТО?!" y={470} size={136} />
        </Sequence>
        <Sequence from={first} durationInFrames={6}>
          <UI.Flash peak={0.5} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame >= p.handle) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={3 + tween(frame, p.handle, p.shout, 0, 0.5, Easing.linear)}
          fx={DOOR_HANDLE[0]}
          fy={DOOR_HANDLE[1]}
          shake={[Math.sin(frame * 2.9) * 12, Math.cos(frame * 4.3) * 6]}
        >
          <Bg name="corridor" />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.45} />
        <UI.Vignette strength={0.85} />
      </AbsoluteFill>
    );
  }

  if (frame >= p.steps) {
    const walk = tween(frame, p.steps, p.handle, 0, 1, Easing.linear);
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.3 + walk * 0.08}
          fx={940 + walk * 100}
          fy={620}
          shake={[0, -Math.abs(Math.sin(walk * Math.PI * 3)) * 10]}
        >
          <Bg name="corridor" />
          <AtTheDoor
            dx={(walk - 1) * 420}
            knock={0}
            dy={-Math.abs(Math.sin(walk * Math.PI * 3)) * 14}
          />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.5} />
        <UI.Vignette strength={0.8} />
      </AbsoluteFill>
    );
  }

  const seated = frame >= p.sit;
  const drop = spring({
    frame: frame - p.sit,
    fps,
    config: { damping: 10, stiffness: 150 },
  });
  const glow = tween(frame, p.joy - 6, p.joy + 8, 0, 1);
  const count = Math.min(3, Math.floor((frame - p.joy) / p.tick));
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          seated
            ? 1.22 +
              punch(frame, p.sit, 0.18) +
              tween(frame, p.sit, p.steps, 0, 0.25, Easing.linear)
            : tween(frame, 0, p.sit, 1.3, 1.1)
        }
        fx={TOILET_X}
        fy={seated ? 440 : 700}
      >
        <Bg name="teacher-toilet" blur={seated ? 4 : 0} />
        {seated ? (
          <>
            <Actor
              who="egor"
              x={TOILET_X}
              floorY={BUST_FLOOR}
              pxPerCm={BUST}
              dy={(drop - 1) * 700 - Math.sin(frame * 0.07) * 8 * glow}
            />
            {glow > 0 ? (
              <>
                <FX.Halo x={TOILET_X + 5} y={150} opacity={glow} />
                <FX.Sparkles box={[720, 60, 660, 620]} n={12} />
              </>
            ) : null}
          </>
        ) : null}
      </Camera>
      <UI.Tint color="#ffd66b" opacity={0.26 * glow} />
      <UI.Vignette strength={0.45} />
      {frame >= p.joy ? (
        <Sequence key={count} from={p.joy + count * p.tick}>
          <UI.BigWord
            text={String(count + 1)}
            x={850}
            y={520}
            size={220}
            color={YELLOW}
            rotate={count % 2 ? 6 : -6}
            shake={0}
          />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};

const blissSound: ShotDef["sound"] = (shot) => {
  const p = blissPlan(shot);
  return {
    loops: [],
    cues: [
      { name: "exhale", at: p.sit + 20, volume: 0.6 },
      { name: "gulp", at: p.steps + 14, volume: 0.9 },
      { name: "whoosh-long", at: 0, volume: 0.5 },
      { name: "hit", at: p.sit, volume: 0.6 },
      { name: "ding", at: p.sit + 4, volume: 0.7 },
      { name: "toot", at: p.sit + 12, volume: 0.5 },
      { name: "choir", at: p.joy - 4, volume: 0.75 },
      ...[0, 1, 2, 3].map((i) => ({
        name: "pop" as const,
        at: p.joy + i * p.tick,
        volume: 0.7,
      })),
      { name: "record-scratch", at: p.steps, volume: 0.5 },
      { name: "steps-slow", at: p.steps + 2, volume: 0.85 },
      { name: "whip", at: p.handle, volume: 0.6 },
      { name: "rattle", at: p.handle + 2, volume: 1 },
      { name: "whip", at: p.shout, volume: 0.6 },
      { name: "knock", at: p.shout + 2, volume: 1 },
      { name: "boom", at: p.shout + 11, volume: 0.7 },
    ],
  };
};

// ───────────────────────────── rule 4 ─────────────────────────────

const rule4Plan = (shot: TimedShot) => {
  const a = lineOf(shot, "r4-01");
  const b = lineOf(shot, "r4-02");
  const c = lineOf(shot, "r4-03");
  return {
    a,
    b,
    quiet: cue(a, "не", 0.25),
    bass: cue(a, "отвечай", 0.8),
    answer: b.from - 2,
    away: c.from - 2,
    breathe: cue(c, "ты", 0.55) - 2,
  };
};

const Rule4: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = rule4Plan(shot);

  if (frame >= p.away && frame < p.breathe) {
    const walk = tween(frame, p.away, p.breathe, 0, 1, Easing.linear);
    return (
      <AbsoluteFill>
        <Camera zoom={1.3} fx={1040 - walk * 140} fy={620}>
          <Bg name="corridor" />
          <AtTheDoor
            dx={-walk * 620}
            knock={0}
            dy={-Math.abs(Math.sin(walk * Math.PI * 3)) * 14}
          />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.4} />
        <UI.Vignette strength={0.7} />
      </AbsoluteFill>
    );
  }

  const relieved = frame >= p.breathe;
  const answering = frame >= p.answer && frame < p.away;
  const sigh = tween(
    frame,
    p.breathe,
    p.breathe + 18,
    0,
    1,
    Easing.out(Easing.quad),
  );
  const dial = frame >= p.bass && frame < p.answer;
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          relieved
            ? 1.5 - sigh * 0.22
            : answering
              ? 2.05 + punch(frame, p.b.from, 0.25)
              : tween(frame, 0, p.answer, 1.3, 1.62, Easing.linear)
        }
        fx={TOILET_X}
        fy={answering ? 385 : 430}
        shake={
          answering
            ? [Math.sin(frame * 1.9) * 9, Math.cos(frame * 2.7) * 6]
            : [0, 0]
        }
      >
        <Bg name="teacher-toilet" blur={4} />
        <Actor
          who="egor"
          x={TOILET_X}
          floorY={BUST_FLOOR}
          pxPerCm={BUST}
          talk={p.b}
          dx={relieved ? 0 : Math.sin(frame * 2.3) * 2}
          dy={sigh * 18}
        />
        {relieved ? null : <UI.Sweat x={TOILET_X} y={EGOR_FACE_Y} />}
        {answering ? (
          <Sequence from={p.b.from}>
            <UI.Rings x={TOILET_X} y={410} color={YELLOW} />
          </Sequence>
        ) : null}
      </Camera>
      <UI.Tint
        color={relieved ? "#ffd66b" : "#07122e"}
        opacity={relieved ? 0.14 * sigh : 0.4}
      />
      <UI.Vignette strength={relieved ? 0.4 : 0.8} />
      <UI.Tint color="#000" opacity={dial ? 0.5 : 0} />
      {dial ? (
        <Sequence from={p.bass}>
          <UI.VoiceMeter
            value={tween(frame, p.bass + 4, p.bass + 20, 0.08, 1)}
          />
        </Sequence>
      ) : null}
      {relieved ? null : (
        <>
          <Sequence from={p.a.from} durationInFrames={span(p.a.from, p.away)}>
            <UI.RuleStamp n={4} />
          </Sequence>
          <Sequence from={p.quiet} durationInFrames={span(p.quiet, p.bass)}>
            <UI.Tip bad text="НЕ МОЛЧИ" />
          </Sequence>
          <Sequence from={p.bass} durationInFrames={span(p.bass, p.away)}>
            <UI.Tip text="ОТВЕЧАЙ БАСОМ" />
          </Sequence>
        </>
      )}
    </AbsoluteFill>
  );
};

const rule4Sound: ShotDef["sound"] = (shot) => {
  const p = rule4Plan(shot);
  return {
    loops: [{ name: "heartbeat", from: 0, to: p.answer, volume: 0.8 }],
    cues: [
      { name: "gulp", at: p.quiet + 2, volume: 0.8 },
      { name: "whip", at: 0, volume: 0.6 },
      { name: "stamp", at: p.a.from + 3, volume: 0.9 },
      { name: "boom", at: p.a.from + 3, volume: 0.6 },
      { name: "pop", at: p.quiet, volume: 0.6 },
      { name: "whoosh", at: p.bass - 1, volume: 0.7 },
      { name: "ding", at: p.bass + 18, volume: 0.5 },
      { name: "whip", at: p.answer, volume: 0.6 },
      { name: "boom", at: p.b.from, volume: 1, rate: 0.8 },
      { name: "whoosh", at: p.away - 1, volume: 0.7 },
      { name: "steps-away", at: p.away + 2, volume: 0.75 },
      { name: "whoosh", at: p.breathe - 1, volume: 0.6 },
      { name: "exhale", at: p.breathe + 2, volume: 0.7 },
    ],
  };
};

// ───────────────────────────── no paper ─────────────────────────────

const paperPlan = (shot: TimedShot) => {
  const a = lineOf(shot, "p-01");
  const b = lineOf(shot, "p-02");
  const c = lineOf(shot, "p-03");
  return {
    a,
    b,
    c,
    none: cue(a, "бумаги", 0.7),
    door: b.from - 2,
    take: c.from - 2,
    twos: cue(c, "двойки", 0.85),
  };
};

const Paper: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = paperPlan(shot);

  if (frame < p.door) {
    const hit = snap(frame, p.none, 5);
    return (
      <AbsoluteFill>
        <Camera
          zoom={tween(frame, 0, p.none, 1.5, 2, Easing.linear) + hit * 1.1}
          fx={tween(frame, 0, p.none, 800, HOLDER[0] - 40) + hit * 40}
          fy={tween(frame, 0, p.none, 470, HOLDER[1] - 20) + hit * 20}
          shake={shakeAt(frame, p.none, 14, 16)}
        >
          <Bg name="teacher-toilet" />
        </Camera>
        <Sequence from={p.none + 2}>
          <UI.Callout x={540} y={800} label="БУМАГА: 0" />
        </Sequence>
        <UI.Tint
          color="#07122e"
          opacity={tween(frame, 0, p.none, 0.1, 0.4, Easing.linear)}
        />
        <UI.Vignette
          strength={0.75}
          color={frame >= p.none ? "70,0,0" : "0,0,0"}
        />
        <Sequence from={p.none} durationInFrames={7}>
          <UI.Flash color="#ff3b30" peak={0.5} />
        </Sequence>
        <Sequence from={p.none + 2}>
          <UI.Checklist
            y={360}
            items={[{ text: "БУМАГА", at: -20, failAt: 8 }]}
          />
        </Sequence>
      </AbsoluteFill>
    );
  }

  // The register arrives as an insert over the darkened room: the floor by the
  // door is at the very bottom of the set, under the captions.
  const slide = tween(
    frame,
    p.door,
    endOf(p.b) - 6,
    0,
    1,
    Easing.out(Easing.cubic),
  );
  const close = snap(frame, p.take, 7);
  return (
    <AbsoluteFill>
      <Camera
        zoom={2.2 + tween(frame, p.door, p.take, 0, 0.3, Easing.linear)}
        fx={1280}
        fy={940}
      >
        <Bg name="teacher-toilet" blur={3} />
      </Camera>
      <UI.Tint color="#07122e" opacity={0.55} />
      <UI.Vignette strength={0.7} />
      <AbsoluteFill
        style={{
          transformOrigin: "540px 780px",
          scale: 0.84 + close * 0.16 + punch(frame, p.twos, 0.06),
          translate: `${shakeAt(frame, p.twos, 12, 12)[0]}px 0`,
        }}
      >
        <UI.Journal
          x={1500 - slide * 960}
          y={790 + (1 - slide) * 260}
          rotate={-58 + slide * 52 + Math.sin(frame * 0.9) * (1 - slide) * 4}
        />
      </AbsoluteFill>
      <Sequence from={p.twos}>
        <UI.BigWord text="2  2  2" y={380} size={200} color="#ff3b30" />
      </Sequence>
    </AbsoluteFill>
  );
};

const paperSound: ShotDef["sound"] = (shot) => {
  const p = paperPlan(shot);
  return {
    loops: [],
    cues: [
      { name: "trombone", at: p.none + 12, volume: 0.65 },
      { name: "vine-boom", at: cue(p.a, "пиздец", 0.9), volume: 0.5 },
      { name: "riser", at: p.none - 60, volume: 0.5 },
      { name: "record-scratch", at: p.none, volume: 0.75 },
      { name: "hit", at: p.none, volume: 0.8 },
      { name: "whoosh", at: p.door - 1, volume: 0.7 },
      { name: "slide", at: p.door + 4, volume: 1 },
      { name: "whip", at: p.take, volume: 0.6 },
      { name: "vine-boom", at: p.twos, volume: 0.6 },
    ],
  };
};

// ───────────────────────────── final ─────────────────────────────

const finalPlan = (shot: TimedShot) => {
  const f = lineOf(shot, "f-01");
  return {
    f,
    seek: cue(f, "учительница", 0.25) - 2,
    journal: cue(f, "журнал", 0.5),
    look: cue(f, "смотрит", 0.65) - 6,
    straight: cue(f, "прямо", 0.75),
    you: cue(f, "тебя", 0.95),
  };
};

const Final: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = finalPlan(shot);

  if (frame < p.look) {
    const desk = snap(frame, p.seek, 7);
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            tween(frame, 0, p.seek, 1.04, 1.12, Easing.linear) +
            desk * 0.9 +
            punch(frame, p.journal, 0.18)
          }
          fx={960 - desk * 55}
          fy={540 + desk * 110}
        >
          <Bg name="classroom-empty-desk" />
        </Camera>
        <UI.Vignette strength={0.55} />
        <Sequence from={p.journal}>
          <UI.BigWord text="?" y={470} size={300} color={YELLOW} shake={4} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  const pulse = 0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 1.67);
  const frozen = frame >= p.you + 10;
  return (
    <AbsoluteFill
      style={{ filter: frozen ? "contrast(1.25) saturate(0.6)" : undefined }}
    >
      <Camera
        zoom={
          tween(frame, p.look, p.you, 1.15, 1.75, Easing.linear) +
          punch(frame, p.you, 0.3, 18)
        }
        fx={DESK_EGOR_X}
        fy={tween(frame, p.look, p.you, 470, 385)}
        shake={shakeAt(frame, p.you, 14, 14)}
      >
        <Bg name="classroom-empty-desk" blur={5} />
        <Actor
          who="egor"
          x={DESK_EGOR_X}
          floorY={BUST_FLOOR}
          pxPerCm={BUST}
          dx={frozen ? 0 : Math.sin(frame * 2.3) * 2.5}
        />
        <UI.Sweat x={DESK_EGOR_X} y={EGOR_FACE_Y} />
        <FX.Desk />
      </Camera>
      <UI.Tint color="#d11f1f" opacity={0.08 + 0.14 * pulse} />
      <UI.Vignette strength={0.85} color="80,0,0" />
      <Sequence from={p.straight}>
        <UI.Viewfinder x={540} y={740} width={640} height={700} />
      </Sequence>
      <Sequence from={p.you} durationInFrames={7}>
        <UI.Flash color="#ff3b30" peak={0.55} />
      </Sequence>
    </AbsoluteFill>
  );
};

const finalSound: ShotDef["sound"] = (shot) => {
  const p = finalPlan(shot);
  return {
    loops: [
      {
        name: "heartbeat",
        from: p.look,
        to: shot.durationInFrames,
        volume: 0.85,
      },
    ],
    cues: [
      { name: "giggle", at: 8, volume: 0.35 },
      { name: "gulp", at: p.straight + 8, volume: 0.9 },
      { name: "bell", at: 0, volume: 0.5 },
      { name: "whoosh-long", at: 0, volume: 0.5 },
      { name: "whip", at: p.seek, volume: 0.6 },
      { name: "pop", at: p.journal, volume: 0.7 },
      { name: "whoosh", at: p.look - 1, volume: 0.8 },
      { name: "riser", at: p.you - 60, volume: 0.5 },
      { name: "shutter", at: p.straight, volume: 0.6 },
      { name: "sting", at: p.you, volume: 0.7 },
      { name: "boom", at: p.you, volume: 0.8 },
    ],
  };
};

// ───────────────────────────── question ─────────────────────────────

const ctaPlan = (shot: TimedShot) => {
  const e = lineOf(shot, "e-01");
  return { e, subscribe: endOf(e) + 6 };
};

const Cta: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = ctaPlan(shot);
  const leave = tween(frame, p.subscribe - 6, p.subscribe + 4, 0, 1);
  return (
    <UI.EndCard question={["А ТЫ БЫ", "ПРИЗНАЛСЯ?"]} subscribeAt={p.subscribe}>
      <div
        style={{
          position: "absolute",
          left: 125,
          top: 386,
          width: 1920,
          height: 1080,
          transformOrigin: "0 0",
          scale: 1.35,
          translate: `${leave * 900}px 0`,
        }}
      >
        <Actor who="egor" x={470} floorY={1010} pxPerCm={4.6} talk={null} />
      </div>
    </UI.EndCard>
  );
};

const ctaSound: ShotDef["sound"] = (shot) => {
  const p = ctaPlan(shot);
  return {
    loops: [],
    cues: [
      { name: "typing", at: 16, volume: 0.6 },
      { name: "notify", at: p.subscribe + 16, volume: 0.6 },
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "boom", at: 2, volume: 0.6 },
      { name: "pop", at: 10, volume: 0.6 },
      { name: "whoosh", at: p.subscribe - 2, volume: 0.7 },
      { name: "stamp", at: p.subscribe + 2, volume: 0.9 },
      { name: "ding", at: p.subscribe + 8, volume: 0.6 },
    ],
  };
};

export const SHOTS: Record<ShotId, ShotDef> = {
  hook: { Direct: Hook, sound: hookSound },
  class: { Direct: ClassShot, sound: classSound },
  rule1: { Direct: Rule1, sound: rule1Sound },
  booths: { Direct: Booths, sound: boothsSound },
  rule3: { Direct: Rule3, sound: rule3Sound },
  bliss: { Direct: Bliss, sound: blissSound },
  rule4: { Direct: Rule4, sound: rule4Sound },
  paper: { Direct: Paper, sound: paperSound },
  final: { Direct: Final, sound: finalSound },
  cta: { Direct: Cta, sound: ctaSound },
};

/** Episode frames at which the countdown starts and at which Egor sits down. */
export const countdownSpan = (shots: TimedShot[]): [number, number] => {
  const hook = shots.find((shot) => shot.id === "hook");
  const bliss = shots.find((shot) => shot.id === "bliss");
  if (!hook || !bliss) {
    return [0, 1];
  }
  return [
    hook.start + hookPlan(hook).timer,
    bliss.start + blissPlan(bliss).sit + 4,
  ];
};
