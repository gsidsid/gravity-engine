"""Local, private PostgreSQL worlds. Immutable archives restore into a new home."""

import argparse
import contextlib
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
from tools.commands import TARGET_DIR

ROOT = Path(__file__).resolve().parents[1]
WORLDS = ROOT / ".local/worlds"
BINARY = TARGET_DIR / "release/gravity-universe"
PROFILES = ("fleet", "physical", "mixed")


def register(sub):
    p = sub.add_parser(
        "world", help="Run or inspect a persistent headless multiplayer world"
    )
    p.add_argument("name", help="private local slot under .local/worlds")
    p.add_argument("--actors", type=int)
    p.add_argument(
        "--blueprint",
        type=Path,
        help="start a new physical world from a workshop document or restricted manifest",
    )
    p.add_argument(
        "--profile",
        choices=PROFILES,
        help="new worlds default to physical, mixed adds the outer survey workload",
    )
    p.add_argument(
        "--isolated",
        action="store_true",
        help="disable delegated service access at creation",
    )
    p.add_argument("--port", type=int, default=8877)
    p.add_argument("--keys", type=Path, help="private actor credentials file")
    p.add_argument(
        "--stop-at", type=int, help="absolute tick at which to close cleanly"
    )
    p.add_argument("--metrics", type=int, default=3600, help="ticks per metrics report")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument(
        "--verify",
        action="store_true",
        help="read and replay the full timeline, without taking the writer fence",
    )
    mode.add_argument("--status", action="store_true")
    mode.add_argument(
        "--inspect",
        action="store_true",
        help="recover the latest checkpoint and tail without acquiring custody",
    )
    mode.add_argument(
        "--backup", type=Path, help="exclusive path for a private dump and manifest"
    )
    mode.add_argument(
        "--restore", type=Path, help="verify an archive into a new, separate local slot"
    )


def write_new(path, value):
    with path.open("x") as f:
        json.dump(value, f, indent=2)
        f.flush()
        os.fsync(f.fileno())


def environment(socket):
    env = {
        k: v
        for k, v in os.environ.items()
        if not k.startswith("PG") and k != "DATABASE_URL"
    }
    env.update(
        GRAVITY_PG_DIR=str(socket),
        PGHOST=str(socket),
        PGPORT="5432",
        PGDATABASE="postgres",
        PGUSER="gravity",
    )
    return env


def private(home):
    if (
        home.is_symlink()
        or not home.is_dir()
        or home.stat().st_uid != os.getuid()
        or home.stat().st_mode & 0o077
    ):
        raise ValueError("world slot must be a private directory owned by this user")


@contextlib.contextmanager
def server(home, readonly):
    data = home / "data"
    with (home / "lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            if not readonly:
                raise ValueError("world already running")
            socket = (home / "active").read_text().strip()
            if not re.fullmatch(r"/tmp/gravity\.[\w-]+", socket):
                raise ValueError("invalid socket path")
            yield environment(socket)
            return
        with tempfile.TemporaryDirectory(dir="/tmp", prefix="gravity.") as socket:
            env = environment(socket)
            control = ["pg_ctl", "-D", str(data)]
            options = f"-k {socket} -h '' -c unix_socket_permissions=0700 -c max_wal_size=128MB -c min_wal_size=32MB -p 5432"
            subprocess.run(
                [
                    *control,
                    "-w",
                    "-l",
                    str(home / "postgres.log"),
                    "-o",
                    options,
                    "start",
                ],
                check=True,
                # macOS refuses to start PostgreSQL when the shell sets no locale.
                env=env | {"LC_ALL": "C"},
                stdout=sys.stderr,
            )
            try:
                (home / "active").write_text(socket)
                yield env
            finally:
                (home / "active").unlink(missing_ok=True)
                subprocess.run(
                    [*control, "-m", "fast", "-w", "stop"],
                    check=True,
                    env=env,
                    stdout=sys.stderr,
                )


def checksum(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def run(args):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,47}", args.name):
        raise ValueError("use letters, digits, hyphen and underscore for a world name")
    os.umask(0o077)
    WORLDS.mkdir(parents=True, exist_ok=True, mode=0o700)
    private(WORLDS)
    path = WORLDS / args.name
    readonly = bool(args.status or args.verify or args.backup or args.inspect)
    if args.blueprint and (
        path.exists()
        or readonly
        or args.restore
        or args.profile not in (None, "physical")
    ):
        raise ValueError("--blueprint is for a new physical world only")
    if readonly and not path.exists():
        raise ValueError("slot does not exist")
    if args.restore and path.exists():
        raise ValueError("restore requires a new slot")
    if args.stop_at is not None and (args.stop_at < 1 or readonly or args.restore):
        raise ValueError("supply a positive --stop-at with a writer")
    if not (1 <= args.metrics <= 36000 and 0 <= args.port < 65536):
        raise ValueError("invalid port or metrics interval")
    if args.restore:
        manifest = json.loads(Path(str(args.restore) + ".json").read_text())
        if not args.restore.is_file() or manifest.get("format") != 1:
            raise ValueError("invalid archive")
        expected = manifest.pop("archive_sha256", None)
        if not expected or checksum(args.restore) != expected:
            raise ValueError("archive digest mismatch")
    else:
        manifest = {
            "format": 1,
            "universe": args.name,
            "actors": (
                (32 if args.profile == "mixed" else 2)
                if args.actors is None
                else args.actors
            ),
            "profile": args.profile or "physical",
            "keyed": bool(args.keys),
            "isolated": args.isolated,
        }
    if path.exists():
        private(path)
        manifest = json.loads((path / "world.json").read_text())
    if args.blueprint:
        from tools import workshop

        packed = workshop.tool("normalize", args.blueprint, read=True)
        manifest.update(actors=packed["actors"], blueprint=packed["source"])
    authored = "blueprint" in manifest
    if authored and (
        manifest.get("profile") != "physical"
        or not isinstance(manifest["blueprint"], dict)
    ):
        raise ValueError("invalid authored profile")
    manifest.setdefault("profile", "fleet")
    manifest.setdefault("keyed", False)
    profile = manifest["profile"]
    if (
        manifest.get("format") != 1
        or not 1 <= manifest["actors"] <= 128
        or profile not in PROFILES
        or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,47}", manifest["universe"])
    ):
        raise ValueError("invalid manifest or actor count")
    if (
        (args.actors is not None and args.actors != manifest["actors"])
        or (args.isolated and not manifest["isolated"])
        or (args.profile and args.profile != profile)
    ):
        raise ValueError("cannot change the genesis of a populated slot")
    if not (readonly or args.restore):
        if manifest["keyed"] and not args.keys:
            raise ValueError("this world requires --keys")
        if args.keys:
            credentials = json.loads(args.keys.read_text())
            if (
                not isinstance(credentials, dict)
                or not credentials
                or any(
                    k not in {str(i) for i in range(1, manifest["actors"] + 1)}
                    or not isinstance(v, str)
                    or not v.isascii()
                    or not v.isprintable()
                    or len(v) < 32
                    or v != v.strip()
                    for k, v in credentials.items()
                )
            ):
                raise ValueError(
                    "expected valid actor numbers and at least 32 ASCII characters per credential"
                )
    if not (args.backup or args.status):
        subprocess.run(
            [
                "cargo",
                "build",
                "--locked",
                "--release",
                "-p",
                "gravity-universe",
                "--features",
                "workshop" if authored else "physical",
                "--bin",
                "gravity-universe",
            ],
            check=True,
        )
    if not path.exists():
        with tempfile.TemporaryDirectory(dir=WORLDS, prefix="creating-") as temp:
            tmp = Path(temp)
            write_new(tmp / "world.json", manifest)
            if authored:
                with (tmp / "blueprint.json").open("x") as out:
                    json.dump(
                        manifest["blueprint"],
                        out,
                        allow_nan=False,
                        separators=(",", ":"),
                    )
                    out.flush()
                    os.fsync(out.fileno())
            subprocess.run(
                [
                    "initdb",
                    "-D",
                    str(tmp / "data"),
                    "--auth-local=trust",
                    "--auth-host=reject",
                    "--username=gravity",
                    "--locale=C",
                    "--encoding=UTF8",
                    "--no-instructions",
                ],
                env=environment(""),
                check=True,
                stdout=subprocess.DEVNULL,
            )
            if args.restore:
                with server(tmp, False) as env:
                    subprocess.run(
                        [
                            "pg_restore",
                            "--single-transaction",
                            "--no-owner",
                            "--no-privileges",
                            "--exit-on-error",
                            "-d",
                            "postgres",
                            str(args.restore.resolve()),
                        ],
                        env=env,
                        check=True,
                    )
                    # A restored database has no statistics, and without them
                    # the replay below can take many times longer. Only the replay
                    # decides whether the archive is good.
                    try:
                        subprocess.run(
                            ["vacuumdb", "--analyze-only", "--quiet"],
                            env=env,
                            check=True,
                        )
                    except (OSError, subprocess.CalledProcessError) as error:
                        print(
                            f"No statistics, so the check may take longer: {error}",
                            file=sys.stderr,
                        )
                    subprocess.run(
                        [
                            str(BINARY),
                            "--world",
                            manifest["universe"],
                            "--profile",
                            profile,
                            "--actors",
                            str(manifest["actors"]),
                            *(["--isolated"] if manifest["isolated"] else []),
                            *(
                                ["--blueprint", str(tmp / "blueprint.json")]
                                if authored
                                else []
                            ),
                            "--verify",
                        ],
                        env=env,
                        check=True,
                    )
            os.rename(tmp, path)
        if args.restore:
            print(
                json.dumps(
                    {
                        "restored": args.name,
                        "original_identity": manifest["universe"],
                        "verified": True,
                    }
                )
            )
            return
    private(path)
    private(path / "data")
    if (
        authored
        and json.loads((path / "blueprint.json").read_text()) != manifest["blueprint"]
    ):
        raise ValueError("pinned blueprint disagrees with slot")
    with server(path, readonly) as env:
        if args.status:
            sql = """SELECT json_build_object('world',universe,'domain',domain,'tick',tick::text,'at_us',at_us::text,'fence',fence,
                'checkpoint',checkpoint::text,'rules',rules,'database_bytes',pg_database_size(current_database())) FROM gravity.frontier ORDER BY universe,domain"""
            subprocess.run(
                ["psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
                env=env,
                check=True,
            )
            return
        if args.backup:
            sidecar = Path(str(args.backup) + ".json")
            if sidecar.exists():
                raise FileExistsError(sidecar)
            with args.backup.open("xb") as out:
                subprocess.run(
                    ["pg_dump", "-Fc", "--no-owner", "--no-privileges", "postgres"],
                    env=env,
                    check=True,
                    stdout=out,
                )
                out.flush()
                os.fsync(out.fileno())
            write_new(sidecar, {**manifest, "archive_sha256": checksum(args.backup)})
            print(
                json.dumps(
                    {
                        "archive": str(args.backup),
                        "metadata": str(sidecar),
                        "private": True,
                    }
                )
            )
            return
        if not readonly and args.keys and not manifest["keyed"]:
            manifest["keyed"] = True
            with tempfile.TemporaryDirectory(dir=path) as stage:
                updated = Path(stage) / "world.json"
                write_new(updated, manifest)
                os.replace(updated, path / "world.json")
        cmd = [
            str(BINARY),
            "--profile",
            profile,
            "--world",
            manifest["universe"],
            "--actors",
            str(manifest["actors"]),
            "--port",
            str(args.port),
            "--metrics",
            str(args.metrics),
        ]
        if authored:
            cmd.extend(["--blueprint", str(path / "blueprint.json")])
        if manifest["isolated"]:
            cmd.append("--isolated")
        if args.verify:
            cmd.append("--verify")
        if args.inspect:
            cmd.append("--inspect")
        if args.keys and not readonly:
            cmd.extend(["--keys", str(args.keys)])
        if args.stop_at is not None:
            cmd.extend(["--stop-at", str(args.stop_at)])
        if not readonly:
            print(
                f"Headless server · {path} · Ctrl+C closes the world and preserves its journal.",
                file=sys.stderr,
                flush=True,
            )
        with subprocess.Popen(cmd, env=env, start_new_session=True) as proc:
            old = {
                sig: signal.signal(sig, lambda *_: proc.send_signal(signal.SIGINT))
                for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)
            }
            try:
                code = proc.wait()
                if code:
                    raise RuntimeError(f"world stopped with status {code}")
            finally:
                for sig, handler in old.items():
                    signal.signal(sig, handler)
