import argparse
import json
from pathlib import Path
import sys

from tools.debrief import FORMAT, LIMIT, Unreadable, debrief, markdown


def main():
    parser = argparse.ArgumentParser(
        prog="python3 -m tools.debrief", description=__doc__
    )
    parser.add_argument("report", help="saved result.json, or - for standard input")
    parser.add_argument("--format", choices=("markdown", "json"), default="markdown")
    args = parser.parse_args()
    try:
        if args.report == "-":
            raw = sys.stdin.buffer.read(LIMIT + 1)
        else:
            with Path(args.report).open("rb") as f:
                raw = f.read(LIMIT + 1)
        summary = debrief(raw)
    except (Unreadable, OSError) as error:
        problem = dict(
            format=FORMAT,
            status="unreadable",
            kind=getattr(error, "kind", "unavailable"),
            error=str(error),
        )
        print(json.dumps(problem), file=sys.stderr)
        return 2
    if args.format == "json":
        text = json.dumps(summary, indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    else:
        text = markdown(summary)
    # Always UTF-8, so the terminal's encoding cannot change or break the output.
    sys.stdout.buffer.write(text.encode("utf-8"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
