"""Serve the compiled sandbox locally, in a browser or its own desktop window."""

import argparse
import subprocess
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent


class FlightHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm",
                      ".js": "text/javascript", ".mjs": "text/javascript"}

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *args):
        pass


def desktop(url: str):
    """Install the locked runtime only for users who choose a desktop window."""
    if not (HERE / "node_modules/electron/path.txt").is_file():
        print("Installing the desktop runtime…", flush=True)
        subprocess.run(
            ["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"],
            cwd=HERE, check=True,
        )
        subprocess.run(["node", "node_modules/electron/install.js"], cwd=HERE, check=True)
    runtime = subprocess.check_output(
        ["node", "-p", "require('electron')"], text=True, cwd=HERE,
    ).strip()
    subprocess.run([runtime, str(HERE / "desktop.cjs"), url], cwd=HERE, check=True)


def serve(site: Path, port: int, window: bool, browser: bool):
    if not (site / "sandbox.html").is_file():
        raise FileNotFoundError("Missing the WebGPU client. Keep the dist directory beside play.py.")
    handler = partial(FlightHandler, directory=site)
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        address = f"http://127.0.0.1:{server.server_port}/sandbox.html"
        print(f"Flight sandbox · {address}", flush=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            if window:
                desktop(address)
            else:
                if browser:
                    webbrowser.open(address)
                thread.join()
        except KeyboardInterrupt:
            pass
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=5188)
    parser.add_argument("--desktop", action="store_true")
    options = parser.parse_args()
    if not 1 <= options.port <= 65535:
        parser.error("Choose a port from 1 through 65535")
    serve(HERE / "dist", options.port, options.desktop, not options.desktop)
