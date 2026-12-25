"""Build unrelated indexed data for §14.5 in a private scratch worktree.

Keep preparation outside the warm measurement. The index is on disk, so
agents can also measure reopening a retained index with the same inputs.
"""

import argparse
import contextlib
import hashlib
import json
from pathlib import Path
import sqlite3
from time import perf_counter


def elapsed(start):
    return round((perf_counter() - start) * 1000, 3)


def record(name, i):
    ident = f"{name}-{i:06d}"
    if name == "definitions":
        return dict(
            id=ident,
            version=1,
            mass_mg=1_000_000 + i * 3,
            ports=[i % 47, i % 19],
            skin=f"set-{i%1000}",
            category="unrelated",
        )
    if name == "assets":
        return dict(
            id=ident,
            version=1,
            uri=f"catalog/model-{i:06d}.glb",
            placeholder=True,
            expected_bytes=144992,
            stream_group=i // 100,
        )
    return dict(
        id=ident,
        version=1,
        suite=f"external-{i%7}",
        cases=[{"id": f"probe-{i}-{j}", "seed": i + j} for j in range(4)],
    )


def encoded(value):
    return json.dumps(value, separators=(",", ":"), sort_keys=True).encode("utf8")


@contextlib.contextmanager
def database(path):
    with contextlib.closing(sqlite3.connect(path)) as db:
        with db:
            yield db


def volume(worktree, factor):
    start = perf_counter()
    if factor not in (0, 1, 10):
        raise ValueError("factor must be 0, 1 or 10")
    if not worktree.is_dir():
        raise ValueError("create the private scratch worktree first")
    root = worktree / "unrelated"
    root.mkdir(mode=0o700)
    counts = dict(
        definitions=factor * 10_000, assets=factor * 1000, groups=factor * 100
    )
    world_count = factor * 5000
    catalogs = []
    source = hashlib.sha256()
    for kind, total in counts.items():
        folder = root / kind
        folder.mkdir()
        chunk = 1 if kind == "groups" else 100
        for base in range(0, total, chunk):
            data = [record(kind, i) for i in range(base, min(total, base + chunk))]
            file = folder / f"{base:06d}.json"
            payload = encoded(data)
            source.update(payload)
            file.write_bytes(payload)
            catalogs.append((kind, file))
    world = root / "dormant.sqlite"
    with database(world) as db:
        db.execute(
            "CREATE TABLE objects(id INTEGER PRIMARY KEY, epoch INTEGER, body BLOB)"
        )
        db.executemany(
            "INSERT INTO objects VALUES(?,?,?)",
            (
                (
                    i,
                    9007199254740993 + i,
                    encoded(
                        {
                            "fixture": "dormant-volume",
                            "r_m": [7_000_000 + i, i % 100, 0],
                            "v_m_s": [0, 7500, i % 10],
                            "catalog": f"definitions-{i:06d}",
                        }
                    ),
                )
                for i in range(world_count)
            ),
        )
    generate_ms = elapsed(start)
    t = perf_counter()
    index = root / "catalog.sqlite"
    scanned = 0
    with database(index) as db:
        db.execute(
            "CREATE TABLE entries(id TEXT PRIMARY KEY,kind TEXT,source TEXT,ordinal INTEGER) WITHOUT ROWID"
        )
        for kind, file in catalogs:
            raw = file.read_bytes()
            scanned += len(raw)
            batch = json.loads(raw)
            name = file.relative_to(root).as_posix()
            db.executemany(
                "INSERT INTO entries VALUES(?,?,?,?)",
                ((r["id"], kind, name, i) for i, r in enumerate(batch)),
            )
    index_ms = elapsed(t)
    with database(index) as db:
        assert db.execute("SELECT count(*) FROM entries").fetchone()[0] == sum(
            counts.values()
        )
        if factor:
            assert db.execute(
                "SELECT source FROM entries WHERE id=?", ("definitions-000001",)
            ).fetchone() == ("definitions/000000.json",)
    with database(world) as db:
        assert db.execute("SELECT count(*) FROM objects").fetchone()[0] == world_count
    return dict(
        format=1,
        factor=factor,
        fixture="generated-volume",
        counts=counts,
        definitions=counts["definitions"],
        asset_references=counts["assets"],
        test_groups=counts["groups"],
        dormant_objects=world_count,
        files=len(catalogs) + 2,
        bytes=scanned + index.stat().st_size + world.stat().st_size,
        source_sha256=source.hexdigest(),
        catalog_bytes=scanned,
        world_bytes=world.stat().st_size,
        index_bytes=index.stat().st_size,
        index="unrelated/catalog.sqlite",
        world="unrelated/dormant.sqlite",
        indexed_files=len(catalogs),
        indexed_bytes=scanned,
        index_ms=index_ms,
        generate_ms=generate_ms,
        setup_ms=elapsed(start),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worktree", type=Path)
    parser.add_argument("--factor", required=True, type=int, choices=(0, 1, 10))
    args = parser.parse_args()
    print(json.dumps(volume(args.worktree, args.factor), separators=(",", ":")))
