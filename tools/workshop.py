"""Compile reviewable local designs without a window, GPU or database."""

from pathlib import Path
import json, subprocess
from tools.commands import TARGET_DIR

RUST = str(TARGET_DIR / "release/gravity-workshop")


def register(sub):
    command = sub.add_parser(
        "workshop", help="Schema, inspection and versioned assembly builds"
    )
    tasks = command.add_subparsers(required=True, dest="task")
    tasks.add_parser("schema")
    for name in ("inspect", "revise", "migrate", "pack"):
        task = tasks.add_parser(name)
        task.add_argument(
            "source", type=Path, help="blueprint JSON or restricted manifest"
        )
        if name == "revise":
            task.add_argument("patch", type=Path, help="RFC 6902 replace operations")
        if name == "pack":
            task.add_argument(
                "out", type=Path, help="append-only compiled content directory"
            )


def tool(*args, read=False):
    subprocess.run(
        [
            "cargo",
            "build",
            "--locked",
            "-q",
            "--release",
            "-p",
            "gravity-workshop",
            "--bin",
            "gravity-workshop",
        ],
        check=True,
    )
    report = subprocess.run(
        [RUST, *map(str, args)], check=True, stdout=subprocess.PIPE if read else None
    )
    if read:
        return json.loads(report.stdout)


def run(args):
    fields = [
        getattr(args, f) for f in ("task", "source", "patch", "out") if hasattr(args, f)
    ]
    tool(*fields)
