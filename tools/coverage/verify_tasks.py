"""Test the live board in a unique temp directory. No user's live board is contacted."""

from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import sys, subprocess, argparse, secrets, json

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.desk import Desk, Tree, dashboard
from tools.tasks import Board


def run(image_path):
    with TemporaryDirectory() as temp:
        d = Path(temp)
        notes = Tree(d / "notes")
        marker = secrets.token_hex(16)
        notes.save(
            {
                "revision": "empty",
                "roots": [
                    {
                        "id": marker,
                        "title": "Adjustable engine mounts",
                        "notes": "Support variable nozzle gimbals.",
                        "links": ["G13", "assembly"],
                        "status": "idea",
                        "children": [],
                    }
                ],
            }
        )
        original = notes.read()
        report = dashboard()
        page = d / "snapshot.html"
        page.write_text(report.html(report.snapshot()))
        with Desk(0, notes, report) as server:
            assert server.server_port != 8794
            examples = json.loads(
                Path(__file__).with_name("sample_tasks.json").read_text()
            )
            server.board = Board(notes, seeds=examples)
            t = Thread(target=server.serve_forever, daemon=True)
            t.start()
            try:
                subprocess.run(
                    [
                        "node",
                        "tools/coverage/verify_tasks.mjs",
                        server.origin,
                        server.identity,
                        marker,
                        str(page),
                        str(image_path or ""),
                    ],
                    cwd=ROOT,
                    check=True,
                    timeout=90,
                )
                assert (
                    original == notes.read()
                ), "a task edit changed the requirements tree"
            finally:
                server.shutdown()
                t.join(timeout=2)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--image",
        help="Optional path for a synthetic local task board screenshot",
        type=Path,
    )
    run(p.parse_args().image)
