import React from "react";
import { EpisodeSetup, EpisodeView, startOf } from "../episode/Episode";
import { EpisodeProps } from "../episode/timeline";
import { countdownSpan2, SHOTS2 } from "./shots";

const SECOND: EpisodeSetup = {
  badge: "СЕРИЯ 2",
  defs: SHOTS2,
  countdown: {
    span: countdownSpan2,
    seconds: 30,
    label: "ПОЗДНО",
    made: false,
  },
  hud: (shots, frame) => {
    if (
      frame < startOf(shots, "ask", 0) ||
      frame >= startOf(shots, "cta", Infinity)
    ) {
      return null;
    }
    // The flashback happens during the break before the lesson.
    return frame >= startOf(shots, "flash", Infinity) &&
      frame < startOf(shots, "rush", Infinity)
      ? { clock: "11:26", lesson: "ПЕРЕМЕНА" }
      : { clock: "11:36", lesson: "4-Й УРОК" };
  },
  ownText: ["cta"],
};

export const Episode2: React.FC<EpisodeProps> = ({ shots }) => (
  <EpisodeView shots={shots} setup={SECOND} />
);
