import React from "react";
import { AbsoluteFill, random, useCurrentFrame } from "remotion";

// Drawings made for episode 2: the teacher, the headmaster from the front, the
// flood and the crowd. Screen-space unless a comment says otherwise.

const INK = "#0b0a0d";
const MUD = "#7c6434";
const FOAM = "#b89b58";

const centered = (x: number, y: number): React.CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  translate: "-50% -50%",
  overflow: "visible",
});

type Bust = {
  x: number;
  y: number;
  scale?: number;
  /** 0 closed … 1 wide open. */
  mouth?: number;
  rotate?: number;
};

export const Teacher: React.FC<Bust> = ({
  x,
  y,
  scale = 1,
  mouth = 0,
  rotate = 0,
}) => (
  <svg
    width={400}
    height={520}
    viewBox="0 0 400 520"
    style={{ ...centered(x, y), scale, rotate: `${rotate}deg` }}
  >
    <circle
      cx={200}
      cy={58}
      r={52}
      fill="#5a3a25"
      stroke={INK}
      strokeWidth={8}
    />
    <ellipse
      cx={200}
      cy={212}
      rx={128}
      ry={148}
      fill="#5a3a25"
      stroke={INK}
      strokeWidth={8}
    />
    <path
      d="M10 520 C20 400 90 372 150 362 L250 362 C310 372 380 400 390 520 Z"
      fill="#6b4a8a"
      stroke={INK}
      strokeWidth={8}
    />
    <rect x={170} y={318} width={60} height={64} fill="#f0c9a8" />
    <path
      d="M150 364 L200 432 L250 364 Z"
      fill="#fff"
      stroke={INK}
      strokeWidth={6}
    />
    <ellipse
      cx={200}
      cy={228}
      rx={104}
      ry={122}
      fill="#f0c9a8"
      stroke={INK}
      strokeWidth={8}
    />
    <path
      d="M96 210 C104 110 296 110 304 210 C250 158 150 158 96 210 Z"
      fill="#5a3a25"
      stroke={INK}
      strokeWidth={6}
    />
    <path
      d="M116 186 L180 206"
      stroke={INK}
      strokeWidth={12}
      strokeLinecap="round"
    />
    <path
      d="M284 186 L220 206"
      stroke={INK}
      strokeWidth={12}
      strokeLinecap="round"
    />
    <path d="M188 232 L212 232" stroke={INK} strokeWidth={8} />
    {[112, 212].map((gx) => (
      <g key={gx}>
        <rect
          x={gx}
          y={206}
          width={76}
          height={56}
          rx={16}
          fill="rgba(255,255,255,0.82)"
          stroke={INK}
          strokeWidth={8}
        />
        <circle cx={gx + 38} cy={236} r={9} fill={INK} />
      </g>
    ))}
    <path
      d="M196 262 L190 284 L206 284"
      fill="none"
      stroke="#b98a68"
      strokeWidth={6}
    />
    <ellipse
      cx={200}
      cy={308}
      rx={28 + mouth * 8}
      ry={5 + mouth * 24}
      fill="#5b1220"
      stroke="#c0263b"
      strokeWidth={8}
    />
  </svg>
);

/** The headmaster from the front. `wet` adds drops running off him. */
export const Boss: React.FC<Bust & { wet?: boolean }> = ({
  x,
  y,
  scale = 1,
  mouth = 0,
  rotate = 0,
  wet = false,
}) => {
  const frame = useCurrentFrame();
  return (
    <svg
      width={440}
      height={560}
      viewBox="0 0 440 560"
      style={{ ...centered(x, y), scale, rotate: `${rotate}deg` }}
    >
      <path
        d="M0 560 C10 430 90 392 160 382 L280 382 C350 392 430 430 440 560 Z"
        fill="#1b2130"
        stroke={INK}
        strokeWidth={8}
      />
      <rect x={188} y={330} width={64} height={70} fill="#e2b08c" />
      <path
        d="M170 384 L220 474 L270 384 Z"
        fill="#fff"
        stroke={INK}
        strokeWidth={6}
      />
      <path
        d="M206 402 L234 402 L246 520 L220 550 L194 520 Z"
        fill="#c0263b"
        stroke={INK}
        strokeWidth={6}
      />
      {[104, 336].map((ex) => (
        <ellipse
          key={ex}
          cx={ex}
          cy={226}
          rx={24}
          ry={52}
          fill="#8b8f9c"
          stroke={INK}
          strokeWidth={6}
        />
      ))}
      <ellipse
        cx={220}
        cy={215}
        rx={112}
        ry={128}
        fill="#e2b08c"
        stroke={INK}
        strokeWidth={8}
      />
      <path
        d="M136 176 L204 204"
        stroke={INK}
        strokeWidth={18}
        strokeLinecap="round"
      />
      <path
        d="M304 176 L236 204"
        stroke={INK}
        strokeWidth={18}
        strokeLinecap="round"
      />
      {[170, 270].map((ex) => (
        <g key={ex}>
          <circle
            cx={ex}
            cy={228}
            r={22}
            fill="#fff"
            stroke={INK}
            strokeWidth={6}
          />
          <circle cx={ex} cy={230} r={9} fill={INK} />
        </g>
      ))}
      <ellipse
        cx={220}
        cy={326}
        rx={30 + mouth * 10}
        ry={5 + mouth * 26}
        fill="#5b1220"
        stroke={INK}
        strokeWidth={6}
      />
      <path
        d="M146 296 C178 262 206 270 220 288 C234 270 262 262 294 296 C262 306 240 304 220 300 C200 304 178 306 146 296 Z"
        fill="#4a4d58"
        stroke={INK}
        strokeWidth={6}
      />
      {wet
        ? Array.from({ length: 7 }, (_, i) => {
            const t = (frame / 26 + random(`boss-drop-${i}`)) % 1;
            return (
              <ellipse
                key={i}
                cx={110 + i * 37}
                cy={90 + t * 330}
                rx={8}
                ry={15}
                fill="#9fd4ff"
                stroke={INK}
                strokeWidth={4}
                opacity={1 - t}
              />
            );
          })
        : null}
    </svg>
  );
};

/** Dirty water filling the screen up to `level` (0…1) of its height. */
export const Flood: React.FC<{ level: number; foam?: boolean }> = ({
  level,
  foam = false,
}) => {
  const frame = useCurrentFrame();
  if (level <= 0) {
    return null;
  }
  const top = 1920 * (1 - level);
  const surface = (phase: number, amp: number) => (x: number) =>
    top + Math.sin(x * 0.012 + frame * 0.22 + phase) * amp;
  const wave = (y: (x: number) => number) => {
    let d = `M0 1920 L0 ${y(0)}`;
    for (let x = 60; x <= 1080; x += 60) {
      d += ` L${x} ${y(x)}`;
    }
    return `${d} L1080 1920 Z`;
  };
  const front = surface(0, 18);
  return (
    <svg width={1080} height={1920} style={{ position: "absolute" }}>
      <path
        d={wave(surface(1.7, 28))}
        fill={FOAM}
        transform="translate(0 -22)"
      />
      <path d={wave(front)} fill={MUD} opacity={0.94} />
      {foam
        ? Array.from({ length: 13 }, (_, i) => (
            <circle
              key={i}
              cx={i * 90}
              cy={front(i * 90) - 10}
              r={54 + Math.sin(frame * 0.4 + i) * 16}
              fill="#e9dfc0"
              stroke={FOAM}
              strokeWidth={8}
            />
          ))
        : null}
      {Array.from({ length: 9 }, (_, i) => {
        const t = (frame / 34 + random(`bubble-${i}`)) % 1;
        return (
          <circle
            key={i}
            cx={60 + random(`bubble-x-${i}`) * 960}
            cy={1920 - t * (1920 - top - 30)}
            r={10 + random(`bubble-r-${i}`) * 16}
            fill="none"
            stroke="#c9b577"
            strokeWidth={5}
            opacity={0.8 * (1 - t)}
          />
        );
      })}
    </svg>
  );
};

/** A column of the same water shooting up from (`x`, `base`). */
export const Geyser: React.FC<{ x: number; base: number; height: number }> = ({
  x,
  base,
  height,
}) => {
  const frame = useCurrentFrame();
  if (height <= 0) {
    return null;
  }
  const w = 170 + Math.sin(frame * 1.3) * 26;
  const top = base - height;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute" }}>
      <path
        d={`M${x - w / 2} ${base} C${x - w / 2 - 30} ${base - height * 0.5} ${x - w} ${top + 40} ${x} ${top - 60} C${x + w} ${top + 40} ${x + w / 2 + 30} ${base - height * 0.5} ${x + w / 2} ${base} Z`}
        fill={MUD}
        stroke={FOAM}
        strokeWidth={16}
      />
      {Array.from({ length: 22 }, (_, i) => {
        const t = (frame / 20 + random(`spray-${i}`)) % 1;
        const side = random(`spray-side-${i}`) - 0.5;
        return (
          <ellipse
            key={i}
            cx={x + side * 1100 * t}
            cy={top + 40 - Math.sin(t * Math.PI) * 240 + t * t * height * 0.9}
            rx={16 + random(`spray-r-${i}`) * 18}
            ry={22 + random(`spray-r-${i}`) * 22}
            fill={i % 3 ? MUD : FOAM}
            stroke={INK}
            strokeWidth={5}
          />
        );
      })}
    </svg>
  );
};

/** `push` 0…1 squashes the cup, as when it is pressed down. */
export const Plunger: React.FC<{
  x: number;
  y: number;
  rotate: number;
  push: number;
}> = ({ x, y, rotate, push }) => (
  <svg
    width={220}
    height={620}
    viewBox="0 0 220 620"
    style={{
      ...centered(x, y + push * 110),
      rotate: `${rotate}deg`,
    }}
  >
    <rect
      x={94}
      y={0}
      width={32}
      height={470}
      rx={14}
      fill="#c9a06a"
      stroke={INK}
      strokeWidth={8}
    />
    <path
      d={`M14 ${610 - push * 50} C14 ${470 + push * 40} 206 ${470 + push * 40} 206 ${610 - push * 50} Z`}
      fill="#d23b2f"
      stroke={INK}
      strokeWidth={8}
    />
  </svg>
);

/** World-space: Stepan's arm going up from (`x`, `y`). `up` is 0…1. */
export const RaisedHand: React.FC<{ x: number; y: number; up: number }> = ({
  x,
  y,
  up,
}) => (
  <svg
    width={130}
    height={520}
    viewBox="0 0 130 520"
    style={{
      position: "absolute",
      left: x - 65,
      top: y - up * 360,
      overflow: "visible",
      rotate: `${(1 - up) * 14 - 4}deg`,
    }}
  >
    <rect
      x={30}
      y={150}
      width={70}
      height={370}
      rx={30}
      fill="#22242c"
      stroke={INK}
      strokeWidth={7}
    />
    <rect x={30} y={200} width={70} height={14} fill="#f1efea" />
    {[32, 50, 68, 86].map((fx, i) => (
      <rect
        key={fx}
        x={fx}
        y={i === 0 || i === 3 ? 16 : 0}
        width={16}
        height={74}
        rx={8}
        fill="#e8b796"
        stroke={INK}
        strokeWidth={6}
      />
    ))}
    <rect
      x={8}
      y={86}
      width={22}
      height={54}
      rx={11}
      fill="#e8b796"
      stroke={INK}
      strokeWidth={6}
      transform="rotate(-24 20 110)"
    />
    <rect
      x={28}
      y={56}
      width={78}
      height={110}
      rx={30}
      fill="#e8b796"
      stroke={INK}
      strokeWidth={7}
    />
  </svg>
);

const KID_COLORS = [
  "#3b6ea5",
  "#a5433b",
  "#3f8f5a",
  "#8a5aa8",
  "#c48a2c",
  "#2f7f86",
];
const KID_HAIR = ["#2a1c14", "#6b4423", "#c9a24a", "#1b1b22"];
const KID_SKIN = ["#f0c9a8", "#e2b08c", "#c98f6b"];

/**
 * A row of classmates between `from` and `to`. `run` 0 stands still, 1 runs;
 * `look` moves their pupils (-1…1 each way).
 */
export const Crowd: React.FC<{
  y: number;
  from?: number;
  to?: number;
  n?: number;
  run?: number;
  look?: [number, number];
  scale?: number;
}> = ({ y, from = 0, to = 1080, n = 6, run = 1, look = [0, 0], scale = 1 }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const beat = frame * 0.62 * run + i * 1.7;
        const cx = from + ((i + 0.5) * (to - from)) / n;
        const size = scale * (0.9 + random(`kid-${i}`) * 0.3);
        return (
          <svg
            key={i}
            width={220}
            height={420}
            viewBox="0 0 220 420"
            style={{
              ...centered(cx, y - Math.abs(Math.sin(beat)) * 44 * run),
              scale: size,
              rotate: `${Math.sin(beat) * 7 * run}deg`,
            }}
          >
            <path
              d="M18 420 C18 250 60 208 110 208 C160 208 202 250 202 420 Z"
              fill={KID_COLORS[i % KID_COLORS.length]}
              stroke={INK}
              strokeWidth={8}
            />
            <circle
              cx={110}
              cy={118}
              r={86}
              fill={KID_SKIN[i % KID_SKIN.length]}
              stroke={INK}
              strokeWidth={8}
            />
            <path
              d="M26 112 C28 14 192 14 194 112 C150 66 70 66 26 112 Z"
              fill={KID_HAIR[i % KID_HAIR.length]}
              stroke={INK}
              strokeWidth={7}
            />
            {[78, 142].map((ex) => (
              <g key={ex}>
                <circle
                  cx={ex}
                  cy={126}
                  r={21}
                  fill="#fff"
                  stroke={INK}
                  strokeWidth={5}
                />
                <circle
                  cx={ex + look[0] * 9}
                  cy={126 + look[1] * 9}
                  r={9}
                  fill={INK}
                />
              </g>
            ))}
            <ellipse
              cx={110}
              cy={170}
              rx={run > 0 ? 20 : 16}
              ry={run > 0 ? 16 : 3}
              fill="#5b1220"
              stroke={INK}
              strokeWidth={5}
            />
          </svg>
        );
      })}
    </>
  );
};

/** Stars circling a head after a crash. */
export const Stars: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = frame * 0.28 + (i * Math.PI * 2) / 5;
        return (
          <svg
            key={i}
            width={90}
            height={90}
            viewBox="-12 -12 24 24"
            style={{
              ...centered(x + Math.cos(a) * 190, y + Math.sin(a) * 60),
              scale: 0.7 + 0.4 * Math.sin(a),
            }}
          >
            <path
              d="M0 -10 L3 -3 L10 -3 L4.5 1.5 L6.5 9 L0 4.5 L-6.5 9 L-4.5 1.5 L-10 -3 L-3 -3 Z"
              fill="#ffd60a"
              stroke={INK}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </>
  );
};

const NAMES = [0.62, 0.8, 0.55, 0.72, 0.66, 0.5];

/** The register lying open. `wash` 0…1 soaks the page and takes the grades with it. */
export const WetPage: React.FC<{ x: number; y: number; wash: number }> = ({
  x,
  y,
  wash,
}) => (
  <div
    style={{
      ...centered(x, y),
      width: 860,
      height: 620,
      display: "flex",
      rotate: "-3deg",
      filter: "drop-shadow(0 26px 0 rgba(0,0,0,0.45))",
    }}
  >
    {[0, 1].map((page) => (
      <div
        key={page}
        style={{
          position: "relative",
          flex: 1,
          overflow: "hidden",
          backgroundColor: "#f7f5ee",
          border: `8px solid ${INK}`,
          borderRadius: page ? "6px 22px 22px 6px" : "22px 6px 6px 22px",
          backgroundImage:
            "repeating-linear-gradient(180deg, transparent 0 86px, #9db4d6 86px 90px)",
        }}
      >
        {NAMES.map((width, row) => (
          <React.Fragment key={row}>
            <div
              style={{
                position: "absolute",
                left: 26,
                top: 36 + row * 90,
                width: 200 * width,
                height: 18,
                borderRadius: 9,
                backgroundColor: "#3a4a6b",
                opacity: 1 - wash * 0.75,
                filter: `blur(${wash * 6}px)`,
              }}
            />
            {[0, 1].map((col) => (
              <div
                key={col}
                style={{
                  position: "absolute",
                  left: 250 + col * 80,
                  top: 8 + row * 90 + wash * 46 * (1 + col),
                  color: "#e0281e",
                  fontSize: 70,
                  fontWeight: 900,
                  opacity: Math.max(0, 1 - wash * 1.25),
                  filter: `blur(${wash * 12}px)`,
                }}
              >
                2
              </div>
            ))}
          </React.Fragment>
        ))}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 30% 40%, rgba(120,170,230,0.55), transparent 60%), radial-gradient(circle at 75% 70%, rgba(124,100,52,0.45), transparent 55%)",
            opacity: wash,
          }}
        />
      </div>
    ))}
  </div>
);

/** Covers the screen with drops falling after the fountain. */
export const Rain: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      {Array.from({ length: 26 }, (_, i) => {
        const t = (frame / 16 + random(`rain-${i}`)) % 1;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: random(`rain-x-${i}`) * 1080,
              top: t * 2000 - 60,
              width: 14,
              height: 46,
              borderRadius: 7,
              backgroundColor: i % 2 ? MUD : FOAM,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
