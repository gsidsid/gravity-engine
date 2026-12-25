"""Inputs and exact expectations for the shared actuator timing edit."""

from dataclasses import dataclass
from hashlib import sha256
import json
from pathlib import Path
import tomllib

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LOCAL = ROOT / ".local/iteration"
TARGET = "wasm32-unknown-unknown"
TIMER = Path("crates/timers/src/lib.rs")
RUNTIME = Path("crates/runtime/src/lib.rs")
WORKER = Path("apps/worker/src/lib.rs")
LIBRARIES = (WORKER, RUNTIME, TIMER)
LINK = Path("target") / TARGET / "debug/gravity_worker.wasm"
CARGO = [
    "cargo",
    "build",
    "--locked",
    "--offline",
    "-j",
    "1",
    "--target",
    TARGET,
    "-p",
    "gravity-worker",
    "--lib",
    "--message-format=json",
]
BINDGEN = ["--target", "web", "--out-name", "gravity"]
BUDGET_MS = 8000
# Start with opposite volumes for one and three lanes. Alternate the order
# within each volume and rotate fault/repair groups between lanes.
CELLS = ((1, 0), (3, 10), (1, 1), (3, 1), (1, 10), (3, 0))
EXPECTED_UNITS = ["gravity_timers", "gravity_worker"]
TEST = "gravity-worker.timer/checkpointed-actuator-latency"
BASE = json.loads((ROOT / "architecture/edits.json").read_bytes())[0]
ORIGINAL = (ROOT / TIMER).read_bytes()
SOURCE = b"let start = self.instant(&self.start_us)?;"
TEMPLATE = (
    b'let start = self.instant(&self.start_us)?.checked_%s(%s).ok_or("actuator latency overflow")?;'
)
if ORIGINAL.count(SOURCE) != 1:
    raise ValueError("Shared timer has changed, revisit the timing edit")


def need(condition, what):
    if not condition:
        raise ValueError(what)


def encode(value):
    return json.dumps(value, separators=(",", ":"), sort_keys=True).encode()


def digest(data):
    return sha256(data).hexdigest()


def source_identity():
    paths = [
        "Cargo.toml",
        "Cargo.lock",
        ".cargo/config.toml",
        "apps/web/package.json",
        "apps/web/package-lock.json",
        "apps/web/scripts/worker.mjs",
        "tools/timer.mjs",
        "architecture/edits.json",
        "tools/iteration/volume.py",
        "tools/iteration/wasm.py",
    ]
    for lib in LIBRARIES:
        paths.extend([str(lib), str(lib.parents[1] / "Cargo.toml")])
    paths.extend(
        str(HERE.relative_to(ROOT) / name)
        for name in (
            "browser.mjs",
            "worker.mjs",
            "legacy.mjs",
            "plan.py",
            "probe.py",
            "matrix.py",
        )
    )
    table = {p: digest((ROOT / p).read_bytes()) for p in sorted(paths)}
    return {"sha256": digest(encode(table)), "inputs": table}


def workspace(destination, inputs):
    """Preserve the actual manifests and resolution, even for dormant modules."""
    paths = [Path(x) for x in ("Cargo.toml", "Cargo.lock", ".cargo/config.toml")]
    manifest = tomllib.loads((ROOT / "Cargo.toml").read_text())
    for pattern in manifest["workspace"]["members"]:
        for folder in sorted(ROOT.glob(pattern)):
            if not (folder / "Cargo.toml").is_file():
                continue
            for glob in (
                "Cargo.toml",
                "build.rs",
                "src/**/*.rs",
                "tests/**/*.rs",
                "benches/**/*.rs",
                "examples/**/*.rs",
            ):
                paths.extend(p.relative_to(ROOT) for p in sorted(folder.glob(glob)))
    copied = {}
    size = 0
    for path in sorted(set(paths)):
        data = (ROOT / path).read_bytes()
        if str(path) in inputs:
            need(digest(data) == inputs[str(path)], "Input changed before workspace copy " + str(path))
        out = destination / path
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(data)
        copied[str(path)] = digest(data)
        size += len(data)
    return {"files": len(copied), "bytes": size, "sha256": digest(encode(copied))}


@dataclass(frozen=True)
class Edit:
    index: int
    role: str
    shift: int
    actual: int

    def source(self):
        if not self.actual:
            return ORIGINAL
        op = b"add" if self.actual > 0 else b"sub"
        return ORIGINAL.replace(SOURCE, TEMPLATE % (op, str(abs(self.actual)).encode()))

    def revision(self):
        return digest(self.source())


def edit(n):
    need(1 <= n <= 50, "Choose an edit index from 1 to 50")
    if n % 10 == 5:
        return Edit(n, "failure", n, -n)
    if n % 10 == 6:
        return Edit(n, "repair", n - 1, n - 1)
    return Edit(n, "pass", n, n)


def ordered(count, lane, reverse):
    groups = list(range(5)) if count == 50 else [0]
    if reverse:
        groups.reverse()
    offset = lane % len(groups)
    order = []
    for group in groups[offset:] + groups[:offset]:
        order.extend(edit(group * 10 + i) for i in range(1, min(count, 10) + 1))
    need(len(order) == len({x.revision() for x in order}) == count, "Duplicate saved revisions")
    return order


def trace(shift):
    """Closed form for the committed baseline with one loss and one depletion.

    tools/timer.mjs also runs a separate discrete event implementation in Node.
    This formula remains usable by the verifier without JavaScript or a browser.
    """
    rate = BASE["units_per_us"]
    start = int(BASE["start_us"]) + shift
    loss = int(BASE["loss_us"])
    supply = BASE["initial_units"] - BASE["loss_units"]
    empty = start + supply // rate
    end = int(BASE["end_us"])
    need(
        0 < start < loss < empty < end
        and BASE["initial_units"] >= (end - start) * rate
        and supply % rate == 0,
        "Fixture no longer exercises exact depletion",
    )
    return {
        "rows": [
            {
                "id": BASE["id"],
                "at_us": str(int(BASE["epoch_us"]) + int(BASE["stop_us"])),
                "remaining_units": 0,
                "mode": "interrupted",
                "events": [[str(start), "start"], [str(loss), "loss"], [str(empty), "interrupt"]],
            }
        ]
    }


def percentiles(values):
    numbers = sorted(values)
    return {
        "p50": numbers[(len(numbers) - 1) // 2],
        "p95": numbers[(95 * len(numbers) - 1) // 100],
        "max": numbers[-1],
    }


def summarize(rows):
    need(rows, "No worker results")
    return {
        "trials": len(rows),
        "roles": {role: sum(r["role"] == role for r in rows) for role in ("pass", "failure", "repair")},
        "misses": sum(r["total_ms"] > BUDGET_MS for r in rows),
        "wrong_answers": sum(not r["correct"] for r in rows),
        "first_ms": percentiles(r["first_ms"] for r in rows),
        "total_ms": percentiles(r["total_ms"] for r in rows),
        "first_by_role_ms": {
            role: percentiles(r["first_ms"] for r in rows if r["role"] == role)
            for role in sorted({r["role"] for r in rows})
        },
        "stages_ms": {
            key: percentiles(r[key] for r in rows)
            for key in ("save_ms", "cargo_ms", "bindgen_ms", "worker_ms", "verification_ms")
        },
        "worker_run_ms": percentiles(r["reply"]["run_ms"] for r in rows),
        "lock_reports": sum(r["cargo"]["lock_reports"] for r in rows),
        "rebuilt_units": sum(len(r["cargo"]["rebuilt"]) for r in rows),
        "worker_requests": sum(r["reply"]["http_requests"] for r in rows),
        "tests_discovered": sum(r["discovered"] for r in rows),
        "tests_executed": sum(r["executed"] for r in rows),
        "peak_child_rss_bytes": max(max(r[x]["rss_bytes"] for x in ("cargo", "bindgen")) for r in rows),
        "peak_node_rss_bytes": max(r["reply"]["node_rss_bytes"] for r in rows),
        "peak_wasm_heap_bytes": max(r["reply"]["heap_bytes"] for r in rows),
        "http_bytes": sum(r["reply"]["http_bytes"] for r in rows),
        "io": {k: sum(r["io"][k] for r in rows) for k in rows[0]["io"]},
    }
