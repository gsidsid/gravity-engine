"""Run a pinned flight release without changing the active checkout."""

import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

# Update only after the matching WebGPU-only revision passes the flight checks.
REVISION = "23a7219552d40a5aae8923889a4d7de9e121c0e3"
REPOSITORY = "https://github.com/gsidsid/gravity-engine.git"


def prepare(root: Path) -> Path:
    """Cache only the compiled client. A failed build cannot become a preview."""
    destination = root / ".local" / "webgpu" / REVISION
    site = destination / "dist"
    if (site / "sandbox.html").is_file():
        return site

    destination.mkdir(parents=True, exist_ok=True)
    print(f"Building WebGPU {REVISION[:9]} in a separate directory…", flush=True)
    with TemporaryDirectory(dir=destination) as folder:
        tree = Path(folder)
        local = subprocess.run(
            ["git", "cat-file", "-e", REVISION + "^{commit}"], cwd=root,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        source = str(root) if local.returncode == 0 else REPOSITORY
        env = os.environ.copy()
        # Use the same optional local wasm-bindgen as tools/wasm.sh.
        for directory in sorted((root / ".local").glob("wasm-bindgen-0.2.105-*")):
            if os.access(directory / "wasm-bindgen", os.X_OK):
                env["PATH"] = str(directory) + os.pathsep + env["PATH"]
                break
        env.update(GRAVITY_PACKAGE_ROADS="1", GRAVITY_PACKAGE_DETAILS="1", GRAVITY_WASM_PROFILE="release")

        def run(*cmd):
            subprocess.run(cmd, check=True, cwd=tree, env=env)

        run("git", "init", "--quiet")
        run("git", "fetch", "--quiet", "--no-tags", "--depth=1", source, REVISION)
        run("git", "checkout", "--quiet", "--detach", REVISION)
        for workspace in ("apps/host", "apps/web"):
            run("npm", "ci", "--prefix", workspace, "--no-audit", "--no-fund")
        run("tools/wasm.sh")
        run("npm", "run", "build", "--prefix", "apps/web")
        output = tree / "apps/web/dist"
        if not (output / "sandbox.html").is_file():
            raise RuntimeError("Build did not produce the WebGPU sandbox")
        try:
            output.rename(site)
        except OSError:
            if not (site / "sandbox.html").is_file():
                raise
    return site


def run(args):
    from .play import serve

    site = prepare(Path.cwd())
    print(f"RaySynapse WebGPU build {REVISION[:9]}", flush=True)
    serve(site, args.port, args.desktop, args.open)
