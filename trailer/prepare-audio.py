"""Prepare the Catalan trailer mix and its frame-accurate subtitle tracks."""

import argparse
import csv
import json
import math
import subprocess
import tempfile
import textwrap
import wave
from array import array
from dataclasses import dataclass
from pathlib import Path


TRAILER = Path(__file__).resolve().parent
CONTENT = TRAILER.parent / "content"
FPS = 30
SAMPLE_RATE = 48_000
DURATION = 72
SAMPLES_PER_FRAME = SAMPLE_RATE // FPS
SCORE_BAR = 3.6
TABLE_SIZE = 2048


@dataclass(frozen=True)
class Excerpt:
    scene: str
    filename: str
    speaker: str
    text: str
    source_start: float
    source_end: float
    start_frame: int
    shot_end_frame: int


EXCERPTS = (
    Excerpt(
        "terrassa", "02_laia.mp3", "Laia",
        "Puc anar sola, però necessito un espai on càpiga el caminador.",
        1.81, 5.45, 215, 332,
    ),
    Excerpt(
        "terrassa", "03_ferran.mp3", "Ferran", "Si trec taules, perdo clients.",
        0.09, 2.25, 337, 406,
    ),
    Excerpt(
        "terrassa", "04_mar.mp3", "Mar", "I nosaltres necessitem aquest racó per assajar.",
        0.14, 2.90, 411, 507,
    ),
    Excerpt(
        "bib_d1_mati", "04_joan.mp3", "Joan",
        "Ja estic despert, ja. Podeu parlar de mi amb mi, eh?",
        0, 2.70, 1331, 1425,
    ),
)


def trailer_dialogue():
    """Validate text against the catalog and calculate cues from decoded samples."""
    with (CONTENT / "scenes.csv").open(encoding="utf-8", newline="") as source:
        scripts = {row["id"]: row["script_ca"] for row in csv.DictReader(source)}

    dialogue = array("f", [0.0]) * (DURATION * SAMPLE_RATE)
    cues = []
    for excerpt in EXCERPTS:
        source = CONTENT / excerpt.scene / "ca" / excerpt.filename
        speaker_tag = f"[{excerpt.speaker.lower()}]"
        script = scripts[excerpt.scene].replace("’", "'")
        character_lines = (line for line in script.splitlines() if line.startswith(speaker_tag))
        if not any(excerpt.text.replace("’", "'") in line for line in character_lines):
            raise ValueError(f"Unmatched quotation in {source}: {excerpt.text}")

        duration = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "csv=p=0", str(source),
        ]))
        if not 0 <= excerpt.source_start < excerpt.source_end <= duration:
            raise ValueError(f"Excerpt is outside {source} ({duration:.3f}s)")

        voice = array("f")
        voice.frombytes(subprocess.check_output([
            "ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
            "-ss", str(excerpt.source_start), "-t", str(excerpt.source_end - excerpt.source_start),
            "-af", "highpass=f=72,lowpass=f=12500,acompressor=threshold=0.18:ratio=3:attack=6:release=120",
            "-ar", str(SAMPLE_RATE), "-ac", "1", "-f", "f32le", "-",
        ]))
        if not voice or abs(len(voice) / SAMPLE_RATE - (excerpt.source_end - excerpt.source_start)) > 0.04:
            raise ValueError(f"Unexpected decoded duration in {source}")

        active = [sample for sample in voice if abs(sample) > 0.015]
        rms = math.sqrt(sum(sample * sample for sample in active) / len(active))
        gain = min(0.125 / rms, 0.57 / max(abs(sample) for sample in voice))
        fade_in = int(0.012 * SAMPLE_RATE)
        fade_out = int(0.026 * SAMPLE_RATE)
        for index, sample in enumerate(voice):
            voice[index] = sample * gain * min(1, index / fade_in, (len(voice) - 1 - index) / fade_out)

        cue_end = excerpt.start_frame + math.ceil(len(voice) / SAMPLES_PER_FRAME) + 3
        if cue_end > excerpt.shot_end_frame:
            raise ValueError(f"Excerpt for {excerpt.speaker} extends beyond its shot")
        offset = excerpt.start_frame * SAMPLES_PER_FRAME
        dialogue[offset:offset + len(voice)] = voice
        cues.append({
            "startFrame": excerpt.start_frame,
            "endFrame": cue_end,
            "speaker": excerpt.speaker,
            "text": excerpt.text,
        })
        print(f"{excerpt.speaker:6} {excerpt.start_frame / FPS:6.3f}–{cue_end / FPS:6.3f}s "
              f"({len(voice) / SAMPLE_RATE:.3f}s decoded from {duration:.3f}s source)")
    return dialogue, cues


def wave_table(weights):
    return tuple(
        sum(weight * math.sin((harmonic + 1) * math.tau * index / TABLE_SIZE)
            for harmonic, weight in enumerate(weights))
        for index in range(TABLE_SIZE)
    )


FELT = wave_table((0.78, 0.16, 0.08, 0.024, 0.017))
HAMMER = wave_table((0, 0.28, 0.19, 0.12, 0.08, 0.032))
STRINGS = wave_table((0.62, 0.18, 0.13, 0.07, 0.037, 0.026, 0.018))
SINE = wave_table((1,))


def note(channels, start, duration, pitch, volume, pan, instrument):
    """Add an original synthesized note with the envelope of its instrument."""
    left, right = channels
    offset = round(start * SAMPLE_RATE)
    length = min(round(duration * SAMPLE_RATE), len(left) - offset)
    step = 440 * 2 ** ((pitch - 69) / 12) * TABLE_SIZE / SAMPLE_RATE
    dry, accent = {
        "felt": (FELT, HAMMER), "strings": (STRINGS, STRINGS), "pulse": (SINE, FELT),
    }[instrument]
    left_gain = volume * math.cos(pan * math.pi / 2)
    right_gain = volume * math.sin(pan * math.pi / 2)
    if instrument == "strings":
        duration = length / SAMPLE_RATE
        attack, release, decay, accent_decay = 0.57, min(1.1, duration * 0.45), 0.04, 0.32
        detune, accent_mix = 1.004, 0.32
    elif instrument == "pulse":
        attack, release, decay, accent_decay = 0.016, 0.22, 4.6, 9
        detune, accent_mix = 1.998, 0.11
    else:
        attack, release, decay, accent_decay = 0.008, 0.42, 1.65, 12
        detune, accent_mix = 1.002, 0.23

    amplitude_drop = math.exp(-decay / SAMPLE_RATE)
    accent_drop = math.exp(-accent_decay / SAMPLE_RATE)
    amplitude = 1.0
    phase = accent_phase = 0.0
    for index in range(length):
        envelope = min(1, index / (attack * SAMPLE_RATE), (length - 1 - index) / (release * SAMPLE_RATE))
        strike = amplitude * dry[int(phase) & (TABLE_SIZE - 1)]
        overtone = accent_mix * accent[int(accent_phase) & (TABLE_SIZE - 1)]
        left[offset + index] += (strike + overtone) * envelope * left_gain
        right[offset + index] += (strike + 0.72 * overtone) * envelope * right_gain
        phase += step
        accent_phase += step * detune
        amplitude *= amplitude_drop
        accent_mix *= accent_drop


def make_score():
    """Score the seven sequences with felt piano, bowed harmonics and a soft pulse."""
    chords = (
        (50, 57, 60, 64), (46, 53, 57, 60), (50, 57, 60, 64), (48, 55, 62, 64),
        (46, 53, 57, 60), (50, 57, 60, 64), (53, 57, 60, 67), (48, 55, 60, 64),
        (46, 53, 60, 64), (50, 57, 60, 65), (43, 50, 57, 58), (46, 53, 57, 60),
        (53, 57, 60, 67), (48, 55, 60, 64), (50, 57, 60, 64), (46, 53, 57, 60),
        (53, 57, 60, 65), (48, 55, 62, 64), (53, 57, 60, 67), (53, 57, 60, 67),
    )
    channels = tuple(array("f", [0.0]) * (DURATION * SAMPLE_RATE) for _ in range(2))

    for bar, chord in enumerate(chords):
        start = bar * SCORE_BAR
        if bar in (0, 1, 5, 6, 7, 8, 12, 13, 14, 15, 16, 18):
            gain = 0.115 if bar in (0, 1, 18) else 0.087
            for beat, degree, velocity, pan in ((0, 0, 0.87, 0.43), (0.9, 2, 0.70, 0.64),
                                                 (1.8, 3, 0.82, 0.55), (2.7, 1, 0.59, 0.35)):
                note(channels, start + beat, 2.25, chord[degree] + (12 if degree > 1 else 0),
                     gain * velocity, pan, "felt")
        for index, pitch in enumerate(chord):
            gain = 0.034 if bar in (0, 1, 2, 3, 4, 11, 17, 19) else 0.052
            note(channels, start + 0.10 * index, SCORE_BAR + 0.44, pitch, gain,
                 0.27 + 0.14 * index, "strings")
        if 5 <= bar <= 16:
            for beat, strength in ((0, 1), (1.8, 0.68), (2.70, 0.43)):
                note(channels, start + beat, 0.69, chord[0] - 12, 0.088 * strength, 0.50, "pulse")

    # The opening motif comes back over the title and resolves into the credits.
    motif = (
        (0.43, 69), (1.38, 72), (2.68, 74), (4.36, 76), (5.83, 72),
        (19.18, 65), (21.95, 69), (25.18, 72), (29.02, 67),
        (32.05, 69), (34.69, 65), (37.11, 62), (40.23, 64),
        (49.88, 72), (51.05, 74), (52.13, 76), (54.20, 77), (56.58, 72), (59.10, 69),
        (63.08, 69), (64.10, 72), (65.27, 74), (66.47, 77), (68.48, 72), (69.62, 69),
    )
    for start, pitch in motif:
        note(channels, start, 3.0, pitch, 0.135, 0.47, "felt")
        note(channels, start + 0.112, 2.35, pitch, 0.023, 0.71, "felt")
        note(channels, start + 0.189, 2.0, pitch, 0.016, 0.21, "felt")
    note(channels, 63.08, 3.4, 41, 0.105, 0.50, "pulse")
    return channels


def write_pcm(path, channels):
    with wave.open(str(path), "wb") as output:
        output.setnchannels(len(channels))
        output.setsampwidth(2)
        output.setframerate(SAMPLE_RATE)
        data = array("h")
        for samples in zip(*channels):
            data.extend(round(min(1, max(-1, sample)) * 32767) for sample in samples)
        output.writeframes(data.tobytes())


def mix_music_and_voices(music_channels, dialogue):
    output = TRAILER / "public" / "sound" / "mix.mp3"
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="altres-ulls-audio-") as work:
        music, speech = Path(work) / "score.wav", Path(work) / "speech.wav"
        write_pcm(music, music_channels)
        write_pcm(speech, (dialogue,))
        filters = (
            "[0:a]volume=1.24,afade=t=in:d=0.35,afade=t=out:st=69.70:d=2.30[music];"
            "[1:a]pan=stereo|c0=c0|c1=c0,asplit=2[voice][key];"
            "[music][key]sidechaincompress=threshold=0.028:ratio=4.5:attack=18:release=305[bed];"
            "[bed][voice]amix=inputs=2:normalize=0,"
            "alimiter=limit=0.86:attack=5:release=65:level=0:latency=1[out]"
        )
        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(music), "-i", str(speech),
            "-filter_complex", filters, "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "256k",
            str(output),
        ], check=True)


def srt_time(frame):
    ms = round(frame * 1000 / FPS)
    minutes, remainder = divmod(ms, 60_000)
    seconds, milliseconds = divmod(remainder, 1000)
    return f"00:{minutes:02}:{seconds:02},{milliseconds:03}"


def write_srt(path, cues):
    blocks = []
    for index, cue in enumerate(cues, 1):
        text = textwrap.fill(f'{cue["speaker"]}: {cue["text"]}', width=40)
        blocks.append(f'{index}\n{srt_time(cue["startFrame"])} --> {srt_time(cue["endFrame"])}\n{text}')
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8") as output:
        output.write("\n\n".join(blocks) + "\n")


def write_short_subtitles(cues, output_dir):
    edit = json.loads((TRAILER / "short-edit.json").read_text(encoding="utf-8"))
    dialogue = edit["dialogue"]
    source_start = dialogue["sourceStart"]
    source_end = source_start + dialogue["to"] - dialogue["from"]
    shift = dialogue["from"] - source_start
    compact = [
        dict(cue, startFrame=cue["startFrame"] + shift, endFrame=cue["endFrame"] + shift)
        for cue in cues
        if source_start <= cue["startFrame"] and cue["endFrame"] <= source_end
    ]
    write_srt(output_dir / "subtitles-ca.srt", compact)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--subtitles-only", action="store_true")
    parser.add_argument("--output-dir", type=Path, help="directory for a new short-cut subtitle file")
    args = parser.parse_args()
    timing_path = TRAILER / "audio-timing.json"
    if args.subtitles_only:
        if args.output_dir is None:
            parser.error("--subtitles-only requires --output-dir")
        cues = json.loads(timing_path.read_text(encoding="utf-8"))["cues"]
        write_short_subtitles(cues, args.output_dir)
        return

    dialogue, cues = trailer_dialogue()
    timing_path.write_text(json.dumps({"cues": cues}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.output_dir is not None:
        write_short_subtitles(cues, args.output_dir)
    mix_music_and_voices(make_score(), dialogue)


if __name__ == "__main__":
    main()
