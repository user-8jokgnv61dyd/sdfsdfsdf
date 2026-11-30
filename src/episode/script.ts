// The episode: cast (who speaks with which ElevenLabs voice) and the script, line by line.
// Edit this file, then run `pnpm voiceover`; only changed lines are regenerated.
// Imported by both the Remotion bundle and the Node script, so keep it free of runtime imports.
//
// Text in [square brackets] is a delivery cue for the eleven_v3 model ([whispers], [shouting]…).
// It is not spoken and is left out of the on-screen captions.

export const MODEL_ID = "eleven_v3";

export type SpeakerId = "narrator" | "egor" | "stepan" | "director";

export type CastMember = {
  /** Shown on screen. */
  name: string;
  /** ElevenLabs voice, for reference. */
  voiceName: string;
  voiceId: string;
  /** Delivery cue put in front of every line of this speaker, e.g. "[tense]". */
  direction?: string;
  /** ElevenLabs speaking speed, 0.7–1.2; 1 when left out. */
  speed?: number;
};

// Native Russian voices from the ElevenLabs Voice Library, picked among the most used ones.
// Library voices work through the API only on a paid ElevenLabs plan.
export const cast: Record<SpeakerId, CastMember> = {
  narrator: {
    name: "Рассказчик",
    voiceName: "Nikolay (YouTube and social media)",
    voiceId: "3EuKHIEZbSzrHGNmdYsx",
    speed: 1.1,
  },
  egor: {
    name: "Егор",
    voiceName: "Dmitry (cheerful, young)",
    voiceId: "kwajW3Xh5svCeKU5ky2S",
  },
  stepan: {
    name: "Степан",
    voiceName: "Prince Nur (smooth, young)",
    voiceId: "oKxkBkm5a8Bmrd1Whf2c",
  },
  director: {
    name: "Директор",
    voiceName: "Alex Bell (deep, confident)",
    voiceId: "TUQNWEvVPBLzMBSVDPUA",
  },
};

export type EpisodeLine = {
  /** Stable identifier, used for the audio file name. */
  id: string;
  speaker: SpeakerId;
  text: string;
  /** Caption words to colour: each entry is the start of a word, lower case. */
  hot?: { yellow?: string[]; red?: string[] };
  /** Extra silence after this line, in seconds. */
  pauseAfter?: number;
};

export type ShotId =
  | "hook"
  | "class"
  | "rule1"
  | "booths"
  | "rule3"
  | "bliss"
  | "rule4"
  | "paper"
  | "final"
  | "cta";

export type EpisodeShot = {
  id: ShotId;
  title: string;
  /** Seconds of picture before the first line; default 0.15. */
  leadIn?: number;
  /** Seconds of picture after the last line; default 0.3. */
  tail?: number;
  lines: EpisodeLine[];
};

export const episode: EpisodeShot[] = [
  {
    id: "hook",
    title: "Крючок",
    lines: [
      {
        id: "h-01",
        speaker: "narrator",
        text: "Что делать, если тебя прихватило прямо на уроке — а школьный туалет страшнее любого ужастика?",
        hot: { yellow: ["прихватило"], red: ["страшнее", "ужастика"] },
      },
      {
        id: "h-02",
        speaker: "narrator",
        text: "У тебя есть одна минута.",
        hot: { yellow: ["одна", "минута"] },
        pauseAfter: 0.4,
      },
    ],
  },
  {
    id: "class",
    title: "Урок",
    lines: [
      {
        id: "c-01",
        speaker: "narrator",
        text: "Третий урок. Алгебра. Столовская котлета просится обратно.",
        hot: { yellow: ["котлета"], red: ["обратно"] },
      },
      {
        id: "c-02",
        speaker: "narrator",
        text: "В животе — звук. Его слышит весь класс.",
        hot: { yellow: ["звук"], red: ["весь", "класс"] },
      },
      {
        id: "c-03",
        speaker: "narrator",
        text: "Степан, мудак, медленно поворачивается.",
        hot: { yellow: ["медленно"], red: ["мудак"] },
      },
      {
        id: "c-04",
        speaker: "stepan",
        text: "[whispers] Не ссы. Иди, я прикрою.",
      },
    ],
  },
  {
    id: "rule1",
    title: "Правило 1: не беги",
    lines: [
      {
        id: "r1-01",
        speaker: "narrator",
        text: "Правило первое. Не беги.",
        hot: { yellow: ["первое"], red: ["не", "беги"] },
      },
      {
        id: "r1-02",
        speaker: "narrator",
        text: "Бег привлекает завуча. И ускоряет процесс.",
        hot: { yellow: ["завуча"], red: ["процесс"] },
      },
      {
        id: "r1-03",
        speaker: "narrator",
        text: "Иди как пингвин. Быстро. Мелко. Сжато.",
        hot: { yellow: ["пингвин"], red: ["сжато"] },
      },
      {
        id: "r1-04",
        speaker: "narrator",
        text: "До туалета — сорок метров.",
        hot: { yellow: ["сорок", "метров"] },
      },
    ],
  },
  {
    id: "booths",
    title: "Три кабинки",
    lines: [
      {
        id: "b-01",
        speaker: "narrator",
        text: "Первая кабинка. Двери нет.",
        hot: { red: ["нет"] },
      },
      {
        id: "b-02",
        speaker: "narrator",
        text: "Правило второе. Нет двери — не садись. Через минуту ты мем на всю школу.",
        hot: { yellow: ["второе", "мем"], red: ["садись"] },
      },
      {
        id: "b-03",
        speaker: "narrator",
        text: "Вторая кабинка. Пол подозрительно мокрый.",
        hot: { yellow: ["мокрый"] },
      },
      {
        id: "b-04",
        speaker: "stepan",
        text: "Это я. Торопился.",
      },
      {
        id: "b-05",
        speaker: "narrator",
        text: "Третья. Кто-то насрал и не смыл. Судя по запаху — ещё в прошлой четверти.",
        hot: { red: ["насрал", "смыл"], yellow: ["прошлой", "четверти"] },
      },
    ],
  },
  {
    id: "rule3",
    title: "Правило 3: думай как учитель",
    lines: [
      {
        id: "r3-01",
        speaker: "narrator",
        text: "Правило третье. Думай как учитель.",
        hot: { yellow: ["третье", "учитель"] },
      },
      {
        id: "r3-02",
        speaker: "narrator",
        text: "На втором этаже есть дверь. Учительский туалет.",
        hot: { yellow: ["учительский", "туалет"] },
      },
      {
        id: "r3-03",
        speaker: "narrator",
        text: "Бумага. Мыло. Щеколда. Никто не срёт мимо. Пахнет ромашкой.",
        hot: { yellow: ["ромашкой"], red: ["срёт"] },
      },
    ],
  },
  {
    id: "bliss",
    title: "Четыре секунды счастья",
    lines: [
      {
        id: "t-01",
        speaker: "narrator",
        text: "Ты садишься. Четыре секунды счастья.",
        hot: { yellow: ["счастья"] },
        pauseAfter: 0.5,
      },
      {
        id: "t-02",
        speaker: "narrator",
        text: "А потом — шаги. Ручка двери дёргается.",
        hot: { red: ["шаги", "дёргается"] },
      },
      {
        id: "t-03",
        speaker: "director",
        text: "[shouting] Занято?!",
      },
    ],
  },
  {
    id: "rule4",
    title: "Правило 4: отвечай басом",
    lines: [
      {
        id: "r4-01",
        speaker: "narrator",
        text: "Правило четвёртое. Не молчи. Тишина тебя выдаст. Отвечай басом.",
        hot: { yellow: ["четвёртое", "басом"], red: ["молчи"] },
      },
      {
        id: "r4-02",
        speaker: "egor",
        text: "[deep voice] Занято, блядь.",
        pauseAfter: 0.3,
      },
      {
        id: "r4-03",
        speaker: "narrator",
        text: "Шаги уходят. Ты выдыхаешь.",
        hot: { yellow: ["выдыхаешь"] },
      },
    ],
  },
  {
    id: "paper",
    title: "Бумаги нет",
    lines: [
      {
        id: "p-01",
        speaker: "narrator",
        text: "А потом смотришь направо. Бумаги нет. Пиздец.",
        hot: { red: ["бумаги", "нет", "пиздец"] },
        pauseAfter: 0.3,
      },
      {
        id: "p-02",
        speaker: "narrator",
        text: "Под дверь медленно вползает классный журнал.",
        hot: { yellow: ["классный", "журнал"] },
      },
      {
        id: "p-03",
        speaker: "stepan",
        text: "Бери, придурок. Там всё равно одни твои двойки.",
      },
    ],
  },
  {
    id: "final",
    title: "Четвёртый урок",
    tail: 0.8,
    lines: [
      {
        id: "f-01",
        speaker: "narrator",
        text: "Четвёртый урок. Учительница ищет журнал. И смотрит прямо на тебя.",
        hot: { yellow: ["журнал"], red: ["прямо", "на", "тебя"] },
      },
    ],
  },
  {
    id: "cta",
    title: "Вопрос зрителю",
    tail: 2.6,
    lines: [
      {
        id: "e-01",
        speaker: "narrator",
        text: "А ты бы признался? Пиши в комментариях, засранец.",
        hot: { yellow: ["признался"] },
      },
    ],
  },
];

/** Every spoken line in order, with the voice that speaks it. */
export const allLines = () =>
  episode.flatMap((shot) =>
    shot.lines.map((line) => ({
      ...line,
      voiceId: cast[line.speaker].voiceId,
      direction: cast[line.speaker].direction ?? "",
      speed: cast[line.speaker].speed ?? 1,
    })),
  );
