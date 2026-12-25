"""Read-only module, verification and local link audit. Requires Python 3.11 and Git."""

from collections import Counter
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools.validation import suite

WORK = {f"G{i:02}" for i in range(1, 27)}
INDEX = Path("docs/README.md")
# Inline links, images and reference definitions. Ignore code examples and fragments.
LINK = re.compile(
    r"(?:\]\(\s*|^ {0,3}\[[^\]]+\]:\s*)(?:<([^>]+)>|((?:[^\s()]|\([^()]*\))+))"
)


def links(text):
    fence = None
    for n, line in enumerate(text.splitlines(), 1):
        if fence:
            if line.strip().startswith(fence):
                fence = None
            continue
        if start := re.match(r"^ {0,3}(`{3,}|~{3,})", line):
            fence = start[1]
            continue
        line = re.sub(r"(`+).*?\1", "", line)
        for match in LINK.finditer(line):
            url = urlsplit(match[1] or match[2])
            if not url.scheme and not url.netloc and url.path:
                yield n, unquote(url.path)


def check_links(root):
    # Use Git's own ignore rules, including nested exceptions. Never read private
    # drafts, generated progress reports or dependencies to discover documents.
    files = (
        subprocess.check_output(
            ["git", "ls-files", "-coz", "--exclude-standard"], cwd=root
        )
        .decode()
        .split("\0")
    )
    pages = sorted(
        Path(f)
        for f in files
        if f.lower().endswith(".md")
        and not f.startswith(("evidence/", "examples/debrief/expected/"))
    )
    public = {Path(f) for f in files if f}
    public.update(p for f in list(public) for p in f.parents)
    errors, missing, owners = [], {}, set()
    count = 0
    for page in pages:
        source = root / page
        if not source.is_file() or source.is_symlink():
            continue
        for line, href in links(source.read_text(encoding="utf8")):
            link = (
                root / href.lstrip("/")
                if href.startswith("/")
                else source.parent / href
            )
            target = link.resolve()
            if not target.is_relative_to(root):
                errors.append(f"{page}:{line} outside checkout: {href}")
                continue
            path = target.relative_to(root)
            if path not in public or not target.exists():
                missing.setdefault(str(path), []).append(
                    f"{page}:{line} missing: {href}"
                )
                continue
            if page == INDEX:
                owners.add(str(path))
            count += 1
    if missing:
        result = subprocess.run(
            ["git", "check-ignore", "-z", "--stdin"],
            cwd=root,
            input=("\0".join(missing) + "\0").encode(),
            stdout=subprocess.PIPE,
        )
        if result.returncode not in (0, 1):
            raise RuntimeError("could not read repository ignore rules")
        ignored = set(result.stdout.decode().split("\0"))
        for key in missing.keys() - ignored:
            errors.extend(missing[key])
    return errors, owners, count


def check_modules(modules, recipes, packages, mapping, sections, owners):
    errors = []
    for label, ids in [
        ("work/packages.json", [p["id"] for p in packages]),
        ("work/sections.json", list(sections)),
        ("tools/coverage/coverage_map.json", [p["id"] for p in mapping]),
    ]:
        counts = Counter(ids)
        for key in sorted(WORK | set(counts)):
            if counts[key] != 1 or key not in WORK:
                errors.append(
                    f"{label}: {key} occurs {counts[key]} times, expected G01–G26 once each"
                )

    mapped, checked = set(), set()
    for item in mapping:
        if not item["modules"]:
            errors.append(f'{item["id"]}: no modules mapped')
        mapped.update(item["modules"])
    for recipe in recipes:
        checked.update(recipe.modules)
        for key in set(recipe.gates) - WORK:
            errors.append(f"{recipe.name}: unknown work package {key}")
    for key in (mapped | checked) - set(modules):
        errors.append(f"{key}: unknown module in checks or work map")
    for key, info in modules.items():
        if info["issue"]:
            errors.append(f'{key}: {info["issue"]}')
        if not info["implemented"]:
            errors.append(f"{key}: no implementation found")
        if key not in checked:
            errors.append(f"{key}: no verification recipe")
        if key not in mapped:
            errors.append(f"{key}: no work package")
        if info["path"] not in owners:
            errors.append(f'{INDEX}: missing link to {info["path"]}')
    return errors


def main():
    def load(path):
        return json.loads((ROOT / path).read_text(encoding="utf8"))

    modules = suite.coverage.inventory()
    recipes = list(suite.recipes())
    errors, owners, count = check_links(ROOT)
    errors.extend(
        check_modules(
            modules,
            recipes,
            load("work/packages.json"),
            load("tools/coverage/coverage_map.json"),
            load("work/sections.json"),
            owners,
        )
    )
    for error in sorted(errors):
        print(error, file=sys.stderr)
    print(
        f"Static audit · {len(modules)} modules · {len(recipes)} recipes · {len(WORK)} expected work packages · {count} local links · {len(errors)} errors"
    )
    return int(bool(errors))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (
        KeyError,
        TypeError,
        OSError,
        ValueError,
        RuntimeError,
        subprocess.CalledProcessError,
    ) as exc:
        sys.exit(f"Repository audit failed: {exc}")
