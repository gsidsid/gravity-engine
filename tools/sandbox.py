"""Build the in-browser sandbox with the locked worker, then serve only on loopback."""

import os
from pathlib import Path
import subprocess


def register(sub):
    p = sub.add_parser("sandbox", help="Launch the interactive orbital flight sandbox")
    p.add_argument("--port", type=int, default=5188)
    p.add_argument("--dev", action="store_true", help="Run Vite with hot reload")
    p.add_argument("--webgpu", action="store_true", help="Build and play this checkout’s RaySynapse WebGPU release")
    target = p.add_mutually_exclusive_group()
    target.add_argument("--open", action="store_true", help="Open the sandbox in your browser")
    target.add_argument("--desktop", action="store_true", help="Open this checkout’s RaySynapse release in a desktop window")


def run(args):
    from tools.commands import call, deps

    if not 1 <= args.port <= 65535:
        raise ValueError("choose a port from 1 through 65535")
    if (args.webgpu or args.desktop) and args.dev:
        raise ValueError("For hot reload, use --dev without --webgpu or --desktop.")
    deps()
    # A checkout upgraded from WebGL can have a complete old npm install.
    # Only refresh it when a required renderer dependency is absent.
    modules = Path("apps/web/node_modules")
    if modules.is_dir() and not all(
        (modules / name / "package.json").is_file()
        for name in ("raysynapse", "meshoptimizer", "@webgpu/types")
    ):
        call("npm", "ci", "--prefix", "apps/web", "--no-audit", "--no-fund")
    call("tools/wasm.sh", env=dict(os.environ, GRAVITY_WASM_PROFILE="release"))
    web = Path("apps/web")
    command = ["node_modules/.bin/vite"]
    if not args.dev:
        call("npm", "run", "build", "--prefix", str(web))
        if args.desktop or args.webgpu:
            from tools.preview.play import serve

            return serve(web / "dist", args.port, args.desktop, args.open)
        command.append("preview")
    command.extend(["--host", "127.0.0.1", "--port", str(args.port), "--strictPort"])
    if args.open:
        command.extend(["--open", "/sandbox.html"])
    print(f"Flight sandbox · http://127.0.0.1:{args.port}/sandbox.html", flush=True)
    try:
        subprocess.run(command, cwd=web, check=True)
    except KeyboardInterrupt:
        pass
