// The episode: cast (who speaks with which ElevenLabs voice) and the script, line by line.
// Edit this file, then run `pnpm voiceover`; only changed lines are regenerated.
// Imported by both the Remotion bundle and the Node script, so keep it free of runtime imports.
//
// Text in [square brackets] is a delivery cue for the eleven_v3 model ([whispers], [shouting]…).
// It is not spoken and is left out of the on-screen captions.

export const MODEL_ID = "eleven_v3";

export type SpeakerId = "narrator" | "egor" | "stepan" | "director" | "teacher";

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

// Native Russian voices from the ElevenLabs Voice Library, chosen by ear.
// Library voices work through the API only on a paid ElevenLabs plan.
export const cast: Record<SpeakerId, CastMember> = {
  narrator: {
    name: "Рассказчик",
    voiceName: "Stanislav (deep, empathetic and warm)",
    voiceId: "ogi2DyUAKJb7CEdqqvlU",
  },
  egor: {
    name: "Егор",
    voiceName: "Dmitry (energetic and confident)",
    voiceId: "hU3rD0Yk7DoiYULTX1pD",
  },
  stepan: {
    name: "Степан",
    voiceName: "Evelon (intimidating and energetic)",
    voiceId: "mOTbMAOniC3yoEvgo4bi",
  },
  teacher: {
    name: "Учительница",
    voiceName: "Mila Svetlova (Russian fairy)",
    voiceId: "RxivyypsDodFBfmDDOZF",
  },
  director: {
    name: "Директор",
    voiceName: "Nicholas (gentle Santa Claus)",
    voiceId: "CP1kYQLB8eBoe8TavZvQ",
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
  id: string;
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

// Episode 2, "Как пережить допрос". Line ids start with "2" so they never clash with episode 1.
export const episode2: EpisodeShot[] = [
  {
    id: "hook",
    title: "Крючок",
    lines: [
      {
        id: "2h-01",
        speaker: "narrator",
        text: "Что делать, если ты подтёрся классным журналом — а учительница смотрит прямо на тебя?",
        hot: { yellow: ["журналом"], red: ["подтёрся", "прямо", "на", "тебя"] },
      },
      {
        id: "2h-02",
        speaker: "narrator",
        text: "У тебя тридцать секунд.",
        hot: { yellow: ["тридцать", "секунд"] },
        pauseAfter: 0.4,
      },
    ],
  },
  {
    id: "ask",
    title: "Кто взял журнал",
    lines: [
      {
        id: "2a-01",
        speaker: "teacher",
        text: "[shouting] Кто, блядь, взял журнал?!",
      },
      {
        id: "2a-02",
        speaker: "narrator",
        text: "Правило первое. Не красней. Краснеют виноватые.",
        hot: { yellow: ["первое"], red: ["не", "красней", "виноватые"] },
      },
      {
        id: "2a-03",
        speaker: "narrator",
        text: "Смотри в окно. Думай о вечном. И, сука, не перди.",
        hot: { yellow: ["окно", "вечном"], red: ["сука", "перди"] },
        pauseAfter: 0.6,
      },
      {
        id: "2a-04",
        speaker: "narrator",
        text: "Поздно.",
        hot: { red: ["поздно"] },
        pauseAfter: 0.5,
      },
    ],
  },
  {
    id: "snitch",
    title: "Степан поднимает руку",
    lines: [
      {
        id: "2s-01",
        speaker: "narrator",
        text: "Правило второе. Не говори первым.",
        hot: { yellow: ["второе"], red: ["не", "говори"] },
      },
      {
        id: "2s-02",
        speaker: "narrator",
        text: "Степан, мудак, медленно поднимает руку.",
        hot: { yellow: ["руку"], red: ["мудак"] },
      },
      {
        id: "2s-03",
        speaker: "stepan",
        text: "А я знаю, где журнал.",
      },
      {
        id: "2s-04",
        speaker: "egor",
        text: "[whispers] Молчи, сука.",
      },
      {
        id: "2s-05",
        speaker: "stepan",
        text: "В учительском туалете.",
        pauseAfter: 0.3,
      },
    ],
  },
  {
    id: "flash",
    title: "Десять минут назад",
    lines: [
      {
        id: "2f-01",
        speaker: "narrator",
        text: "Десять минут назад. Правило третье. Улики не смывают.",
        hot: { yellow: ["десять", "минут", "третье"], red: ["смывают"] },
      },
      {
        id: "2f-02",
        speaker: "narrator",
        text: "Ты смыл.",
        hot: { red: ["смыл"] },
        pauseAfter: 0.3,
      },
      {
        id: "2f-03",
        speaker: "narrator",
        text: "Унитаз захлебнулся. Вода пошла вверх.",
        hot: { yellow: ["захлебнулся"], red: ["вверх"] },
      },
      {
        id: "2f-04",
        speaker: "egor",
        text: "[shouting] Да ёб твою мать!",
      },
      {
        id: "2f-05",
        speaker: "narrator",
        text: "Ты хватаешь вантуз. Бьёшь. Ещё. Ещё. Фонтан говна — до потолка.",
        hot: { yellow: ["вантуз", "потолка"], red: ["фонтан", "говна"] },
      },
      {
        id: "2f-06",
        speaker: "narrator",
        text: "Говно тонет. Журнал — нет.",
        hot: { yellow: ["журнал"], red: ["говно", "нет"] },
        pauseAfter: 0.3,
      },
    ],
  },
  {
    id: "rush",
    title: "Волна",
    lines: [
      {
        id: "2r-01",
        speaker: "narrator",
        text: "Весь класс несётся по коридору. Впереди — учительница.",
        hot: { yellow: ["несётся", "учительница"] },
      },
      {
        id: "2r-02",
        speaker: "narrator",
        text: "Дверь распахивается. Волна.",
        hot: { red: ["волна"] },
      },
      {
        id: "2r-03",
        speaker: "narrator",
        text: "Директор выезжает на журнале, как на сёрфе. И со всей дури влетает в стену.",
        hot: { yellow: ["директор", "сёрфе"], red: ["дури", "стену"] },
      },
      {
        id: "2r-04",
        speaker: "director",
        text: "[shouting] Какая падла это сделала?!",
      },
    ],
  },
  {
    id: "verdict",
    title: "Двоек больше нет",
    lines: [
      {
        id: "2v-01",
        speaker: "narrator",
        text: "Правило четвёртое. Если всё пошло по пизде — молчи вместе со всеми.",
        hot: { yellow: ["четвёртое", "молчи"], red: ["пизде"] },
      },
      {
        id: "2v-02",
        speaker: "narrator",
        text: "Учительница открывает журнал. Страницы размокли.",
        hot: { yellow: ["журнал"], red: ["размокли"] },
      },
      {
        id: "2v-03",
        speaker: "teacher",
        text: "[whispers] Охуеть. Ни одной двойки.",
      },
      {
        id: "2v-04",
        speaker: "narrator",
        text: "Двоек больше нет. Ни у кого. Класс молчит, как партизаны.",
        hot: { yellow: ["двоек", "партизаны"], red: ["нет"] },
      },
      {
        id: "2v-05",
        speaker: "stepan",
        text: "[whispers] Не благодари.",
      },
    ],
  },
  {
    id: "end",
    title: "Вот теперь беги",
    tail: 0.6,
    lines: [
      {
        id: "2e-01",
        speaker: "director",
        text: "Раз оценок нет — контрольную пишут все. Сейчас же.",
      },
      {
        id: "2e-02",
        speaker: "narrator",
        text: "Весь класс медленно поворачивается к тебе.",
        hot: { yellow: ["медленно"], red: ["к", "тебе"] },
      },
      {
        id: "2e-03",
        speaker: "stepan",
        text: "Беги, мудила.",
      },
      {
        id: "2e-04",
        speaker: "narrator",
        text: "Правило пятое. Вот теперь — беги.",
        hot: { yellow: ["пятое"], red: ["беги"] },
      },
      {
        id: "2e-05",
        speaker: "egor",
        text: "[shouting] Степан, ты покойник!",
      },
    ],
  },
  {
    id: "cta",
    title: "Вопрос зрителю",
    tail: 2.6,
    lines: [
      {
        id: "2c-01",
        speaker: "narrator",
        text: "А ты бы сдал Степана? Пиши в комментариях, засранец.",
        hot: { yellow: ["степана"] },
      },
    ],
  },
];

/** Every spoken line of both episodes in order, with the voice that speaks it. */
export const allLines = () =>
  [episode, episode2].flatMap((shots, i) =>
    shots.flatMap((shot) =>
      shot.lines.map((line) => ({
        ...line,
        episode: i + 1,
        voiceId: cast[line.speaker].voiceId,
        direction: cast[line.speaker].direction ?? "",
        speed: cast[line.speaker].speed ?? 1,
      })),
    ),
  );
