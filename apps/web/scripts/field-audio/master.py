"""Master the field library from the six stereo source reels.

Requires Python 3.11+, NumPy, SciPy, ffmpeg with libmp3lame, and a fresh
output directory. Neither this tool nor the source reels ship in the app.
"""

import json
import subprocess
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d

RATE = 48_000
GUARD = 0.12
BED = -19
HIT = -2.5

# Keep the actual bandwidth of each source. Preserve the upper edges on
# the canopy, spray and hull while saving bytes on low rumble and echoes.
CUTOFF = {
    "air": 12600,
    "buffet": 6400,
    "reentry": 12500,
    "rattle": 12500,
    "wind": 8800,
    "rain": 13500,
    "sleet": 14000,
    "grit": 11700,
    "water": 12000,
    "port": 7500,
    "machinery": 7800,
    "hydraulics": 11800,
    "ground": 12700,
    "splash": 14000,
    "bay": 7400,
    "thunder": 7700,
    "fittings": 11000,
}


def frames(seconds):
    return round(RATE * seconds)


def amp(db):
    return 10 ** (db / 20)


def rms(x):
    return np.sqrt(np.mean(x * x))


def scale(x, db=0):
    level = rms(x)
    if not level > 0:
        raise ValueError("No signal to normalize")
    return x * (amp(db) / level)


def peak(x, db=HIT):
    level = np.max(np.abs(x))
    if not level > 0:
        raise ValueError("No transient to normalize")
    return x * (amp(db) / level)


def read(directory, name, seconds):
    sr, data = wavfile.read(directory / (name + ".wav"))
    if sr != RATE or data.dtype != np.int16 or data.shape != (frames(seconds), 2):
        raise ValueError("Expected stereo PCM16 at 48 kHz: " + name)
    return data


def cut(reel, start, end, speed=100):
    x = reel[frames(start) : frames(end)].astype(float) / 32768
    if speed != 100:
        x = signal.resample_poly(x, 100, speed, axis=0)
    return x


def eq(x, lo, hi, width=1, accents=()):
    """Keep the bottom octave centred. Parallel bands add body and detail."""

    def filt(data, low, high):
        sos = signal.butter(2, (low, high), "bandpass", fs=RATE, output="sos")
        return signal.sosfilt(sos, data, axis=0)

    y = filt(x, lo, hi)
    for a, b, db in accents:
        y += (amp(db) - 1) * filt(x, a, b)
    mid = y.mean(axis=1, keepdims=True)
    side = width * filt(y - mid, 125, 20500)
    return mid + side


def blend(*layers):
    length = min(len(x) for x, _ in layers)
    return sum(scale(x[:length], db) for x, db in layers)


def bed(x):
    """Stereo linked lookahead on ice, sand and loose metal transients."""
    x = scale(x, BED)
    env = maximum_filter1d(np.max(np.abs(x), axis=1), frames(0.003))
    gain = np.maximum(1, env / amp(-6.75)) ** (-0.87)
    x *= uniform_filter1d(gain, frames(0.002))[:, None]
    return scale(x, BED)


def loop(periods, x, seconds, overlap=0.43):
    # Find a phase-compatible splice for the drive shaft and servo whine.
    # A 180 ms unit is five whole Layer III frames at 32 kHz and lands
    # on whole samples in both 44.1 and 48 kHz browser contexts. This
    # makes rounding at the start and end of a ring agree after decoding.
    width = frames(overlap)
    head = x[:width]

    def score(n):
        tail = x[n : n + width]
        return 2 * np.mean(head * tail) / (np.mean(head**2) + np.mean(tail**2))

    spans = [frames(0.18 * (round(seconds / 0.18) + i)) for i in range(-2, 2)]
    if len(x) < max(spans) + width:
        raise ValueError(f"{len(x) / RATE} seconds available for {seconds} s bed")
    available = [n for n in spans if n not in periods]
    if not available:
        raise ValueError(f"No unique loop period around {seconds} s")
    n = max(available, key=score)
    periods.add(n)
    phase = np.linspace(0, np.pi / 2, width)[:, None]
    a, b = np.cos(phase), np.sin(phase)
    # A correlated tonal pair needs less gain than two uncorrelated gusts.
    cross = (x[n : n + width] * a + head * b) / np.sqrt(1 + 2 * a * b * score(n))
    # The encoded seam sits in uninterrupted material. Rotate away from
    # the splice, then keep a copy of both ends as MP3 reservoir guards.
    ring = np.concatenate((x[width:n], cross))
    ring = np.roll(ring, n // 3, axis=0)
    return bed(ring)


def loops(reels):
    # Stagger seam periods across the full palette, even at unity rate.
    periods = set()

    def bed_loop(*args):
        return loop(periods, *args)

    flight = read(reels, "aircraft", 52)
    weather = read(reels, "weather", 66)
    canopy = read(reels, "canopy", 38)
    works = read(reels, "works", 42)
    # Separate the windscreen rush, pressure on the hull and plasma roar.
    air = eq(cut(flight, 1.05, 11.9), 95, 15200, 0.91, [(120, 310, 8), (2400, 8500, 6)])
    yield "air", bed_loop(blend((air, 0), (eq(cut(weather, 3, 14), 76, 1500), -6.5)), 7.0)
    yield "buffet", bed_loop(eq(cut(flight, 13.85, 24.45), 49, 5900, 0.67, [(145, 810, 5)]), 6.42)
    yield "reentry", bed_loop(eq(cut(flight, 38.15, 50.76), 44, 16500, 0.78, [(160, 470, 3)]), 7.76)
    yield "rattle", bed_loop(eq(cut(flight, 30.28, 36.85), 120, 11900, 1.3), 5.61, 0.28)
    # Remove stationary hum from the outdoor track. Slower secondary ice
    # taps put the canopy in the low mids as well as the very top end.
    notch = signal.iirnotch(60, 9, fs=RATE)
    gust = signal.lfilter(*notch, cut(weather, 3.41, 14.45), axis=0)
    yield "wind", bed_loop(eq(gust, 76, 13100, 1.64, [(360, 1350, 4.5)]), 8.0, 0.63)
    rain = eq(cut(weather, 35.36, 48.75), 120, 14300, 0.86)
    yield "rain", bed_loop(rain, 6.72)
    ticks = eq(cut(canopy, 0.24, 8.29), 860, 13500, 0.83)
    ice = eq(cut(canopy, 3.41, 9.66, 51), 310, 3800, 0.81)
    yield "sleet", bed_loop(blend((ticks, -3), (ice, 0)), 5.89)
    sand = eq(cut(canopy, 13.77, 22.32, 74), 960, 10800, 0.81)
    drift = eq(cut(weather, 51.8, 56.92, 69), 254, 5500, 0.8)
    yield "grit", bed_loop(blend((sand, -0.5), (drift, 0)), 6.14)
    wash = eq(cut(canopy, 28.77, 37.97), 132, 11700, 0.75)
    eddies = eq(cut(weather, 58.28, 65.9, 82), 71, 2350, 0.9)
    yield "water", bed_loop(blend((wash, 0), (eddies, -4)), 7.4, 0.65)
    # Far apron, close drive chain and moving gantry are independent voices.
    airfield = eq(cut(works, 16.35, 26.47), 62, 7300, 1.87, [(440, 2300, 8)])
    bleed = eq(cut(works, 29.1, 40.35), 520, 5700, 0.98)
    yield "port", bed_loop(blend((airfield, 0), (bleed, -12)), 8.65, 0.77)
    drive = eq(cut(works, 0.72, 11.83), 86, 7300, 1.54, [(365, 2650, 5)])
    yield "machinery", bed_loop(drive, 6.31, 0.51)
    servo = eq(cut(works, 29.6, 39.62), 96, 13400, 1.09, [(1200, 10900, 7)])
    yield "hydraulics", bed_loop(servo, 5.78)


def hit(*parts):
    """Lay in progressively delayed point strikes with a short quiet tail."""
    length = max(frames(delay) + len(x) for x, _, delay in parts)
    y = np.zeros((length, 2))
    for x, db, delay in parts:
        at = frames(delay)
        s = frames(0.003)
        e = min(frames(0.105), len(x) // 5)
        x[:s] *= np.linspace(0, 1, s)[:, None]
        x[-e:] *= np.linspace(1, 0, e)[:, None]
        y[at : at + len(x)] += peak(x, db)
    return peak(y)


def shots(reels):
    f = read(reels, "fittings", 26)
    impact = read(reels, "impact", 35)
    weather = read(reels, "weather", 66)

    def part(start, end, speed=100, lo=52, hi=14500):
        return eq(cut(f, start, end, speed), lo, hi)

    def main(start, end, lo=35, hi=15800, width=1):
        return eq(cut(impact, start, end), lo, hi, width)

    # Primary pulse arrives at the gear before the answering strut and
    # pressure release. Move the rebound in from the long source pause.
    yield (
        "ground",
        {
            "touchdown": hit(
                (main(0.182, 0.983), 0, 0),
                (part(22.524, 23.25, 104), -11, 0.043),
                (main(1.046, 1.94), -12, 0.177),
            ),
            "skid": hit((main(4.261, 5.439, 85), 0, 0)),
            "crash": hit(
                (main(8.392, 12.42, width=1.7), 0, 0), (part(16.004, 17.81, 78), -10, 0.21)
            ),
        },
    )
    splash = main(15.523, 20.96, width=1.67)
    # Soften the initial slap to keep the returning water audible.
    splash = np.tanh(peak(splash, 2.6))
    yield "splash", {"splash": hit((splash, 0, 0))}
    yield (
        "bay",
        {"bay": hit((part(5.526, 9.95, 100, 34), 0, 0), (part(0.384, 1.473, 78), -7, 0.033))},
    )
    rumble = eq(cut(weather, 16.14, 21.59), 34, 185, 0.6)
    rumble *= (np.linspace(1, 0, len(rumble)) ** 2.5)[:, None]
    yield (
        "thunder",
        {
            "thunder": hit(
                (main(24.092, 29.61, 30), 0, 0),
                (eq(cut(impact, 30.079, 33.61, 84), 31, 2900), -11, 0.87),
                (rumble, -4, 0.029),
            )
        },
    )
    # Small fittings become listener-relative point sources in the mixer.
    yield (
        "fittings",
        {
            "clank": hit((part(0.384, 1.51), 0, 0)),
            "creak": hit((part(2.514, 3.983, 92), 0, 0)),
            "latch": hit((part(10.061, 10.47, 84, 150, 10400), 0, 0)),
            "suspension": hit((part(12.529, 14.096), 0, 0)),
            "thermal": hit(
                (part(19.533, 20.12, 126, 48), 0, 0), (part(3.224, 3.89, 59, 180), -8, 0.08)
            ),
            "chain": hit((part(16.002, 17.82, 87, 170), 0, 0)),
        },
    )


def export(output, group, samples, repeating, manifest):
    chunks = []
    offset = 0
    n = frames(GUARD)
    for ident, data in samples.items():
        start = (offset + n) / RATE
        duration = len(data) / RATE
        manifest[ident] = {
            "file": group + ".mp3",
            "start": round(start, 7),
            "duration": round(duration, 7),
            "loop": repeating,
            "gain": 1,
        }
        # Reserve two additional MPEG frames after a loop. Quantization
        # near the final encoder block must stay clear of the 81 ms
        # playback-rate test window after each intended wrap.
        tail = n + frames(0.072) if repeating else n
        guarded = np.pad(data, ((n, tail), (0, 0)), mode="wrap" if repeating else "constant")
        offset += len(guarded)
        chunks.append(guarded)
    buf = np.concatenate(chunks)
    if group == "fittings":
        buf = buf.mean(axis=1)
    if not np.isfinite(buf).all() or np.max(np.abs(buf)) >= 1:
        raise ValueError(f"Invalid or clipped samples in {group}")
    wav = output / (group + ".wav")
    mp3 = output / (group + ".mp3")
    if wav.exists() or mp3.exists():
        raise FileExistsError(group)
    wavfile.write(wav, RATE, np.rint(buf * 32767).astype(np.int16))
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-n",
            "-i",
            wav,
            "-map_metadata",
            "-1",
            "-codec:a",
            "libmp3lame",
            "-q:a",
            "2",
            "-ar",
            "32000",
            "-cutoff",
            str(CUTOFF[group]),
            mp3,
        ],
        check=True,
    )
    print(f"{group:<12} {len(buf) / RATE:>7.3f} s   {mp3.stat().st_size:>7} bytes")


def build(reels, output):
    output.mkdir(parents=True, exist_ok=False)
    manifest = {}
    for ident, x in loops(reels):
        export(output, ident, {ident: x}, True, manifest)
    for group, pack in shots(reels):
        export(output, group, pack, False, manifest)
    (output / "manifest.json").write_text(
        json.dumps({"version": 1, "clips": manifest}, indent=2) + "\n"
    )
    print(f"{len(manifest)} cues, {sum(p.stat().st_size for p in output.glob('*.mp3'))} bytes")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("reels", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.reels, args.output)
