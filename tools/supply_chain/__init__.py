"""Check dependencies and bundled files before a release.

Covers package sources, licences, yanked or withdrawn versions, known vulnerabilities, the Rust
inventory, and the origin of every binary file that Git would publish. Requires Python 3.11, Git
and Cargo. Nothing is built or installed.

Network use: the crates.io index, the npm registry and OSV. They receive the names and versions of
public packages. Names of packages in this workspace are never sent.
"""

from __future__ import annotations

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from fnmatch import fnmatchcase
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import time
import tomllib
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
POLICY = "tools/supply_chain/policy.json"
ASSETS = "tools/supply_chain/assets.json"
INVENTORY = "evidence/dependencies.json"
CRATES, NPM, OSV = "https://index.crates.io/", "https://registry.npmjs.org/", "https://api.osv.dev/"
HOSTS = {urlsplit(u).netloc for u in (CRATES, NPM, OSV)}
ECOSYSTEM = {"cargo": "crates.io", "npm": "npm"}
MAX_REPLY = 32 << 20
BATCH = 500
# Some of these are text, but all are works that need an origin.
MEDIA = {
    ".svg", ".gltf", ".glb", ".obj", ".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".hdr",
    ".exr", ".ktx2", ".mp3", ".wav", ".ogg", ".flac", ".mp4", ".webm", ".ttf", ".otf", ".woff",
    ".woff2", ".pdf", ".wasm",
}  # fmt: skip


class Unavailable(Exception):
    """A lookup that did not finish. It must never count as a pass."""


# --- Licences


def permitted(expression, allowed):
    """Whether an SPDX expression can be met with allowed licences. Raises ValueError if malformed."""
    # Older crates write "MIT/Apache-2.0" for a choice.
    tokens = re.findall(r"[()]|[^\s()]+", expression.replace("/", " OR "))
    at = 0

    def peek():
        return tokens[at] if at < len(tokens) else None

    def take():
        nonlocal at
        at += 1
        return tokens[at - 1]

    def either():
        ok = both()
        while peek() == "OR":
            take()
            ok = both() or ok
        return ok

    def both():
        ok = one()
        while peek() == "AND":
            take()
            ok = one() and ok
        return ok

    def one():
        if peek() in (None, ")", "AND", "OR", "WITH"):
            raise ValueError(f"malformed licence {expression!r}")
        name = take()
        if name == "(":
            ok = either()
            if peek() != ")":
                raise ValueError(f"malformed licence {expression!r}")
            take()
            return ok
        if peek() == "WITH":
            take()
            if peek() in (None, "(", ")", "AND", "OR", "WITH"):
                raise ValueError(f"malformed licence {expression!r}")
            name += " WITH " + take()
        return name in allowed

    ok = either()
    if at != len(tokens):
        raise ValueError(f"malformed licence {expression!r}")
    return ok


# --- Reading the lockfiles


def package(kind, name, version, licence, source, *, checksum=None, dev=False, file=""):
    return dict(
        kind=kind,
        name=name,
        version=version,
        licence=licence,
        source=source,
        checksum=checksum,
        dev=dev,
        file=file,
    )


def cargo_packages(lock, metadata, file="Cargo.lock"):
    """External crates in a lockfile, with licences from cargo metadata."""
    members = {p["name"] for p in metadata["packages"] if p["id"] in metadata["workspace_members"]}
    licences = {(p["name"], p["version"], p["source"]): p["license"] for p in metadata["packages"]}
    for p in tomllib.loads(lock).get("package", []):
        source = p.get("source")
        if source is None and p["name"] in members:
            continue
        key = (p["name"], p["version"], source)
        yield package(
            "cargo", *key[:2], licences.get(key), source, checksum=p.get("checksum"), file=file
        )


def npm_packages(lock, file):
    if lock.get("lockfileVersion") != 3:
        raise ValueError(f"{file}: expected lockfileVersion 3")
    for path, p in lock["packages"].items():
        if not path:
            continue
        yield package(
            "npm",
            p.get("name") or path.rpartition("node_modules/")[2],
            p.get("version"),
            p.get("license"),
            p.get("resolved"),
            checksum=p.get("integrity"),
            dev=bool(p.get("dev") or p.get("devOptional")),
            file=file,
        )


def inventory(metadata):
    fields = ("name", "version", "license", "repository")
    rows = [
        {k: p[k] for k in fields}
        for p in metadata["packages"]
        if p["id"] not in metadata["workspace_members"]
    ]
    return json.dumps(rows, indent=2) + "\n"


# --- Lookups


class SameHost(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlsplit(newurl)[:2] != urlsplit(req.full_url)[:2]:
            raise Unavailable(f"{req.full_url} redirected to another host")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url, body=None):
    """Bytes of a reply, or None if the registry says the item does not exist."""
    if urlsplit(url).scheme != "https" or urlsplit(url).netloc not in HOSTS:
        raise Unavailable(f"refused address {url}")
    headers = {"User-Agent": "dependency-check", "Content-Type": "application/json"}
    request = Request(url, None if body is None else json.dumps(body).encode(), headers)
    for attempt in range(3):
        try:
            with build_opener(SameHost).open(request, timeout=30) as reply:
                data = reply.read(MAX_REPLY + 1)
            if len(data) > MAX_REPLY:
                raise Unavailable(f"{url} reply is too large")
            return data
        except HTTPError as e:
            if e.code in (404, 410):
                return None
            error = e
            if e.code != 429 and e.code < 500:
                break
        except (URLError, TimeoutError, ConnectionError) as e:
            error = e
        time.sleep(attempt + 1)
    raise Unavailable(f"{url}: {error}")


def crate_path(name):
    name = name.lower()
    return f"{len(name)}/{name}" if len(name) < 3 else (
        f"3/{name[0]}/{name}" if len(name) == 3 else f"{name[:2]}/{name[2:4]}/{name}"
    )  # fmt: skip


def withdrawn(p, get=fetch):
    """Why a registry no longer offers this version normally, or None."""
    if p["kind"] == "cargo":
        reply = get(CRATES + crate_path(p["name"]))
        rows = [json.loads(line) for line in (reply or b"").splitlines() if line.strip()]
        row = next((r for r in rows if r["vers"] == p["version"]), None)
        if row is None:
            return "is not in the registry"
        if row["cksum"] != p["checksum"]:
            return "has a different checksum in the registry"
        return "was yanked" if row["yanked"] else None
    reply = get(f"{NPM}{quote(p['name'], safe='@')}/{quote(p['version'])}")
    if reply is None:
        return "is not in the registry"
    row = json.loads(reply)
    if p["checksum"] != row["dist"].get("integrity"):
        return "has a different checksum in the registry"
    return f"is deprecated: {row['deprecated']}" if row.get("deprecated") else None


def advisories(packages, get=fetch):
    """Known vulnerabilities as {index of package: {id: summary}}."""
    found = {}
    waiting = [(i, None) for i in range(len(packages))]
    while waiting:
        batch, waiting = waiting[:BATCH], waiting[BATCH:]
        queries = []
        for i, token in batch:
            p = packages[i]
            q = dict(
                package=dict(name=p["name"], ecosystem=ECOSYSTEM[p["kind"]]), version=p["version"]
            )
            queries.append(q | ({"page_token": token} if token else {}))
        results = json.loads(get(OSV + "v1/querybatch", dict(queries=queries)) or b"{}")
        results = results.get("results", [])
        if len(results) != len(batch):
            raise Unavailable(f"OSV answered {len(results)} of {len(batch)} questions")
        for (i, token), r in zip(batch, results, strict=True):
            r = r or {}
            for v in r.get("vulns", []):
                found.setdefault(i, {})[v["id"]] = ""
            if following := r.get("next_page_token"):
                if following == token:
                    raise Unavailable("OSV repeated a page")
                waiting.append((i, following))
    names = {n for ids in found.values() for n in ids}
    details = {}
    for n in sorted(names):
        reply = get(OSV + "v1/vulns/" + quote(n))
        if reply is None:
            raise Unavailable(f"OSV has no record for {n}")
        details[n] = json.loads(reply)
    for ids in found.values():
        for n in list(ids):
            d = details[n]
            if d.get("withdrawn"):
                del ids[n]
            else:
                ids[n] = d.get("summary") or d.get("details", "")[:120]
        # RustSec and GitHub often describe one problem twice. Keep one of each pair.
        for n in sorted(ids, key=lambda n: not n.startswith("RUSTSEC-")):
            if n in ids:
                for alias in details[n].get("aliases", []):
                    ids.pop(alias, None)
    return found


# --- Checks. Each yields (rule, subject, message).


def label(p):
    return f"{p['name']} {p['version']}"


def check_sources(packages, policy):
    for p in packages:
        allowed = policy["sources"][p["kind"]]
        source = p["source"] or ""
        # A Cargo source is one exact string. An npm source is a file under the registry.
        known = source in allowed if p["kind"] == "cargo" else source.startswith(tuple(allowed))
        if not known:
            yield "source", p, f"comes from {source or 'an unstated place'}"
        elif not p["checksum"]:
            yield "source", p, "has no checksum in the lockfile"


def check_licences(packages, policy):
    for p in packages:
        if not isinstance(p["licence"], str) or not p["licence"].strip():
            yield "licence", p, "states no licence"
            continue
        try:
            if not permitted(p["licence"], set(policy["licences"])):
                yield "licence", p, f"is under {p['licence']}"
        except ValueError as e:
            yield "licence", p, str(e)


def check_registry(packages, policy, get=fetch):
    # Private and unknown sources are already reported. Do not send their names anywhere.
    known = [p for p in packages if not any(check_sources([p], policy))]
    unique = list({(p["kind"], p["name"], p["version"]): p for p in known}.values())
    with ThreadPoolExecutor(8) as pool:
        for p, why in zip(unique, pool.map(lambda p: withdrawn(p, get), unique), strict=True):
            if why:
                yield "withdrawn", p, why
    for i, ids in sorted(advisories(unique, get).items()):
        for n, summary in sorted(ids.items()):
            yield "advisory", unique[i], f"{n} {summary}".strip()


def excuse(problems, exceptions, built=frozenset()):
    """Split problems by whether an exception covers them. Also report exceptions that do nothing."""
    left, excused, used = [], [], set()
    for rule, p, message in problems:
        for i, e in enumerate(exceptions):
            if (
                e["rule"] == rule
                and e["kind"] == p["kind"]
                and fnmatchcase(p["name"], e["package"])
                and p["version"] == e.get("version", p["version"])
                # The exception names what was accepted, so a new licence or advisory still fails.
                and (message.split()[0] if rule == "advisory" else message) == e["finding"]
                # These two are checked on every run, so an exception ends when its reason does.
                and (p["dev"] or not e.get("dev_only"))
                and not (e.get("not_built") and (p["name"], p["version"]) in built)
            ):
                used.add(i)
                excused.append((rule, p, message, i))
                break
        else:
            left.append((rule, p, message))
    idle = [e for i, e in enumerate(exceptions) if i not in used]
    return left, excused, idle


def check_exceptions(exceptions):
    for e in exceptions:
        for field in ("rule", "kind", "package", "finding", "owner", "reason"):
            if not isinstance(e.get(field), str) or not e[field].strip():
                yield f"exception for {e.get('package')} needs {field}"


def published(root):
    out = subprocess.check_output(["git", "ls-files", "-coz", "--exclude-standard"], cwd=root)
    files = sorted({f for f in out.decode().split("\0") if f})
    return [f for f in files if (root / f).is_file() or (root / f).is_symlink()]


def is_binary(path):
    if path.suffix.lower() in MEDIA:
        return True
    data = path.read_bytes()
    try:
        return b"\0" in data or data.decode() is None
    except UnicodeDecodeError:
        return True


def check_assets(root, files, entries):
    used = set()
    for i, e in enumerate(entries):
        for field in ("files", "origin", "terms", "third_party"):
            if field not in e or e[field] in ("", {}):
                yield f"{ASSETS} entry {i} needs {field}"
        if e.get("third_party") and not e.get("credit"):
            yield f"{ASSETS} entry {i} needs credit, the file that carries its attribution"
        if e.get("credit") and e["credit"] not in files:
            yield f"{e['credit']} is named as a credit but is not published"
    for f in files:
        path = root / f
        if path.is_symlink():
            if not path.resolve().is_relative_to(root.resolve()):
                yield f"{f} links outside the project"
            continue
        if not is_binary(path):
            continue
        owners = [
            (i, p) for i, e in enumerate(entries) for p in e.get("files", {}) if fnmatchcase(f, p)
        ]
        if not owners:
            yield f"{f} has no stated origin"
        elif len(owners) > 1:
            yield f"{f} is listed more than once"
        for i, pattern in owners:
            used.add((i, pattern))
            want = entries[i]["files"][pattern]
            if want is None and entries[i].get("third_party"):
                yield f"{f} needs a SHA-256"
            elif want is not None and sha256(path.read_bytes()).hexdigest() != want:
                yield f"{f} changed since its origin was recorded"
    for i, e in enumerate(entries):
        for pattern in e.get("files", {}):
            if (i, pattern) not in used:
                yield f"{pattern} is listed but no published binary file matches"


# --- Command


def cargo_metadata(root, offline):
    command = ["cargo", "metadata", "--locked", "--all-features", "--format-version", "1"]
    done = subprocess.run(
        command + ["--offline"] * offline, cwd=root, capture_output=True, text=True
    )
    if done.returncode:
        raise Unavailable("cargo metadata failed: " + done.stderr.strip()[-600:])
    return json.loads(done.stdout)


def cargo_built(root, offline):
    """External crates that some target compiles. The lockfile also holds optional ones that none does."""
    command = ["cargo", "tree", "--locked", "--workspace", "--all-features", "--target", "all"]
    command += ["--edges", "normal,build,dev", "--prefix", "none", "--format", "{p}"]
    done = subprocess.run(
        command + ["--offline"] * offline, cwd=root, capture_output=True, text=True
    )
    if done.returncode:
        raise Unavailable("cargo tree failed: " + done.stderr.strip()[-600:])
    rows = (line.split() for line in done.stdout.splitlines() if line.strip())
    return {(r[0], r[1].removeprefix("v")) for r in rows}


def audit(
    root, *, offline=False, write=False, metadata=cargo_metadata, built=cargo_built, get=fetch
):
    files = published(root)
    policy = json.loads((root / POLICY).read_text())
    meta = metadata(root, offline)
    packages, errors = [], []
    for f in files:
        name = Path(f).name
        if f == "Cargo.lock":
            packages += cargo_packages((root / f).read_text(), meta)
        elif name == "package-lock.json":
            packages += npm_packages(json.loads((root / f).read_text()), f)
        elif name in (
            "Cargo.lock",
            "npm-shrinkwrap.json",
            "yarn.lock",
            "pnpm-lock.yaml",
            "bun.lock",
        ):
            errors.append(f"{f} is a lockfile this check does not read")
    problems = [*check_sources(packages, policy), *check_licences(packages, policy)]
    if not offline:
        problems += check_registry(packages, policy, get)
    if bad := [*check_exceptions(policy["exceptions"])]:
        return dict(status="invalid", errors=errors + bad)
    left, excused, idle = excuse(problems, policy["exceptions"], built(root, offline))
    errors += [f"{r}: {p['kind']} {label(p)} {m} ({p['file']})" for r, p, m in left]
    errors += [
        f"exception for {e['package']} no longer matches anything"
        for e in idle
        if not (offline and e["rule"] in ("withdrawn", "advisory"))
    ]
    entries = json.loads((root / ASSETS).read_text())
    errors += check_assets(root, files, entries)
    rows = inventory(meta)
    path = root / INVENTORY
    if write:
        path.write_text(rows)
    elif not path.is_file() or path.read_text() != rows:
        errors.append(f"{INVENTORY} is out of date, run python3 -m tools.supply_chain --write")
    return dict(
        status="invalid" if errors else "ok",
        registries="not checked" if offline else "checked",
        packages=dict(Counter(p["kind"] for p in packages)),
        assets=sum((root / f).is_file() and is_binary(root / f) for f in files),
        exceptions=[
            dict(
                package=label(p),
                finding=m,
                owner=policy["exceptions"][i]["owner"],
                reason=policy["exceptions"][i]["reason"],
            )
            for _, p, m, i in excused
        ],
        errors=errors,
    )


def main(argv=None):
    parser = argparse.ArgumentParser(prog="python3 -m tools.supply_chain", description=__doc__)
    parser.add_argument(
        "--offline",
        action="store_true",
        help="skip the yanked, withdrawn and vulnerability lookups, and say so",
    )
    parser.add_argument("--write", action="store_true", help=f"refresh {INVENTORY}")
    args = parser.parse_args(argv)
    try:
        report = audit(ROOT, offline=args.offline, write=args.write)
    except Unavailable as e:
        print(json.dumps(dict(status="unavailable", errors=[str(e)])))
        return 2
    print(json.dumps(report, indent=1))
    return int(report["status"] != "ok")
