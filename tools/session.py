"""Fly a private orbital world one request at a time. Standard library only.

    from tools.session import Session
    with Session("examples/session/free-flight.json") as world:
        world.act({"id": "pilot", "action": {"kind": "claim"}})
        print(world.step(ticks=1)["receipts"])

From a shell, `python3 tools/session.py SCENARIO` builds the program and connects
it to stdin and stdout. See docs/agent-session.md.
"""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BLUEPRINT = ROOT / "examples/workshop/shipyard.json"
NAME = "gravity-session"


class SessionError(Exception):
    """The world refused a request. It is unchanged and still open."""

    def __init__(self, code, message):
        super().__init__(f"{code}: {message}")
        self.code = code


class SessionClosed(Exception):
    """The program ended, so there is nothing left to ask."""


def build():
    """Compile the program if its sources changed, and return its path."""
    print(
        "Building gravity-session with Cargo. This waits for other builds to finish.",
        file=sys.stderr,
        flush=True,
    )
    result = subprocess.run(
        ["cargo", "build", "--locked", "--release", "--quiet", "-j", "2"]
        + ["--message-format=json", "-p", "gravity-experiment"]
        + ["--features", "orbital", "--bin", NAME],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        text=True,
        check=True,
    )
    for line in result.stdout.splitlines():
        item = json.loads(line)
        if item.get("executable") and item["target"]["name"] == NAME:
            return item["executable"]
    raise RuntimeError(f"cargo did not report {NAME}")


class Session:
    """One process and its branches. `scenario` is a path or a dict.

    Give `binary` the path of a built program to skip Cargo.
    """

    def __init__(self, scenario, blueprint=BLUEPRINT, binary=None, rules=None):
        self._count = 0
        self._file = None
        binary = binary or build()
        if isinstance(scenario, dict):
            self._file = tempfile.NamedTemporaryFile("w", suffix=".json")
            json.dump(scenario, self._file, allow_nan=False)
            self._file.flush()
            scenario = self._file.name
        command = [binary, blueprint, scenario] + ([rules] if rules else [])
        try:
            self._process = subprocess.Popen(
                [os.fspath(part) for part in command],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                encoding="utf-8",
            )
        except OSError:
            self._discard()
            raise

    def call(self, op, **fields):
        """Send one request and return its result. Arguments of None are left out."""
        self._count += 1
        request = {k: v for k, v in fields.items() if v is not None}
        request.update(v=1, id=self._count, op=op)
        # Encode first, so a bad argument cannot leave half a request behind.
        line = json.dumps(request, allow_nan=False) + "\n"
        try:
            self._process.stdin.write(line)
            self._process.stdin.flush()
            reply = self._process.stdout.readline()
        except (OSError, ValueError) as e:
            raise SessionClosed(str(e)) from e
        if not reply.endswith("\n"):
            code = self._process.wait()
            raise SessionClosed(f"the session program ended with status {code}")
        reply = json.loads(reply)
        if reply["ok"]:
            return reply["result"]
        raise SessionError(**reply["error"])

    def describe(self):
        return self.call("describe")

    def observe(self, branch=None):
        return self.call("observe", branch=branch)

    def act(self, *commands, branch=None, discard_pending=None):
        return self.call(
            "act",
            commands=list(commands),
            branch=branch,
            discard_pending=discard_pending,
        )

    def step(
        self,
        ticks=None,
        to_tick=None,
        to_us=None,
        event=None,
        samples=None,
        branch=None,
    ):
        return self.call(
            "step",
            ticks=ticks,
            to_tick=to_tick,
            to_us=None if to_us is None else str(to_us),
            event=event,
            samples=samples,
            branch=branch,
        )

    def save(self, name, branch=None):
        return self.call("save", name=name, branch=branch)

    def restore(self, save, branch=None):
        return self.call("restore", save=save, branch=branch)

    def fork(self, name, branch=None):
        return self.call("fork", name=name, branch=branch)

    def compare(self, left, right):
        return self.call("compare", left=left, right=right)

    def drop(self, branch=None, save=None):
        """Free a branch or a save."""
        if branch is None and save is None:
            raise ValueError("name a branch or a save")
        return self.call("close", branch=branch, save=save)

    def close(self):
        """End the session. Ending its input is enough, so this cannot be refused."""
        try:
            self._process.stdin.close()
        except OSError:
            pass
        self._process.stdout.close()
        code = self._process.wait()
        self._discard()
        return code

    def _discard(self):
        if self._file:
            self._file.close()
            self._file = None

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()


def main():
    parser = argparse.ArgumentParser(description="Open a session on stdin and stdout.")
    parser.add_argument("scenario")
    parser.add_argument("--blueprint", default=BLUEPRINT)
    parser.add_argument(
        "--rules", help="identity to record instead of the program hash"
    )
    args = parser.parse_args()
    command = [build(), args.blueprint, args.scenario]
    command += [args.rules] if args.rules else []
    return subprocess.run([os.fspath(part) for part in command]).returncode


if __name__ == "__main__":
    sys.exit(main())
