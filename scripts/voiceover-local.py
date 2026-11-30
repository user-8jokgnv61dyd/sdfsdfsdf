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
import tempfile
import warnings
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "voiceover"
MODEL_URL = "https://models.silero.ai/models/tts/ru/v5_ru.pt"
MODEL_PATH = Path.home() / ".cache" / "silero" / "v5_ru.pt"
SR = 48000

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
TARGET_RMS_DB = -20.0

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


def run(*args, **kwargs):
    return subprocess.run(list(args), capture_output=True, check=True, **kwargs)


def script_lines():
    code = "import { allLines } from './src/episode/script.ts'; console.log(JSON.stringify(allLines()))"
    return json.loads(run("node", "--input-type=module", "-e", code, cwd=ROOT).stdout)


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


def tighten(audio, rate, keep=0.14, edge=0.04):
    """Cuts the silence at both ends and shortens every pause to `keep` seconds."""
    level, size = frame_db(audio, rate)
    loud = level > level.max() - 42
    first, last = np.flatnonzero(loud)[[0, -1]]
    pad = int(edge * rate)
    pieces = []
    start = max(0, first * size - pad)
    quiet_from = None
    for i in range(first, last + 1):
        if not loud[i] and quiet_from is None:
            quiet_from = i
        if loud[i] and quiet_from is not None:
            if (i - quiet_from) * size > (keep + 0.04) * rate:
                half = int(keep * rate / 2)
                pieces.append(audio[start : quiet_from * size + half])
                start = i * size - half
            quiet_from = None
    pieces.append(audio[start : min(len(audio), (last + 1) * size + pad)])
    return np.concatenate(pieces)


def write_wav(path, audio, rate):
    import wave

    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes((np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes())


def decode(path, rate):
    raw = run("ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(rate), "-f", "s16le", "-").stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768


def norm(word):
    return re.sub(r"[^\w]", "", word.lower().replace("ё", "е"))


def align(whisper, path, text, duration_ms):
    """One caption per word of the script, timed by recognising the finished clip."""
    segments, _ = whisper.transcribe(decode(path, 16000), language="ru", word_timestamps=True)
    heard = [word for segment in segments for word in segment.words]
    tokens = spoken(text).split()
    real = [i for i, token in enumerate(tokens) if norm(token)]
    matcher = difflib.SequenceMatcher(
        None, [norm(tokens[i]) for i in real], [norm(word.word) for word in heard], autojunk=False
    )
    times = [None] * len(tokens)
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            word = heard[block.b + k]
            times[real[block.a + k]] = (word.start * 1000, word.end * 1000)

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
        right = max(left, times[real[j]][0] if j < len(real) else duration_ms)
        sizes = [len(norm(tokens[real[k]])) for k in range(i, j)]
        cursor = left
        for k in range(i, j):
            end = cursor + (right - left) * sizes[k - i] / sum(sizes)
            times[real[k]] = (cursor, end)
            cursor = end
        i = j

    captions = []
    previous = 0
    for i, token in enumerate(tokens):
        if times[i] is None:  # a dash: it rides on the end of the previous word
            start, end = previous, min(previous + 1, duration_ms)
        else:
            start = min(max(round(times[i][0]), previous), duration_ms)
            end = min(max(round(times[i][1]), start), duration_ms)
            previous = end
        captions.append({"text": token if i == 0 else f" {token}", "startMs": start, "endMs": end})

    # The clip starts and ends on speech and has no long pauses, whatever the recogniser thinks.
    words = [caption for caption, time in zip(captions, times) if time is not None]
    words[0]["startMs"] = min(words[0]["startMs"], 60)
    words[-1]["endMs"] = max(words[-1]["endMs"], duration_ms - 60)
    for word, following in zip(words, words[1:]):
        if following["startMs"] - word["endMs"] > 200:
            word["endMs"] = following["startMs"] - 140
    for caption in captions:
        caption["timestampMs"] = (caption["startMs"] + caption["endMs"]) // 2
        caption["confidence"] = None
    similarity = matcher.ratio()
    return captions, similarity, " ".join(word.word.strip() for word in heard)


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

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for line in lines:
            if only and line["id"] not in only:
                if line["id"] in previous:
                    entries.append(previous[line["id"]])
                continue

            cast = CAST[line["speaker"]]
            ssml = f'<speak><prosody rate="{cast["rate"]}">{stressed(spoken(line["text"]))}</prosody></speak>'
            audio = model.apply_tts(ssml_text=ssml, speaker=cast["voice"], sample_rate=SR).numpy().astype(np.float32)
            write_wav(tmp / "raw.wav", tighten(audio, SR), SR)

            # The model lets the end of a sentence drop away; dynaudnorm brings every word up to level.
            filters = ["highpass=f=70", "dynaudnorm=f=150:g=5:m=8:p=0.9", "acompressor=threshold=-20dB:ratio=3:attack=5:release=80"]
            if cast["pitch"] != 1 or cast["tempo"] != 1:
                filters.insert(0, f'rubberband=pitch={cast["pitch"]}:tempo={cast["tempo"]}:formant={cast["formant"]}')
            run("ffmpeg", "-y", "-v", "error", "-i", str(tmp / "raw.wav"), "-af", ",".join(filters), "-ar", "44100", str(tmp / "fx.wav"))

            shaped = decode(tmp / "fx.wav", 44100)
            level, _ = frame_db(shaped, 44100)
            speech_db = 10 * np.log10(np.mean(10 ** (level[level > level.max() - 30] / 10)))
            cue = re.search(r"\[([^\]]+)\]", line["text"])
            gain = TARGET_RMS_DB + CUE_GAIN_DB.get(cue.group(1) if cue else "", 0) - speech_db
            run(
                "ffmpeg", "-y", "-v", "error", "-i", str(tmp / "fx.wav"),
                "-af", f"volume={gain:.2f}dB,alimiter=limit=0.84:attack=3:release=40:level=disabled",
                "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "128k", str(tmp / "line.mp3"),
            )  # fmt: skip

            data = (tmp / "line.mp3").read_bytes()
            # The content hash in the name makes Studio pick up new audio instead of a cached file.
            name = f'{line["id"]}-{hashlib.sha256(data).hexdigest()[:8]}.mp3'
            (OUT / name).write_bytes(data)
            seconds = len(decode(OUT / name, 44100)) / 44100
            captions, similarity, heard = align(whisper, OUT / name, line["text"], round(seconds * 1000))
            entries.append(
                {
                    "id": line["id"],
                    "text": line["text"],
                    "hash": "local:" + hashlib.sha256(json.dumps([line["text"], cast]).encode()).hexdigest(),
                    "file": f"voiceover/{name}",
                    "durationInSeconds": seconds,
                    "captions": captions,
                }
            )
            print(f'{line["id"]:6s} {seconds:5.2f}s heard {similarity:.2f} | {heard}', flush=True)

    manifest_path.write_text(json.dumps({"lines": entries}, ensure_ascii=False, indent=2) + "\n", "utf8")
    keep = {Path(entry["file"]).name for entry in entries} | {"manifest.json"}
    for file in OUT.iterdir():
        if file.name not in keep:
            file.unlink()
    if unknown:
        print("No stress given, the model guessed:", ", ".join(sorted(unknown)))


main()
