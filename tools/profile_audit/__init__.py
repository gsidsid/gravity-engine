"""Static audit for file-backed profiles. Never run instructions embedded in docs."""

import json
from pathlib import Path
import re
import shlex
import subprocess
from urllib.parse import unquote, urlsplit

from tools import catalog
from tools.experiments import metadata


def local(path, *, directory=False):
    p = Path(path)
    if (
        p.is_absolute()
        or not p.resolve().is_relative_to(Path.cwd())
        or not (p.is_file() or directory and p.is_dir())
    ):
        raise ValueError(f"missing or nonlocal path {p}")
    return p


def target(pkg, kind, name):
    match = next((t for t in pkg["targets"] if kind in t["kind"] and t["name"] == name), None)
    if match is None:
        raise ValueError(f"unknown {kind} {name} for {pkg['name']}")
    local(Path(match["src_path"]).relative_to(Path.cwd()))


def command(line, packages, profiles):
    # Only inspect literal references. Shell syntax and variable expansion
    # are deliberately outside this read-only check.
    args = shlex.split(line, comments=True)
    for word in args:
        if word.startswith(("examples/", "profiles/", "docs/", "crates/", "apps/", "tools/")):
            local(word, directory=True)
        if word.startswith(("target/release/", "target/debug/")):
            name = Path(word).name
            kind = "example" if "/examples/" in word else "bin"
            if not any(
                t["name"] == name and kind in t["kind"]
                for pkg in packages.values()
                for t in pkg["targets"]
            ):
                raise ValueError(f"unknown compiled {kind} {name}")
    owners = []
    for i, opt in enumerate(args):
        if opt == "--":
            break
        if opt not in (
            "--profile",
            "--module",
            "-p",
            "--package",
            "--bin",
            "--example",
            "--test",
            "--target-test",
        ):
            continue
        if i + 1 == len(args):
            raise ValueError(f"missing value for {opt}")
        value = args[i + 1]
        if opt == "--profile":
            if value not in profiles:
                raise ValueError(f"unknown profile {value}")
        elif opt in ("--module", "-p", "--package"):
            name = value if value in packages else "gravity-" + value
            if name not in packages:
                raise ValueError(f"unknown module {value}")
            owners.append(packages[name])
        elif len(owners) == 1:
            target(owners[0], opt.removeprefix("--").removeprefix("target-"), value)


def audit(meta):
    packages = {p["name"]: p for p in meta["packages"]}
    installed = catalog.names() | set(catalog.PROFILE)
    errors = []
    registrations = []
    docs = set()
    links = commands = 0

    def problem(where, error):
        errors.append(dict(source=str(where), error=str(error)))

    for file in sorted(catalog.FOLDER.glob("*.toml")):
        try:
            local(file)
            name = file.stem
            if not catalog.SLUG.fullmatch(name) or name in catalog.PROFILE:
                raise ValueError(f"invalid or duplicate profile name {name}")
            spec = catalog.native(name, meta)
            pkg = packages[spec["package"]]
            target(pkg, spec["kind"], spec["target"])
            local(Path(spec["module"]) / "Cargo.toml")
            for item in spec.get("requires", []):
                if item not in packages and "gravity-" + item not in packages:
                    raise ValueError(f"unknown required module {item}")
            fixture = json.loads(local(spec["fixture"]).read_bytes())
            if not isinstance(fixture, dict):
                raise ValueError("fixture must be an object")
            missing = set(spec["edit"]) - set(fixture)
            if missing:
                raise ValueError(f"unknown fixture fields {sorted(missing)}")
            if spec["events"] and spec["events"] not in spec["observe"]:
                raise ValueError("events field absent from observed outputs")
            for symbol in (spec["request"], spec["report"]):
                if "#" in symbol:
                    path, _, label = symbol.partition("#")
                    if not label.isidentifier() or not re.search(
                        r"\b" + re.escape(label) + r"\b", local(path).read_text()
                    ):
                        raise ValueError(f"unknown source symbol {symbol}")
                elif symbol.startswith("gravity_") and symbol.split("::")[0] != pkg["name"].replace(
                    "-", "_"
                ):
                    raise ValueError(f"wrong module in {symbol}")
            command(spec["command"], packages, installed)
            docs.add(local(spec["docs"]))
            registrations.append(
                dict(
                    profile=name,
                    module=spec["module"],
                    target=spec["target"],
                    fixture=spec["fixture"],
                    docs=spec["docs"],
                    command=spec["command"],
                )
            )
        except (ValueError, TypeError, KeyError, OSError, AttributeError) as e:
            problem(file, e)
    if not registrations and not errors:
        problem(catalog.FOLDER, "no installed TOML profiles")
    for doc in sorted(docs):
        try:
            lines = doc.read_text().splitlines()
        except (OSError, ValueError) as e:
            problem(doc, e)
            continue
        for n, line in enumerate(lines, 1):
            where = f"{doc}:{n}"
            for link in re.findall(r"\]\(([^)]+)\)", line):
                try:
                    url = urlsplit(link)
                    if url.scheme or url.netloc or not url.path:
                        continue
                    links += 1
                    local(doc.parent / unquote(url.path), directory=True)
                except (OSError, ValueError) as e:
                    problem(where, e)
            if line.strip().startswith(
                (
                    "./gravity ",
                    "cargo ",
                    "target/release/",
                    "target/debug/",
                    "python3 ",
                    "apps/host/disposable.sh ",
                )
            ):
                commands += 1
                try:
                    command(line, packages, installed)
                except (OSError, ValueError) as e:
                    problem(where, e)
    return dict(
        status="invalid" if errors else "ok",
        profiles=registrations,
        docs=len(docs),
        local_links=links,
        documented_commands=commands,
        errors=errors,
    )


def main():
    try:
        report = audit(metadata())
    except (OSError, ValueError, subprocess.CalledProcessError) as e:
        report = dict(status="invalid", errors=[dict(source="cargo metadata", error=str(e))])
    print(json.dumps(report, sort_keys=True))
    return int(report["status"] != "ok")
