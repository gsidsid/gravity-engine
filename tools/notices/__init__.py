"""Collect the licence notices of the Rust code inside a compiled build.

Without --package it checks the committed notices of the web build and the JavaScript SDK. With
--package it writes the notices of one native program for a Linux target, from any machine:

  python3 -m tools.notices --package gravity-universe --features workshop \\
    --target x86_64-unknown-linux-gnu --output rust-notices.txt

Reads the locked dependency graph for the target, with the features each web build script or --features
gives, the licence files in each crate's source, and the notices in its source comments. The notices for the Rust standard library come
from the installed toolchain. Requires Python 3.11 and Cargo. Uses no network and builds nothing.
"""

from __future__ import annotations

import argparse
from functools import cache
from html import unescape
import json
from pathlib import Path
import re
import subprocess
from textwrap import dedent

ROOT = Path(__file__).resolve().parents[2]
ENTRIES = "tools/notices/entries.json"
# Each bundle: what it is, its notices, its build script, and how that states the features.
BUNDLES = {
    "web": (
        "the WebAssembly part of the web build", "apps/web/public/rust-notices.txt", "tools/wasm.sh",
        re.compile(r'--features "\$\{1:-([\w,-]+)\}"'),
    ),
    "sdk": (
        "the WebAssembly part of the JavaScript SDK", "apps/host/sdk/rust-notices.txt", "tools/sdk.sh",
        re.compile(r"tools/wasm\.sh ([\w,-]+) apps/host/sdk/pkg$", re.MULTILINE),
    ),
}  # fmt: skip
TARGET = "wasm32-unknown-unknown"
NOTICE = re.compile(
    r"(licen[cs]e|copying|notice|copyright|unlicense|patents)([-_.].*)?", re.IGNORECASE
)
# A shorter file only points at a licence, such as "MIT OR Apache-2.0".
SHORTEST = 200
# Comments in source files, and those that carry terms of their own or put the code in the public domain.
COMMENT = re.compile(r"(?:^[ \t]*//[^\n]*\n?)+|/\*.*?\*/", re.MULTILINE | re.DOTALL)
MARKER = re.compile(r"^[ \t]*(?://[/!]?|/\*+!?|\*+/|\*(?!\*))?|\*+/[ \t]*$", re.MULTILINE)
TERMS = re.compile(
    r"redistributions?\s+(?:and\s+use|of|in)\b|permission\s+to\s+use|public\s+domain"
    r"|permission\s+is\s+(?:hereby\s+|freely\s+)?granted",
    re.IGNORECASE,
)
HOLDER = re.compile(
    r"\b[Cc]opyright:?\s*(?:(?:\([Cc]\)|©)\s*)?(?:by\s+)?(?:\d{4}|[A-Z]\w+ [A-Z]).*"
)
SOURCES = {".c", ".cc", ".cpp", ".h", ".hpp", ".inc", ".inl", ".js", ".rs", ".s", ".wgsl"}
NOT_BUILT = {"benches", "examples", "tests"}
# Parts of the Rust project itself, which its notice page covers as one work.
RUST = {
    "alloc", "compiler_builtins", "core", "panic_abort", "panic_unwind", "proc_macro", "std",
    "std_detect", "sysroot", "test", "unwind", "rustc_std_workspace_alloc",
    "rustc_std_workspace_core", "rustc_std_workspace_std",
}  # fmt: skip
REFRESH = "run python3 -m tools.notices --write"


class Problem(Exception):
    """Something that needs a decision. The message names it."""


class Unavailable(Exception):
    """Cargo, a crate's source or the toolchain could not be read."""


def run(root, *command):
    done = subprocess.run(command, cwd=root, capture_output=True, text=True)
    if done.returncode:
        raise Unavailable(f"{' '.join(command[:2])} failed: {done.stderr.strip()[-600:]}")
    return done.stdout


def features_of(bundle, script):
    """The features of a bundle, read from the script that builds it."""
    _, _, build, form = BUNDLES[bundle]
    found = form.findall(script)
    if len(found) != 1:
        raise Problem(f"{build} no longer states its features in the expected form")
    return found[0]


def linked(tree, root):
    """(name, version) of each external crate in cargo tree output."""
    rows = set()
    for line in tree.splitlines():
        line = line.removesuffix(" (*)").strip()
        if not line or line.endswith(")") and f"({root}/" in line:
            continue
        # Only crates.io packages have a bare name and version. Git and outside folders do not.
        if len(line.split()) != 2:
            raise Problem(f"{line} is not a crates.io package")
        name, version = line.split()
        rows.add((name, version.removeprefix("v")))
    return sorted(rows)


def clean(text):
    lines = [line.rstrip() for line in text.replace("\r\n", "\n").split("\n")]
    return "\n".join(lines).strip("\n")


def crate_notices(folder):
    """Licence and notice files in a crate, as [(name, text)]."""
    # Cargo keeps the original of a file it rewrites. Links could lead outside the crate.
    files = [p for p in folder.rglob("*") if p.is_file()]
    files = [p for p in files if NOTICE.fullmatch(p.name) or p.parent.name.lower() == "licenses"]
    files = [p for p in files if not p.is_symlink() and p.suffix not in (".rs", ".toml")]
    files.sort(key=lambda p: (len(p.relative_to(folder).parts), p.relative_to(folder).as_posix()))
    return [(p.relative_to(folder).as_posix(), clean(p.read_text(encoding="utf8"))) for p in files]


def source_notices(folder):
    """Notices in source comments, as [(file, text)] with terms and [copyright line] without."""
    texts, holders = {}, {}
    for p in sorted(folder.rglob("*")):
        name = p.relative_to(folder)
        if p.suffix.lower() not in SOURCES or NOT_BUILT & set(name.parts) or p.is_symlink():
            continue
        for comment in COMMENT.findall(p.read_text(encoding="utf8", errors="replace")):
            text = dedent(clean(MARKER.sub("", comment)))
            if TERMS.search(text):
                texts.setdefault(" ".join(text.split()), (name.as_posix(), text))
            else:
                for line in HOLDER.findall(text):
                    holders[line.partition(" See the ")[0].strip(" .")] = None
    return list(texts.values()), sorted(holders)


def standard_library(page, licences, rlibs, unlinked):
    """What the toolchain's own notice page says about the parts built for this target."""
    wanted = {n.replace("_", "-") for n in rlibs - RUST}
    if idle := sorted(unlinked.keys() - wanted):
        raise Problem(f"{', '.join(idle)} is in {ENTRIES} but not in the Rust toolchain")
    wanted -= unlinked.keys()
    head, *sections = page.split("<h3>📦 ")
    parts = []
    for name, licence, holders in re.findall(
        r"<b>File/Directory:</b> <code>([^<]*)</code>.*?<b>License:</b> ([^<]*)</p>"
        r"((?:\s*<p><b>Copyright:</b> [^<]*</p>)*)",
        head,
        re.DOTALL,
    ):
        holders = re.findall(r"<b>Copyright:</b> ([^<]*)<", holders)
        texts = [
            (f"{n}.txt", clean(licences[n]))
            for n in sorted(set(re.findall(r"[\w.+-]+", licence)) & licences.keys())
        ]
        where = "Rust standard library" + ("" if name == "." else f", {name}")
        parts.append(
            dict(
                name=where,
                licence=licence,
                holders=[f"Copyright {unescape(h)}" for h in holders],
                texts=texts,
            )
        )
    if not parts or not sections:
        raise Problem("the Rust notice page has a new layout")
    for section in sections:
        title, _, body = section.partition("</h3>")
        name = re.sub(r"-\d+\..*", "", title)
        if name not in wanted:
            continue
        wanted.remove(name)
        licence = re.search(r"<b>License:</b> ([^<]*)<", body)
        texts = re.findall(
            r"<summary><code>([^<]*)</code></summary>\s*<pre>(.*?)</pre>", body, re.DOTALL
        )
        if not licence or not texts:
            raise Problem(f"the Rust notice page has no licence text for {title}")
        parts.append(
            dict(
                name=f"{name} {title[len(name) + 1 :]} (inside the standard library)",
                licence=unescape(licence[1]),
                holders=[],
                texts=[(unescape(n), clean(unescape(t))) for n, t in texts],
            )
        )
    if wanted:
        raise Problem(f"the Rust notice page does not cover {', '.join(sorted(wanted))}")
    return parts


def seen(binary):
    """Crates that left a source path in a built WebAssembly file, as {name version}."""
    found = re.findall(
        rb"(?:index\.crates\.io-[0-9a-f]+|/rust/deps)/([A-Za-z0-9_-]+?)-(\d+\.[\w.+-]*)/", binary
    )
    return {f"{n.decode()} {v.decode()}" for n, v in found}


def with_texts(name, version, licence, folder, elected, licences):
    texts = crate_notices(folder)
    choice = elected.get(name)
    if any(len(t) >= SHORTEST for _, t in texts):
        if choice:
            raise Problem(f"{name} {version} now ships a licence, so remove it from {ENTRIES}")
        return texts, licence
    if not choice:
        raise Problem(f"{name} {version} ships no licence text")
    offered = re.split(r" OR |/", licence)
    if choice["licence"] not in offered or not choice.get("reason", "").strip():
        raise Problem(f"{name} {version} is under {licence}, which {ENTRIES} does not match")
    if choice["licence"] not in licences:
        raise Problem(f"no standard text for {choice['licence']}")
    standard = (f"{choice['licence']}.txt", clean(licences[choice["licence"]]))
    return [*texts, standard], f"{licence}, used here under {choice['licence']}"


def render(parts, features, release, product="this build"):
    """One entry per crate, then each different text once."""
    numbers, bodies, users = {}, [], []
    lines = [
        "Gravity Engine / Rust notices",
        "",
        f"Third-party Rust code compiled into {product}.",
        "Numbers refer to the licence and notice texts below.",
        "",
        f"Features: {features}",
        f"Compiler: {release}",
        "",
    ]
    for p in parts:
        refs = []
        for file, text in p["texts"]:
            key = " ".join(text.split())
            if key not in numbers:
                numbers[key] = len(bodies) + 1
                bodies.append((file, text))
                users.append([])
            n = numbers[key]
            if n not in refs:
                refs.append(n)
                users[n - 1].append(p["name"])
        lines += [p["name"], f"  Licence: {p['licence']}"]
        lines += [f"  {h}" for h in p["holders"]]
        lines += [f"  Texts: {', '.join(f'[{n}]' for n in refs)}", ""]
    for n, ((file, text), names) in enumerate(zip(bodies, users, strict=True), 1):
        lines += ["=" * 80, f"[{n}] {file}", f"Used by: {', '.join(names)}", "", text, ""]
    return "\n".join(lines)


def native_library(target, release, installed, entries, page, licences, locked):
    """The standard library of a Linux program. The entries decide, so any machine can write it."""
    known = entries["native"]
    if target not in known["targets"]:
        raise Problem(f"{target} is not one of {', '.join(known['targets'])} in {ENTRIES}")
    if release != f"rustc {known['release']}":
        raise Problem(f"{ENTRIES} describes the library of rustc {known['release']}, not {release}")
    linked_parts = {n.replace("_", "-") for n in (*known["on_page"], *known["elected"])}
    if installed:
        there = {n.replace("_", "-") for n in installed - RUST}
        if odd := sorted(there ^ (linked_parts | known["not_linked"].keys())):
            raise Problem(f"{ENTRIES} and the Rust toolchain differ on {', '.join(odd)}")
    wanted = {n.replace("-", "_") for n in known["on_page"]}
    parts = standard_library(page, licences, wanted, {})
    for name, choice in known["elected"].items():
        if choice["licence"] not in re.split(r" OR |/", choice["offered"]) or not choice["reason"]:
            raise Problem(f"{name} is under {choice['offered']}, which {ENTRIES} does not match")
        if choice["licence"] in licences and choice["licence"] != "MIT":
            texts = [(f"{choice['licence']}.txt", clean(licences[choice["licence"]]))]
        else:
            # The MIT text needs the author's copyright line, which the locked crate carries.
            texts = [t for t in locked(name) if choice["licence"] in t[0]]
        if not texts:
            raise Problem(f"no {choice['licence']} text for {name}")
        parts.append(
            dict(
                name=f"{name} {choice['version']} (inside the standard library)",
                licence=f"{choice['offered']}, used here under {choice['licence']}",
                holders=[],
                texts=texts,
            )
        )
    return parts


class Project:
    """What the lockfile and the Rust toolchain say, read once for every bundle."""

    def __init__(self, root, target=TARGET):
        self.root, self.target = root, target
        metadata = json.loads(
            run(root, "cargo", "metadata", "--locked", "--offline", "--all-features",
                "--format-version", "1", *([] if target == TARGET else ["--filter-platform", target]))
        )  # fmt: skip
        self.sources = {(p["name"], p["version"]): p for p in metadata["packages"] if p["source"]}
        toolchain = Path(run(root, "rustc", "--print", "sysroot").strip())
        self.release = " ".join(run(root, "rustc", "--version").split()[:2])
        documents = toolchain / "share/doc/rust"
        libraries = toolchain / f"lib/rustlib/{target}/lib"
        try:
            self.licences = {
                p.stem: p.read_text(encoding="utf8") for p in (documents / "licenses").glob("*.txt")
            }
            page = (documents / "COPYRIGHT-library.html").read_text(encoding="utf8")
            files = [p.name for p in libraries.iterdir()] if libraries.is_dir() else []
        except OSError as e:
            raise Unavailable(f"the Rust toolchain is incomplete: {e}") from e
        rlibs = {m[1] for n in files if (m := re.fullmatch(r"lib(\w+)-[0-9a-f]+\.rlib", n))}
        entries = json.loads((root / ENTRIES).read_text())
        self.elected = entries["elected"]
        self.part = cache(self.part)
        if target != TARGET:
            self.library = native_library(
                target, self.release, rlibs, entries, page, self.licences, self.locked
            )
        elif rlibs:
            self.library = standard_library(page, self.licences, rlibs, entries["not_linked"])
        else:
            raise Unavailable(f"the Rust toolchain has no {target} library")

    def locked(self, name):
        """The licence files of a crate in the lockfile."""
        found = [p for (n, _), p in sorted(self.sources.items()) if n == name]
        return crate_notices(Path(found[-1]["manifest_path"]).parent) if found else []

    def part(self, name, version):
        p = self.sources[name, version]
        folder = Path(p["manifest_path"]).parent
        texts, licence = with_texts(
            name, version, p["license"] or "", folder, self.elected, self.licences
        )
        inside, holders = source_notices(folder)
        known = " ".join(" ".join(t.split()) for _, t in texts)
        holders = [h for h in holders if " ".join(h.split()) not in known]
        return dict(
            name=f"{name} {version}", licence=licence, holders=holders, texts=texts + inside
        )

    def notices(self, package, features, product):
        """The text for one build and the names of the crates in it."""
        chosen = ["--features", features] if features else []
        tree = run(
            self.root, "cargo", "tree", "--locked", "--offline", *chosen,
            "--package", package, "--target", self.target,
            "--edges", "normal,no-proc-macro", "--prefix", "none", "--format", "{p}",
        )  # fmt: skip
        crates = linked(tree, self.root)
        parts = [self.part(*c) for c in crates]
        text = render(parts + self.library, features or "none", self.release, product)
        return text, [n for n, _ in crates]


def generate(root):
    """The notices of each bundle, as {bundle: (text, number of crates)}, and the compiler."""
    project = Project(root)
    made, used = {}, set()
    for bundle, (product, _, build, _) in BUNDLES.items():
        features = features_of(bundle, (root / build).read_text())
        text, names = project.notices("gravity-worker", features, product)
        made[bundle] = text, len(names)
        used |= set(names)
    if idle := sorted(project.elected.keys() - used):
        raise Problem(f"{', '.join(idle)} is in {ENTRIES} but not in any bundle")
    return made, project.release


def generate_program(root, package, features, target):
    project = Project(root, target)
    text, names = project.notices(package, features, f"{package} for {target}")
    return text, len(names), project.release


def check_file(path, name, text, release):
    old = path.read_text(encoding="utf8") if path.is_file() else ""
    if old != text:
        made = re.search(r"^Compiler: (.*)$", old, re.MULTILINE)
        why = f"{name} is out of date, {REFRESH}"
        if made and made[1] != release:
            why += f". It was made with {made[1]}, and this is {release}"
        raise Problem(why)


def check_binary(binary, name, text):
    """Every crate visible in a built file must be in its notices."""
    try:
        names = seen(binary.read_bytes())
    except OSError as e:
        raise Unavailable(str(e)) from e
    listed = {" ".join(line.split()[:2]) for line in text.splitlines()}
    if not names:
        raise Problem(f"{binary} shows no crate names, so it cannot be compared")
    if extra := sorted(names - listed):
        raise Problem(f"{binary} contains {', '.join(extra)}, which {name} lacks")
    return len(names)


def main(argv=None):
    parser = argparse.ArgumentParser(
        prog="python3 -m tools.notices",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--write", action="store_true", help="refresh the notices of every bundle")
    parser.add_argument(
        "--wasm", type=Path, help="also check that the web notices list every crate in this file"
    )
    parser.add_argument("--sdk-wasm", type=Path, help="the same for the SDK notices")
    program = parser.add_argument_group("one native program")
    program.add_argument("--package", help="the workspace package that is built")
    program.add_argument("--features", default="", help="the features it is built with")
    program.add_argument("--target", help="the Rust target it is built for")
    program.add_argument("--output", type=Path, help="where to write its notices")
    program.add_argument(
        "--binary", type=Path, help="also check that the notices list every crate in this file"
    )
    args = parser.parse_args(argv)
    if args.package:
        if not (args.target and args.output) or args.write or args.wasm or args.sdk_wasm:
            parser.error("--package needs --target and --output, and no web option")
    elif args.features or args.target or args.output or args.binary:
        parser.error("--features, --target, --output and --binary need --package")
    report = dict(status="ok", crates={}, seen_in_wasm={})
    try:
        if args.package:
            name = str(args.output)
            try:
                # A package build must not pick up an earlier file after a failure.
                args.output.unlink(missing_ok=True)
            except OSError as e:
                raise Unavailable(str(e)) from e
            text, report["crates"][name], report["compiler"] = generate_program(
                ROOT, args.package, args.features, args.target
            )
            if args.binary:
                report["seen_in_binary"] = check_binary(args.binary, name, text)
            try:
                args.output.write_text(text, encoding="utf8", newline="\n")
            except OSError as e:
                raise Unavailable(str(e)) from e
            del report["seen_in_wasm"]
            print(json.dumps(report))
            return 0
        made, report["compiler"] = generate(ROOT)
        for bundle, (text, count) in made.items():
            name = BUNDLES[bundle][1]
            report["crates"][name] = count
            if args.write:
                (ROOT / name).write_text(text, encoding="utf8", newline="\n")
            else:
                check_file(ROOT / name, name, text, report["compiler"])
            binary = args.wasm if bundle == "web" else args.sdk_wasm
            if binary:
                report["seen_in_wasm"][name] = check_binary(binary, name, text)
    except Problem as e:
        report.update(status="invalid", error=str(e))
    except Unavailable as e:
        report.update(status="unavailable", error=str(e))
    print(json.dumps(report))
    return dict(ok=0, invalid=1, unavailable=2)[report["status"]]
