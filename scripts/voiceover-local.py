#!/usr/bin/env python3
"""Voices the script with a local Russian voice model instead of ElevenLabs.

ElevenLabs' stock voices are English and speak Russian with an accent; its Russian
voices need a paid plan. This script uses Silero TTS (native Russian voices, runs on
a CPU) and writes the same files as `pnpm voiceover`: one MP3 per line in
public/voiceover plus manifest.json with the timing of every word.

    pip install torch numpy faster-whisper      # once; ffmpeg must be on PATH
    python scripts/voiceover-local.py           # every line
    python scripts/voiceover-local.py --only c-03,p-01

The model is CC BY-NC-SA 4.0: free for non-commercial use.
`pnpm voiceover` would replace these files with ElevenLabs audio again.
"""

import difflib
import hashlib
import json
import re
import subprocess
import sys
import warnings
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "voiceover"
MODEL_URL = "https://models.silero.ai/models/tts/ru/v5_ru.pt"
MODEL_PATH = Path.home() / ".cache" / "silero" / "v5_ru.pt"
MODEL_RATE = 48000
RATE = 44100

# Who speaks with which Silero voice. `pitch` and `tempo` are applied afterwards;
# Egor's formants are shifted with the pitch on purpose: a boy faking a bass.
CAST = {
    "narrator": {"voice": "aidar", "rate": "fast", "pitch": 1.0, "tempo": 1.0, "formant": "preserved"},
    "egor": {"voice": "aidar", "rate": "medium", "pitch": 0.76, "tempo": 0.95, "formant": "shifted"},
    "stepan": {"voice": "eugene", "rate": "medium", "pitch": 1.22, "tempo": 1.05, "formant": "preserved"},
    "director": {"voice": "eugene", "rate": "medium", "pitch": 0.9, "tempo": 1.05, "formant": "preserved"},
}
# Delivery cues the model cannot act out are approximated with level.
CUE_GAIN_DB = {"whispers": -5.0, "shouting": 2.5}
TARGET_RMS_DB = -18.0
# Silence left between sentences and at commas, in seconds.
PAUSE = 0.14

# Stress of every word with more than one syllable ("+" goes before the stressed
# vowel). Words missing here get the model's own guess and are listed at the end.
STRESS = """
д+елать +если теб+я прихват+ило пр+ямо ур+оке шк+ольный туал+ет страшн+ее люб+ого уж+астика
одн+а мин+ута тр+етий ур+ок +алгебра стол+овская котл+ета пр+осится обр+атно живот+е ег+о
сл+ышит степ+ан муд+ак м+едленно повор+ачивается ид+и ссыкл+о прикр+ою пр+авило п+ервое бег+и
привлек+ает з+авуча ускор+яет проц+есс пингв+ин б+ыстро м+елко сж+ато туал+ета с+орок м+етров
п+ервая каб+инка дв+ери втор+ое сад+ись ч+ерез мин+уту шк+олу втор+ая подозр+ительно м+окрый
+это тороп+ился тр+етья наср+ал с+удя з+апаху пр+ошлой ч+етверти тр+етье д+умай уч+итель
втор+ом этаж+е уч+ительский бум+ага м+ыло зам+ок никт+о м+имо п+ахнет ром+ашкой сад+ишься
чет+ыре сек+унды сч+астья пот+ом шаг+и р+учка з+анято молч+и тишин+а в+ыдаст отвеч+ай б+асом
ух+одят выдых+аешь см+отришь напр+аво бум+аги пизд+ец вполз+ает кл+ассный журн+ал бер+и
прид+урок равн+о одн+и тво+и дв+ойки уч+ительница +ищет см+отрит призн+ался пиш+и
коммент+ариях заср+анец
""".split()
STRESS = {word.replace("+", ""): word for word in STRESS}
VOWELS = "аеёиоуыэюя"


def script_lines():
    code = "import { allLines } from './src/episode/script.ts'; console.log(JSON.stringify(allLines()))"
    done = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, check=True)
    return json.loads(done.stdout)


def spoken(text):
    return re.sub(r"\s+", " ", re.sub(r"\[[^\]]*\]", " ", text)).strip()


unknown = set()


def stressed(text):
    def mark(match):
        word = match.group(0)
        lower = word.lower()
        if lower in STRESS:
            marked = STRESS[lower]
            if word[0].isupper():
                i = 1 if marked[0] == "+" else 0
                marked = marked[:i] + marked[i].upper() + marked[i + 1 :]
            return marked
        if sum(ch in VOWELS for ch in lower) > 1 and "ё" not in lower:
            unknown.add(lower)
        return word

    return re.sub(r"[А-Яа-яЁё]+", mark, text)


def load_model():
    import torch

    warnings.filterwarnings("ignore")
    if not MODEL_PATH.exists():
        MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        torch.hub.download_url_to_file(MODEL_URL, str(MODEL_PATH))
    return torch.package.PackageImporter(str(MODEL_PATH)).load_pickle("tts_models", "model")


def frame_db(audio, rate, ms=10):
    size = rate * ms // 1000
    count = len(audio) // size
    frames = audio[: count * size].reshape(count, size)
    return 20 * np.log10(np.sqrt((frames**2).mean(axis=1)) + 1e-9), size


def tighten(audio, rate, edge=0.02):
    """Cuts the silence at both ends and shortens every pause inside to PAUSE."""
    level, size = frame_db(audio, rate)
    loud = level > level.max() - 42
    first, last = np.flatnonzero(loud)[[0, -1]]
    pad = int(edge * rate)
    half = int(PAUSE * rate / 2)
    pieces = []
    start = max(0, first * size - pad)
    quiet_from = None
    for i in range(first, last + 1):
        if not loud[i] and quiet_from is None:
            quiet_from = i
        if loud[i] and quiet_from is not None:
            if (i - quiet_from) * size > 2 * half + 0.04 * rate:
                pieces.append(audio[start : quiet_from * size + half])
                start = i * size - half
            quiet_from = None
    pieces.append(audio[start : min(len(audio), (last + 1) * size + pad)])
    return np.concatenate(pieces)


def pcm(audio):
    return (np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes()


def ffmpeg(audio, rate, filters, *output):
    """Runs mono float audio through ffmpeg and returns what it wrote to stdout."""
    done = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-", "-af", filters, *output, "-"],
        input=pcm(audio),
        capture_output=True,
        check=True,
    )
    return done.stdout


def samples(raw):
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768


def norm(word):
    return re.sub(r"[^\w]", "", word.lower().replace("ё", "е"))


def align(whisper, audio, tokens):
    """Start and end, in seconds, of every token of one sentence; None for a dash."""
    length = len(audio) / RATE
    for_asr = samples(ffmpeg(audio, RATE, "anull", "-ar", "16000", "-f", "s16le"))
    segments, _ = whisper.transcribe(for_asr, language="ru", word_timestamps=True)
    heard = [word for segment in segments for word in segment.words]
    real = [i for i, token in enumerate(tokens) if norm(token)]
    matcher = difflib.SequenceMatcher(
        None, [norm(tokens[i]) for i in real], [norm(word.word) for word in heard], autojunk=False
    )
    times = [None] * len(tokens)
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            word = heard[block.b + k]
            times[real[block.a + k]] = (min(word.start, length), min(word.end, length))

    # Words the recogniser missed share the gap between their neighbours by length.
    i = 0
    while i < len(real):
        if times[real[i]] is not None:
            i += 1
            continue
        j = i
        while j < len(real) and times[real[j]] is None:
            j += 1
        left = times[real[i - 1]][1] if i > 0 else 0
        right = max(left, times[real[j]][0] if j < len(real) else length)
        sizes = [len(norm(tokens[real[k]])) for k in range(i, j)]
        cursor = left
        for k in range(i, j):
            end = cursor + (right - left) * sizes[k - i] / sum(sizes)
            times[real[k]] = (cursor, end)
            cursor = end
        i = j

    # The sentence was cut to its speech, so it starts and ends on a word.
    times[real[0]] = (0, times[real[0]][1])
    times[real[-1]] = (times[real[-1]][0], length)
    return times, matcher.ratio()


def voice_line(model, whisper, line):
    """One script line as audio and captions, voiced a sentence at a time."""
    cast = CAST[line["speaker"]]
    cue = re.search(r"\[([^\]]+)\]", line["text"])
    target = TARGET_RMS_DB + CUE_GAIN_DB.get(cue.group(1) if cue else "", 0)
    filters = "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=80"
    if cast["pitch"] != 1 or cast["tempo"] != 1:
        filters = f'rubberband=pitch={cast["pitch"]}:tempo={cast["tempo"]}:formant={cast["formant"]},{filters}'

    pieces = []
    captions = []
    scores = []
    cursor = 0.0
    # A sentence on its own keeps its full level; inside a longer text the model lets it trail off.
    for sentence in re.findall(r"[^.?!…]+[.?!…]*", spoken(line["text"])):
        tokens = sentence.split()
        ssml = f'<speak><prosody rate="{cast["rate"]}">{stressed(sentence.strip())}</prosody></speak>'
        raw = model.apply_tts(ssml_text=ssml, speaker=cast["voice"], sample_rate=MODEL_RATE).numpy()
        shaped = samples(ffmpeg(tighten(raw.astype(np.float32), MODEL_RATE), MODEL_RATE, filters, "-ar", str(RATE), "-f", "s16le"))
        shaped = tighten(shaped, RATE)
        level, _ = frame_db(shaped, RATE)
        speech_db = 10 * np.log10(np.mean(10 ** (level[level > level.max() - 30] / 10)))
        shaped = shaped * 10 ** ((target - speech_db) / 20)

        times, score = align(whisper, shaped, tokens)
        scores.append(score)
        previous = cursor
        for token, time in zip(tokens, times):
            start, end = (previous, previous + 0.001) if time is None else (cursor + time[0], cursor + time[1])
            previous = end
            captions.append(
                {
                    "text": token if not captions else f" {token}",
                    "startMs": round(start * 1000),
                    "endMs": round(end * 1000),
                    "timestampMs": round((start + end) * 500),
                    "confidence": None,
                }
            )
        pieces += [shaped, np.zeros(int(PAUSE * RATE), dtype=np.float32)]
        cursor += len(shaped) / RATE + PAUSE

    audio = np.concatenate(pieces[:-1])
    mp3 = ffmpeg(
        audio, RATE, "alimiter=limit=0.84:attack=3:release=40:level=disabled",
        "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3",
    )  # fmt: skip
    return mp3, len(audio) / RATE, captions, min(scores)


def main():
    only = None
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1].split(",")

    lines = script_lines()
    manifest_path = OUT / "manifest.json"
    previous = {}
    if manifest_path.exists():
        previous = {entry["id"]: entry for entry in json.loads(manifest_path.read_text("utf8"))["lines"]}

    from faster_whisper import WhisperModel

    model = load_model()
    whisper = WhisperModel("small", device="cpu", compute_type="int8")
    OUT.mkdir(parents=True, exist_ok=True)
    entries = []

    for line in lines:
        if only and line["id"] not in only:
            if line["id"] in previous:
                entries.append(previous[line["id"]])
            continue

        mp3, seconds, captions, score = voice_line(model, whisper, line)
        # The content hash in the name makes Studio pick up new audio instead of a cached file.
        name = f'{line["id"]}-{hashlib.sha256(mp3).hexdigest()[:8]}.mp3'
        (OUT / name).write_bytes(mp3)
        settings = json.dumps([line["text"], CAST[line["speaker"]]])
        entries.append(
            {
                "id": line["id"],
                "text": line["text"],
                "hash": "local:" + hashlib.sha256(settings.encode()).hexdigest(),
                "file": f"voiceover/{name}",
                "durationInSeconds": seconds,
                "captions": captions,
            }
        )
        print(f'{line["id"]:6s} {seconds:5.2f}s recognised {score:.2f}', flush=True)

    manifest_path.write_text(json.dumps({"lines": entries}, ensure_ascii=False, indent=2) + "\n", "utf8")
    keep = {Path(entry["file"]).name for entry in entries} | {"manifest.json"}
    for file in OUT.iterdir():
        if file.name not in keep:
            file.unlink()
    if unknown:
        print("No stress given, the model guessed:", ", ".join(sorted(unknown)))


main()
