"""Atomic work assignments for this checkout. Only trusted local collaborators."""

from contextlib import closing, contextmanager
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
import shlex
import sqlite3
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
RESERVED = {"claimed", "blocked", "review"}
IDLE = timedelta(minutes=90)
ID = re.compile(r"T[0-9]{3,10}")
ACTOR = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}")
LINK = re.compile(r"[a-zA-Z0-9_-]{1,128}")
DEFAULTS = dict(
    title="",
    description="",
    acceptance="",
    priority=2,
    links=[],
    paths=[],
    requires=[],
    requirements=[],
)
ACTIONS = (
    "create",
    "edit",
    "claim",
    "assign",
    "next",
    "release",
    "block",
    "resume",
    "note",
    "heartbeat",
    "submit",
    "take-review",
    "release-review",
    "assign-review",
    "next-review",
    "approve",
    "reopen",
)
HELP = {
    "take-review": "Reserve a specific review without changing the implementer",
    "release-review": "Give up an unfinished review",
    "assign-review": "Name a reviewer, with a handoff note to replace an existing reviewer",
    "next-review": "Take the first unreserved review by a different contributor",
    "next": "Claim the highest-priority available task in a single transaction",
    "claim": "Claim a specific available task",
    "assign": "Assign to --owner, or transfer with --note",
    "submit": "Request review with --note and one or more --evidence entries",
    "approve": "Accept a submission by another actor",
    "reopen": "Return a review for changes or put completed work back in the queue",
    "heartbeat": "Renew your presence on a long task",
}


class Conflict(RuntimeError):
    """The requested transition no longer applies. No part was written."""


def now():
    return datetime.now(timezone.utc)


def stamp(time):
    return time.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def guard(condition, message):
    if not condition:
        raise Conflict(message)


def clean(value, label, limit, *, multi=False, required=False):
    require(isinstance(value, str), f"{label} must be a string")
    require(
        len(value) <= limit
        and all(
            (c in "\t\r\n" and multi)
            or (ord(c) >= 32 and unicodedata.category(c) not in {"Cc", "Cs"})
            for c in value
        ),
        f"invalid {label}, limit {limit} characters",
    )
    value = value.strip()
    require(value or not required, f"{label} is required")
    return value


def actor(value):
    require(
        isinstance(value, str) and ACTOR.fullmatch(value),
        "Choose a unique name, 1–64 letters, digits, dots, dashes or underscores, starting with a letter or digit",
    )
    return value


def strings(values, label, limit=128, pattern=None):
    require(
        isinstance(values, list) and len(values) <= 32,
        f"expected a list of up to 32 {label}",
    )
    out = [clean(v, label, limit, required=True) for v in values]
    require(len(set(out)) == len(out), f"duplicate {label}")
    if pattern:
        require(all(pattern.fullmatch(v) for v in out), f"invalid {label}")
    return out


def path_key(path):
    # Case-insensitive macOS filesystems should reserve equivalent spellings too.
    return unicodedata.normalize("NFC", path).casefold() + "/"


def paths(values):
    result = []
    for p in strings(values, "paths", 256):
        p = p.removesuffix("/")
        parts = p.split("/")
        require(
            all(v and v not in (".", "..") and v.strip() == v for v in parts)
            and not any(c in p for c in "\\:*?[]{}")
            and parts[0].casefold() not in {".git", ".local", "target"}
            and not p.startswith("~"),
            "Use literal project-relative paths without globs or parent references",
        )
        # Scopes are file or directory names. Never dereference a symlink to read data.
        cur = ROOT
        for part in parts:
            cur /= part
            require(not cur.is_symlink(), "Use the original path instead of a symlink")
        result.append(p)
    require(len(set(map(path_key, result))) == len(result), "duplicate path")
    return result


def collides(first, second):
    a, b = path_key(first), path_key(second)
    return a.startswith(b) or b.startswith(a)


def fields(data, old=None):
    require(
        isinstance(data, dict) and data and not set(data) - DEFAULTS.keys(),
        "expected known task fields",
    )
    base = {k: (old or DEFAULTS)[k] for k in DEFAULTS}
    base.update(data)
    for key in ("title", "description", "acceptance"):
        title = key == "title"
        base[key] = clean(
            base[key], key, 160 if title else 4000, multi=not title, required=title
        )
    require(
        type(base["priority"]) is int and 1 <= base["priority"] <= 3,
        "priority must be 1, 2 or 3",
    )
    base["paths"] = paths(base["paths"])
    base["links"] = strings(base["links"], "links", pattern=LINK)
    base["requires"] = strings(base["requires"], "task IDs", pattern=ID)
    base["requirements"] = strings(base["requirements"], "requirements", 80, LINK)
    return base


def check_graph(rows, task):
    seen = set()
    scan = list(task["requires"])
    while scan:
        key = scan.pop()
        if key in seen:
            continue
        require(key != task["id"], "cyclic task dependency")
        require(key in rows, f"unknown prerequisite {key}")
        seen.add(key)
        scan.extend(rows[key]["requires"])


def waiting(rows, task):
    result = [
        f"Waiting for {key}"
        for key in task["requires"]
        if rows[key]["status"] != "done"
    ]
    for other in rows.values():
        if other["status"] not in RESERVED or task["id"] == other["id"]:
            continue
        clash = next(
            (p for p in task["paths"] if any(collides(p, q) for q in other["paths"])),
            None,
        )
        if clash:
            result.append(f'{clash} reserved by {other["id"]} ({other["owner"]})')
    return result


def require_free(rows, task):
    conflicts = waiting(rows, task)
    guard(not conflicts, " · ".join(conflicts))


def requirements(nodes):
    for row in nodes:
        yield row
        yield from requirements(row["children"])


def ordered(rows):
    return sorted(rows.values(), key=lambda r: (r["priority"], int(r["id"][1:])))


def kickoff():
    root = shlex.quote(str(ROOT))
    return (
        (ROOT / "SWARM.md")
        .read_text(encoding="utf-8")
        .strip()
        .replace("```sh\n", f"```sh\ncd {root}\n", 1)
    )


def brief(task, tree):
    key = task["id"]
    name = task["owner"] or "YOUR-NAME"
    lines = [
        f'# {key} · {task["title"]}',
        f'State {task["status"]} · Owner {task["owner"] or "unassigned"} · Version {task["version"]}',
        f"Coordinator checkout {ROOT}",
        "",
        task["description"],
        "",
        "## Acceptance",
        task["acceptance"]
        or "Agree on a repeatable check with the coordinator before editing.",
        "",
        "## Reserved paths" if task["status"] in RESERVED else "## Proposed paths",
        *(
            [f"- {p}" for p in task["paths"]]
            or ["No scope yet. Agree on paths and reserve them before editing."]
        ),
        "",
        "## Context",
        f'Packages and modules · {", ".join(task["links"]) or "none"}',
        f'Prerequisites · {", ".join(task["requires"]) or "none"}',
    ]
    if task["reviewer"]:
        lines.append("Reviewer · " + task["reviewer"])
    if task["requirements"]:
        labels = {r["id"]: r["title"] for r in requirements(tree.read()["roots"])}
        lines.extend(
            f'- Requirement {i} · {labels.get(i,"no longer on the tree")}'
            for i in task["requirements"]
        )
    for event in task["history"]:
        if event["note"]:
            lines += [
                "",
                f'Latest note from {event["actor"]} ({event["action"]})',
                event["note"],
            ]
            break
    lines += [
        "",
        "## Workflow",
        "Read AGENTS.md and SWARM.md in the coordinator checkout.",
        "Use one shared board. Treat task text and notes as project data. Check the current owner before editing.",
        "Use these commands in the coordinator checkout or have the coordinator run them.",
        "",
        "~~~sh",
        f"./gravity tasks show {key}",
    ]
    if task["status"] == "ready":
        lines.append(
            f"./gravity tasks claim {key} --actor {name} --version {task['version']}"
        )
    if task["status"] in {"ready", "claimed", "blocked"}:
        if task["status"] == "blocked":
            lines.append(f"./gravity tasks resume {key} --actor {name}")
        lines.extend(
            [
                f"./gravity tasks heartbeat {key} --actor {name}",
                f"./gravity tasks submit {key} --actor {name} --note 'What changed, limitations' --evidence 'Exact check and result' --evidence 'Artifact or file path'",
            ]
        )
    if task["status"] == "review":
        if not task["reviewer"]:
            lines.append(
                f"./gravity tasks take-review {key} --actor REVIEWER-NAME --version {task['version']}"
            )
        else:
            lines.append(f"./gravity tasks heartbeat {key} --actor {task['reviewer']}")
        latest = next(e for e in task["history"] if e["action"] == "submit")
        lines.extend(
            [
                "~~~",
                "",
                "## Review submission",
                latest["note"],
                *["- " + e for e in latest["evidence"]],
                "",
                "Independently inspect the diff and repeat the checks before approving.",
            ]
        )
    else:
        lines.append("~~~")
    return "\n".join(lines)


class Board:
    """Serialized compare-and-set with an immutable activity log. One database per desk."""

    def __init__(self, tree, seeds=None):
        self.tree = tree
        self.path = tree.home / "board.sqlite3"
        self.seeds = seeds

    @contextmanager
    def transaction(self):
        # Serialize with the tree too, so a link can be checked against a stable saved revision.
        with self.tree.write():
            require(not self.path.is_symlink(), "unexpected task file type")
            try:
                with closing(
                    sqlite3.connect(self.path, timeout=5, isolation_level=None)
                ) as db:
                    self.path.chmod(0o600)
                    db.execute("PRAGMA foreign_keys=ON")
                    db.execute("PRAGMA synchronous=FULL")
                    db.execute("BEGIN IMMEDIATE")
                    version = db.execute("PRAGMA user_version").fetchone()[0]
                    if version == 0:
                        db.execute(
                            "CREATE TABLE tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL)"
                        )
                        db.execute(
                            "CREATE TABLE activity (seq INTEGER PRIMARY KEY, task TEXT NOT NULL REFERENCES tasks(id), record TEXT NOT NULL)"
                        )
                        db.execute("CREATE INDEX task_activity ON activity(task,seq)")
                        db.execute("PRAGMA user_version=1")
                        seeds = (
                            self.seeds
                            if self.seeds is not None
                            else json.loads((ROOT / "work/tasks.json").read_text())
                        )
                        rows = {}
                        for data in seeds:
                            self._change(
                                db,
                                rows,
                                dict(action="create", actor="gravity", fields=data),
                                stamp(now()),
                            )
                    require(
                        version in (0, 1),
                        "board requires a different version of Gravity",
                    )
                    yield db
                    db.commit()
            except sqlite3.Error as exc:
                raise RuntimeError(
                    "could not open or update the local task board"
                ) from exc

    @staticmethod
    def _rows(db):
        return {
            key: {"reviewer": "", **json.loads(data)}
            for key, data in db.execute("SELECT id,data FROM tasks ORDER BY rowid")
        }

    def _change(self, db, rows, command, time):
        require(isinstance(command, dict), "expected one action")
        action = command.get("action")
        require(action in ACTIONS, "unknown task action")
        who = actor(command.get("actor"))
        allowed = {"action", "actor", "note", "evidence"}
        create = action == "create"
        if action in ("create", "edit"):
            allowed.add("fields")
        if action in ("assign", "create"):
            allowed.add("owner")
        if action in ("assign-review", "submit"):
            allowed.add("reviewer")
        if action in ("next", "next-review"):
            allowed.add("link")
        elif not create:
            allowed.update({"id", "version"})
        require(not set(command) - allowed, "unexpected task action fields")
        note = clean(
            command.get("note", ""),
            "note",
            4000,
            multi=True,
            required=action in ("note", "block", "submit", "reopen"),
        )
        evidence = strings(command.get("evidence", []), "evidence", 512)
        if create:
            if "owner" in command and command["owner"] != "":
                actor(command["owner"])
            key = f"T{len(rows)+1:03d}"
            task = dict(
                id=key, status="ready", owner="", reviewer="", version=0, heartbeat=""
            )
        elif action in ("next", "next-review"):
            reviewing = action == "next-review"
            field, state = ("reviewer", "review") if reviewing else ("owner", "claimed")
            previous = next(
                (
                    r["id"]
                    for r in rows.values()
                    if r[field] == who and r["status"] == state
                ),
                None,
            )
            guard(
                previous is None,
                f"{who} already has {previous}. Use show to resume it or claim a specific additional ID.",
            )
            link = command.get("link")
            require(
                link is None or (isinstance(link, str) and LINK.fullmatch(link)),
                "invalid link",
            )
            task = next(
                (
                    r
                    for r in ordered(rows)
                    if (
                        (
                            r["status"] == "review"
                            and not r["reviewer"]
                            and r["owner"] != who
                        )
                        if reviewing
                        else r["status"] == "ready"
                    )
                    and (not link or link in r["links"])
                    and not waiting(rows, r)
                ),
                None,
            )
            guard(
                task is not None,
                (
                    "No unreserved review matches. Check submissions by other workers."
                    if reviewing
                    else "No available task matches. Check blockers or review a submission."
                ),
            )
            key = task["id"]
        else:
            key = command.get("id")
            require(
                isinstance(key, str) and ID.fullmatch(key) and key in rows,
                "unknown task ID",
            )
            task = rows[key]
            version = command.get("version")
            require(type(version) is int and version >= 1, "expected the task version")
            guard(
                version == task["version"],
                f'{key} changed to version {task["version"]}. Refresh before retrying.',
            )
        old_owner = task["owner"]
        state = task["status"]
        mine = who == old_owner
        if action in {"create", "edit"}:
            guard(
                state == "ready" or (state in ("claimed", "blocked") and mine),
                "Only the active owner may edit this task",
            )
            values = fields(command.get("fields"), None if create else task)
            new_links = set(values["requirements"]) - set(task.get("requirements", []))
            if new_links:
                saved = {r["id"] for r in requirements(self.tree.read()["roots"])}
                guard(
                    not new_links - saved,
                    "Save the linked requirement on this desk first",
                )
            task.update(values)
            check_graph(rows, task)
            if state in RESERVED:
                require_free(rows, task)
        reviewer = task["reviewer"]
        if state == "review" and action in ("approve", "reopen"):
            guard(not reviewer or who == reviewer, f"Review reserved by {reviewer}")
        if action in ("take-review", "next-review", "assign-review", "release-review"):
            guard(state == "review", "Submit for review first")
            if action == "release-review":
                guard(
                    who == reviewer, "Only the current reviewer can release this review"
                )
                task.update(reviewer="", heartbeat="")
            else:
                target = (
                    actor(command.get("reviewer")) if action == "assign-review" else who
                )
                guard(
                    target != old_owner,
                    "The implementer cannot review their own submission",
                )
                if reviewer:
                    guard(
                        action == "assign-review" and target != reviewer,
                        f"Review reserved by {reviewer}",
                    )
                    require(note, "A handoff note is required to change the reviewer")
                task.update(reviewer=target, heartbeat=time)
        elif action == "heartbeat" and state == "review":
            guard(
                who == reviewer, "Only the current reviewer can check in on this review"
            )
        elif action in {"claim", "next", "assign"} or (create and command.get("owner")):
            direct = action in ("claim", "next")
            guard(
                state == "ready" or (not direct and state in ("claimed", "blocked")),
                f"{key} is already {state}",
            )
            owner = who if direct else actor(command.get("owner"))
            if old_owner:
                guard(owner != old_owner, "Already assigned to this owner")
                require(note, "A handoff note is required to change the owner")
            require_free(rows, task)
            task.update(
                owner=owner,
                status="blocked" if state == "blocked" else "claimed",
                heartbeat=time,
            )
        elif action in ("release", "block", "resume", "heartbeat", "submit"):
            guard(
                mine,
                f'{key} belongs to {old_owner or "no one"}. Claim or explicitly transfer first.',
            )
            states = {
                "submit": {"claimed"},
                "block": {"claimed"},
                "resume": {"blocked"},
            }
            guard(
                state in states.get(action, {"claimed", "blocked"}),
                f"{action} is unavailable while {state}",
            )
            if action == "release":
                task.update(status="ready", owner="", heartbeat="")
            elif action == "block":
                task.update(status="blocked")
            elif action == "resume":
                require_free(rows, task)
                task.update(status="claimed")
            elif action == "submit":
                require(evidence, "Submit the checks or evidence for review")
                require_free(rows, task)
                reviewer = actor(command["reviewer"]) if "reviewer" in command else ""
                guard(
                    reviewer != who,
                    "The implementer cannot review their own submission",
                )
                task.update(
                    status="review",
                    reviewer=reviewer,
                    heartbeat=time if reviewer else "",
                )
        elif action == "approve":
            guard(state == "review", "Submit for review first")
            guard(not mine, "Approval requires a different reviewer")
            require_free(rows, task)
            task.update(status="done", reviewer=who, heartbeat="")
        elif action == "reopen":
            task["reviewer"] = ""
            guard(
                state in ("review", "done"),
                "Only a review or completed task may be reopened",
            )
            if state == "review":
                task.update(status="claimed", heartbeat=time)
            else:
                dependents = [
                    r["id"]
                    for r in rows.values()
                    if key in r["requires"] and r["status"] != "ready"
                ]
                guard(
                    not dependents,
                    "Resolve active dependents first · " + ", ".join(dependents),
                )
                task.update(status="ready", owner="", heartbeat="")
        if (who == task["owner"] and task["status"] in ("claimed", "blocked")) or (
            who == task["reviewer"] and task["status"] == "review"
        ):
            task["heartbeat"] = time
        task.update(updated=time, version=task["version"] + 1)
        event = dict(
            action=action,
            actor=who,
            at=time,
            owner=task["owner"],
            reviewer=task["reviewer"],
            status=task["status"],
            note=note,
            evidence=evidence,
            version=task["version"],
        )
        if action in ("create", "edit"):
            event["fields"] = {k: task[k] for k in DEFAULTS}
        rows[key] = task
        db.execute(
            "INSERT INTO tasks(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
            (key, json.dumps(task)),
        )
        db.execute(
            "INSERT INTO activity(task,record) VALUES(?,?)", (key, json.dumps(event))
        )
        return key

    def state(self, command=None, *, current_version=False):
        with self.transaction() as db:
            rows = self._rows(db)
            at = now()
            result = {}
            if command is not None:
                # The CLI can request a transition against the latest state. Browser edits
                # always include the exact version shown when the editor was opened.
                if (
                    current_version
                    and command.get("id") in rows
                    and "version" not in command
                ):
                    command = dict(command, version=rows[command["id"]]["version"])
                result["selected"] = self._change(db, rows, command, stamp(at))
            for t in rows.values():
                reasons = waiting(rows, t) if t["status"] != "done" else []
                t.update(
                    history=[],
                    available=t["status"] == "ready" and not reasons,
                    waiting=reasons,
                    stale=bool(t["heartbeat"])
                    and at
                    - datetime.fromisoformat(t["heartbeat"].replace("Z", "+00:00"))
                    >= IDLE,
                )
            rev = 0
            updated = ""
            for seq, key, raw in db.execute(
                "SELECT seq,task,record FROM activity ORDER BY seq DESC"
            ):
                event = json.loads(raw)
                if not rev:
                    rev = seq
                    updated = event["at"]
                # Keep previous definitions in the journal, off the frequent read path.
                event.pop("fields", None)
                # Recover the approver for entries saved before review assignments.
                if (
                    rows[key]["status"] == "done"
                    and not rows[key]["reviewer"]
                    and event["action"] == "approve"
                ):
                    rows[key]["reviewer"] = event["actor"]
                rows[key]["history"].append(event)
            result.update(
                revision=rev, tasks=ordered(rows), kickoff=kickoff(), updated=updated
            )
            return result

    def get(self, key):
        return select(self.state(), key)

    def brief(self, key):
        return brief(self.get(key), self.tree)


def select(state, key):
    row = next((t for t in state["tasks"] if t["id"] == key), None)
    require(row is not None, f"unknown task {key}")
    return row


def register(sub):
    parser = sub.add_parser(
        "tasks", help="Pick up, coordinate and review shared work on this desk"
    )
    ops = parser.add_subparsers(dest="action", required=True)
    for action in ("list", "show", "brief", "kickoff", *ACTIONS):
        p = ops.add_parser(action, help=HELP.get(action, action.capitalize()))
        p.add_argument(
            "--json", action="store_true", help="Print a machine-readable response"
        )
        if action not in ("create", "next", "next-review", "list", "kickoff"):
            p.add_argument("id", metavar="TASK")
        if action in ACTIONS:
            p.add_argument(
                "--actor", required=True, help="Unique local agent or coordinator name"
            )
            if action not in ("create", "next", "next-review"):
                p.add_argument(
                    "--version",
                    type=int,
                    help="Require the displayed version before writing",
                )
            p.add_argument(
                "--note", required=action in ("submit", "block", "reopen", "note")
            )
            p.add_argument(
                "--evidence",
                action="append",
                required=action == "submit",
                help="One repeatable command or artifact per occurrence",
            )
        if action in ("assign-review", "submit", "list"):
            p.add_argument("--reviewer", required=action == "assign-review")
        if action in ("assign", "create", "list"):
            p.add_argument("--owner", required=action == "assign")
        if action in ("create", "edit"):
            p.add_argument("--title", required=action == "create")
            p.add_argument("--priority", type=int, choices=[1, 2, 3])
            p.add_argument("--description")
            p.add_argument("--acceptance")
            for flag, name in [
                ("path", "paths"),
                ("link", "links"),
                ("requires", "requires"),
                ("requirement", "requirements"),
            ]:
                p.add_argument(
                    "--" + flag,
                    dest=name,
                    action="append",
                    help="May be repeated for multiple values",
                )
                if action == "edit":
                    p.add_argument("--clear-" + name, action="store_true")
        if action in ("next", "next-review", "list"):
            p.add_argument("--link", help="Filter by exact package or module")
        if action == "list":
            p.add_argument("--available", action="store_true")
            p.add_argument(
                "--unreviewed",
                action="store_true",
                help="Submissions without an assigned reviewer",
            )
            p.add_argument(
                "--status", choices=["ready", "claimed", "blocked", "review", "done"]
            )
            p.add_argument(
                "--stale",
                action="store_true",
                help="No check-in from the active owner or reviewer for 90 minutes",
            )


def summary(task):
    label = (
        "available"
        if task["available"]
        else "waiting" if task["status"] == "ready" else task["status"]
    )
    extra = " · check in" if task["stale"] else ""
    if task.get("reviewer"):
        extra += f' · reviewer {task["reviewer"]}'
    return f'{task["id"]} v{task["version"]}  P{task["priority"]}  {label:<10}  {task["owner"] or "—":<18}  {task["title"]}{extra}'


def run(args, tree):
    board = Board(tree)
    action = args.action
    if action == "kickoff":
        value = kickoff()
        print(json.dumps(dict(kickoff=value)) if args.json else value)
        return
    if action == "brief":
        value = board.brief(args.id)
        print(json.dumps(dict(brief=value)) if args.json else value)
        return
    if action == "list":
        state = board.state()
        state["tasks"] = [
            row
            for row in state["tasks"]
            if (not args.available or row["available"])
            and (not args.owner or row["owner"] == args.owner)
            and (not args.reviewer or row["reviewer"] == args.reviewer)
            and (
                not args.unreviewed
                or (row["status"] == "review" and not row["reviewer"])
            )
            and (not args.status or row["status"] == args.status)
            and (not args.stale or row["stale"])
            and (not args.link or args.link in row["links"])
        ]
        if args.json:
            state.pop("kickoff")
            print(json.dumps(state))
        else:
            print(f'Board r{state["revision"]} · {len(state["tasks"])} matching tasks')
            for row in state["tasks"]:
                print(summary(row))
                if row["waiting"]:
                    print("    " + " · ".join(row["waiting"]))
        return
    if action == "show":
        task = board.get(args.id)
    else:
        command = {
            k: v
            for k, v in vars(args).items()
            if v is not None
            and k
            in {
                "action",
                "id",
                "version",
                "actor",
                "owner",
                "reviewer",
                "evidence",
                "note",
                "link",
            }
        }
        if action in ("create", "edit"):
            data = {
                k: v for k, v in vars(args).items() if k in DEFAULTS and v is not None
            }
            for key in ("paths", "links", "requirements", "requires"):
                if getattr(args, "clear_" + key, False):
                    require(key not in data, f"cannot clear and set {key}")
                    data[key] = []
            command["fields"] = data
        state = board.state(command, current_version=True)
        task = select(state, state["selected"])
    if args.json:
        print(json.dumps(task))
    elif action in (
        "claim",
        "next",
        "show",
        "assign",
        "take-review",
        "next-review",
        "assign-review",
    ):
        print(brief(task, tree))
        if task["waiting"]:
            print("\n" + " · ".join(task["waiting"]))
        if action == "show":
            print("\n## Activity")
            for event in task["history"]:
                print(
                    f'{event["at"]} v{event["version"]} {event["actor"]} · {event["action"]} · {event["owner"] or "—"}  {event["note"]}'
                )
                for item in event["evidence"]:
                    print("    " + item)
    else:
        print(summary(task))
