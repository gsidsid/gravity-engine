"""Local dashboard and private requirements tree. Runtime data never enters a package."""

from contextlib import contextmanager
import fcntl
import hashlib
import importlib.util
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import threading
import time
from urllib.parse import urlsplit, unquote
import webbrowser
from tools import tasks

ROOT = Path(__file__).resolve().parents[1]
HOME = ROOT / ".local" / "requirements"
LIMIT = 4 * 1024**2
DEFAULT_PORT = 8794
STATUSES = ("idea", "planned", "active", "done")


def register(sub):
    p = sub.add_parser(
        "desk", help="Live module evidence and editable private requirements tree"
    )
    p.add_argument("--port", type=int, default=DEFAULT_PORT)
    p.add_argument(
        "--open", action="store_true", help="Open the local dashboard in a browser"
    )
    p = sub.add_parser(
        "requirements", help="Read the user's private local requirements"
    )
    p.add_argument(
        "--json", action="store_true", help="Return the versioned editable tree"
    )
    p.add_argument("--status", choices=STATUSES)
    p.add_argument("--link", help="Filter by exact module or gate link")


def encode(value):
    return json.dumps(
        value, separators=(",", ":"), ensure_ascii=False, allow_nan=False
    ).encode("utf-8")


def unique(fields):
    result = dict(fields)
    if len(result) != len(fields):
        raise ValueError("duplicate field")
    return result


def decode(raw):
    if len(raw) > LIMIT:
        raise ValueError("save exceeds 4 MiB")
    try:
        return json.loads(raw.decode("utf-8"), object_pairs_hook=unique)
    except (UnicodeError, json.JSONDecodeError, RecursionError) as error:
        raise ValueError("invalid JSON document") from error


def validate(roots):
    seen = set()

    def check(text, maximum, multiline=False):
        return (
            isinstance(text, str)
            and len(text) <= maximum
            and (multiline or bool(text.strip()))
            and all(ord(c) >= 32 or (multiline and c in "\t\r\n") for c in text)
        )

    def visit(nodes, depth):
        if not isinstance(nodes, list) or (depth > 32 and nodes):
            raise ValueError("expected a list of children up to 32 levels")
        for node in nodes:
            if not isinstance(node, dict) or set(node) != {
                "id",
                "title",
                "notes",
                "status",
                "links",
                "children",
            }:
                raise ValueError(
                    "expected id, title, notes, status, links and children"
                )
            key = node["id"]
            if (
                not isinstance(key, str)
                or not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", key)
                or key in seen
            ):
                raise ValueError("invalid or duplicate requirement ID")
            seen.add(key)
            if len(seen) > 4096:
                raise ValueError("maximum of 4096 requirements")
            if (
                not check(node["title"], 240)
                or not check(node["notes"], 32768, True)
                or node["status"] not in STATUSES
            ):
                raise ValueError(f"invalid title, notes or status for {key}")
            links = node["links"]
            if (
                not isinstance(links, list)
                or len(links) > 64
                or not all(check(link, 128) for link in links)
                or len(set(links)) != len(links)
            ):
                raise ValueError(f"invalid links for {key}")
            visit(node["children"], depth + 1)

    visit(roots, 1)
    return roots


class Conflict(Exception):
    pass


def atomic(path, raw):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as staged:
        tmp = Path(staged.name)
        try:
            staged.write(raw)
            staged.flush()
            os.fsync(staged.fileno())
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)
    directory = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


class Tree:
    def __init__(self, home=HOME):
        self.home = home
        self.current = home / "tree.json"

    @contextmanager
    def write(self):
        self.home.mkdir(parents=True, exist_ok=True, mode=0o700)
        if (
            self.home.is_symlink()
            or self.home.stat().st_uid != os.getuid()
            or self.home.stat().st_mode & 0o077
        ):
            raise ValueError("requirements home must be a private local directory")
        with (self.home / "edit.lock").open("a") as guard:
            fcntl.flock(guard, fcntl.LOCK_EX)
            yield

    def read(self):
        if not self.current.exists():
            return {"revision": "empty", "roots": []}
        if self.current.is_symlink() or not self.current.is_file():
            raise ValueError("unexpected tree file type")
        with self.current.open("rb") as source:
            raw = source.read(LIMIT + 1)
        stored = decode(raw)
        if (
            not isinstance(stored, dict)
            or stored.get("format") != 1
            or "roots" not in stored
        ):
            raise ValueError("invalid tree on disk, original preserved")
        return {
            "revision": hashlib.sha256(raw).hexdigest(),
            "roots": validate(stored["roots"]),
        }

    def save(self, doc):
        if (
            not isinstance(doc, dict)
            or set(doc) != {"revision", "roots"}
            or not isinstance(doc["revision"], str)
        ):
            raise ValueError("expected revision and roots")
        roots = validate(doc["roots"])
        with self.write():
            current = self.read()
            if doc["revision"] != current["revision"]:
                raise Conflict(current["revision"])
            if roots == current["roots"]:
                return current
            version = time.time_ns()
            raw = (
                encode({"format": 1, "saved_ns": str(version), "roots": roots}) + b"\n"
            )
            if len(raw) > LIMIT:
                raise ValueError("save exceeds 4 MiB")
            if self.current.exists():
                history = self.home / "history"
                history.mkdir(mode=0o700, exist_ok=True)
                if history.is_symlink():
                    raise ValueError("unexpected history directory")
                # Keep the previous inode until the replacement is fully written.
                os.link(self.current, history / f"{version}_{current['revision']}.json")
                for old in sorted(history.glob("[0-9]*_*.json"), reverse=True)[96:]:
                    if re.fullmatch(r"\d+_[0-9a-f]{64}\.json", old.name):
                        old.unlink()
            atomic(self.current, raw)
            return self.read()


def filtered(nodes, status=None, link=None):
    rows = []
    for node in nodes:
        children = filtered(node["children"], status, link)
        if children or (
            (not status or node["status"] == status)
            and (not link or link in node["links"])
        ):
            rows.append({**node, "children": children})
    return rows


def markdown(doc):
    lines = ["# Gravity requirements", "", f"Revision `{doc['revision']}`", ""]

    def walk(nodes, level):
        prefix = "    " * level
        for node in nodes:
            links = f" · {', '.join(node['links'])}" if node["links"] else ""
            marker = "x" if node["status"] == "done" else " "
            lines.append(
                f"{prefix}- [{marker}] {node['title']} ({node['status']}{links})"
            )
            lines.extend(f"{prefix}    {line}" for line in node["notes"].splitlines())
            walk(node["children"], level + 1)

    walk(doc["roots"], 0)
    return "\n".join(lines) + "\n"


def dashboard():
    spec = importlib.util.spec_from_file_location(
        "gravity_coverage", ROOT / "tools/coverage/dashboard.py"
    )
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def evidence(path):
    base = unquote(path).removeprefix("/files/")
    suffix = Path(base).suffix
    types = {
        ".json": "application/json",
        ".png": "image/png",
        ".txt": "text/plain",
        ".md": "text/plain",
        ".ndjson": "text/plain",
        ".log": "text/plain",
    }
    if (
        not base.startswith(("evidence/", "apps/web/artifacts/"))
        or suffix not in types
        or "\x00" in base
    ):
        raise FileNotFoundError
    file = ROOT
    for component in base.split("/"):
        if (
            not component
            or component.startswith(".")
            or "\\" in component
            or ":" in component
        ):
            raise FileNotFoundError
        file = file / component
        if file.is_symlink():
            raise FileNotFoundError
    if not file.is_file() or file.stat().st_size > 32 * 1024**2:
        raise FileNotFoundError
    return types[suffix], file.read_bytes()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(5)

    def send(self, code, body, kind="application/json", filename=None):
        if not isinstance(body, bytes):
            body = encode(body)
        self.send_response(code)
        self.send_header(
            "Content-Type",
            kind + ("; charset=utf-8" if not kind.startswith("image/") else ""),
        )
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        )
        self.send_header("Referrer-Policy", "no-referrer")
        if filename:
            self.send_header(
                "Content-Disposition", f'attachment; filename="{filename}"'
            )
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self, writing):
        origin = self.headers.get("Origin")
        path = urlsplit(self.path).path
        expected = self.server.origin
        if (
            self.headers.get("Host") != expected[len("http://") :]
            or (origin and origin != expected)
            or (
                (writing or path not in ("/", "/index.html"))
                and self.headers.get("Sec-Fetch-Site") in ("cross-site", "same-site")
            )
        ):
            return self.send(403, {"error": "open the local dashboard directly"})
        if writing:
            if path not in ("/api/requirements", "/api/tasks"):
                raise FileNotFoundError
            if (
                origin != expected
                or self.headers.get_content_type() != "application/json"
                or self.headers.get("Transfer-Encoding")
            ):
                return self.send(403, {"error": "same-origin JSON only"})
            size = int(self.headers.get("Content-Length", "-1"))
            if not 0 < size <= LIMIT:
                return self.send(413, {"error": "save must fit 4 MiB"})
            data = self.rfile.read(size)
            if len(data) != size:
                raise ValueError("incomplete edit")
            doc = decode(data)
            if path == "/api/tasks":
                if not isinstance(doc, dict):
                    raise ValueError("expected a task action")
                return self.send(200, self.server.board.state(doc))
            match = self.headers.get("If-Match")
            if match and (
                not isinstance(doc, dict) or match.strip('"') != doc.get("revision")
            ):
                raise ValueError("inconsistent version precondition")
            return self.send(200, self.server.tree.save(doc))
        if path == "/health":
            return self.send(
                200,
                {
                    "service": "gravity-desk",
                    "version": 1,
                    "instance": self.server.identity,
                },
            )
        if path == "/api/tasks":
            return self.send(200, self.server.board.state())
        match = re.fullmatch(r"/api/tasks/(T[0-9]{3,10})/brief", path)
        if match:
            return self.send(200, {"brief": self.server.board.brief(match[1])})
        if path == "/api/requirements":
            return self.send(200, self.server.tree.read())
        if path == "/api/requirements.md":
            return self.send(
                200,
                markdown(self.server.tree.read()).encode(),
                "text/markdown",
                "gravity-requirements.md",
            )
        if path == "/api/requirements.json":
            return self.send(
                200,
                self.server.tree.read(),
                "application/json",
                "gravity-requirements.json",
            )
        if path.startswith("/files/"):
            kind, raw = evidence(path)
            return self.send(200, raw, kind)
        if path == "/favicon.ico":
            return self.send(204, b"")
        if path in ("/", "/index.html", "/api/progress"):
            data = self.server.snapshot()
            if path == "/api/progress":
                return self.send(200, data)
            return self.send(200, self.server.view.html(data).encode(), "text/html")
        raise FileNotFoundError

    def handle_api(self, writing):
        try:
            self.dispatch(writing)
        except tasks.Conflict as conflict:
            self.send(409, {"error": str(conflict)})
        except Conflict as conflict:
            self.send(
                409,
                {"error": "tree changed in another session", "revision": str(conflict)},
            )
        except FileNotFoundError:
            self.send(404, {"error": "unavailable"})
        except (ValueError, UnicodeError) as error:
            self.send(400, {"error": str(error)})
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            pass
        except Exception as error:
            print("Desk request failed", type(error).__name__, file=sys.stderr)
            self.send(500, {"error": "unable to complete the local request"})

    def do_PUT(self):
        self.handle_api(True)

    def do_GET(self):
        self.handle_api(False)


def identity(home):
    return hashlib.sha256(str(home.resolve()).encode()).hexdigest()


class Desk(ThreadingHTTPServer):
    def __init__(self, port, tree, view):
        self.tree = tree
        self.board = tasks.Board(tree)
        self.view = view
        self.cache = None
        self.refresh = threading.Lock()
        self.identity = identity(tree.home)
        super().__init__(("127.0.0.1", port), Handler)
        self.origin = f"http://127.0.0.1:{self.server_port}"

    def snapshot(self):
        with self.refresh:
            if self.cache is None or time.monotonic() - self.cache[0] > 3.0:
                self.cache = (time.monotonic(), self.view.snapshot())
            return self.cache[1]


def matching(port):
    connection = HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        connection.request("GET", "/health")
        response = connection.getresponse()
        if response.status == 200:
            return decode(response.read(1024)) == {
                "service": "gravity-desk",
                "version": 1,
                "instance": identity(HOME),
            }
    except (OSError, ValueError):
        pass
    finally:
        connection.close()
    return False


def run(args):
    tree = Tree()
    if args.op == "requirements":
        data = tree.read()
        data["roots"] = filtered(data["roots"], args.status, args.link)
        print(
            encode(data).decode() if args.json else markdown(data),
            end="\n" if args.json else "",
        )
        return
    if not 0 <= args.port < 65536:
        raise ValueError("invalid loopback port")
    if args.port and matching(args.port):
        url = f"http://127.0.0.1:{args.port}/"
        print(f"Gravity dashboard is already open at {url}", flush=True)
        if args.open:
            webbrowser.open(url)
        return
    with Desk(args.port, tree, dashboard()) as http:
        url = http.origin + "/"
        print(
            f"Gravity dashboard at {url}\nPrivate notes in {tree.current}\nPress Ctrl+C to stop.",
            flush=True,
        )
        if args.open:
            webbrowser.open(url)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
