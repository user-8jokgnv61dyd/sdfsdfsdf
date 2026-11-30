import React from "react";
import {
  AbsoluteFill,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// Overlays and gags. Each one animates from frame 0 of the <Sequence> it is put in.

const INK = "#16120f";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const at = (x: number, y: number): React.CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  translate: "-50% -50%",
});

const useIn = (delay = 0, damping = 12, stiffness = 170) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness } });
};

/** 1 → 0 over the last frames of the enclosing sequence. */
const useOut = (tail = 6) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return interpolate(
    frame,
    [durationInFrames - tail, durationInFrames],
    [1, 0],
    CLAMP,
  );
};

/** The cafeteria cutlet, in a round inset. */
export const CutletInset: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const frame = useCurrentFrame();
  const pop = useIn(0, 10, 190);
  const out = useOut();
  const wobble = Math.sin(frame * 0.5) * 3;
  return (
    <div style={{ ...at(x, y), scale: pop * out }}>
      <div
        style={{
          width: 360,
          height: 360,
          borderRadius: "50%",
          overflow: "hidden",
          background: "radial-gradient(circle at 50% 40%, #fff7df, #e9cf96)",
          border: `9px solid ${INK}`,
          boxShadow: "0 14px 0 rgba(0,0,0,0.35)",
        }}
      >
        <svg viewBox="0 0 360 360" width={360} height={360}>
          {[110, 180, 250].map((sx, i) => (
            <path
              key={sx}
              d={`M ${sx} 120 q 18 -22 0 -44 q -18 -22 0 -44`}
              stroke="#b9a37a"
              strokeWidth={8}
              strokeLinecap="round"
              fill="none"
              opacity={0.5 + 0.4 * Math.sin(frame * 0.2 + i)}
              transform={`translate(0 ${-((frame * 1.5 + i * 12) % 30)})`}
            />
          ))}
          <ellipse
            cx={180}
            cy={258}
            rx={150}
            ry={52}
            fill="#eef1f5"
            stroke={INK}
            strokeWidth={6}
          />
          <ellipse cx={180} cy={250} rx={112} ry={32} fill="#d3dae2" />
          <g transform={`rotate(${wobble} 180 220)`}>
            <path
              d="M 84 226 C 76 160 132 132 182 134 C 240 132 284 168 272 226 C 264 262 96 266 84 226 Z"
              fill="#7b4a22"
              stroke={INK}
              strokeWidth={6}
            />
            <ellipse cx={150} cy={160} rx={36} ry={12} fill="#a26a37" />
            {[
              [120, 220],
              [226, 232],
              [250, 190],
              [200, 250],
            ].map(([cx, cy]) => (
              <circle key={cx} cx={cx} cy={cy} r={7} fill="#5a3413" />
            ))}
            <ellipse cx={150} cy={196} rx={17} ry={19} fill="#fff" />
            <ellipse cx={210} cy={196} rx={17} ry={19} fill="#fff" />
            <circle cx={154} cy={200} r={8} fill={INK} />
            <circle cx={206} cy={200} r={8} fill={INK} />
            <path
              d="M 124 170 L 168 186 M 236 170 L 192 186"
              stroke={INK}
              strokeWidth={8}
              strokeLinecap="round"
            />
            <path
              d="M 146 232 Q 180 250 214 232 Q 180 240 146 232 Z"
              fill="#fff"
              stroke={INK}
              strokeWidth={5}
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>
      <div
        style={{
          margin: "-26px auto 0",
          width: "fit-content",
          position: "relative",
          padding: "6px 24px",
          borderRadius: 999,
          backgroundColor: INK,
          color: "#fff",
          fontSize: 34,
          fontWeight: 800,
          whiteSpace: "nowrap",
        }}
      >
        столовская котлета
      </div>
    </div>
  );
};

/** Yellow "wet floor" sign; (`x`, `y`) is where it stands. */
export const WetSign: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drop = spring({ frame, fps, config: { damping: 8, stiffness: 160 } });
  return (
    <svg
      width={200}
      height={280}
      viewBox="0 0 200 280"
      style={{
        position: "absolute",
        left: x - 100,
        top: y - 280,
        transformOrigin: "50% 100%",
        translate: `0px ${(drop - 1) * 500}px`,
        rotate: `${(1 - drop) * 20}deg`,
      }}
    >
      <ellipse cx={100} cy={270} rx={86} ry={10} fill="#000" opacity={0.25} />
      <path
        d="M 70 14 L 130 14 L 186 266 L 14 266 Z"
        fill="#ffd21f"
        stroke={INK}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <rect x={84} y={4} width={32} height={18} rx={6} fill={INK} />
      <path
        d="M 100 62 L 136 130 L 64 130 Z"
        fill="none"
        stroke={INK}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <rect x={96} y={84} width={8} height={24} rx={3} fill={INK} />
      <circle cx={100} cy={118} r={5} fill={INK} />
      <text
        x={100}
        y={184}
        textAnchor="middle"
        fontSize={34}
        fontWeight={800}
        fill={INK}
      >
        МОКРО
      </text>
      <text
        x={100}
        y={222}
        textAnchor="middle"
        fontSize={22}
        fontWeight={800}
        fill={INK}
      >
        ОЧЕНЬ
      </text>
    </svg>
  );
};

/** Green cloud rolling out of cubicle three. */
export const Stink: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const frame = useCurrentFrame();
  const grow = interpolate(frame, [0, 12], [0, 1], CLAMP);
  return (
    <AbsoluteFill style={{ filter: "blur(16px)" }}>
      {Array.from({ length: 12 }, (_, i) => {
        const t = (frame / 46 + i / 12) % 1;
        const size = (150 + t * 330) * grow;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left:
                x + (random(`stink-${i}`) - 0.5) * 760 * (0.25 + t) - size / 2,
              top: y - t * 620 - size / 2,
              width: size,
              height: size,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(172,214,60,0.95) 0%, rgba(96,150,30,0.55) 55%, rgba(96,150,30,0) 75%)",
              opacity: Math.sin(Math.PI * t) * 0.85,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const Flies: React.FC<{ x: number; y: number; n?: number }> = ({
  x,
  y,
  n = 7,
}) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x + Math.cos(frame * 0.21 + i * 2.1) * (110 + i * 46),
            top: y + Math.sin(frame * 0.33 + i * 1.3) * (80 + i * 34),
            width: 18,
            height: 14,
            borderRadius: "50%",
            backgroundColor: INK,
            boxShadow: `${frame % 2 ? -9 : 9}px -8px 0 -3px rgba(255,255,255,0.8)`,
          }}
        />
      ))}
    </>
  );
};

/** Heavenly rays around something special. Lives in set coordinates. */
export const GodRays: React.FC<{ x: number; y: number; r: number }> = ({
  x,
  y,
  r,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 12], [0, 1], CLAMP);
  const out = useOut(10);
  const mask = "radial-gradient(circle, #000 12%, transparent 68%)";
  return (
    <div
      style={{
        position: "absolute",
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: "50%",
        background: `repeating-conic-gradient(from ${frame * 0.9}deg, rgba(255,226,130,0.9) 0deg 7deg, rgba(255,226,130,0) 7deg 18deg)`,
        WebkitMaskImage: mask,
        maskImage: mask,
        mixBlendMode: "screen",
        opacity: fadeIn * out,
      }}
    />
  );
};

export const Sparkles: React.FC<{
  /** x, y, width, height of the area to fill. */
  box: [number, number, number, number];
  n?: number;
}> = ({ box, n = 10 }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const twinkle = Math.abs(Math.sin(frame * 0.16 + i * 1.7));
        const size = 26 + random(`spark-size-${i}`) * 44;
        return (
          <svg
            key={i}
            width={size}
            height={size}
            viewBox="-10 -10 20 20"
            style={{
              position: "absolute",
              left: box[0] + random(`spark-x-${i}`) * box[2],
              top: box[1] + random(`spark-y-${i}`) * box[3],
              scale: twinkle,
              rotate: `${frame * 2 + i * 30}deg`,
            }}
          >
            <path
              d="M 0 -10 L 2.4 -2.4 L 10 0 L 2.4 2.4 L 0 10 L -2.4 2.4 L -10 0 L -2.4 -2.4 Z"
              fill="#fff6c9"
              stroke="#f2c230"
              strokeWidth={1}
            />
          </svg>
        );
      })}
    </>
  );
};

export const Halo: React.FC<{ x: number; y: number; opacity: number }> = ({
  x,
  y,
  opacity,
}) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        ...at(x, y + Math.sin(frame * 0.12) * 8),
        width: 330,
        height: 74,
        borderRadius: "50%",
        border: "16px solid #ffe27a",
        boxShadow:
          "0 0 40px 12px rgba(255,214,90,0.8), inset 0 0 18px rgba(255,214,90,0.8)",
        opacity,
      }}
    />
  );
};

/** The headmaster from behind, knocking. `knock` 0–1 swings the fist. */
export const Headmaster: React.FC<{ x: number; knock: number }> = ({
  x,
  knock,
}) => (
  <svg
    width={820}
    height={1000}
    viewBox="0 0 820 1000"
    style={{
      position: "absolute",
      left: x - 410,
      top: 150,
      overflow: "visible",
      filter: "drop-shadow(0 0 40px rgba(0,0,0,0.5))",
    }}
  >
    <path
      d="M 40 1000 C 40 620 90 520 250 480 L 470 480 C 630 520 680 620 680 1000 Z"
      fill="#1b2130"
    />
    <path d="M 360 500 L 360 1000" stroke="#10141e" strokeWidth={6} />
    <path
      d="M 250 480 C 300 520 420 520 470 480 L 450 448 L 270 448 Z"
      fill="#f2f0ea"
    />
    <rect x={300} y={390} width={120} height={84} fill="#c99773" />
    <ellipse cx={218} cy={300} rx={26} ry={44} fill="#c99773" />
    <ellipse cx={502} cy={300} rx={26} ry={44} fill="#c99773" />
    <ellipse cx={360} cy={270} rx={145} ry={170} fill="#d9a886" />
    <path
      d="M 218 290 C 214 400 280 446 360 448 C 440 446 506 400 502 290 C 470 350 420 372 360 372 C 300 372 250 350 218 290 Z"
      fill="#8a8a92"
    />
    <ellipse cx={330} cy={170} rx={62} ry={30} fill="#fff" opacity={0.2} />
    <g transform={`translate(${knock * 46} ${-knock * 10})`}>
      <path
        d="M 600 620 C 660 560 700 470 720 380 L 790 400 C 770 520 720 620 660 700 Z"
        fill="#1b2130"
      />
      <circle
        cx={770}
        cy={360}
        r={52}
        fill="#d9a886"
        stroke="#93603f"
        strokeWidth={4}
      />
    </g>
  </svg>
);

/** Foreground school desk, so close-ups read as "sitting in class". */
export const Desk: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: -40,
      right: -40,
      bottom: -30,
      height: 200,
      borderRadius: "36px 36px 0 0",
      borderTop: "8px solid #5c3d1e",
      background:
        "linear-gradient(180deg, #d0a36b 0%, #b98a4f 34%, #8a5f33 35%, #74502a 100%)",
    }}
  >
    <div
      style={{
        position: "absolute",
        left: "80%",
        top: -34,
        width: 300,
        height: 70,
        rotate: "-4deg",
        backgroundColor: "#f7f5ee",
        border: "5px solid #5c3d1e",
        backgroundImage:
          "repeating-linear-gradient(180deg, transparent 0 14px, #9db4d6 14px 17px)",
      }}
    />
  </div>
);
