"""Exercise the desktop and mobile dashboard against an isolated temporary note store."""

import subprocess, sys, tempfile, threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.desk import Desk, Tree, dashboard

if __name__ == "__main__":
    subprocess.run(
        [sys.executable, "tools/coverage/dashboard.py"], cwd=ROOT, check=True
    )
    subprocess.run(["node", "tools/coverage/preview.mjs"], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory() as temp:
        with Desk(0, Tree(Path(temp)), dashboard()) as s:
            thread = threading.Thread(target=s.serve_forever, daemon=True)
            thread.start()
            try:
                subprocess.run(
                    ["node", "tools/coverage/verify.mjs", s.origin, s.identity],
                    cwd=ROOT,
                    check=True,
                )
            finally:
                s.shutdown()
                thread.join()
