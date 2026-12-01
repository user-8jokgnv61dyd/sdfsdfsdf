#!/usr/bin/env python3
"""Fits voice recordings made by hand to the script.

Use it when the lines were generated on the ElevenLabs website (or recorded):
one audio file per speaker with all of that speaker's lines read in script order.
The script finds every line in the recording with a speech recogniser, cuts it
out and writes the same files as `pnpm voiceover`: one MP3 per line in
public/voiceover plus manifest.json with the timing of every word.

    pip install numpy faster-whisper            # once; ffmpeg must be on PATH
    python scripts/voiceover-from-files.py narrator=a.mp3 egor=b.mp3 stepan=c.mp3 director=d.mp3
    python scripts/voiceover-from-files.py --episode 2 narrator=a2.mp3 teacher=t2.mp3

Speakers that are left out keep the audio they have. With --episode a recording
holds only that episode's lines; without it, the speaker's lines of every episode.
"""

import difflib
import hashlib
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "voiceover"

# The audio helpers are shared with the local voice script; its name has a hyphen, hence the loader.
_spec = importlib.util.spec_from_file_location("voiceover_local", Path(__file__).with_name("voiceover-local.py"))
local = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(local)

RATE = local.RATE


def script():
    code = (
        "import { allLines, MODEL_ID } from './src/episode/script.ts';"
        "console.log(JSON.stringify({ model: MODEL_ID, lines: allLines() }))"
    )
    done = subprocess.run(["node", "--input-type=module", "-e", code], cwd=ROOT, capture_output=True, check=True)
    return json.loads(done.stdout)


def decode(path, rate):
    done = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    )
    return local.samples(done.stdout)


def heard_index(wanted, heard):
    """For every word of the script, the index of the recognised word it corresponds to."""
    matcher = difflib.SequenceMatcher(None, wanted, heard, autojunk=False)
    anchors = [(-1, -1)]
    for block in matcher.get_matching_blocks():
        anchors += [(block.a + k, block.b + k) for k in range(block.size)]
    anchors.append((len(wanted), len(heard)))
    index = [0.0] * len(wanted)
    # Misheard words lie between two recognised ones: spread them evenly over that gap.
    for (a0, b0), (a1, b1) in zip(anchors, anchors[1:]):
        for a in range(a0 + 1, a1):
            index[a] = b0 + (a - a0) * (b1 - b0) / (a1 - a0)
        if a1 < len(wanted):
            index[a1] = b1
    return [min(len(heard) - 1, max(0, round(i))) for i in index]


def quietest(audio, start, end):
    """The middle of the longest silence between two times, in seconds."""
    level, size = local.frame_db(audio, RATE)
    first = max(0, int(start * RATE / size))
    last = min(len(level), int(end * RATE / size) + 1)
    quiet = level[first:last] < level.max() - 40
    best = (0, (start + end) / 2)
    run = 0
    for i, is_quiet in enumerate(list(quiet) + [False]):
        if is_quiet:
            run += 1
            continue
        if run > best[0]:
            best = (run, (first + i - run / 2) * size / RATE)
        run = 0
    return best[1]


def cut_lines(whisper, audio, lines):
    """The piece of one speaker's recording that holds each of their lines."""
    if len(lines) == 1:
        return [audio]
    segments, _ = whisper.transcribe(decode_for_asr(audio), language="ru", word_timestamps=True)
    heard = [word for segment in segments for word in segment.words]
    first_word = []
    wanted = []
    for line in lines:
        first_word.append(len(wanted))
        wanted += [local.norm(token) for token in local.spoken(line["text"]).split() if local.norm(token)]
    said = [local.norm(word.word) for word in heard]
    index = heard_index(wanted, said)
    # Letters, not words: a few misheard endings should not fail a short recording.
    letters = difflib.SequenceMatcher(None, "".join(wanted), "".join(said), autojunk=False)
    if letters.ratio() < 0.6:
        sys.exit(f'The recording for "{lines[0]["speaker"]}" does not read like its lines in the script.')

    cuts = [0.0]
    for word in first_word[1:]:
        at = index[word]
        # The pause before the line: between the end of the previous word and the start of this one.
        cuts.append(quietest(audio, heard[at - 1].end - 0.15, heard[at].start + 0.15) if at > 0 else 0.0)
    cuts.append(len(audio) / RATE)
    return [audio[int(a * RATE) : int(b * RATE)] for a, b in zip(cuts, cuts[1:])]


def speech_db(audio):
    """Level of the spoken parts, ignoring the pauses."""
    level, _ = local.frame_db(audio, RATE)
    return 10 * np.log10(np.mean(10 ** (level[level > level.max() - 30] / 10)))


def decode_for_asr(audio):
    return local.samples(local.ffmpeg(audio, RATE, "anull", "-ar", "16000", "-f", "s16le"))


def main():
    files = dict(arg.split("=", 1) for arg in sys.argv[1:] if "=" in arg)
    only = int(sys.argv[sys.argv.index("--episode") + 1]) if "--episode" in sys.argv else None
    if not files:
        sys.exit(__doc__)

    from faster_whisper import WhisperModel

    whisper = WhisperModel("small", device="cpu", compute_type="int8")
    data = script()
    manifest_path = OUT / "manifest.json"
    previous = {}
    if manifest_path.exists():
        previous = {entry["id"]: entry for entry in json.loads(manifest_path.read_text("utf8"))["lines"]}
    OUT.mkdir(parents=True, exist_ok=True)
    fresh = {}

    for speaker, path in files.items():
        lines = [
            line
            for line in data["lines"]
            if line["speaker"] == speaker and only in (None, line["episode"])
        ]
        if not lines:
            sys.exit(f'No speaker "{speaker}" in src/episode/script.ts.')
        pieces = [local.tighten(piece, RATE) for piece in cut_lines(whisper, decode(path, RATE), lines)]
        # One gain for the whole recording keeps the speaker's own louder and quieter lines.
        gain_db = local.TARGET_RMS_DB - speech_db(np.concatenate(pieces))

        for line, piece in zip(lines, pieces):
            # A whispered line stays quieter than the rest, but never by more than 6 dB.
            piece = piece * 10 ** (max(gain_db, local.TARGET_RMS_DB - 6 - speech_db(piece)) / 20)
            tokens = local.spoken(line["text"]).split()
            times, score = local.align(whisper, piece, tokens)
            captions = []
            end = 0.0
            for token, time in zip(tokens, times):
                start, end = (end, end + 0.001) if time is None else time
                captions.append(
                    {
                        "text": token if not captions else f" {token}",
                        "startMs": round(start * 1000),
                        "endMs": round(end * 1000),
                        "timestampMs": round((start + end) * 500),
                        "confidence": None,
                    }
                )
            # The piece has no pause longer than local.PAUSE, so a longer gap is the recogniser
            # ending a word early; left alone, the episode would cut that "pause" out of the word.
            for caption, following in zip(captions, captions[1:]):
                if following["startMs"] - caption["endMs"] > 200:
                    caption["endMs"] = following["startMs"] - 140
                    caption["timestampMs"] = (caption["startMs"] + caption["endMs"]) // 2
            mp3 = local.ffmpeg(
                piece, RATE, "alimiter=limit=0.84:attack=3:release=40:level=disabled",
                "-c:a", "libmp3lame", "-b:a", "128k", "-f", "mp3",
            )  # fmt: skip
            name = f'{line["id"]}-{hashlib.sha256(mp3).hexdigest()[:8]}.mp3'
            (OUT / name).write_bytes(mp3)
            # The same hash as `pnpm voiceover` computes, so it leaves these lines alone.
            settings = [line["text"], line["voiceId"], data["model"], line["direction"], line["speed"]]
            fresh[line["id"]] = {
                "id": line["id"],
                "text": line["text"],
                "hash": hashlib.sha256(
                    json.dumps(settings, ensure_ascii=False, separators=(",", ":")).encode()
                ).hexdigest(),
                "file": f"voiceover/{name}",
                "durationInSeconds": len(piece) / RATE,
                "captions": captions,
            }
            print(f'{line["id"]:6s} {len(piece) / RATE:5.2f}s read back {score:.2f}', flush=True)

    entries = [fresh.get(line["id"]) or previous.get(line["id"]) for line in data["lines"]]
    entries = [entry for entry in entries if entry]
    manifest_path.write_text(json.dumps({"lines": entries}, ensure_ascii=False, indent=2) + "\n", "utf8")
    keep = {Path(entry["file"]).name for entry in entries} | {"manifest.json"}
    for file in OUT.iterdir():
        if file.name not in keep:
            file.unlink()


if __name__ == "__main__":
    main()
