"""Split a dialect screen recording into user-recorded word clips.

The recording workflow shows one word panel at a time. Each panel may contain
the platform sample followed by one or more author recordings. Speech is
segmented by silence, panels are clustered by image similarity, and the last
take in each panel group is selected so a re-recording supersedes earlier takes.
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import wave
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def run(command: list[str]) -> None:
    subprocess.run(command, check=True)


def extract_audio(ffmpeg: str, video: Path, mono_path: Path, stereo_path: Path) -> None:
    if not mono_path.exists():
        run(
            [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(video),
                "-vn",
                "-ac",
                "1",
                "-ar",
                "16000",
                "-c:a",
                "pcm_s16le",
                str(mono_path),
            ]
        )
    if not stereo_path.exists():
        run(
            [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(video),
                "-vn",
                "-ac",
                "2",
                "-ar",
                "16000",
                "-c:a",
                "pcm_s16le",
                str(stereo_path),
            ]
        )


def read_wave(path: Path) -> tuple[int, np.ndarray]:
    with wave.open(str(path), "rb") as source:
        channels = source.getnchannels()
        sample_rate = source.getframerate()
        samples = np.frombuffer(source.readframes(source.getnframes()), dtype=np.int16)
    audio = samples.astype(np.float32).reshape(-1, channels) / 32768.0
    return sample_rate, audio


def detect_speech(
    audio: np.ndarray,
    sample_rate: int,
    threshold_db: float,
    min_silence: float,
    min_speech: float,
) -> list[tuple[float, float]]:
    mono = audio.mean(axis=1)
    hop = int(0.01 * sample_rate)
    window = int(0.025 * sample_rate)
    frame_count = (len(mono) - window) // hop
    peaks = np.empty(frame_count)
    for index in range(frame_count):
        start = index * hop
        peaks[index] = np.abs(mono[start : start + window]).max()
    levels = 20 * np.log10(np.maximum(peaks, 1e-6))
    voiced = levels > threshold_db

    segments: list[tuple[float, float]] = []
    index = 0
    while index < frame_count:
        if not voiced[index]:
            index += 1
            continue
        end = index
        gap = 0
        while end < frame_count:
            if voiced[end]:
                gap = 0
            else:
                gap += 1
                if gap * 0.01 > min_silence:
                    break
            end += 1
        start_time = index * 0.01
        end_time = (end - gap) * 0.01 + 0.025
        if end_time - start_time >= min_speech:
            segments.append((round(start_time, 3), round(end_time, 3)))
        index = end
    return segments


def segment_rms(audio: np.ndarray, sample_rate: int, segments: list[tuple[float, float]]) -> dict[int, float]:
    mono = audio.mean(axis=1)
    result: dict[int, float] = {}
    for index, (start, end) in enumerate(segments):
        clip = mono[int(start * sample_rate) : int(end * sample_rate)]
        rms = math.sqrt(float(np.mean(clip**2))) if len(clip) else 0.0
        result[index] = round(20 * math.log10(max(rms, 1e-9)), 2)
    return result


def extract_panels(
    ffmpeg: str,
    video: Path,
    segments: list[tuple[float, float]],
    panel_dir: Path,
    crop: str,
) -> None:
    # Sample the panel just after speech onset, not at the segment midpoint: the
    # author often clicks "next" while still pronouncing the word, which moves
    # the midpoint frame onto the following panel and misfiles the take.
    panel_dir.mkdir(parents=True, exist_ok=True)
    for index, (start, _end) in enumerate(segments):
        output = panel_dir / f"s{index:03d}.png"
        if output.exists() and output.stat().st_size:
            continue
        run(
            [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-ss",
                f"{start + 0.02:.3f}",
                "-i",
                str(video),
                "-frames:v",
                "1",
                "-vf",
                f"crop={crop}",
                str(output),
            ]
        )


def cluster_panels(panel_dir: Path, count: int, threshold: float) -> tuple[list[list[int]], list[float]]:
    images: list[np.ndarray] = []
    for index in range(count):
        image = Image.open(panel_dir / f"s{index:03d}.png").convert("L")
        image = image.crop((70, 0, 570, 340)).resize((200, 136))
        images.append(np.asarray(image, dtype=np.float32))
    differences = [float(np.abs(images[index] - images[index - 1]).mean()) for index in range(1, count)]
    groups: list[list[int]] = [[0]]
    for index in range(1, count):
        if differences[index - 1] > threshold:
            groups.append([index])
        else:
            groups[-1].append(index)
    return groups, differences


def pick_user_takes(groups: list[list[int]], levels: dict[int, float]) -> tuple[dict[int, list[int]], list[int]]:
    picks: dict[int, list[int]] = {}
    ambiguous: list[int] = []
    for word_index, group in enumerate(groups):
        if len(group) == 1:
            picks[word_index] = group
            ambiguous.append(word_index)
            continue

        # Platform samples are consistently quieter than the author's takes.
        # A panel can contain several pronunciation variants, so retain the
        # whole final contiguous block of louder segments. If the author plays
        # and records a panel again, this naturally selects the second block.
        ordered = sorted((levels[index], index) for index in group)
        gaps = [(ordered[index + 1][0] - ordered[index][0], index) for index in range(len(ordered) - 1)]
        largest_gap, split_index = max(gaps)
        if largest_gap >= 3.5:
            user_segments = {index for _, index in ordered[split_index + 1 :]}
        else:
            user_segments = {group[-1]}
            ambiguous.append(word_index)

        runs: list[list[int]] = []
        for segment_index in group:
            if segment_index in user_segments:
                if runs and runs[-1][-1] == segment_index - 1:
                    runs[-1].append(segment_index)
                else:
                    runs.append([segment_index])
        picks[word_index] = runs[-1] if runs else [group[-1]]
    return picks, ambiguous
    return picks, ambiguous


def build_contact_sheets(panel_dir: Path, groups: list[list[int]], sheet_dir: Path) -> None:
    sheet_dir.mkdir(parents=True, exist_ok=True)
    representatives = [group[0] for group in groups]
    columns, rows, cell_width, cell_height = 4, 5, 500, 300
    per_sheet = columns * rows
    for sheet_index in range(math.ceil(len(representatives) / per_sheet)):
        sheet = Image.new("RGB", (columns * cell_width, rows * (cell_height + 34)), "white")
        draw = ImageDraw.Draw(sheet)
        for offset in range(per_sheet):
            word_index = sheet_index * per_sheet + offset
            if word_index >= len(representatives):
                break
            panel_index = representatives[word_index]
            panel = Image.open(panel_dir / f"s{panel_index:03d}.png").convert("RGB")
            panel = panel.crop((60, 10, 580, 330)).resize((cell_width, cell_height))
            row, column = divmod(offset, columns)
            x = column * cell_width
            y = row * (cell_height + 34)
            draw.rectangle((x, y, x + cell_width, y + 34), fill="#222222")
            draw.text((x + 10, y + 9), f"C{word_index}", fill="white")
            sheet.paste(panel, (x, y + 34))
            draw.rectangle((x, y + 34, x + cell_width - 1, y + cell_height + 33), outline="#bbbbbb")
        sheet.save(sheet_dir / f"sheet_{sheet_index:02d}.png")


def cut_clips(
    ffmpeg: str,
    video: Path,
    segments: list[tuple[float, float]],
    picks: dict[int, list[int]],
    clip_dir: Path,
    offset: int,
) -> None:
    clip_dir.mkdir(parents=True, exist_ok=True)
    for word_index, segment_indices in picks.items():
        start = segments[segment_indices[0]][0]
        end = segments[segment_indices[-1]][1]
        padded_start = max(0.0, start - 0.12)
        duration = end - start + 0.34
        output = clip_dir / f"{offset + word_index:04d}.m4a"
        run(
            [
                ffmpeg,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-ss",
                f"{padded_start:.3f}",
                "-t",
                f"{duration:.3f}",
                "-i",
                str(video),
                "-vn",
                "-ac",
                "1",
                "-ar",
                "24000",
                "-c:a",
                "aac",
                "-b:a",
                "48k",
                "-af",
                "afftdn=nf=-25,dynaudnorm=f=200:g=5",
                str(output),
            ]
        )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("video", type=Path)
    parser.add_argument("work_dir", type=Path)
    parser.add_argument("--ffmpeg", required=True)
    parser.add_argument("--crop", default="640:340:2090:750")
    parser.add_argument("--panel-threshold", type=float, default=0.5)
    parser.add_argument("--offset", type=int, default=2000)
    args = parser.parse_args()

    args.work_dir.mkdir(parents=True, exist_ok=True)
    mono_path = args.work_dir / "audio16k.wav"
    stereo_path = args.work_dir / "stereo16k.wav"
    panel_dir = args.work_dir / "panels"
    sheet_dir = args.work_dir / "sheets"
    clip_dir = args.work_dir / "clips"

    extract_audio(args.ffmpeg, args.video, mono_path, stereo_path)
    sample_rate, mono = read_wave(mono_path)
    segments = detect_speech(mono, sample_rate, -50.0, 0.35, 0.18)
    _, stereo = read_wave(stereo_path)
    levels = segment_rms(stereo, sample_rate, segments)
    extract_panels(args.ffmpeg, args.video, segments, panel_dir, args.crop)
    groups, differences = cluster_panels(panel_dir, len(segments), args.panel_threshold)
    picks, ambiguous = pick_user_takes(groups, levels)
    build_contact_sheets(panel_dir, groups, sheet_dir)
    cut_clips(args.ffmpeg, args.video, segments, picks, clip_dir, args.offset)

    (args.work_dir / "segments.json").write_text(json.dumps(segments, indent=2), encoding="utf-8")
    (args.work_dir / "levels.json").write_text(json.dumps(levels, indent=2), encoding="utf-8")
    (args.work_dir / "groups.json").write_text(json.dumps(groups, indent=2), encoding="utf-8")
    (args.work_dir / "picks.json").write_text(json.dumps(picks, indent=2), encoding="utf-8")

    print(f"segments={len(segments)}")
    print(f"words={len(groups)} group_sizes={dict(Counter(len(group) for group in groups))}")
    print(f"panel_diff_min={min(differences):.3f} panel_diff_median={np.median(differences):.3f}")
    print(f"ambiguous={len(ambiguous)}")
    print(f"clips={len(list(clip_dir.glob('*.m4a')))}")


if __name__ == "__main__":
    main()
