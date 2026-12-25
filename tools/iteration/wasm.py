#!/usr/bin/env python3
"""Run the §14.5 incremental worker matrix. All builds are scratch copies."""
import argparse
import asyncio
from pathlib import Path
import sys
from wasm.matrix import execute
from wasm.probe import sanitized


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--preview", action="store_true", help="run six edits and control cases in one unpadded lane"
    )
    mode.add_argument(
        "--case",
        type=int,
        metavar="N",
        help="run a single edit from 1 to 50 with its actual pass/fail exit code",
    )
    mode.add_argument(
        "--verify",
        type=Path,
        metavar="DIRECTORY",
        help="reconstruct a full measurement offline without Cargo or Chrome",
    )
    parser.add_argument("--workers", type=int, choices=(1, 3))
    parser.add_argument("--factor", type=int, choices=(0, 1, 10))
    parser.add_argument("--out", type=Path, help="parent for a new unique evidence folder")
    parser.add_argument("--reserve-mib", type=int, default=512, help="minimum free disk space to retain")
    parser.add_argument(
        "--restart", action="store_true", help="also exercise clean replay in a subset or preview"
    )
    args = parser.parse_args()
    if args.case is not None and not 1 <= args.case <= 50:
        parser.error("--case expects 1 to 50")
    if (args.case or args.preview) and (args.factor is not None or args.workers is not None):
        parser.error("--case and --preview run in one unpadded lane")
    if args.case and args.restart:
        parser.error("--case is single-shot")
    if args.reserve_mib < 0:
        parser.error("Negative disk reserve")
    if args.verify:
        from wasm.verify import verify

        verify(args.verify)
        return 0
    return 0 if asyncio.run(execute(args)) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, RuntimeError, TimeoutError) as exc:
        print("Worker probe failed. " + sanitized(exc), file=sys.stderr)
        sys.exit(2)
