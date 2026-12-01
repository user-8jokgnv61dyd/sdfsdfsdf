#!/usr/bin/env python3
"""Voices the script with a local voice model instead of ElevenLabs.

ElevenLabs' stock voices are English and speak Russian with an accent; its Russian
voices need a paid plan. This script uses XTTS-v2, which runs on a CPU, speaks
Russian natively and can copy a voice from a short recording. It writes the same
files as `pnpm voiceover`: one MP3 per line in public/voiceover plus manifest.json
with the timing of every word.

    pip install coqui-tts faster-whisper        # once; ffmpeg must be on PATH
    python scripts/voiceover-local.py           # every line
    python scripts/voiceover-local.py --only c-03,p-01

The first run downloads the model (about 2 GB). Its licence (Coqui Public Model
Licence) allows non-commercial use only. Copy only voices whose owner agreed.
`pnpm voiceover` would replace these files with ElevenLabs audio again.
"""

import difflib
import hashlib
import json
import os
import re
import subprocess
import sys
import warnings
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "voiceover"
MODEL = "tts_models/multilingual/multi-dataset/xtts_v2"
MODEL_RATE = 24000
RATE = 44100

# Who speaks with which voice. `voice` is either a recording to copy (a path inside
# the project; the folder `voices` is not committed) or one of the model's own speakers.
# `pitch` is applied afterwards: Egor is the narrator's voice faking a bass.
CAST = {
    "narrator": {"voice": "voices/friend.wav", "speed": 1.1, "pitch": 1.0},
    "egor": {"voice": "voices/friend.wav", "speed": 1.0, "pitch": 0.8},
    "stepan": {"voice": "Suad Qasim", "speed": 1.1, "pitch": 1.0},
    "director": {"voice": "Baldur Sanjin", "speed": 1.05, "pitch": 1.0},
    "teacher": {"voice": "Claribel Dervla", "speed": 1.05, "pitch": 1.0},
}
# Delivery cues the model cannot act out are approximated with level.
CUE_GAIN_DB = {"whispers": -5.0, "shouting": 2.5}
TARGET_RMS_DB = -18.0
# Silence left between sentences and at commas, in seconds.
PAUSE = 0.14
# The model sometimes slurs or invents a word, so every sentence is checked by a
# speech recogniser and voiced again, up to this many times, until it reads back right.
TAKES = 5
# Words the model mispronounces, spelled the way it says them correctly.
RESPELL: dict[str, str] = {}


def script_lines():
    code = "import { allLines } from './src/episode/script.ts'; console.log(JSON.stringify(allLines()))"
    done = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, check=True)
    return json.loads(done.stdout)


def spoken(text):
    return re.sub(r"\s+", " ", re.sub(r"\[[^\]]*\]", " ", text)).strip()


def for_model(sentence):
    """The sentence as the model should read it."""
    text = re.sub(r"\s+[—–-]\s+", ", ", sentence.strip())
    text = re.sub(r"[А-Яа-яЁё]+", lambda m: RESPELL.get(m.group(0).lower(), m.group(0)), text)
    # A final full stop makes the model add a stray syllable.
    return text.rstrip(".… ")


class Voices:
    def __init__(self):
        import torch
        from TTS.api import TTS

        warnings.filterwarnings("ignore")
        os.environ.setdefault("COQUI_TOS_AGREED", "1")
        torch.set_num_threads(os.cpu_count() or 2)
        self.torch = torch
        self.model = TTS(MODEL, progress_bar=False).to("cpu").synthesizer.tts_model
        self.latents = {}

    def latent(self, voice):
        if voice not in self.latents:
            if voice.endswith(".wav"):
                path = ROOT / voice
                if not path.exists():
                    sys.exit(f"The voice recording {voice} is missing. Put a clean 10-30 s WAV of the speaker there.")
                self.latents[voice] = self.model.get_conditioning_latents(
                    audio_path=[str(path)], gpt_cond_len=30, gpt_cond_chunk_len=6, max_ref_length=30
                )
            else:
                speaker = self.model.speaker_manager.speakers[voice]
                self.latents[voice] = (speaker["gpt_cond_latent"], speaker["speaker_embedding"])
        return self.latents[voice]

    def say(self, text, cast, seed):
        gpt, speaker = self.latent(cast["voice"])
        self.torch.manual_seed(seed)
        done = self.model.inference(
            text, "ru", gpt, speaker,
            temperature=0.75, repetition_penalty=5.0, speed=cast["speed"], enable_text_splitting=False,
        )  # fmt: skip
        return np.asarray(done["wav"], dtype=np.float32)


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
    """Start and end, in seconds, of every token of one sentence (None for a dash),
    and how much of the sentence the recogniser read back, 0 to 1."""
    length = len(audio) / RATE
    for_asr = samples(ffmpeg(audio, RATE, "anull", "-ar", "16000", "-f", "s16le"))
    segments, _ = whisper.transcribe(for_asr, language="ru", word_timestamps=True)
    heard = [word for segment in segments for word in segment.words]
    real = [i for i, token in enumerate(tokens) if norm(token)]
    wanted = [norm(tokens[i]) for i in real]
    matcher = difflib.SequenceMatcher(None, wanted, [norm(word.word) for word in heard], autojunk=False)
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
    # Letters, not words: one slightly misheard word should not fail a short sentence.
    letters = difflib.SequenceMatcher(None, "".join(wanted), "".join(norm(word.word) for word in heard)).ratio()
    return times, letters


def voice_sentence(voices, whisper, sentence, cast, target_db):
    """The best of a few takes of one sentence: audio, word times and its score."""
    filters = "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=80"
    if cast["pitch"] != 1:
        filters = f'rubberband=pitch={cast["pitch"]}:formant=shifted,{filters}'
    tokens = sentence.split()
    text = for_model(sentence)
    best = None
    for take in range(TAKES):
        seed = int(hashlib.sha256(sentence.encode()).hexdigest()[:6], 16) + take
        raw = voices.say(text, cast, seed)
        shaped = samples(ffmpeg(tighten(raw, MODEL_RATE), MODEL_RATE, filters, "-ar", str(RATE), "-f", "s16le"))
        shaped = tighten(shaped, RATE)
        level, _ = frame_db(shaped, RATE)
        speech_db = 10 * np.log10(np.mean(10 ** (level[level > level.max() - 30] / 10)))
        shaped = shaped * 10 ** ((target_db - speech_db) / 20)
        times, score = align(whisper, shaped, tokens)
        # A take much longer than its text holds invented sounds.
        seconds = len(shaped) / RATE
        if seconds > 0.9 + 0.13 * len(text):
            score -= 0.5
        if best is None or score > best[2]:
            best = (shaped, times, score)
        if score >= 0.95:
            break
    return best


def voice_line(voices, whisper, line):
    """One script line as audio and captions, voiced a sentence at a time."""
    cast = CAST[line["speaker"]]
    cue = re.search(r"\[([^\]]+)\]", line["text"])
    target = TARGET_RMS_DB + CUE_GAIN_DB.get(cue.group(1) if cue else "", 0)

    pieces = []
    captions = []
    scores = []
    cursor = 0.0
    for sentence in re.findall(r"[^.?!…]+[.?!…]*", spoken(line["text"])):
        shaped, times, score = voice_sentence(voices, whisper, sentence.strip(), cast, target)
        scores.append(score)
        previous = cursor
        for token, time in zip(sentence.split(), times):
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

    voices = Voices()
    whisper = WhisperModel("small", device="cpu", compute_type="int8")
    OUT.mkdir(parents=True, exist_ok=True)
    entries = []
    doubtful = []

    for line in lines:
        if only and line["id"] not in only:
            if line["id"] in previous:
                entries.append(previous[line["id"]])
            continue

        mp3, seconds, captions, score = voice_line(voices, whisper, line)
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
        if score < 0.85:
            doubtful.append(line["id"])
        print(f'{line["id"]:6s} {seconds:5.2f}s read back {score:.2f}', flush=True)

    manifest_path.write_text(json.dumps({"lines": entries}, ensure_ascii=False, indent=2) + "\n", "utf8")
    keep = {Path(entry["file"]).name for entry in entries} | {"manifest.json"}
    for file in OUT.iterdir():
        if file.name not in keep:
            file.unlink()
    if doubtful:
        print("Listen to these lines, the recogniser did not read them back cleanly:", ", ".join(doubtful))


if __name__ == "__main__":
    main()
