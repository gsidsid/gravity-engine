"""Create or remove a working engine module. See docs/new-module.md.

Nothing is written without `--write`. A write either finishes or is undone. If
the process is killed outright, the next write undoes what it left.
"""

import contextlib
import difflib
import fcntl
import functools
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import tomllib

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = Path(__file__).resolve().parent / "template"
WORK = Path(".local/scaffold")  # Ignored by Git. Exists only during a write.
NAME = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")
LONGEST = 32  # Longer names would push generated Rust lines past rustfmt's width.
# Build output names, which Git or the coverage inventory skip, and profiles that
# are built into the launcher.
RESERVED = {
    "artifacts",
    "coupled-field",
    "dist",
    "integrated",
    "mechanism",
    "orbital",
    "pkg",
    "playwright-report",
    "readme",
    "shared-apparatus",
    "target",
    "test-results",
    "timers",
    "trajectory-viewer",
}
GROUPS = ("crates", "apps")
# Where a manifest names other packages, and folders without manifests of ours.
DEPENDENCIES = {"dependencies", "dev-dependencies", "build-dependencies"}
SKIPPED = {".git", ".local", "node_modules", "target"}

LOCK = Path("Cargo.lock")
INDEX = Path("docs/README.md")
GATES = Path("tools/coverage/coverage_map.json")
INPUTS = Path("tools/coverage/coverage_sources.py")
RECIPES = Path("tools/validation/suite.py")


class Refused(ValueError):
    """The request cannot be carried out. Nothing was changed."""


def checkpoint(step):
    """Called before each change so that tests can interrupt a run there."""


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def local(root, path):
    """Refuse a path that leaves the workspace or passes through a link."""
    here = root
    for part in Path(path).parts:
        if part in ("..", "/"):
            raise Refused(f"{path} is outside the workspace")
        here = here / part
        if here.is_symlink():
            raise Refused(f"{here.relative_to(root)} is a link, not a real path")
    return here


def text(root, path):
    try:
        return local(root, path).read_bytes().decode()
    except (OSError, UnicodeDecodeError) as error:
        raise Refused(f"cannot read {path}: {error}") from None


@functools.lru_cache(maxsize=256)
def toml(source):
    """Parsed text. Shared between callers, so never change the result."""
    return tomllib.loads(source)


def locked(source):
    """Package names and where each entry of a Cargo.lock starts."""
    entry = re.compile(r'^\[\[package\]\]\nname = "([^"]+)"$', re.M)
    return [(match[1], match.start()) for match in entry.finditer(source)]


# What a module consists of


def clean_summary(summary):
    summary = summary.strip()
    if not 8 <= len(summary) <= 120 or not summary.isprintable():
        raise Refused("the summary must be one line of 8 to 120 characters")
    if set(summary) & set('"\\|<>[]`*_@'):
        raise Refused("the summary must be plain text without markup or quotes")
    return summary if summary[-1] in ".!?" else summary + "."


def contents(name, summary):
    """Every new file. The same name and summary always give the same bytes."""
    words = {
        "@NAME@": name,
        "@IDENT@": name.replace("-", "_"),
        "@TITLE@": name.replace("-", " ").capitalize(),
        "@SUMMARY@": summary,
    }
    files = {}
    for path, source in {
        f"crates/{name}/Cargo.toml": "Cargo.toml",
        f"crates/{name}/src/lib.rs": "lib.rs",
        f"crates/{name}/src/scenario.rs": "scenario.rs",
        f"crates/{name}/src/main.rs": "main.rs",
        f"crates/{name}/tests/scenario.rs": "test.rs",
        f"examples/{name}/basic.json": "basic.json",
        f"profiles/{name}.toml": "profile.toml",
        f"docs/{name}.md": "guide.md",
    }.items():
        body = (TEMPLATE / f"{source}.tmpl").read_text(encoding="utf8")
        body = re.sub("|".join(words), lambda m: words[m[0]], body)
        files[path] = body.encode()
    return files


def units(name):
    """Paths that appear and disappear in one step each."""
    return [
        f"crates/{name}",
        f"examples/{name}",
        f"docs/{name}.md",
        f"profiles/{name}.toml",
    ]


# Registry entries. Each function returns where to insert, and what.


def lock_entry(source, name):
    starts = dict(locked(source))
    block = source[starts["gravity-composition"] :].split("\n\n", 1)[0]
    [shared] = toml(block)["package"]
    # Cargo adds a version to a dependency only when several are locked. Reuse
    # the choice that gravity-composition already made.
    chosen = {d.split()[0]: d for d in shared["dependencies"]}
    needs = ["bevy_ecs", "gravity-composition", "schemars", "serde", "serde_json"]
    rows = "".join(f' "{chosen.get(d, d)}",\n' for d in needs)
    entry = (
        f'[[package]]\nname = "gravity-{name}"\nversion = "0.1.0"\n'
        f"dependencies = [\n{rows}]\n\n"
    )
    for other, start in locked(source):
        if other > f"gravity-{name}":
            return start, entry
    raise ValueError("no package sorts after the new one")


def index_entry(source, name, summary):
    table = source.index("| Capability | Owners and responsibilities |")
    title = name.replace("-", " ").capitalize()
    link = f"[{name}](../crates/{name}): {summary} Read the [guide]({name}.md)."
    return source.index("\n\n", table) + 1, f"| {title} | {link} |\n"


def gate_entry(source, name, gate):
    here = source.index(f'"id": "{gate}"')
    opening = '"modules": [\n'
    end = source.find('"id": ', here + 1)  # Never reach into the next package.
    at = source.index(opening, here, end if end > 0 else len(source))
    return at + len(opening), f'      "{name}",\n'


def table_end(source, opening):
    return source.index("\n}\n", source.index(opening)) + 1


def input_entry(source, name):
    paths = [f"examples/{name}", f"profiles/{name}.toml"]
    paths += ["tools/catalog.py", "tools/experiments.py"]
    rows = "".join(f'        "{p}",\n' for p in paths)
    return table_end(source, "\nEXTRAS = {\n"), f'    "{name}": [\n{rows}    ],\n'


def recipe_entry(source, name, gate):
    return table_end(source, "\nNATIVE = {\n"), f'    "{name}": "{gate}",\n'


def registrations(root, name, summary, gate):
    """Map each shared file to its current text, insertion point and new entry."""
    found = {}
    for path, entry in {
        LOCK: lambda s: lock_entry(s, name),
        INDEX: lambda s: index_entry(s, name, summary),
        GATES: lambda s: gate_entry(s, name, gate),
        INPUTS: lambda s: input_entry(s, name),
        RECIPES: lambda s: recipe_entry(s, name, gate),
    }.items():
        source = text(root, path)
        try:
            at, added = entry(source)
        except (ValueError, KeyError, StopIteration) as error:
            raise Refused(f"{path} no longer has the expected layout: {error}")
        found[str(path)] = (source, at, added)
    return found


# Names that are already in use


def taken(root):
    """Lower-case names of modules, programs, profiles, examples and guides."""
    used = {}

    def add(name, where):
        used.setdefault(name.lower(), str(where))

    for group in GROUPS:
        for here in sorted((root / group).iterdir()):
            add(here.name, here.relative_to(root))
            manifest = here / "Cargo.toml"
            if not manifest.is_file():
                continue
            config = toml(manifest.read_text(encoding="utf8"))
            names = [config.get("package", {}).get("name", "")]
            names += [b.get("name", "") for b in config.get("bin", [])]
            names += [p.stem for p in (here / "src/bin").glob("*")]
            for name in names:
                if name.startswith("gravity-"):
                    add(name.removeprefix("gravity-"), manifest.relative_to(root))
    for package, _ in locked(text(root, LOCK)):
        if package.startswith("gravity-"):
            add(package.removeprefix("gravity-"), LOCK)
    for folder in ("examples", "docs", "profiles"):
        for path in sorted((root / folder).iterdir()):
            stem = path.name if path.is_dir() else path.stem
            add(stem, path.relative_to(root))
    return used


def check_name(name):
    if not NAME.fullmatch(name) or not 2 <= len(name) <= LONGEST:
        raise Refused(
            f"{name!r} is not a module name. Use 2 to {LONGEST} lower-case letters "
            "and digits, starting with a letter, with single hyphens between words"
        )


def check_new(root, name, gate):
    check_name(name)
    if name in RESERVED:
        raise Refused(f"{name} is reserved by the launcher or the build")
    if where := taken(root).get(name):
        raise Refused(f"{name} is already used by {where}")
    members = toml(text(root, "Cargo.toml"))["workspace"]["members"]
    if "crates/*" not in members:
        raise Refused("the workspace does not include crates/*")
    known = [row["id"] for row in json.loads(text(root, GATES))]
    if gate not in known:
        raise Refused(
            f"unknown work package {gate}, expected one of {', '.join(known)}"
        )
    for path in [*units(name), "tools/coverage", "tools/validation"]:
        local(root, path)


# Plans


def plan_new(root, name, summary, gate="G04"):
    check_new(root, name, gate)
    files = contents(name, clean_summary(summary))
    entries = registrations(root, name, clean_summary(summary), gate)
    for path, (source, _, added) in entries.items():
        if added in source:
            raise Refused(f"{path} already has an entry for {name}")
    return dict(
        action="create",
        name=name,
        files={path: digest(raw) for path, raw in files.items()},
        entries={path: added for path, (_, _, added) in entries.items()},
    )


def plan_remove(root, name):
    """Work out what `new` wrote. The saved summary and work package are enough."""
    check_name(name)
    profile = f"profiles/{name}.toml"
    if not local(root, profile).is_file():
        raise Refused(f"{name} is not a generated module, {profile} is missing")
    try:
        summary = clean_summary(toml(text(root, profile))["summary"])
        files = contents(name, summary)
    except (KeyError, AttributeError, tomllib.TOMLDecodeError) as error:
        raise Refused(f"{profile} was changed: {error}") from None
    gate = re.search(rf'^    "{name}": "(G\d\d)",$', text(root, RECIPES), re.M)
    if not gate:
        raise Refused(f"{RECIPES} has no generated entry for {name}")
    entries = registrations(root, name, summary, gate[1])
    plan = dict(
        action="remove",
        name=name,
        files={path: digest(raw) for path, raw in files.items()},
        entries={path: added for path, (_, _, added) in entries.items()},
    )
    if problems := differences(root, plan, False):
        raise Refused(
            f"{name} is in use or no longer as generated, so nothing was removed:\n  "
            + "\n  ".join(problems)
        )
    return plan


def dependents(root, name):
    """Where Cargo would still look for the package after its removal."""
    package, folder = f"gravity-{name}", root / "crates" / name
    found = set()

    def uses(key, value, base):
        if key == package:
            return True
        if not isinstance(value, dict):
            return False
        path = value.get("path")
        return value.get("package") == package or (
            isinstance(path, str) and (base / path).resolve() == folder
        )

    def search(table, base):
        for key, value in table.items():
            if not isinstance(value, dict):
                continue
            if key in DEPENDENCIES and any(uses(*d, base) for d in value.items()):
                return True
            if search(value, base):
                return True
        return False

    for base, folders, files in os.walk(root):
        base = Path(base)
        folders[:] = [d for d in folders if d not in SKIPPED and base / d != folder]
        if "Cargo.toml" in files:
            here = (base / "Cargo.toml").relative_to(root)
            try:
                if search(toml(text(root, here)), base):
                    found.add(here.as_posix())
            except tomllib.TOMLDecodeError as error:
                raise Refused(f"cannot read {here}: {error}") from None
    return sorted(found)


def differences(root, plan, partial, placed=None):
    """What stands in the way of an exact removal. `partial` allows gaps."""
    problems = []
    found = set()
    for unit in units(plan["name"]) if placed is None else placed:
        here = local(root, unit)
        paths = [here] if here.is_file() else sorted(here.rglob("*"))
        for path in paths:
            key = path.relative_to(root).as_posix()
            if path.is_symlink():
                problems.append(f"added {key}")
            elif path.is_dir():
                if not any(file.startswith(key + "/") for file in plan["files"]):
                    problems.append(f"added {key}")
            elif key not in plan["files"]:
                problems.append(f"added {key}")
            elif digest(path.read_bytes()) != plan["files"][key]:
                problems.append(f"changed {key}")
            found.add(key)
    if not partial:
        problems += [f"missing {key}" for key in plan["files"] if key not in found]
    if (root / "crates" / plan["name"]).exists():
        users = dependents(root, plan["name"])
        problems += [f"{path} depends on gravity-{plan['name']}" for path in users]
    for path, added in plan["entries"].items():
        count = text(root, path).count(added)
        if count > 1 or (count == 0 and not partial):
            problems.append(f"changed entry in {path}")
    return problems


def preview(root, plan):
    """The shared edits as one patch."""
    patch = []
    for path, added in plan["entries"].items():
        before = text(root, path)
        if plan["action"] == "remove":
            after = before.replace(added, "", 1)
        else:
            after = insert(path, before, plan, added)
        rows = [s.splitlines(keepends=True) for s in (before, after)]
        patch += difflib.unified_diff(*rows, f"a/{path}", f"b/{path}")
    return "".join(patch)


def insert(path, source, plan, added):
    """Find the insertion point again in the text as it is now."""
    name = plan["name"]
    gate = re.search(r'"(G\d\d)"', plan["entries"][str(RECIPES)])[1]
    at, _ = {
        str(LOCK): lambda: lock_entry(source, name),
        str(INDEX): lambda: index_entry(source, name, ""),
        str(GATES): lambda: gate_entry(source, name, gate),
        str(INPUTS): lambda: input_entry(source, name),
        str(RECIPES): lambda: recipe_entry(source, name, gate),
    }[path]()
    return source[:at] + added + source[at:]


# Writing


@contextlib.contextmanager
def workspace_lock(root):
    """One writer at a time. The lock ends with the process, however it ends."""
    base = local(root, WORK)
    made = not base.parent.exists()
    base.mkdir(parents=True, exist_ok=True)
    journal = open(base / "journal.json", "a+", encoding="utf8")
    try:
        try:
            fcntl.flock(journal, fcntl.LOCK_EX | fcntl.LOCK_NB)
            if not os.path.samestat(os.fstat(journal.fileno()), os.stat(journal.name)):
                raise FileNotFoundError
        except (BlockingIOError, FileNotFoundError):
            raise Refused("another scaffold run is writing, try again") from None
        yield Journal(root, base, journal, made)
    finally:
        journal.close()


class Journal:
    def __init__(self, root, base, file, made):
        self.root, self.base, self.file = root, base, file
        self.stage = base / "stage"
        file.seek(0)
        raw = file.read()
        try:
            self.pending = json.loads(raw) if raw else None
        except ValueError:  # Killed while writing the plan, so before any change.
            self.pending = None
        self.made = made or bool(self.pending and self.pending["made"])

    def begin(self, plan):
        self.file.seek(0)
        self.file.truncate()
        self.file.write(json.dumps(dict(plan, made=self.made)))
        self.file.flush()
        os.fsync(self.file.fileno())
        shutil.rmtree(self.stage, ignore_errors=True)
        self.stage.mkdir()

    def finish(self):
        """Forget the plan first. Everything after that is only tidying up."""
        Path(self.file.name).unlink()
        shutil.rmtree(self.base)
        if self.made:
            with contextlib.suppress(OSError):
                self.base.parent.rmdir()

    def replace(self, path, change):
        """Swap a shared file in one step, unless someone else just saved it."""
        target = local(self.root, path)
        before = target.read_bytes()
        after = change(before.decode()).encode()
        if after == before:
            return
        fresh = self.stage / "shared"
        fresh.write_bytes(after)
        shutil.copymode(target, fresh)
        checkpoint(f"replace {path}")
        if target.read_bytes() != before:
            raise Refused(f"{path} changed during the run")
        os.replace(fresh, target)

    def undo(self, plan, placed=None):
        """Take out whatever part of the plan is there. Safe to repeat.

        `placed` limits this to paths that the current run put there itself.
        """
        placed = units(plan["name"]) if placed is None else placed
        if problems := differences(self.root, plan, True, placed):
            raise Refused(
                f"an unfinished run for {plan['name']} left changes that someone "
                f"has since edited:\n  "
                + "\n  ".join(problems)
                + f"\nRestore or move them and run again. To keep everything as it "
                f"is, delete {WORK}"
            )
        for path, added in plan["entries"].items():
            self.replace(path, lambda source: source.replace(added, "", 1))
        for i, unit in enumerate(placed):
            here = local(self.root, unit)
            if here.exists():
                checkpoint(f"take {unit}")
                os.rename(here, self.stage / f"old-{i}")

    def recover(self):
        """Undo a killed run. Returns the module name if there was one."""
        plan = self.pending
        if plan:
            self.stage.mkdir(exist_ok=True)
            self.undo(plan)
            self.pending = None
        return plan and plan["name"]


class Interrupted(BaseException):
    pass


@contextlib.contextmanager
def signals(handler):
    names = (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)
    before = [signal.signal(s, handler) for s in names]
    try:
        yield
    finally:
        for s, old in zip(names, before):
            signal.signal(s, old)


def stop(number, _):
    raise Interrupted(signal.Signals(number).name)


def create(root, name, summary, gate="G04"):
    """Write the module and its registrations, or leave nothing behind."""
    check_name(name)
    if pending(root) is None:  # Refuse before touching the disk.
        plan_new(root, name, summary, gate)
    with workspace_lock(root) as journal, signals(signal.SIG_IGN):
        recovered = journal.recover()
        try:
            plan = plan_new(root, name, summary, gate)
            patch = preview(root, plan)
        except BaseException:
            journal.finish()
            raise
        journal.begin(plan)
        placed = []
        try:
            with signals(stop):
                for path, raw in contents(name, clean_summary(summary)).items():
                    staged = journal.stage / path
                    staged.parent.mkdir(parents=True, exist_ok=True)
                    staged.write_bytes(raw)
                for unit in units(name):
                    checkpoint(f"place {unit}")
                    target = local(root, unit)
                    if target.exists():
                        raise Refused(f"{unit} appeared during the run")
                    placed.append(unit)
                    place(journal.stage / unit, target)
                for path, added in plan["entries"].items():
                    journal.replace(path, lambda s: insert(path, s, plan, added))
                checkpoint("finish")
        except BaseException:
            journal.undo(plan, placed)
            journal.finish()
            raise
        journal.finish()
    return dict(plan, patch=patch, recovered=recovered)


def place(staged, target):
    """Move into place. Neither call replaces a file or a folder with content."""
    if staged.is_dir():
        os.rename(staged, target)
    else:
        os.link(staged, target)


def remove(root, name):
    """Take an unmodified module out again, together with its registrations."""
    with workspace_lock(root) as journal, signals(signal.SIG_IGN):
        killed = journal.pending
        recovered = journal.recover()
        if recovered == name:  # Undoing that run already removed this module.
            journal.finish()
            return dict(killed, action="remove", patch="", recovered=name)
        try:
            plan = plan_remove(root, name)
            patch = preview(root, plan)
        except BaseException:
            journal.finish()
            raise
        journal.begin(plan)
        journal.undo(plan)
        journal.finish()
    return dict(plan, patch=patch, recovered=recovered)


def pending(root):
    """The name in an unfinished run's journal, for a dry run to mention."""
    with contextlib.suppress(OSError, ValueError, KeyError):
        return json.loads((root / WORK / "journal.json").read_text())["name"]
    return None
