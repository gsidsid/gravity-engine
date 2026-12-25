"""Export a clean Git commit. Never sweep local worlds or build products into a ZIP."""

import argparse
import hashlib
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Fresh path for a source ZIP")
    args = parser.parse_args()
    commit = git("rev-parse", "--verify", "HEAD")
    if git("status", "--porcelain", "--untracked-files=normal"):
        parser.error("Commit or set aside your changes before exporting")
    out = args.output or ROOT / ".local" / f"gravity-{commit[:12]}.zip"
    if out.exists() or out.is_symlink():
        parser.error(f"Path already exists: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as base:
        archive = Path(base) / "source.zip"
        git("archive", "--format=zip", "--prefix=Gravity-Engine/", "-o", str(archive.absolute()), commit)
        with zipfile.ZipFile(archive) as zipped:
            if zipped.testzip() or "Gravity-Engine/Cargo.lock" not in zipped.namelist():
                raise SystemExit("Incomplete source archive")
        with archive.open("rb") as body:
            digest = hashlib.file_digest(body, "sha256").hexdigest()
        out.hardlink_to(archive)
    print(f"{commit}  {out}\nSHA-256  {digest}")


if __name__ == "__main__":
    main()
