import {
  AbsoluteFill,
  Easing,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { YELLOW } from "../episode/Captions";
import * as FX from "../episode/fx";
import {
  BUST,
  BUST_FLOOR,
  DESK_EGOR_X,
  DESK_STEPAN_X,
  EGOR_FACE_Y,
  lineOf,
  ShotDef,
  STEPAN_FACE_Y,
  TOILET_X,
} from "../episode/shots";
import {
  Actor,
  addShake,
  Bg,
  Camera,
  cue,
  endOf,
  normalize,
  punch,
  shakeAt,
  snap,
  span,
  tween,
} from "../episode/stage";
import { TimedLine, TimedShot } from "../episode/timeline";
import * as UI from "../episode/ui";
import {
  CORRIDOR_FLOOR_Y,
  CORRIDOR_PX_PER_CM,
  TEACHER_TOILET_FLOOR_Y,
  TEACHER_TOILET_PX_PER_CM,
} from "../locations";
import {
  Boss,
  Crowd,
  Flood,
  Geyser,
  Plunger,
  RaisedHand,
  Rain,
  Stars,
  Teacher,
  WetPage,
} from "./fx";

// Episode 2, shot by shot. Same rules as episode 1: every move and sound hangs
// on a word of the voiceover.

const RED = "#ff3b30";

/** How wide a drawn mouth is open while its owner speaks the line. */
const mouthOf = (line: TimedLine, frame: number) => {
  const t = frame - line.from;
  if (t < 0 || t > line.durationInFrames) {
    return 0;
  }
  const speaking =
    line.words.length === 0 ||
    line.words.some((w) => t >= w.from - 1 && t <= w.to + 1);
  return speaking ? 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.9)) : 0;
};

/** Frames at which every word starting with `word` is spoken. */
const cuesOf = (line: TimedLine, word: string) =>
  line.words
    .filter((w) => normalize(w.text).startsWith(word))
    .map((w) => line.from + Math.round(w.from));

const pulseOf = (frame: number) =>
  0.5 + 0.5 * Math.sin((frame / 30) * Math.PI * 2 * 1.67);

// Where the classmates' eyes pop up in the wide shot of the classroom.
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

// ───────────────────────────── hook ─────────────────────────────

const hookPlan = (shot: TimedShot) => {
  const a = lineOf(shot, "2h-01");
  const b = lineOf(shot, "2h-02");
  return {
    journal: cue(a, "классным", 0.4),
    teacher: cue(a, "учительница", 0.65),
    straight: cue(a, "прямо", 0.85),
    timer: b.from - 2,
  };
};

const Hook: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = hookPlan(shot);

  if (frame >= p.timer) {
    return (
      <Sequence from={p.timer}>
        <UI.TimerCard time="0:30" unit="СЕКУНД" />
      </Sequence>
    );
  }

  if (frame >= p.teacher) {
    return (
      <AbsoluteFill>
        <Camera zoom={1.3} fx={905} fy={560}>
          <Bg name="classroom" blur={6} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.5} />
        <Teacher
          x={540}
          y={800}
          scale={
            1.5 +
            tween(frame, p.teacher, p.timer, 0, 0.45, Easing.linear) +
            punch(frame, p.straight, 0.2)
          }
        />
        <UI.Tint color="#d11f1f" opacity={0.08 + 0.12 * pulseOf(frame)} />
        <UI.Vignette strength={0.85} color="80,0,0" />
        <Sequence from={p.teacher} durationInFrames={7}>
          <UI.Flash peak={0.5} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  const slam = snap(frame, 2, 8);
  return (
    <AbsoluteFill>
      <Camera
        zoom={2 + tween(frame, 0, p.teacher, 0, 0.3, Easing.linear)}
        fx={1230}
        fy={930}
      >
        <Bg name="teacher-toilet" blur={4} />
      </Camera>
      <UI.Tint color="#07122e" opacity={0.55} />
      <AbsoluteFill
        style={{
          transformOrigin: "540px 800px",
          scale: 0.6 + slam * 0.4 + punch(frame, p.journal, 0.08),
          translate: `${shakeAt(frame, p.journal, 12, 12)[0]}px 0`,
        }}
      >
        <UI.Journal x={540} y={820} rotate={-8 + (1 - slam) * 40} />
      </AbsoluteFill>
      <UI.Vignette strength={0.75} />
      <Sequence from={p.journal}>
        <UI.BigWord text="УЛИКА" y={400} size={170} color={RED} />
      </Sequence>
    </AbsoluteFill>
  );
};

const hookSound: ShotDef["sound"] = (shot) => {
  const p = hookPlan(shot);
  return {
    loops: [{ name: "heartbeat", from: 0, to: p.timer, volume: 0.7 }],
    cues: [
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "stamp", at: p.journal, volume: 0.9 },
      { name: "hit", at: p.journal, volume: 0.7 },
      { name: "whoosh", at: p.teacher - 1, volume: 0.8 },
      { name: "sting", at: p.teacher, volume: 0.6 },
      { name: "hit", at: p.straight, volume: 0.6 },
      { name: "boom", at: p.timer, volume: 0.95 },
      { name: "tick", at: p.timer + 15, volume: 0.8 },
      { name: "tick", at: p.timer + 30, volume: 0.8 },
    ],
  };
};

// ───────────────────────────── who took it ─────────────────────────────

const askPlan = (shot: TimedShot) => {
  const t = lineOf(shot, "2a-01");
  const r = lineOf(shot, "2a-02");
  const w = lineOf(shot, "2a-03");
  const late = lineOf(shot, "2a-04");
  return {
    t,
    swear: cue(t, "блядь", 0.3),
    rule: r.from,
    red: cue(r, "не", 0.4),
    window: w.from - 2,
    fart: cue(w, "перди", 0.9),
    boom: late.from,
  };
};

const Ask: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = askPlan(shot);

  if (frame < p.rule - 2) {
    const yell = shakeAt(frame, p.swear, 16, 16);
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.25 + punch(frame, p.swear, 0.2)}
          fx={905}
          fy={560}
          shake={yell}
        >
          <Bg name="classroom" blur={5} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.35} />
        <Teacher
          x={540 + yell[0] * 2}
          y={860}
          scale={1.7 + punch(frame, p.swear, 0.25)}
          mouth={mouthOf(p.t, frame)}
          rotate={Math.sin(frame * 0.9) * 2}
        />
        <UI.Vignette strength={0.7} color="80,0,0" />
        <Sequence from={p.swear}>
          <UI.BigWord text="ЖУРНАЛ?!" y={330} size={150} color={RED} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.boom) {
    const looking = frame >= p.window;
    const red = looking ? 0.8 : tween(frame, p.red, p.window, 0, 0.8);
    const toBelly = snap(frame, p.fart, 6);
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            1.45 +
            tween(frame, p.rule, p.boom, 0, 0.25, Easing.linear) +
            toBelly * 0.45
          }
          fx={DESK_EGOR_X}
          fy={375 + toBelly * 375}
          shake={shakeAt(frame, p.fart, span(p.fart, p.boom), 8)}
        >
          <Bg name="classroom" blur={4} />
          <Actor
            who="egor"
            view={looking ? "threeQuarter" : "front"}
            x={DESK_EGOR_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
            dx={Math.sin(frame * 2.3) * 2.5}
          />
          {[-1, 0, 1].map((side) => (
            <div
              key={side}
              style={{
                position: "absolute",
                left: DESK_EGOR_X + side * 78 - (side ? 62 : 150),
                top: EGOR_FACE_Y + (side ? 45 : -110),
                width: side ? 124 : 300,
                height: side ? 84 : 330,
                borderRadius: "50%",
                backgroundColor: "#ff2a2a",
                filter: `blur(${side ? 18 : 34}px)`,
                opacity: red * (side ? 0.85 : 0.4),
                mixBlendMode: "multiply",
              }}
            />
          ))}
          <UI.Sweat x={DESK_EGOR_X} y={EGOR_FACE_Y} />
          <Sequence from={p.fart}>
            <UI.Rings x={DESK_EGOR_X} y={830} color={YELLOW} />
          </Sequence>
        </Camera>
        <UI.Vignette strength={0.6} />
        <Sequence from={p.rule}>
          <UI.RuleStamp n={1} />
        </Sequence>
        <Sequence from={p.red} durationInFrames={span(p.red, p.window)}>
          <UI.Tip bad text="НЕ КРАСНЕЙ" />
        </Sequence>
        <Sequence from={p.window} durationInFrames={span(p.window, p.fart)}>
          <UI.Tip text="СМОТРИ В ОКНО" />
        </Sequence>
        <Sequence from={p.fart}>
          <UI.Tip bad text="НЕ ПЕРДИ" />
        </Sequence>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      <Camera
        zoom={1.04 + punch(frame, p.boom, 0.16)}
        fx={940}
        fy={540}
        shake={shakeAt(frame, p.boom, 18, 18)}
      >
        <Bg name="classroom" />
        <Sequence from={p.boom}>
          <FX.Stink x={DESK_EGOR_X} y={760} />
        </Sequence>
        <Sequence from={p.boom + 4}>
          <UI.Eyes spots={EYES} lookAt={[DESK_EGOR_X, 760]} />
        </Sequence>
      </Camera>
      <UI.Tint color="#3c7a12" opacity={0.22} />
      <UI.Vignette strength={0.6} />
      <Sequence from={p.boom + 2}>
        <UI.BigWord text="ПОЗДНО" y={430} size={170} color="#b6ff5c" />
      </Sequence>
    </AbsoluteFill>
  );
};

const askSound: ShotDef["sound"] = (shot) => {
  const p = askPlan(shot);
  return {
    loops: [{ name: "heartbeat", from: p.rule, to: p.boom, volume: 0.6 }],
    cues: [
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "hit", at: p.swear, volume: 0.8 },
      { name: "gasp", at: endOf(p.t) - 4, volume: 0.7 },
      { name: "stamp", at: p.rule + 3, volume: 0.9 },
      { name: "boom", at: p.rule + 3, volume: 0.6 },
      { name: "pop", at: p.red, volume: 0.6 },
      { name: "gulp", at: p.red + 12, volume: 0.8 },
      { name: "whoosh", at: p.window - 1, volume: 0.7 },
      { name: "pop", at: p.window + 2, volume: 0.6 },
      { name: "gurgle", at: p.fart - 8, volume: 0.9 },
      { name: "toot", at: p.boom, volume: 1 },
      { name: "vine-boom", at: p.boom + 2, volume: 0.5 },
      { name: "laugh", at: p.boom + 10, volume: 0.5 },
    ],
  };
};

// ───────────────────────────── the snitch ─────────────────────────────

const snitchPlan = (shot: TimedShot) => {
  const r = lineOf(shot, "2s-01");
  const n = lineOf(shot, "2s-02");
  const s1 = lineOf(shot, "2s-03");
  const e = lineOf(shot, "2s-04");
  const s2 = lineOf(shot, "2s-05");
  return {
    s1,
    e,
    s2,
    rule: r.from,
    stepan: n.from - 2,
    hand: cue(n, "поднимает", 0.7),
    know: s1.from - 2,
    hiss: e.from - 2,
    where: s2.from - 2,
    toilet: cue(s2, "туалете", 0.7),
  };
};

const Snitch: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = snitchPlan(shot);
  const stamp = (
    <Sequence from={p.rule} durationInFrames={span(p.rule, p.know)}>
      <UI.RuleStamp n={2} />
    </Sequence>
  );

  if (frame < p.stepan) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={tween(frame, 0, p.stepan, 1.6, 1.85, Easing.linear)}
          fx={DESK_EGOR_X}
          fy={EGOR_FACE_Y + 40}
        >
          <Bg name="classroom" blur={5} />
          <Actor
            who="egor"
            x={DESK_EGOR_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
          />
          <UI.Sweat x={DESK_EGOR_X} y={EGOR_FACE_Y} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.4} />
        <UI.Vignette strength={0.8} />
        <Sequence from={p.rule + 10}>
          <UI.Tip bad text="НЕ ГОВОРИ ПЕРВЫМ" />
        </Sequence>
        {stamp}
      </AbsoluteFill>
    );
  }

  if (frame >= p.hiss && frame < p.where) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={2 + punch(frame, p.hiss, 0.2)}
          fx={DESK_EGOR_X + 30}
          fy={EGOR_FACE_Y + 40}
          tilt={-3}
          shake={[Math.sin(frame * 2.1) * 5, 0]}
        >
          <Bg name="classroom" blur={6} />
          <Actor
            who="egor"
            view="threeQuarter"
            x={DESK_EGOR_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
            talk={p.e}
          />
          <UI.Sweat x={DESK_EGOR_X} y={EGOR_FACE_Y} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.5} />
        <UI.Vignette strength={0.85} color="60,0,0" />
      </AbsoluteFill>
    );
  }

  const telling = frame >= p.where;
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          telling
            ? 1.75 + punch(frame, p.toilet, 0.3, 16)
            : tween(frame, p.stepan, p.know, 1.2, 1.5, Easing.linear) +
              (frame >= p.know ? 0.15 : 0) +
              punch(frame, p.know, 0.2)
        }
        fx={DESK_STEPAN_X + (telling ? 0 : 40)}
        fy={STEPAN_FACE_Y + (telling ? 40 : 10)}
        tilt={telling ? 3 : 0}
        shake={shakeAt(frame, p.toilet, 14, 14)}
      >
        <Bg name="classroom" blur={5} />
        <RaisedHand
          x={DESK_STEPAN_X + 190}
          y={640}
          up={tween(frame, p.hand, p.hand + 30, 0, 1, Easing.out(Easing.cubic))}
        />
        <Actor
          who="stepan"
          x={DESK_STEPAN_X}
          floorY={BUST_FLOOR}
          pxPerCm={BUST}
          talk={telling ? p.s2 : p.s1}
        />
        <FX.Desk />
      </Camera>
      <UI.Tint color="#07122e" opacity={telling ? 0.45 : 0.3} />
      <UI.Vignette strength={0.8} />
      <Sequence
        from={p.stepan + 6}
        durationInFrames={span(p.stepan + 6, p.know - 2)}
      >
        <UI.NameTag text="СТЕПАН" note="мудак и стукач" x={540} y={470} />
      </Sequence>
      <Sequence from={p.toilet} durationInFrames={7}>
        <UI.Flash color={RED} peak={0.5} />
      </Sequence>
      {stamp}
    </AbsoluteFill>
  );
};

const snitchSound: ShotDef["sound"] = (shot) => {
  const p = snitchPlan(shot);
  return {
    loops: [
      { name: "heartbeat", from: 0, to: shot.durationInFrames, volume: 0.7 },
    ],
    cues: [
      { name: "whip", at: 0, volume: 0.6 },
      { name: "stamp", at: p.rule + 3, volume: 0.9 },
      { name: "boom", at: p.rule + 3, volume: 0.6 },
      { name: "pop", at: p.rule + 10, volume: 0.6 },
      { name: "whoosh-long", at: p.stepan - 3, volume: 0.6 },
      { name: "creak", at: p.hand, volume: 0.9 },
      { name: "riser", at: Math.max(0, p.know - 56), volume: 0.35 },
      { name: "hit", at: p.know, volume: 0.7 },
      { name: "whip", at: p.hiss, volume: 0.6 },
      { name: "whip", at: p.where, volume: 0.6 },
      { name: "vine-boom", at: p.toilet, volume: 0.6 },
      { name: "gasp", at: p.toilet + 8, volume: 0.7 },
      { name: "record-scratch", at: endOf(p.s2) + 2, volume: 0.5 },
    ],
  };
};

// ───────────────────────────── ten minutes earlier ─────────────────────────────

const flashPlan = (shot: TimedShot) => {
  const a = lineOf(shot, "2f-01");
  const b = lineOf(shot, "2f-02");
  const c = lineOf(shot, "2f-03");
  const e = lineOf(shot, "2f-04");
  const d = lineOf(shot, "2f-05");
  const g = lineOf(shot, "2f-06");
  return {
    e,
    rule: cue(a, "правило", 0.4),
    flush: b.from,
    overflow: c.from - 2,
    up: cue(c, "вода", 0.6),
    yell: e.from - 2,
    plunger: d.from - 2,
    hits: [cue(d, "бьёшь", 0.3), ...cuesOf(d, "ещё")],
    geyser: cue(d, "фонтан", 0.7),
    calm: g.from - 2,
    floats: cue(g, "журнал", 0.6),
  };
};

/** How much of the screen is under water at a frame of the flashback. */
const floodAt = (p: ReturnType<typeof flashPlan>, frame: number) =>
  tween(frame, p.overflow, p.yell, 0, 0.14, Easing.linear) +
  tween(frame, p.yell, p.geyser, 0, 0.1, Easing.linear) +
  tween(frame, p.geyser, p.geyser + 24, 0, 0.2, Easing.out(Easing.quad));

const Flashback: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = flashPlan(shot);
  const level = floodAt(p, frame);
  const stamp = (
    <Sequence from={p.rule} durationInFrames={span(p.rule, p.yell)}>
      <UI.RuleStamp n={3} />
    </Sequence>
  );

  if (frame < p.overflow) {
    const flushed = snap(frame, p.flush, 6);
    return (
      <AbsoluteFill style={{ filter: `sepia(${0.4 * (1 - flushed)})` }}>
        <Camera
          zoom={
            tween(frame, 0, p.flush, 1.06, 1.3, Easing.linear) +
            flushed * 0.9 +
            punch(frame, p.flush, 0.2)
          }
          fx={TOILET_X - 90 + flushed * 90}
          fy={600 + flushed * 130}
          shake={shakeAt(frame, p.flush, 14, 12)}
        >
          <Bg name="teacher-toilet" />
          <Actor
            who="egor"
            view="side"
            x={TOILET_X - 250}
            floorY={TEACHER_TOILET_FLOOR_Y}
            pxPerCm={TEACHER_TOILET_PX_PER_CM}
            opacity={1 - flushed}
          />
        </Camera>
        <UI.Vignette strength={0.6} />
        <Sequence from={2} durationInFrames={span(2, p.rule - 2)}>
          <UI.PlaceTag
            title="10 МИНУТ НАЗАД"
            note="перемена · учительский туалет"
          />
        </Sequence>
        <Sequence
          from={p.rule + 10}
          durationInFrames={span(p.rule + 10, p.flush)}
        >
          <UI.Tip bad text="УЛИКИ НЕ СМЫВАЮТ" />
        </Sequence>
        <Sequence from={p.flush + 2}>
          <UI.BigWord text="СМЫЛ" y={520} size={200} color={RED} />
        </Sequence>
        {stamp}
      </AbsoluteFill>
    );
  }

  if (frame < p.yell) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={2 + tween(frame, p.overflow, p.yell, 0, 0.3, Easing.linear)}
          fx={TOILET_X}
          fy={730}
          shake={[Math.sin(frame * 1.9) * 6, Math.cos(frame * 2.7) * 4]}
        >
          <Bg name="teacher-toilet" />
        </Camera>
        <UI.Tint color="#5a4a1c" opacity={0.2} />
        <Flood level={level} />
        <UI.Vignette strength={0.6} />
        {stamp}
      </AbsoluteFill>
    );
  }

  if (frame < p.plunger) {
    const rage = shakeAt(frame, p.e.from, p.e.durationInFrames, 14);
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.7 + punch(frame, p.e.from, 0.3)}
          fx={TOILET_X}
          fy={EGOR_FACE_Y + 30}
          shake={rage}
        >
          <Bg name="teacher-toilet" blur={5} />
          <Actor
            who="egor"
            x={TOILET_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
            talk={p.e}
            dx={rage[0] * 2}
          />
          <UI.Sweat x={TOILET_X} y={EGOR_FACE_Y} />
        </Camera>
        <UI.Tint color="#d11f1f" opacity={0.18} />
        <Flood level={level} />
        <UI.Vignette strength={0.75} color="80,0,0" />
      </AbsoluteFill>
    );
  }

  if (frame < p.calm) {
    const hit = p.hits.reduce(
      (most, at) => Math.max(most, 1 - Math.min(1, Math.abs(frame - at) / 4)),
      0,
    );
    const burst = frame >= p.geyser;
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            1.5 +
            p.hits.reduce((sum, at) => sum + punch(frame, at, 0.14, 9), 0) +
            punch(frame, p.geyser, 0.3, 20)
          }
          fx={TOILET_X - 70}
          fy={640}
          shake={addShake(
            ...p.hits.map((at) => shakeAt(frame, at, 8, 12)),
            shakeAt(frame, p.geyser, 40, 24),
          )}
        >
          <Bg name="teacher-toilet" />
          <Actor
            who="egor"
            view="side"
            x={TOILET_X - 270}
            floorY={TEACHER_TOILET_FLOOR_Y}
            pxPerCm={TEACHER_TOILET_PX_PER_CM}
            rotate={burst ? -18 : 8 + hit * 10}
            dx={burst ? -60 : 0}
          />
        </Camera>
        <UI.Tint color="#5a4a1c" opacity={burst ? 0.3 : 0.15} />
        {burst ? null : <Plunger x={720} y={800} rotate={-16} push={hit} />}
        <Geyser
          x={727}
          base={1210}
          height={tween(
            frame,
            p.geyser,
            p.geyser + 7,
            0,
            1500,
            Easing.out(Easing.quad),
          )}
        />
        <Sequence from={p.geyser + 8}>
          <Rain />
        </Sequence>
        <Flood level={level} />
        <UI.Vignette strength={0.6} />
        <Sequence from={p.geyser} durationInFrames={7}>
          <UI.Flash color="#b89b58" peak={0.6} />
        </Sequence>
        <Sequence from={p.geyser + 6}>
          <UI.BigWord text="ФОНТАН!" y={430} size={150} color={YELLOW} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  const top = 1920 * (1 - level);
  return (
    <AbsoluteFill>
      <Camera
        zoom={
          1.25 +
          tween(frame, p.calm, shot.durationInFrames, 0, 0.12, Easing.linear)
        }
        fx={TOILET_X}
        fy={560}
      >
        <Bg name="teacher-toilet" blur={3} />
      </Camera>
      <UI.Tint color="#07122e" opacity={0.4} />
      <AbsoluteFill style={{ transformOrigin: `540px ${top}px`, scale: 0.8 }}>
        <UI.Journal
          x={540}
          y={top - 40 + Math.sin(frame * 0.14) * 16}
          rotate={-74 + Math.sin(frame * 0.1) * 5}
        />
      </AbsoluteFill>
      <Flood level={level} />
      <UI.Vignette strength={0.7} />
      <Sequence from={p.floats}>
        <UI.Tip bad text="ЖУРНАЛ НЕ ТОНЕТ" y={430} />
      </Sequence>
    </AbsoluteFill>
  );
};

const flashSound: ShotDef["sound"] = (shot) => {
  const p = flashPlan(shot);
  return {
    loops: [],
    cues: [
      { name: "whoosh-long", at: 0, volume: 0.7 },
      { name: "stamp", at: p.rule + 3, volume: 0.9 },
      { name: "boom", at: p.rule + 3, volume: 0.6 },
      { name: "flush", at: p.flush, volume: 0.9 },
      { name: "hit", at: p.flush, volume: 0.7 },
      { name: "gurgle-big", at: p.overflow, volume: 0.9 },
      { name: "drip", at: p.overflow + 10, volume: 0.7 },
      { name: "gurgle", at: p.up, volume: 0.8 },
      { name: "whip", at: p.yell, volume: 0.6 },
      { name: "hit", at: p.e.from, volume: 0.6 },
      { name: "whoosh", at: p.plunger - 1, volume: 0.7 },
      ...p.hits.flatMap((at) => [
        { name: "squelch" as const, at: at - 2, volume: 1 },
        { name: "pop" as const, at, volume: 0.8 },
        { name: "hit" as const, at, volume: 0.6 },
      ]),
      { name: "riser", at: Math.max(0, p.geyser - 50), volume: 0.4 },
      { name: "flush", at: p.geyser, volume: 1, rate: 1.5 },
      { name: "boom", at: p.geyser, volume: 0.9 },
      { name: "vine-boom", at: p.geyser + 2, volume: 0.5 },
      { name: "drip", at: p.calm + 4, volume: 0.8 },
      { name: "drip", at: p.calm + 22, volume: 0.7 },
      { name: "trombone", at: p.floats + 4, volume: 0.6 },
    ],
  };
};

// ───────────────────────────── the wave ─────────────────────────────

const rushPlan = (shot: TimedShot) => {
  const a = lineOf(shot, "2r-01");
  const b = lineOf(shot, "2r-02");
  const c = lineOf(shot, "2r-03");
  const d = lineOf(shot, "2r-04");
  return {
    d,
    front: cue(a, "впереди", 0.6),
    door: b.from - 2,
    open: cue(b, "распахивается", 0.4),
    wave: cue(b, "волна", 0.85),
    surf: c.from - 2,
    hit: cue(c, "стену", 0.95),
    yell: d.from - 2,
  };
};

const Rush: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = rushPlan(shot);

  if (frame < p.door) {
    const lead = spring({
      frame: frame - p.front,
      fps,
      config: { damping: 13, stiffness: 120 },
    });
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.2}
          fx={tween(frame, 0, p.door, 620, 1000, Easing.linear)}
          fy={640}
          shake={[0, Math.sin(frame * 1.2) * 8]}
        >
          <Bg name="corridor" />
        </Camera>
        <UI.SpeedStreaks />
        <Teacher
          x={850 - (1 - lead) * 1100}
          y={700 - Math.abs(Math.sin(frame * 0.62)) * 40}
          scale={0.95}
          mouth={0.7}
          rotate={8}
        />
        <Crowd y={1010} from={-60} to={720} n={5} run={1} look={[1, 0]} />
        <UI.Vignette strength={0.55} />
      </AbsoluteFill>
    );
  }

  if (frame < p.surf) {
    const surge = tween(
      frame,
      p.wave,
      p.wave + 12,
      0,
      0.8,
      Easing.out(Easing.cubic),
    );
    return (
      <AbsoluteFill>
        <Camera
          zoom={
            tween(frame, p.door, p.wave, 1.5, 2.1, Easing.linear) +
            punch(frame, p.open, 0.2)
          }
          fx={960}
          fy={650}
          shake={addShake(
            shakeAt(frame, p.open, 12, 14),
            shakeAt(frame, p.wave, 30, 26),
          )}
        >
          <Bg name={frame >= p.open ? "corridor-open" : "corridor"} />
        </Camera>
        <UI.Tint color="#5a4a1c" opacity={surge * 0.3} />
        <Flood level={surge} foam />
        <UI.Vignette strength={0.6} />
        <Sequence from={p.wave} durationInFrames={8}>
          <UI.Flash color="#e9dfc0" peak={0.7} />
        </Sequence>
        <Sequence from={p.wave + 3}>
          <UI.BigWord text="ВОЛНА!" y={430} size={170} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.yell) {
    const crashed = frame >= p.hit;
    const ride = tween(frame, p.surf, p.hit, 0, 1, Easing.in(Easing.quad));
    const slump = tween(
      frame,
      p.hit,
      p.hit + 14,
      0,
      1,
      Easing.out(Easing.quad),
    );
    const x = 1380 - ride * 1190;
    const y = 790 + Math.sin(frame * 0.5) * 18;
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.2}
          fx={1100 - ride * 500}
          fy={650}
          shake={shakeAt(frame, p.hit, 22, 30)}
        >
          <Bg name="corridor" />
        </Camera>
        {crashed ? null : <UI.SpeedStreaks />}
        <AbsoluteFill
          style={{ transformOrigin: `${x}px ${y + 330}px`, scale: "0.8 0.24" }}
        >
          <UI.Journal x={x} y={y + 330 + slump * 900} rotate={90} />
        </AbsoluteFill>
        <Boss
          x={x}
          y={y + slump * 230}
          scale={1.25}
          mouth={0.9}
          rotate={crashed ? 12 + slump * 60 : Math.sin(frame * 0.5) * 6 - 8}
          wet
        />
        {crashed ? <Stars x={x + 90} y={y - 260} /> : null}
        <Flood level={0.38} />
        <UI.Vignette strength={0.55} />
        <Sequence from={p.hit} durationInFrames={7}>
          <UI.Flash peak={0.8} />
        </Sequence>
        <Sequence from={p.hit}>
          <UI.BigWord text="БАМ!" x={600} y={430} size={190} color={YELLOW} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  const rage = shakeAt(frame, p.d.from, p.d.durationInFrames, 14);
  return (
    <AbsoluteFill>
      <Camera zoom={1.4} fx={960} fy={640} shake={rage}>
        <Bg name="corridor" blur={5} />
      </Camera>
      <UI.Tint color="#07122e" opacity={0.45} />
      <Boss
        x={540 + rage[0] * 2}
        y={880}
        scale={1.6 + punch(frame, p.d.from, 0.2)}
        mouth={mouthOf(p.d, frame)}
        wet
      />
      <Flood level={0.1} />
      <UI.Vignette strength={0.8} color="80,0,0" />
      <Sequence from={p.yell + 5}>
        <UI.NameTag text="ДИРЕКТОР" note="мокрый и злой" x={540} y={330} />
      </Sequence>
    </AbsoluteFill>
  );
};

const rushSound: ShotDef["sound"] = (shot) => {
  const p = rushPlan(shot);
  return {
    loops: [
      { name: "steps-penguin", from: 0, to: p.door, volume: 1 },
      { name: "steps-penguin", from: 6, to: p.door, volume: 0.8 },
    ],
    cues: [
      { name: "whoosh-long", at: 0, volume: 0.7 },
      { name: "skid", at: 4, volume: 0.6 },
      { name: "gasp", at: p.front, volume: 0.5 },
      { name: "whip", at: p.door, volume: 0.6 },
      { name: "rattle", at: p.door + 2, volume: 0.9 },
      { name: "door-creak", at: p.open - 4, volume: 0.9 },
      { name: "boom", at: p.open, volume: 0.7 },
      { name: "riser", at: Math.max(0, p.wave - 50), volume: 0.4 },
      { name: "flush", at: p.wave, volume: 1, rate: 1.6 },
      { name: "boom", at: p.wave, volume: 0.9 },
      { name: "gasp", at: p.wave + 4, volume: 0.9, rate: 0.9 },
      { name: "whoosh-long", at: p.surf, volume: 0.7 },
      { name: "skid", at: p.surf + 8, volume: 0.6 },
      { name: "boom", at: p.hit, volume: 1 },
      { name: "hit", at: p.hit, volume: 0.9 },
      { name: "vine-boom", at: p.hit + 1, volume: 0.6 },
      { name: "squelch", at: p.hit + 12, volume: 0.9 },
      { name: "whip", at: p.yell, volume: 0.6 },
      { name: "drip", at: p.yell + 14, volume: 0.7 },
    ],
  };
};

// ───────────────────────────── no more twos ─────────────────────────────

const verdictPlan = (shot: TimedShot) => {
  const a = lineOf(shot, "2v-01");
  const b = lineOf(shot, "2v-02");
  const t = lineOf(shot, "2v-03");
  const c = lineOf(shot, "2v-04");
  const s = lineOf(shot, "2v-05");
  return {
    t,
    s,
    rule: a.from,
    wrong: cue(a, "если", 0.35),
    together: cue(a, "молчи", 0.7),
    open: b.from - 2,
    soggy: cue(b, "страницы", 0.6),
    whisper: t.from - 2,
    zero: cue(t, "ни", 0.5),
    none: c.from - 2,
    nobody: cue(c, "ни", 0.4),
    silent: cue(c, "класс", 0.6),
    thanks: s.from - 2,
  };
};

const Verdict: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = verdictPlan(shot);

  if (frame < p.open) {
    return (
      <AbsoluteFill>
        <Camera zoom={1.15} fx={960} fy={640}>
          <Bg name="corridor" blur={4} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.5} />
        <Crowd
          y={980}
          n={5}
          run={0}
          look={[Math.sin(frame * 0.12), 0]}
          scale={1.15}
        />
        <Flood level={0.08} />
        <UI.Vignette strength={0.8} />
        <Sequence from={p.rule}>
          <UI.RuleStamp n={4} />
        </Sequence>
        <Sequence from={p.wrong} durationInFrames={span(p.wrong, p.together)}>
          <UI.Tip bad text="ВСЁ ПОШЛО ПО ПИЗДЕ" />
        </Sequence>
        <Sequence from={p.together}>
          <UI.Tip text="МОЛЧИ СО ВСЕМИ" />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.whisper) {
    return (
      <AbsoluteFill>
        <Camera zoom={1.3} fx={960} fy={640}>
          <Bg name="corridor" blur={8} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.65} />
        <AbsoluteFill
          style={{
            transformOrigin: "540px 800px",
            scale:
              0.85 +
              snap(frame, p.open, 7) * 0.25 +
              tween(frame, p.open, p.whisper, 0, 0.08, Easing.linear),
          }}
        >
          <WetPage
            x={540}
            y={800}
            wash={tween(frame, p.soggy, p.whisper, 0, 1)}
          />
        </AbsoluteFill>
        <UI.Vignette strength={0.7} />
      </AbsoluteFill>
    );
  }

  if (frame < p.none) {
    return (
      <AbsoluteFill>
        <Camera zoom={1.3} fx={960} fy={640}>
          <Bg name="corridor" blur={6} />
        </Camera>
        <UI.Tint color="#ffd66b" opacity={0.2} />
        <Teacher
          x={540}
          y={860}
          scale={1.7 + tween(frame, p.whisper, p.none, 0, 0.2, Easing.linear)}
          mouth={mouthOf(p.t, frame) * 0.6}
        />
        <UI.Vignette strength={0.6} />
        <Sequence from={p.zero}>
          <UI.BigWord
            text="ДВОЕК: 0"
            y={330}
            size={140}
            color="#2fd66b"
            shake={2}
          />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.thanks) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={tween(frame, p.none, p.thanks, 1.04, 1.18, Easing.linear)}
          fx={950}
          fy={540}
        >
          <Bg name="classroom" />
          <Sequence from={p.silent}>
            <UI.Eyes spots={EYES} lookAt={[960, 300]} />
          </Sequence>
        </Camera>
        <UI.Tint color="#ffd66b" opacity={0.12} />
        <UI.Vignette strength={0.55} />
        <Sequence from={p.nobody} durationInFrames={span(p.nobody, p.silent)}>
          <UI.Tip text="НИ У КОГО" />
        </Sequence>
        <Sequence from={p.silent + 4}>
          <UI.BigWord text="ТССС" y={430} size={190} shake={1} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      <Camera
        zoom={1.75 + punch(frame, p.s.from, 0.2)}
        fx={DESK_STEPAN_X}
        fy={STEPAN_FACE_Y + 40}
        tilt={3}
      >
        <Bg name="classroom" blur={5} />
        <Actor
          who="stepan"
          x={DESK_STEPAN_X}
          floorY={BUST_FLOOR}
          pxPerCm={BUST}
          talk={p.s}
        />
        <FX.Desk />
      </Camera>
      <UI.Tint color="#07122e" opacity={0.42} />
      <UI.Vignette strength={0.8} />
    </AbsoluteFill>
  );
};

const verdictSound: ShotDef["sound"] = (shot) => {
  const p = verdictPlan(shot);
  return {
    loops: [{ name: "heartbeat", from: 0, to: p.open, volume: 0.5 }],
    cues: [
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "stamp", at: p.rule + 3, volume: 0.9 },
      { name: "boom", at: p.rule + 3, volume: 0.6 },
      { name: "buzzer", at: p.wrong, volume: 0.25 },
      { name: "pop", at: p.together, volume: 0.6 },
      { name: "whoosh", at: p.open - 1, volume: 0.7 },
      { name: "slide", at: p.open, volume: 0.8 },
      { name: "drip", at: p.soggy, volume: 0.8 },
      { name: "drip", at: p.soggy + 14, volume: 0.7 },
      { name: "whip", at: p.whisper, volume: 0.6 },
      { name: "harp", at: p.zero - 4, volume: 0.6 },
      { name: "ding", at: p.zero + 2, volume: 0.6 },
      { name: "whoosh", at: p.none - 1, volume: 0.7 },
      { name: "choir", at: p.none + 2, volume: 0.5 },
      { name: "pop", at: p.nobody, volume: 0.6 },
      { name: "exhale", at: p.silent + 2, volume: 0.6 },
      { name: "whip", at: p.thanks, volume: 0.6 },
    ],
  };
};

// ───────────────────────────── now run ─────────────────────────────

const endPlan = (shot: TimedShot) => {
  const d = lineOf(shot, "2e-01");
  const n = lineOf(shot, "2e-02");
  const s = lineOf(shot, "2e-03");
  const r = lineOf(shot, "2e-04");
  const e = lineOf(shot, "2e-05");
  return {
    d,
    s,
    r,
    e,
    test: cue(d, "контрольную", 0.5),
    now: cue(d, "сейчас", 0.85),
    turn: n.from - 2,
    you: cue(n, "тебе", 0.9),
    tip: s.from - 2,
    rule: r.from - 2,
    go: cue(r, "беги", 0.8),
  };
};

const End: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const p = endPlan(shot);

  if (frame < p.turn) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.4 + tween(frame, 0, p.turn, 0, 0.15, Easing.linear)}
          fx={960}
          fy={640}
        >
          <Bg name="corridor" blur={5} />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.45} />
        <Boss
          x={540}
          y={880}
          scale={1.6 + punch(frame, p.now, 0.2)}
          mouth={mouthOf(p.d, frame) * 0.7}
          wet
        />
        <Flood level={0.08} />
        <UI.Vignette strength={0.8} />
        <Sequence from={p.test}>
          <UI.BigWord
            text="КОНТРОЛЬНАЯ"
            y={330}
            size={90}
            color={RED}
            rotate={-4}
            shake={3}
          />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.you) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={tween(frame, p.turn, p.you, 1.04, 1.25, Easing.linear)}
          fx={940}
          fy={540}
        >
          <Bg name="classroom" />
          <Sequence from={p.turn + 3}>
            <UI.Eyes spots={EYES} lookAt={[960, 1500]} />
          </Sequence>
        </Camera>
        <UI.Tint color="#000" opacity={0.3} />
        <UI.Vignette strength={0.7} color="80,0,0" />
      </AbsoluteFill>
    );
  }

  if (frame < p.tip) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.6 + punch(frame, p.you, 0.3, 18)}
          fx={DESK_EGOR_X}
          fy={EGOR_FACE_Y + 40}
          shake={shakeAt(frame, p.you, 14, 14)}
        >
          <Bg name="classroom" blur={5} />
          <Actor
            who="egor"
            x={DESK_EGOR_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
            dx={Math.sin(frame * 2.3) * 2.5}
          />
          <UI.Sweat x={DESK_EGOR_X} y={EGOR_FACE_Y} />
          <FX.Desk />
        </Camera>
        <UI.Tint color="#d11f1f" opacity={0.08 + 0.14 * pulseOf(frame)} />
        <UI.Vignette strength={0.85} color="80,0,0" />
        <Sequence from={p.you}>
          <UI.Viewfinder x={540} y={740} width={640} height={700} />
        </Sequence>
        <Sequence from={p.you} durationInFrames={7}>
          <UI.Flash color={RED} peak={0.55} />
        </Sequence>
      </AbsoluteFill>
    );
  }

  if (frame < p.rule) {
    return (
      <AbsoluteFill>
        <Camera
          zoom={1.75 + punch(frame, p.s.from, 0.25)}
          fx={DESK_STEPAN_X}
          fy={STEPAN_FACE_Y + 40}
          tilt={3}
        >
          <Bg name="classroom" blur={5} />
          <Actor
            who="stepan"
            x={DESK_STEPAN_X}
            floorY={BUST_FLOOR}
            pxPerCm={BUST}
            talk={p.s}
          />
          <FX.Desk />
        </Camera>
        <UI.Tint color="#07122e" opacity={0.35} />
        <UI.Vignette strength={0.8} />
      </AbsoluteFill>
    );
  }

  const x = Math.min(1450, 420 + (frame - p.rule) * 9);
  return (
    <AbsoluteFill>
      <Camera
        zoom={1.15 + punch(frame, p.go, 0.2)}
        fx={x - 60}
        fy={650}
        shake={[0, Math.sin(frame * 1.3) * 7]}
      >
        <Bg name="corridor" />
        <Actor
          who="egor"
          view="side"
          x={x}
          floorY={CORRIDOR_FLOOR_Y}
          pxPerCm={CORRIDOR_PX_PER_CM}
          rotate={12}
          dy={-Math.abs(Math.sin(frame * 0.9)) * 22}
          talk={p.e}
        />
      </Camera>
      <UI.SpeedStreaks />
      <Sequence from={p.go + 6}>
        <Crowd y={1060} from={-80} to={430} n={3} run={1} look={[1, 0]} />
      </Sequence>
      <UI.Vignette strength={0.55} />
      <Sequence from={p.r.from}>
        <UI.RuleStamp n={5} />
      </Sequence>
      <Sequence from={p.go}>
        <UI.Tip text="ВОТ ТЕПЕРЬ — БЕГИ" />
      </Sequence>
    </AbsoluteFill>
  );
};

const endSound: ShotDef["sound"] = (shot) => {
  const p = endPlan(shot);
  return {
    loops: [
      { name: "heartbeat", from: p.turn, to: p.rule, volume: 0.8 },
      {
        name: "steps-penguin",
        from: p.rule,
        to: shot.durationInFrames,
        volume: 1,
      },
      {
        name: "steps-penguin",
        from: p.go + 6,
        to: shot.durationInFrames,
        volume: 0.8,
      },
    ],
    cues: [
      { name: "whip", at: 0, volume: 0.6 },
      { name: "bell", at: p.test, volume: 0.45 },
      { name: "hit", at: p.now, volume: 0.7 },
      { name: "gasp", at: p.now + 6, volume: 0.8 },
      { name: "whoosh", at: p.turn - 1, volume: 0.7 },
      { name: "creak", at: p.turn + 4, volume: 0.9 },
      { name: "shutter", at: p.you, volume: 0.7 },
      { name: "sting", at: p.you, volume: 0.6 },
      { name: "gulp", at: p.you + 8, volume: 0.9 },
      { name: "whip", at: p.tip, volume: 0.6 },
      { name: "whoosh-long", at: p.rule, volume: 0.7 },
      { name: "stamp", at: p.r.from + 3, volume: 0.9 },
      { name: "boom", at: p.r.from + 3, volume: 0.6 },
      { name: "skid", at: p.go - 2, volume: 0.7 },
      { name: "whistle", at: p.go + 4, volume: 0.4 },
      { name: "boom", at: endOf(p.e) + 4, volume: 0.8 },
    ],
  };
};

// ───────────────────────────── question ─────────────────────────────

const Cta: ShotDef["Direct"] = ({ shot }) => {
  const frame = useCurrentFrame();
  const subscribe = endOf(lineOf(shot, "2c-01")) + 6;
  const leave = tween(frame, subscribe - 6, subscribe + 4, 0, 1);
  return (
    <UI.EndCard
      question={["А ТЫ БЫ СДАЛ", "СТЕПАНА?"]}
      subscribeAt={subscribe}
      note="ПОДПИШИСЬ · КОНЕЦ"
    >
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
        <Actor who="stepan" x={470} floorY={1010} pxPerCm={4.6} talk={null} />
      </div>
    </UI.EndCard>
  );
};

const ctaSound: ShotDef["sound"] = (shot) => {
  const subscribe = endOf(lineOf(shot, "2c-01")) + 6;
  return {
    loops: [],
    cues: [
      { name: "whoosh-long", at: 0, volume: 0.6 },
      { name: "boom", at: 2, volume: 0.6 },
      { name: "pop", at: 10, volume: 0.6 },
      { name: "typing", at: 16, volume: 0.6 },
      { name: "whoosh", at: subscribe - 2, volume: 0.7 },
      { name: "stamp", at: subscribe + 2, volume: 0.9 },
      { name: "ding", at: subscribe + 8, volume: 0.6 },
    ],
  };
};

export const SHOTS2: Record<string, ShotDef> = {
  hook: { Direct: Hook, sound: hookSound },
  ask: { Direct: Ask, sound: askSound },
  snitch: { Direct: Snitch, sound: snitchSound },
  flash: { Direct: Flashback, sound: flashSound },
  rush: { Direct: Rush, sound: rushSound },
  verdict: { Direct: Verdict, sound: verdictSound },
  end: { Direct: End, sound: endSound },
  cta: { Direct: Cta, sound: ctaSound },
};

/** The countdown runs from the timer card until Stepan says where the register is. */
export const countdownSpan2 = (shots: TimedShot[]): [number, number] => {
  const hook = shots.find((shot) => shot.id === "hook");
  const snitch = shots.find((shot) => shot.id === "snitch");
  if (!hook || !snitch) {
    return [0, 1];
  }
  return [
    hook.start + hookPlan(hook).timer,
    snitch.start + snitchPlan(snitch).toilet,
  ];
};
