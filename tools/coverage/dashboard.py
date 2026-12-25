"""Generate a portable, offline engine progress report or stamp a focused check."""

import argparse, sys, json
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
if str(HERE.parents[1]) not in sys.path:
    sys.path.insert(1, str(HERE.parents[1]))
from coverage_sources import (
    ROOT,
    OUT,
    utc,
    read,
    data,
    check,
    atomic,
    dump,
    digest,
    inventory,
)


def snapshot():
    from coverage_report import report

    return report()


def html(value=None):
    payload = (
        json.dumps(
            value if value is not None else snapshot(),
            ensure_ascii=True,
            allow_nan=False,
        )
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
    )
    source = (HERE / "desk.html").read_text()
    return (
        source.replace(
            "/* CSS */",
            "\n".join((HERE / f"{name}.css").read_text() for name in ("desk", "tasks")),
        )
        .replace(
            "/* APP */",
            "\n".join((HERE / f"{name}.js").read_text() for name in ("desk", "tasks")),
        )
        .replace("/* DATA */", payload)
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="task")
    c = sub.add_parser(
        "check",
        help="Run one command, preserve its exit code and record source stamps.",
    )
    c.add_argument(
        "--module", required=True, action="append", help="Comma-separated module IDs"
    )
    c.add_argument(
        "--gates", default=[], action="append", help="Comma-separated package IDs"
    )
    c.add_argument("--name")
    c.add_argument("command", nargs=argparse.REMAINDER)
    sub.add_parser("inventory")
    args = p.parse_args()
    if args.task == "check":
        return check(args)
    if args.task == "inventory":
        print(json.dumps(inventory(), indent=2))
        return 0
    value = snapshot()
    dump(OUT / "progress.json", value)
    atomic(OUT / "index.html", html(value))
    print(
        json.dumps(
            {
                "updated": value["updated"],
                "path": str(OUT / "index.html"),
                "revision": value["revision"],
            }
        )
    )
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, OSError) as e:
        print(f"coverage: {e}", file=sys.stderr)
        raise SystemExit(2)
