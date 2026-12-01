import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { RED, YELLOW } from "./Captions";

// Screen-space graphics of the vertical episode: HUD, rule stamps, infographic
// cards. Each one animates from frame 0 of the <Sequence> it is put in.

const INK = "#0b0a0d";
const NAVY = "#0c1022";
const GREEN = "#2fd66b";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const useIn = (delay = 0, damping = 12, stiffness = 190) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness } });
};

const centered = (x: number, y: number): React.CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  translate: "-50% -50%",
});

const two = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

/** Tick or cross, drawn so it does not depend on the font having the glyph. */
const Mark: React.FC<{ ok: boolean; size: number; color?: string }> = ({
  ok,
  size,
  color = "#fff",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0 }}
  >
    <path
      d={ok ? "M4.5 12.5 L10 18 L19.5 6.5" : "M6 6 L18 18 M18 6 L6 18"}
      fill="none"
      stroke={color}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Tint: React.FC<{ color: string; opacity: number }> = ({
  color,
  opacity,
}) =>
  opacity > 0 ? (
    <AbsoluteFill style={{ backgroundColor: color, opacity }} />
  ) : null;

/** Darkens the edges; `color` turns it into a danger or bliss glow. */
export const Vignette: React.FC<{ strength?: number; color?: string }> = ({
  strength = 0.55,
  color = "0,0,0",
}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 42%, rgba(${color},0) 38%, rgba(${color},${strength}) 100%)`,
    }}
  />
);

/** Keeps the HUD and the captions readable over bright sets. */
export const Shades: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "linear-gradient(180deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 17%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.42) 74%, rgba(0,0,0,0.62) 100%)",
    }}
  />
);

/** A flash that fades out over `length` frames; used on cuts and impacts. */
export const Flash: React.FC<{
  color?: string;
  length?: number;
  peak?: number;
}> = ({ color = "#fff", length = 7, peak = 0.85 }) => {
  const frame = useCurrentFrame();
  return (
    <Tint
      color={color}
      opacity={interpolate(frame, [0, length], [peak, 0], CLAMP)}
    />
  );
};

export type Countdown = {
  seconds: number;
  done: boolean;
  /** Shown when it stops, and whether stopping is good news. */
  label: string;
  made: boolean;
};

/** Top bar: school clock, episode badge and the countdown. */
export const Hud: React.FC<{
  badge: string;
  clock: string;
  lesson: string;
  countdown: Countdown | null;
}> = ({ badge, clock, lesson, countdown }) => {
  const frame = useCurrentFrame();
  const urgent =
    countdown !== null && !countdown.done && countdown.seconds <= 15;
  const blink = urgent && Math.floor(frame / 8) % 2 === 0;
  const timerColor = countdown?.done && countdown.made ? GREEN : RED;

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 44,
          top: 150,
          display: "flex",
          alignItems: "center",
          gap: 14,
          fontWeight: 800,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "8px 20px",
            borderRadius: 12,
            backgroundColor: "rgba(8,8,12,0.78)",
            border: "3px solid rgba(255,255,255,0.22)",
            color: "#fff",
            fontSize: 32,
          }}
        >
          <span
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: RED,
              opacity: Math.floor(frame / 15) % 2 ? 0.25 : 1,
            }}
          />
          {clock}
          <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 26 }}>
            {lesson}
          </span>
        </div>
        <div
          style={{
            padding: "8px 16px",
            borderRadius: 10,
            backgroundColor: RED,
            color: "#fff",
            fontSize: 28,
          }}
        >
          {badge}
        </div>
      </div>
      {countdown ? (
        <div
          style={{
            position: "absolute",
            right: 44,
            top: 140,
            textAlign: "right",
            fontWeight: 800,
          }}
        >
          <div
            style={{
              color: "rgba(255,255,255,0.75)",
              fontSize: 22,
              letterSpacing: 2,
              marginBottom: 4,
            }}
          >
            {countdown.done ? "ТАЙМЕР" : "ОСТАЛОСЬ"}
          </div>
          <div
            style={{
              display: "inline-block",
              padding: "4px 18px",
              borderRadius: 12,
              border: `4px solid ${timerColor}`,
              backgroundColor: blink
                ? "rgba(255,59,48,0.45)"
                : "rgba(8,8,12,0.82)",
              color: countdown.done ? timerColor : "#fff",
              fontSize: 46,
              fontVariantNumeric: "tabular-nums",
              scale: urgent ? 1 + 0.06 * Math.abs(Math.sin(frame * 0.4)) : 1,
              transformOrigin: "100% 0",
            }}
          >
            {countdown.done ? countdown.label : `00:${two(countdown.seconds)}`}
          </div>
        </div>
      ) : null}
    </>
  );
};

/** "ПРАВИЛО №1": slams in, then stays as the header of the rule. */
export const RuleStamp: React.FC<{ n: number }> = ({ n }) => {
  const slam = useIn(0, 13, 240);
  return (
    <div
      style={{
        ...centered(540, 318),
        padding: "10px 34px 12px",
        borderRadius: 14,
        backgroundColor: RED,
        border: "6px solid #fff",
        boxShadow: `0 10px 0 ${INK}`,
        color: "#fff",
        fontSize: 68,
        fontWeight: 900,
        whiteSpace: "nowrap",
        rotate: "-4deg",
        scale: 3.2 - 2.2 * slam,
        opacity: Math.min(1, slam * 2),
      }}
    >
      ПРАВИЛО №{n}
    </div>
  );
};

/** The rule in three words, under the stamp. */
export const Tip: React.FC<{ text: string; bad?: boolean; y?: number }> = ({
  text,
  bad = false,
  y = 432,
}) => {
  const pop = useIn(0, 11, 220);
  return (
    <div
      style={{
        ...centered(540, y),
        padding: "8px 28px 10px",
        borderRadius: 12,
        backgroundColor: bad ? "#fff" : GREEN,
        border: `5px solid ${bad ? RED : INK}`,
        boxShadow: `0 8px 0 ${INK}`,
        color: bad ? RED : INK,
        fontSize: 50,
        fontWeight: 900,
        whiteSpace: "nowrap",
        rotate: "2deg",
        scale: pop,
      }}
    >
      <Mark ok={!bad} size={46} color={bad ? RED : INK} /> {text}
    </div>
  );
};

/** Small label for a new place. */
export const PlaceTag: React.FC<{ title: string; note: string }> = ({
  title,
  note,
}) => {
  const slide = useIn(0, 16, 160);
  return (
    <div
      style={{
        position: "absolute",
        left: 44,
        top: 262,
        translate: `${(slide - 1) * 700}px 0`,
        fontWeight: 900,
      }}
    >
      <div
        style={{
          display: "inline-block",
          padding: "6px 22px 8px",
          backgroundColor: INK,
          color: "#fff",
          fontSize: 52,
        }}
      >
        {title}
      </div>
      <br />
      <div
        style={{
          display: "inline-block",
          padding: "4px 16px 6px",
          backgroundColor: YELLOW,
          color: INK,
          fontSize: 32,
          fontWeight: 800,
        }}
      >
        {note}
      </div>
    </div>
  );
};

export const NameTag: React.FC<{
  text: string;
  note: string;
  x: number;
  y: number;
}> = ({ text, note, x, y }) => {
  const pop = useIn(0, 12, 200);
  return (
    <div
      style={{
        ...centered(x, y),
        textAlign: "center",
        fontWeight: 900,
        rotate: "-3deg",
        scale: pop,
      }}
    >
      <div
        style={{
          display: "inline-block",
          padding: "4px 24px 8px",
          backgroundColor: YELLOW,
          border: `5px solid ${INK}`,
          color: INK,
          fontSize: 64,
        }}
      >
        {text}
      </div>
      <br />
      <div
        style={{
          display: "inline-block",
          padding: "2px 16px 6px",
          backgroundColor: INK,
          color: "#fff",
          fontSize: 34,
          fontWeight: 800,
        }}
      >
        {note}
      </div>
    </div>
  );
};

/** Big shouted word that keeps shaking. */
export const BigWord: React.FC<{
  text: string;
  x?: number;
  y: number;
  size?: number;
  color?: string;
  rotate?: number;
  shake?: number;
}> = ({
  text,
  x = 540,
  y,
  size = 190,
  color = "#fff",
  rotate = -5,
  shake = 6,
}) => {
  const frame = useCurrentFrame();
  const pop = useIn(0, 9, 260);
  return (
    <div
      style={{
        ...centered(
          x + Math.sin(frame * 2.9) * shake,
          y + Math.cos(frame * 3.7) * shake,
        ),
        fontSize: size,
        fontWeight: 900,
        color,
        whiteSpace: "nowrap",
        WebkitTextStroke: `${Math.round(size / 6)}px ${INK}`,
        paintOrder: "stroke fill",
        rotate: `${rotate}deg`,
        scale: 0.3 + 0.7 * pop,
        filter: "drop-shadow(0 12px 0 rgba(0,0,0,0.5))",
      }}
    >
      {text}
    </div>
  );
};

/** Camera-viewfinder brackets that close in on a rectangle of the screen. */
export const Viewfinder: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  rec?: boolean;
}> = ({ x, y, width, height, rec = true }) => {
  const frame = useCurrentFrame();
  const lock = interpolate(frame, [0, 9], [1.6, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
  const w = width * lock;
  const h = height * lock;
  const arm = 70;
  const corner = (sx: number, sy: number): React.CSSProperties => ({
    position: "absolute",
    left: sx < 0 ? 0 : undefined,
    right: sx > 0 ? 0 : undefined,
    top: sy < 0 ? 0 : undefined,
    bottom: sy > 0 ? 0 : undefined,
    width: arm,
    height: arm,
    borderColor: RED,
    borderStyle: "solid",
    borderWidth: `${sy < 0 ? 8 : 0}px ${sx > 0 ? 8 : 0}px ${sy > 0 ? 8 : 0}px ${sx < 0 ? 8 : 0}px`,
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        opacity: interpolate(frame, [0, 4], [0, 1], CLAMP),
      }}
    >
      <div style={corner(-1, -1)} />
      <div style={corner(1, -1)} />
      <div style={corner(-1, 1)} />
      <div style={corner(1, 1)} />
      {rec ? (
        <div
          style={{
            position: "absolute",
            left: 18,
            top: -52,
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: RED,
            fontSize: 34,
            fontWeight: 800,
          }}
        >
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: RED,
              opacity: Math.floor(frame / 10) % 2 ? 0.2 : 1,
            }}
          />
          REC
        </div>
      ) : null}
    </div>
  );
};

/** The opening "1:00" card. */
export const TimerCard: React.FC<{ time?: string; unit?: string }> = ({
  time = "1:00",
  unit = "МИНУТА",
}) => {
  const frame = useCurrentFrame();
  const ring = interpolate(frame, [0, 14], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });
  const pop = useIn(2, 10, 220);
  const r = 250;
  const length = 2 * Math.PI * r;
  const beat = 1 + 0.03 * Math.max(0, Math.sin((frame / 30) * Math.PI * 2));
  return (
    <AbsoluteFill style={{ backgroundColor: "#07070b" }}>
      <Vignette strength={0.7} color="120,0,0" />
      <svg
        width={640}
        height={640}
        viewBox="-320 -320 640 640"
        style={{ ...centered(540, 720), scale: beat }}
      >
        {Array.from({ length: 60 }, (_, i) => (
          <line
            key={i}
            x1={0}
            y1={-r - 26}
            x2={0}
            y2={-r - (i % 5 === 0 ? 52 : 38)}
            stroke={i / 60 <= ring ? RED : "#3a1414"}
            strokeWidth={i % 5 === 0 ? 7 : 4}
            transform={`rotate(${i * 6})`}
          />
        ))}
        <circle
          r={r}
          fill="rgba(255,59,48,0.08)"
          stroke="#3a1414"
          strokeWidth={14}
        />
        <circle
          r={r}
          fill="none"
          stroke={RED}
          strokeWidth={14}
          strokeLinecap="round"
          strokeDasharray={`${length * ring} ${length}`}
          transform="rotate(-90)"
        />
      </svg>
      <div
        style={{
          ...centered(540, 700),
          color: RED,
          fontSize: 210,
          fontWeight: 900,
          fontVariantNumeric: "tabular-nums",
          scale: pop * beat,
        }}
      >
        {time}
      </div>
      <div
        style={{
          ...centered(540, 840),
          color: "#fff",
          fontSize: 48,
          fontWeight: 800,
          letterSpacing: 10,
          opacity: pop,
        }}
      >
        {unit}
      </div>
    </AbsoluteFill>
  );
};

export type CheckItem = {
  text: string;
  /** Frame at which the item pops in. */
  at: number;
  /** Frame at which its tick turns into a cross. */
  failAt?: number;
};

/** A checklist whose items pop in on their words. */
export const Checklist: React.FC<{ items: CheckItem[]; y: number }> = ({
  items,
  y,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 18,
      }}
    >
      {items.map((item) => {
        const pop = spring({
          frame: frame - item.at,
          fps,
          config: { damping: 11, stiffness: 220 },
        });
        const failed = item.failAt !== undefined && frame >= item.failAt;
        const jolt = failed
          ? Math.sin((frame - (item.failAt ?? 0)) * 2.6) *
            Math.max(0, 10 - (frame - (item.failAt ?? 0)))
          : 0;
        return (
          <div
            key={item.text}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18,
              padding: "8px 30px 10px 14px",
              borderRadius: 999,
              backgroundColor: "#fff",
              border: `5px solid ${INK}`,
              boxShadow: `0 8px 0 ${INK}`,
              color: INK,
              fontSize: 54,
              fontWeight: 900,
              scale: pop,
              translate: `${jolt}px 0`,
            }}
          >
            <span
              style={{
                width: 62,
                height: 62,
                borderRadius: 31,
                backgroundColor: failed ? RED : GREEN,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Mark ok={!failed} size={44} />
            </span>
            <span
              style={{ textDecoration: failed ? "line-through" : undefined }}
            >
              {item.text}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const Panel: React.FC<{
  top: number;
  height: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ top, height, children, style }) => (
  <div
    style={{
      position: "absolute",
      left: 70,
      width: 940,
      top,
      height,
      borderRadius: 28,
      overflow: "hidden",
      border: "4px solid rgba(255,255,255,0.14)",
      ...style,
    }}
  >
    {children}
  </div>
);

const Grid: React.FC = () => (
  <AbsoluteFill
    style={{
      backgroundColor: NAVY,
      backgroundImage:
        "linear-gradient(rgba(255,255,255,0.045) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.045) 2px, transparent 2px)",
      backgroundSize: "90px 90px",
    }}
  />
);

// The floor plan: classroom → corridor → WC.
const ROUTE: [number, number][] = [
  [250, 1030],
  [250, 640],
  [800, 640],
  [800, 520],
];
const ROUTE_LENGTH = ROUTE.slice(1).reduce(
  (sum, [x, y], i) => sum + Math.hypot(x - ROUTE[i][0], y - ROUTE[i][1]),
  0,
);
const alongRoute = (t: number): [number, number] => {
  let left = Math.min(1, Math.max(0, t)) * ROUTE_LENGTH;
  for (let i = 1; i < ROUTE.length; i++) {
    const [ax, ay] = ROUTE[i - 1];
    const [bx, by] = ROUTE[i];
    const d = Math.hypot(bx - ax, by - ay);
    if (left <= d) {
      return [ax + ((bx - ax) * left) / d, ay + ((by - ay) * left) / d];
    }
    left -= d;
  }
  return ROUTE[ROUTE.length - 1];
};

/**
 * Top-down plan of the school floor. `you` moves the red dot along the route,
 * `route` draws the dashed line, `alert` wakes the deputy head up.
 */
export const RouteMap: React.FC<{
  you: number;
  route: number;
  alert: number;
  pressure: number | null;
  meters: number | null;
}> = ({ you, route, alert, pressure, meters }) => {
  const frame = useCurrentFrame();
  const [x, y] = alongRoute(you);
  const rooms: [number, number, number, number, string][] = [
    [70, 720, 120, 360, ""],
    [330, 720, 300, 150, "9 «Б»"],
    [330, 900, 300, 180, ""],
    [660, 720, 350, 360, "СТОЛОВАЯ"],
    [70, 440, 380, 130, "УЧИТЕЛЬСКАЯ"],
    [480, 440, 250, 130, ""],
    [870, 440, 140, 130, ""],
  ];
  const cone = 25 + alert * 12;
  const sweep = -60 + Math.sin(frame * 0.08) * 22 * (1 - alert) + alert * 126;
  return (
    <AbsoluteFill>
      <Grid />
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        {rooms.map(([rx, ry, w, h, label]) => (
          <g key={`${rx}-${ry}`}>
            <rect x={rx} y={ry} width={w} height={h} rx={14} fill="#1a2040" />
            <rect
              x={rx}
              y={ry}
              width={w}
              height={h}
              rx={14}
              fill="none"
              stroke="#2c3566"
              strokeWidth={4}
            />
            {label ? (
              <text
                x={rx + w / 2}
                y={ry + h / 2 + 12}
                textAnchor="middle"
                fontSize={34}
                fontWeight={800}
                fill="#5c68a8"
              >
                {label}
              </text>
            ) : null}
          </g>
        ))}
        <rect x={740} y={440} width={120} height={130} rx={14} fill={GREEN} />
        <text
          x={800}
          y={524}
          textAnchor="middle"
          fontSize={52}
          fontWeight={900}
          fill={INK}
        >
          WC
        </text>
        <polyline
          points={ROUTE.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke={RED}
          strokeWidth={10}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="4 26"
          opacity={route > 0 ? 1 : 0}
          mask="url(#drawn)"
        />
        <mask id="drawn">
          <polyline
            points={ROUTE.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke="#fff"
            strokeWidth={30}
            strokeDasharray={`${ROUTE_LENGTH * route} ${ROUTE_LENGTH}`}
          />
        </mask>
        <g transform={`translate(560 640) rotate(${sweep})`}>
          <path
            d={`M0 0 L${Math.cos((-cone * Math.PI) / 180) * 330} ${Math.sin((-cone * Math.PI) / 180) * 330} A330 330 0 0 1 ${Math.cos((cone * Math.PI) / 180) * 330} ${Math.sin((cone * Math.PI) / 180) * 330} Z`}
            fill={
              alert > 0.5 ? "rgba(255,59,48,0.38)" : "rgba(180,150,255,0.22)"
            }
          />
        </g>
        <circle
          cx={560}
          cy={640}
          r={24}
          fill="#b79cff"
          stroke={INK}
          strokeWidth={6}
        />
        <text
          x={560}
          y={596}
          textAnchor="middle"
          fontSize={32}
          fontWeight={900}
          fill="#b79cff"
        >
          ЗАВУЧ
        </text>
        <circle
          cx={x}
          cy={y}
          r={44 + Math.sin(frame * 0.5) * 6}
          fill="rgba(255,59,48,0.25)"
        />
        <circle cx={x} cy={y} r={24} fill={RED} stroke="#fff" strokeWidth={6} />
        <text
          x={x - 46}
          y={y + 12}
          textAnchor="end"
          fontSize={36}
          fontWeight={900}
          fill="#fff"
        >
          ТЫ
        </text>
      </svg>
      {alert > 0.5 ? (
        <div
          style={{
            ...centered(640, 560),
            color: RED,
            fontSize: 150,
            fontWeight: 900,
            WebkitTextStroke: `20px ${INK}`,
            paintOrder: "stroke fill",
            scale: 1 + 0.12 * Math.sin(frame * 0.9),
          }}
        >
          !
        </div>
      ) : null}
      {pressure !== null ? (
        <div
          style={{
            position: "absolute",
            left: 90,
            top: 1090,
            width: 900,
            scale: interpolate(frame, [0, 5], [0.6, 1], CLAMP),
          }}
        >
          <div
            style={{
              color: "#fff",
              fontSize: 34,
              fontWeight: 800,
              letterSpacing: 4,
              marginBottom: 8,
            }}
          >
            ДАВЛЕНИЕ В СИСТЕМЕ
          </div>
          <div
            style={{
              height: 44,
              borderRadius: 22,
              backgroundColor: "#1a2040",
              border: "8px solid #fff",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${pressure * 100}%`,
                height: "100%",
                background: `linear-gradient(90deg, ${GREEN}, ${YELLOW} 55%, ${RED})`,
                backgroundSize: "900px 100%",
              }}
            />
          </div>
        </div>
      ) : null}
      {meters !== null ? (
        <div
          style={{
            ...centered(540, 880),
            padding: "0 30px 6px",
            borderRadius: 18,
            backgroundColor: INK,
            border: `6px solid ${YELLOW}`,
            color: YELLOW,
            fontSize: 120,
            fontWeight: 900,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            rotate: "-3deg",
          }}
        >
          {Math.round(meters)} М
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const ToiletIcon: React.FC<{ color: string; x: number; y: number }> = ({
  color,
  x,
  y,
}) => (
  <svg
    width={200}
    height={230}
    viewBox="0 0 200 230"
    style={{ position: "absolute", left: x, top: y }}
  >
    <rect x={52} y={6} width={96} height={86} rx={12} fill={color} />
    <ellipse cx={100} cy={118} rx={84} ry={30} fill={color} />
    <path d="M30 128 Q40 196 76 204 L124 204 Q160 196 170 128 Z" fill={color} />
    <rect x={70} y={198} width={60} height={26} rx={8} fill={color} />
  </svg>
);

/** Rule 3 card: the pupils' toilet against the teachers' one. */
export const Compare: React.FC<{ verdictAt: number }> = ({ verdictAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drop = (delay: number) =>
    spring({
      frame: frame - delay,
      fps,
      config: { damping: 14, stiffness: 180 },
    });
  const verdict = spring({
    frame: frame - verdictAt,
    fps,
    config: { damping: 10, stiffness: 240 },
  });
  const badge = (ok: boolean, scale: number): React.CSSProperties => ({
    position: "absolute",
    right: 40,
    top: 76,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: ok ? GREEN : RED,
    border: "8px solid #fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    scale,
  });
  const title: React.CSSProperties = {
    position: "absolute",
    left: 270,
    top: 70,
    fontSize: 62,
    fontWeight: 900,
  };
  const note: React.CSSProperties = {
    position: "absolute",
    left: 272,
    top: 152,
    fontSize: 36,
    fontWeight: 800,
  };
  return (
    <AbsoluteFill>
      <Grid />
      <Panel
        top={520}
        height={300}
        style={{
          backgroundColor: "#1c2118",
          translate: `${(drop(2) - 1) * 1100}px 0`,
        }}
      >
        <ToiletIcon color="#6d7353" x={40} y={36} />
        {[0, 1, 2].map((i) => (
          <svg
            key={i}
            width={60}
            height={120}
            viewBox="0 0 60 120"
            style={{
              position: "absolute",
              left: 60 + i * 55,
              top: -10 + Math.sin(frame * 0.2 + i) * 8,
              opacity: 0.8,
            }}
          >
            <path
              d="M30 118 Q0 96 30 74 Q60 52 30 30 Q12 16 30 2"
              fill="none"
              stroke="#9be04a"
              strokeWidth={9}
              strokeLinecap="round"
            />
          </svg>
        ))}
        <div style={{ ...title, color: "#c7cdb0" }}>ШКОЛЬНЫЙ</div>
        <div style={{ ...note, color: "#8f9577" }}>дверей: 0 · запах: 2019</div>
        <div style={badge(false, drop(10))}>
          <Mark ok={false} size={104} />
        </div>
      </Panel>
      <Panel
        top={850}
        height={300}
        style={{
          backgroundColor: "#fff7e3",
          border: `6px solid ${verdict > 0.5 ? GREEN : "rgba(255,255,255,0.14)"}`,
          translate: `${(1 - drop(6)) * 1100}px 0`,
          scale: 1 + 0.05 * verdict,
        }}
      >
        <ToiletIcon color="#ffffff" x={40} y={36} />
        <ToiletIcon color="rgba(0,0,0,0.08)" x={46} y={40} />
        <ToiletIcon color="#ffffff" x={40} y={36} />
        <div style={{ ...title, color: INK }}>УЧИТЕЛЬСКИЙ</div>
        <div style={{ ...note, color: "#8a7a52" }}>чисто · тихо · замок</div>
        <div style={badge(true, verdict)}>
          <Mark ok size={104} />
        </div>
      </Panel>
    </AbsoluteFill>
  );
};

/** The class chat, where a photo of you gathers views. */
export const MemeCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame, fps, config: { damping: 13, stiffness: 170 } });
  const views = Math.round(
    interpolate(frame, [6, 50], [3, 1204], {
      ...CLAMP,
      easing: Easing.in(Easing.quad),
    }),
  );
  const laughs = ["АХАХАХА", "ЭТО ЕГОР??", "В МЕМЫ ЕГО", "ЛЕГЕНДА"];
  return (
    <div
      style={{
        position: "absolute",
        left: 150,
        top: 430,
        width: 780,
        borderRadius: 40,
        backgroundColor: "#15161d",
        border: "6px solid #2b2d3a",
        boxShadow: "0 30px 80px rgba(0,0,0,0.7)",
        overflow: "hidden",
        translate: `0 ${(1 - rise) * 1600}px`,
        rotate: `${(1 - rise) * 8 - 2}deg`,
        fontWeight: 800,
      }}
    >
      <div
        style={{
          padding: "18px 28px",
          backgroundColor: "#20222d",
          color: "#fff",
          fontSize: 38,
        }}
      >
        9 «Б» · чат класса
        <span style={{ float: "right", color: GREEN, fontSize: 30 }}>
          27 онлайн
        </span>
      </div>
      <div style={{ position: "relative", height: 400, overflow: "hidden" }}>
        <Img
          src={staticFile("backgrounds/booth1.jpg")}
          style={{
            position: "absolute",
            width: 1280,
            left: -250,
            top: -210,
            filter: "contrast(1.1) saturate(0.8)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 290,
            top: 150,
            width: 200,
            height: 200,
            backgroundColor: "rgba(20,20,20,0.9)",
            backgroundImage:
              "linear-gradient(45deg, #2a2a2a 25%, transparent 25%, transparent 75%, #2a2a2a 75%), linear-gradient(45deg, #2a2a2a 25%, transparent 25%, transparent 75%, #2a2a2a 75%)",
            backgroundSize: "50px 50px",
            backgroundPosition: "0 0, 25px 25px",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 20,
            top: 20,
            padding: "4px 30px 10px",
            backgroundColor: RED,
            color: "#fff",
            fontSize: 30,
          }}
        >
          ЕГОР.JPG
        </div>
      </div>
      <div
        style={{
          padding: "18px 28px 8px",
          color: "#fff",
          fontSize: 60,
          fontWeight: 900,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span style={{ color: YELLOW }}>{views.toLocaleString("ru-RU")}</span>
        <span style={{ fontSize: 34, color: "#9a9db0" }}> просмотров</span>
      </div>
      <div style={{ padding: "0 28px 26px", minHeight: 150 }}>
        {laughs.map((text, i) => {
          const pop = spring({
            frame: frame - 14 - i * 9,
            fps,
            config: { damping: 11, stiffness: 240 },
          });
          return (
            <span
              key={text}
              style={{
                display: "inline-block",
                margin: "8px 10px 0 0",
                padding: "6px 20px 8px",
                borderRadius: 24,
                backgroundColor: "#2f3350",
                color: "#fff",
                fontSize: 34,
                scale: pop,
              }}
            >
              {text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** "Squeak ↔ bass" dial for rule 4. `value` 0 is a squeak, 1 a bass. */
export const VoiceMeter: React.FC<{ value: number }> = ({ value }) => {
  const frame = useCurrentFrame();
  const pop = useIn(0, 12, 200);
  const bars = 28;
  return (
    <div
      style={{
        position: "absolute",
        left: 110,
        top: 520,
        width: 860,
        padding: "20px 30px 26px",
        borderRadius: 26,
        backgroundColor: "rgba(8,8,14,0.86)",
        border: "4px solid rgba(255,255,255,0.2)",
        scale: pop,
        fontWeight: 900,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 8,
          height: 150,
        }}
      >
        {Array.from({ length: bars }, (_, i) => {
          const speed = 1.5 - value * 1.1;
          const wave = Math.abs(Math.sin(frame * speed + i * (1.3 - value)));
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${18 + wave * (30 + value * 52)}%`,
                borderRadius: 6,
                backgroundColor: value > 0.6 ? YELLOW : "#8fd3ff",
              }}
            />
          );
        })}
      </div>
      <div
        style={{
          position: "relative",
          height: 16,
          marginTop: 22,
          borderRadius: 8,
          background: `linear-gradient(90deg, #8fd3ff, ${YELLOW})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: `${value * 100}%`,
            top: -14,
            width: 18,
            height: 44,
            marginLeft: -9,
            borderRadius: 9,
            backgroundColor: "#fff",
            border: `4px solid ${INK}`,
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 18,
          color: "#fff",
          fontSize: 38,
        }}
      >
        <span style={{ opacity: value < 0.5 ? 1 : 0.4 }}>ПИСК</span>
        <span style={{ color: YELLOW, opacity: value > 0.5 ? 1 : 0.4 }}>
          БАС
        </span>
      </div>
    </div>
  );
};

/** Screen-space ring with a label, e.g. "БУМАГА: 0" on the empty holder. */
export const Callout: React.FC<{ x: number; y: number; label: string }> = ({
  x,
  y,
  label,
}) => {
  const frame = useCurrentFrame();
  const pop = useIn(0, 9, 260);
  return (
    <>
      <div
        style={{
          ...centered(x, y),
          width: 300,
          height: 300,
          borderRadius: 150,
          border: `14px solid ${RED}`,
          scale: (1 + 0.12 * Math.sin(frame * 0.6)) * pop,
        }}
      />
      <div
        style={{
          ...centered(x, y - 240),
          padding: "4px 30px 10px",
          backgroundColor: RED,
          border: "8px solid #fff",
          color: "#fff",
          fontSize: 92,
          fontWeight: 900,
          whiteSpace: "nowrap",
          rotate: "-4deg",
          scale: pop,
        }}
      >
        {label}
      </div>
    </>
  );
};

/** World-space rings spreading from a point: a sound you can see. */
export const Rings: React.FC<{ x: number; y: number; color?: string }> = ({
  x,
  y,
  color = "#fff",
}) => {
  const frame = useCurrentFrame();
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const t = ((frame + i * 7) % 28) / 28;
        return (
          <div
            key={i}
            style={{
              ...centered(x, y),
              width: 60 + t * 520,
              height: 60 + t * 520,
              borderRadius: "50%",
              border: `${10 * (1 - t) + 2}px solid ${color}`,
              opacity: (1 - t) * 0.85,
            }}
          />
        );
      })}
    </>
  );
};

/** World-space pairs of eyes that pop up and stare at a point. */
export const Eyes: React.FC<{
  spots: [number, number][];
  lookAt: [number, number];
}> = ({ spots, lookAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      {spots.map(([x, y], i) => {
        const pop = spring({
          frame: frame - i * 2,
          fps,
          config: { damping: 9, stiffness: 260 },
        });
        const angle = Math.atan2(lookAt[1] - y, lookAt[0] - x);
        const blink = (frame + i * 13) % 50 < 3 ? 0.15 : 1;
        return (
          <div
            key={`${x}-${y}`}
            style={{
              ...centered(x, y),
              display: "flex",
              gap: 6,
              scale: pop * 1.7,
            }}
          >
            {[0, 1].map((eye) => (
              <div
                key={eye}
                style={{
                  position: "relative",
                  width: 44,
                  height: 52,
                  borderRadius: "50%",
                  backgroundColor: "#fff",
                  border: `5px solid ${INK}`,
                  scale: `1 ${blink}`,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 11 + Math.cos(angle) * 8,
                    top: 15 + Math.sin(angle) * 9,
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: INK,
                  }}
                />
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
};

/** Drops of sweat flying off a head at (`x`, `y`) of the set. */
export const Sweat: React.FC<{ x: number; y: number; spread?: number }> = ({
  x,
  y,
  spread = 150,
}) => {
  const frame = useCurrentFrame();
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const t = ((frame + random(`sweat-${i}`) * 30) % 22) / 22;
        const side = i % 2 ? 1 : -1;
        const sx = x + side * (spread * 0.55 + t * spread * 0.7 + (i % 3) * 14);
        const sy = y - 40 + (i % 4) * 34 + t * t * 120;
        return (
          <div
            key={i}
            style={{
              ...centered(sx, sy),
              width: 16,
              height: 24,
              borderRadius: "50% 50% 50% 50% / 30% 30% 70% 70%",
              backgroundColor: "#9fe3ff",
              border: `3px solid ${INK}`,
              opacity: 1 - t,
              rotate: `${side * 25}deg`,
            }}
          />
        );
      })}
    </>
  );
};

/** Horizontal streaks for a subject moving fast to the right. */
export const SpeedStreaks: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      {Array.from({ length: 14 }, (_, i) => {
        const t = (frame * 0.16 + random(`streak-${i}`)) % 1;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 1080 - t * 1700,
              top: 480 + i * 62 + random(`streak-y-${i}`) * 30,
              width: 260 + random(`streak-w-${i}`) * 300,
              height: 8,
              borderRadius: 4,
              backgroundColor: "#fff",
              opacity: 0.55 * Math.sin(t * Math.PI),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** The class register, drawn for the screen rather than for a set. */
export const Journal: React.FC<{ x: number; y: number; rotate: number }> = ({
  x,
  y,
  rotate,
}) => (
  <div
    style={{
      ...centered(x, y),
      width: 520,
      height: 680,
      boxSizing: "border-box",
      rotate: `${rotate}deg`,
      borderRadius: "10px 30px 30px 10px",
      background: "linear-gradient(100deg, #1c2f52 0 9%, #2c4a7c 9% 100%)",
      border: `10px solid ${INK}`,
      boxShadow: "24px 30px 0 rgba(0,0,0,0.45)",
    }}
  >
    <div
      style={{
        position: "absolute",
        left: 96,
        right: 50,
        top: 150,
        padding: "22px 10px 28px",
        backgroundColor: "#f7f5ee",
        border: `7px solid ${INK}`,
        color: INK,
        textAlign: "center",
        fontWeight: 900,
        fontSize: 64,
        lineHeight: 1.05,
      }}
    >
      КЛАССНЫЙ
      <br />
      ЖУРНАЛ
      <div style={{ marginTop: 14, fontSize: 44, color: "#2c4a7c" }}>9 «Б»</div>
    </div>
  </div>
);

/** Final question to the viewer, then the channel card. */
export const EndCard: React.FC<{
  question: [string, string];
  subscribeAt: number;
  /** The line under the channel name. */
  note?: string;
  children?: React.ReactNode;
}> = ({
  question,
  subscribeAt,
  note = "ПОДПИШИСЬ · СЕРИЯ 2 СКОРО",
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = useIn(2, 12, 220);
  const b = useIn(8, 10, 240);
  const sub = spring({
    frame: frame - subscribeAt,
    fps,
    config: { damping: 11, stiffness: 200 },
  });
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #0c1022 0%, #1a1f4d 100%)",
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage:
            "repeating-linear-gradient(105deg, rgba(255,255,255,0.05) 0 3px, transparent 3px 46px)",
          backgroundPosition: `${frame * 5}px ${frame * 14}px`,
        }}
      />
      {children}
      <div
        style={{
          position: "absolute",
          left: 70,
          top: 250,
          fontSize: 124,
          fontWeight: 900,
          lineHeight: 1.04,
          color: "#fff",
        }}
      >
        <div style={{ scale: a, transformOrigin: "0 50%" }}>{question[0]}</div>
        <div style={{ color: YELLOW, scale: b, transformOrigin: "0 50%" }}>
          {question[1]}
        </div>
        <div
          style={{
            marginTop: 26,
            fontSize: 44,
            fontWeight: 800,
            color: "rgba(255,255,255,0.75)",
            opacity: interpolate(frame, [16, 22], [0, 1], CLAMP),
          }}
        >
          пиши в комментариях, засранец
          <span
            style={{
              display: "inline-block",
              width: 6,
              height: 44,
              marginLeft: 10,
              verticalAlign: "middle",
              backgroundColor: "#fff",
              opacity: Math.floor(frame / 9) % 2 ? 0 : 1,
            }}
          />
        </div>
      </div>
      <div
        style={{
          ...centered(540, 1040),
          textAlign: "center",
          fontWeight: 900,
          scale: sub,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "6px 40px 14px",
            backgroundColor: RED,
            border: "8px solid #fff",
            boxShadow: `0 14px 0 ${INK}`,
            color: "#fff",
            fontSize: 112,
            whiteSpace: "nowrap",
            rotate: "-3deg",
          }}
        >
          ЕГОР ДЕЛАЕТ
        </div>
        <br />
        <div
          style={{
            display: "inline-block",
            marginTop: 34,
            padding: "10px 46px 14px",
            borderRadius: 999,
            backgroundColor: YELLOW,
            boxShadow: `0 10px 0 ${INK}`,
            color: INK,
            fontSize: 50,
            whiteSpace: "nowrap",
            scale: 1 + 0.05 * Math.sin(frame * 0.35),
          }}
        >
          {note}
        </div>
      </div>
    </AbsoluteFill>
  );
};
