"""Exercise shared task pickup, review, CLI and browser API on disposable stores."""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch

from tools import tasks as work
from tools.desk import Desk, Tree, encode, decode
from tools.test_desk import Page, item


def create(title="Job", **kwargs):
    return dict(
        action="create", actor="coordinator", fields=dict(title=title, **kwargs)
    )


class Work(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tree = Tree(Path(tmp.name) / "private")
        self.board = work.Board(self.tree, seeds=[])

    def cmd(self, action, key="T001", who="one", **kw):
        return self.board.state(
            dict(action=action, id=key, actor=who, **kw), current_version=True
        )

    def test_claim_through_disjoint_connections(self):
        self.board.state(create())

        def claim(n):
            try:
                other = work.Board(Tree(self.tree.home))
                data = other.state(
                    dict(action="claim", actor=f"worker{n}", id="T001", version=1)
                )
                return work.select(data, "T001")["owner"]
            except work.Conflict:
                return None

        with ThreadPoolExecutor(max_workers=10) as pool:
            claims = [c for c in pool.map(claim, range(30)) if c]
        task = self.board.get("T001")
        self.assertEqual([task["owner"]], claims)
        self.assertEqual(task["version"], 2)
        self.assertEqual(self.board.state()["revision"], 2)
        self.assertEqual(len(task["history"]), 2)
        self.assertEqual(os.stat(self.board.path).st_mode & 0o077, 0)

    def test_retries_do_not_claim_unintended_extra_tasks(self):
        self.board.state(create(priority=3))
        self.board.state(create(priority=1, links=["G20"]))
        cmd = dict(action="next", actor="one")
        self.assertEqual(self.board.state(cmd)["selected"], "T002")
        self.assertRaises(work.Conflict, self.board.state, cmd)
        self.assertRaises(
            work.Conflict, self.board.state, dict(cmd, actor="two", link="G20")
        )
        self.assertEqual(self.board.state(dict(cmd, actor="two"))["selected"], "T001")

    def test_independent_cli_processes_and_restart(self):
        # Load the very same CLI, injecting a test home before it can run.
        self.board.state(create(paths=["crates/fleet"]))
        self.board.state(create(paths=["crates/fleet/src"]))
        for idx in range(3):
            self.board.state(create(f"Extra {idx}"))
        script = (
            "from tools import desk,commands; from pathlib import Path; import sys; "
            "tree=desk.Tree(Path(sys.argv.pop(1))); desk.Tree=lambda:tree; commands.main()"
        )

        def cli(*a):
            return subprocess.run(
                [
                    sys.executable,
                    "-c",
                    script,
                    str(self.tree.home),
                    "tasks",
                    *a,
                    "--json",
                ],
                cwd=work.ROOT,
                check=False,
                capture_output=True,
                text=True,
                timeout=20,
            )

        def pickup(n):
            return cli("next", "--actor", f"agent.{n}")

        with ThreadPoolExecutor(max_workers=5) as workers:
            results = list(workers.map(pickup, range(8)))
        won = [json.loads(r.stdout) for r in results if r.returncode == 0]
        lost = [r for r in results if r.returncode != 0]
        self.assertEqual(len(won), 4)
        self.assertEqual(len({r["id"] for r in won}), 4)
        self.assertEqual(len(lost), 4)
        for r in lost:
            self.assertIn("No available", r.stdout + r.stderr)
        self.assertFalse(self.board.get("T002")["available"])
        first = next(r for r in won if r["id"] == "T001")
        self.assertEqual(json.loads(cli("show", "T001").stdout), first)
        after = cli(
            "submit",
            "T001",
            "--actor",
            first["owner"],
            "--note",
            "What changed",
            "--evidence",
            "test",
        )
        self.assertEqual(json.loads(after.stdout)["status"], "review")
        self.assertIn("What changed", json.loads(cli("brief", "T001").stdout)["brief"])
        self.assertEqual(
            json.loads(cli("list", "--unreviewed").stdout)["tasks"][0]["id"], "T001"
        )
        self.assertEqual(
            json.loads(cli("next-review", "--actor", "inspector").stdout)["reviewer"],
            "inspector",
        )
        self.assertEqual(json.loads(cli("list", "--unreviewed").stdout)["tasks"], [])
        self.assertEqual(
            json.loads(cli("list", "--reviewer", "inspector").stdout)["tasks"][0][
                "owner"
            ],
            first["owner"],
        )
        approved = cli("approve", "T001", "--actor", "inspector", "--version", "4")
        self.assertEqual(json.loads(approved.stdout)["status"], "done")
        self.assertEqual(
            json.loads(cli("list", "--available").stdout)["tasks"][0]["id"], "T002"
        )
        self.assertIn("tasks next", json.loads(cli("kickoff").stdout)["kickoff"])

    def test_independent_review_race_preserves_implementation_and_paths(self):
        self.board.state(dict(create(paths=["lib"]), owner="dev"))
        self.board.state(create(paths=["lib/other"]))
        self.cmd("submit", who="dev", note="Ready", evidence=["test passed"])
        self.assertIn("take-review", self.board.brief("T001"))

        def reserve(n):
            other = work.Board(Tree(self.tree.home))
            try:
                if n % 2:
                    data = other.state(dict(action="next-review", actor=f"q{n}"))
                else:
                    data = other.state(
                        dict(action="take-review", actor=f"q{n}", id="T001", version=2)
                    )
                return work.select(data, "T001")["reviewer"]
            except work.Conflict:
                return None

        with ThreadPoolExecutor(max_workers=8) as pool:
            wins = [r for r in pool.map(reserve, range(24)) if r]
        before = self.board.state()
        task = self.board.get("T001")
        q = task["reviewer"]
        self.assertEqual(wins, [q])
        self.assertEqual(task["owner"], "dev")
        self.assertIn("Reviewer · " + q, self.board.brief("T001"))
        for action in [
            "approve",
            "heartbeat",
            "take-review",
            "release-review",
            "reopen",
        ]:
            self.assertRaises(
                work.Conflict, self.cmd, action, who="outsider", note="No"
            )
        self.assertRaises(work.Conflict, self.cmd, "claim", "T002")
        self.assertRaises(work.Conflict, self.cmd, "approve", who=q, version=2)
        self.assertRaises(ValueError, self.cmd, "assign-review", reviewer="q2x")
        self.assertEqual(before, self.board.state())
        self.cmd("approve", who=q)
        task = self.board.get("T001")
        self.assertEqual(
            (task["reviewer"], task["owner"], task["heartbeat"]), (q, "dev", "")
        )
        self.assertEqual(task["history"][2]["evidence"], ["test passed"])
        self.assertTrue(self.board.get("T002")["available"])
        self.cmd("reopen", note="Late fault")
        self.assertEqual(self.board.get("T001")["reviewer"], "")

    def test_reviewer_handoff_and_changes_requested(self):
        self.board.state(dict(create(), owner="dev"))
        submit = dict(who="dev", note="Ready", evidence=["test passed"])
        self.assertRaises(work.Conflict, self.cmd, "submit", reviewer="dev", **submit)
        self.cmd("submit", reviewer="before", **submit)
        self.assertRaises(
            work.Conflict, self.cmd, "assign-review", reviewer="dev", note="No"
        )
        with patch.object(work, "now", return_value=work.now() + timedelta(minutes=91)):
            self.cmd("note", who="dev", note="Implementation note")
            self.assertTrue(self.board.get("T001")["stale"])
            self.cmd("heartbeat", who="before")
            self.assertFalse(self.board.get("T001")["stale"])
        self.cmd("assign-review", reviewer="after", note="New reviewer has the fixture")
        self.assertRaises(work.Conflict, self.cmd, "approve", who="before")
        self.cmd("release-review", who="after")
        released = self.board.get("T001")
        self.assertEqual((released["reviewer"], released["heartbeat"]), ("", ""))
        self.assertRaises(work.Conflict, self.cmd, "take-review", who="dev")
        self.cmd("take-review", who="second")
        self.cmd("reopen", who="second", note="Please add a failure test")
        task = self.board.get("T001")
        self.assertEqual(
            (task["status"], task["owner"], task["reviewer"]), ("claimed", "dev", "")
        )
        self.assertEqual(task["history"][2]["reviewer"], "")
        self.assertEqual(task["history"][3]["reviewer"], "after")

    def test_next_review_respects_filter_excludes_self_and_retries(self):
        for i, owner in enumerate(["inspector", "dev", "other"]):
            key = f"T00{i+1}"
            self.board.state(
                dict(create(links=["G25" if i != 1 else "G02"]), owner=owner)
            )
            self.cmd("submit", key, who=owner, note="Ready", evidence=["test passed"])
        cmd = dict(action="next-review", actor="inspector")
        self.assertEqual(self.board.state(dict(cmd, link="G25"))["selected"], "T003")
        self.assertRaises(work.Conflict, self.board.state, cmd)
        self.cmd("approve", "T003", who="inspector")
        self.assertEqual(self.board.state(cmd)["selected"], "T002")
        self.cmd("approve", "T002", who="inspector")
        self.assertRaises(work.Conflict, self.board.state, cmd)

    def test_legacy_tasks_keep_approver_and_allow_review(self):
        for i in range(2):
            self.board.state(dict(create(), owner="one"))
            self.cmd("submit", f"T00{i+1}", note="Ready", evidence=["original"])
        self.cmd("approve", who="verifier")
        with self.board.transaction() as db:
            for table, column in [("tasks", "data"), ("activity", "record")]:
                for rowid, raw in db.execute(
                    f"select rowid, {column} from {table}"
                ).fetchall():
                    data = json.loads(raw)
                    del data["reviewer"]
                    db.execute(
                        f"update {table} set {column}=? where rowid=?",
                        (json.dumps(data), rowid),
                    )
        restarted = work.Board(Tree(self.tree.home))
        self.assertEqual(restarted.get("T001")["reviewer"], "verifier")
        self.assertEqual(restarted.get("T002")["reviewer"], "")
        self.assertEqual(
            restarted.state(dict(action="next-review", actor="reviewer"))["selected"],
            "T002",
        )
        self.assertEqual(restarted.get("T002")["history"][1]["evidence"], ["original"])

    def test_prefixes_edit_overlap_and_release(self):
        self.board.state(dict(create(paths=["crates/Flight/src/"]), owner="alice"))
        self.board.state(create(paths=["crates/flight"]))
        self.board.state(create(paths=["crates/flight/src/lib.rs"]))
        self.board.state(create(paths=["crates/flight/src2"]))
        self.assertEqual(
            [r["id"] for r in self.board.state()["tasks"] if r["available"]], ["T004"]
        )
        self.assertRaises(work.Conflict, self.cmd, "claim", "T002")
        self.cmd("claim", "T004")
        before = self.board.state()
        self.assertRaises(
            work.Conflict, self.cmd, "edit", "T004", fields=dict(paths=["crates"])
        )
        self.assertRaises(work.Conflict, self.cmd, "release", "T001")
        self.assertEqual(before, self.board.state())
        self.cmd("release", who="alice")
        self.assertTrue(self.board.get("T003")["available"])
        self.cmd("claim", "T003")
        self.assertFalse(self.board.get("T002")["available"])

    def test_heartbeat_stale_transfer_and_owner_only(self):
        self.board.state(dict(create(), owner="alice"))
        self.cmd("block", who="alice", note="Fixture missing")
        with patch.object(work, "now", return_value=work.now() + timedelta(minutes=91)):
            self.assertTrue(self.board.get("T001")["stale"])
            self.cmd("note", who="visitor", note="This is not a check-in")
            self.assertTrue(self.board.get("T001")["stale"])
            self.assertRaises(work.Conflict, self.cmd, "claim")
            self.assertRaises(work.Conflict, self.cmd, "heartbeat")
            self.cmd("heartbeat", who="alice")
            self.assertFalse(self.board.get("T001")["stale"])
        self.assertRaises(ValueError, self.cmd, "assign", owner="bob")
        self.cmd("assign", owner="bob", note="Bob has the fixture")
        self.assertEqual(self.board.get("T001")["status"], "blocked")
        self.assertRaises(work.Conflict, self.cmd, "resume", who="alice")
        self.assertRaises(
            work.Conflict, self.cmd, "edit", who="alice", fields={"title": "Oops"}
        )
        self.cmd("resume", who="bob")
        self.assertEqual(self.board.get("T001")["owner"], "bob")
        self.assertIn("Bob has the fixture", self.board.brief("T001"))

    def test_cycles_review_and_reopen(self):
        self.board.state(create())
        self.board.state(create(requires=["T001"]))
        self.board.state(create(requires=["T002"]))
        self.assertRaises(ValueError, self.cmd, "edit", fields=dict(requires=["T003"]))
        self.assertRaises(ValueError, self.board.state, create(requires=["T007"]))
        self.assertRaises(work.Conflict, self.cmd, "assign", "T002", owner="x")
        self.cmd("claim")
        self.assertRaises(ValueError, self.cmd, "submit", note="No tests")
        self.assertRaises(
            work.Conflict, self.cmd, "submit", who="two", note="Tested", evidence=["ok"]
        )
        self.cmd("submit", note="Ready", evidence=["test 1", "report"])
        self.assertFalse(self.board.get("T002")["available"])
        self.assertRaises(work.Conflict, self.cmd, "approve")
        self.cmd("reopen", who="two", note="Add a loss check")
        self.assertEqual(self.board.get("T001")["status"], "claimed")
        self.cmd("submit", note="Rechecked", evidence=["test 2 passed"])
        self.cmd("approve", who="two")
        self.assertTrue(self.board.get("T002")["available"])
        self.cmd("claim", "T002")
        self.assertRaises(work.Conflict, self.cmd, "reopen", note="Need a fix")
        self.cmd("release", "T002")
        self.cmd("reopen", note="Need a fix")
        self.assertFalse(self.board.get("T002")["available"])
        self.assertEqual(self.board.get("T001")["owner"], "")

    def test_task_requirements_are_links_only(self):
        doc = self.tree.save(dict(revision="empty", roots=[item("A", [item("B")])]))
        self.board.state(create(requirements=["B"]))
        self.assertEqual(self.tree.read(), doc)
        self.assertRaises(
            work.Conflict, self.board.state, create(requirements=["unwritten"])
        )
        self.assertIn("Δv & orbit", self.board.brief("T001"))
        self.assertNotIn("<node>", self.board.brief("T001"))
        self.tree.save(dict(doc, roots=[]))
        self.assertIn("no longer on the tree", self.board.brief("T001"))
        self.cmd("edit", fields={"description": "Allowed after deletion"})
        self.assertEqual(self.tree.read()["roots"], [])

    def test_validation_is_atomic(self):
        self.board.state(create())
        before = self.board.state()
        for case in [
            dict(title=" "),
            dict(title="a" * 161),
            dict(links=["G21"] * 2),
            dict(priority=True),
            dict(description="\ud83d"),
            dict(status="approved"),
            dict(paths=["a/b/.."]),
            dict(paths=["a\\b"]),
            dict(paths=["./a"]),
            dict(paths=[".local/world"]),
            dict(paths=["*.rs"]),
            dict(paths=["/a"]),
            dict(paths=["c", "C/"]),
            dict(paths=["a" * 257]),
            dict(paths=["a"] * 33),
        ]:
            self.assertRaises(ValueError, self.board.state, create(**case))
        for invalid in ("", "a/.", "z ", "-a", "λ", "a" * 65, None, ["agent"]):
            self.assertRaises(
                ValueError, self.board.state, dict(create(), actor=invalid)
            )
        self.assertRaises(ValueError, self.cmd, "claim", version=True)
        self.assertRaises(ValueError, self.cmd, "claim", owner="alice")
        self.assertRaises(ValueError, self.board.state, dict(create(), owner=[]))
        self.assertRaises(
            ValueError, self.board.state, dict(action="claim", id="T001", actor="x")
        )
        self.assertEqual(before, self.board.state())

    def test_http_version_race_and_locality(self):
        with Desk(0, self.tree, Page()) as s:
            s.board = self.board
            thread = Thread(
                target=s.serve_forever, kwargs=dict(poll_interval=0.02), daemon=True
            )
            thread.start()

            def call(doc=None, path="/api/tasks", origin=None):
                c = HTTPConnection("127.0.0.1", s.server_port, timeout=3)
                try:
                    headers = {"Content-Type": "application/json"}
                    if origin:
                        headers["Origin"] = origin
                    c.request(
                        "GET" if doc is None else "PUT",
                        path,
                        encode(doc) if doc is not None else None,
                        headers,
                    )
                    res = c.getresponse()
                    return res.status, decode(res.read())
                finally:
                    c.close()

            try:
                self.assertEqual(call(create())[0], 403)
                self.assertEqual(call(create(), origin="https://other.invalid")[0], 403)
                self.assertEqual(call(create(), origin=s.origin)[0], 200)
                self.assertEqual(call(origin="http://bad.invalid")[0], 403)
                self.assertEqual(
                    call(dict(action="edit", id="T001", actor="one"), origin=s.origin)[
                        0
                    ],
                    400,
                )
                data = call()[1]
                self.assertEqual(len(data["tasks"]), 1)
                self.cmd("claim")
                reply = call(
                    dict(action="claim", actor="two", id="T001", version=1),
                    origin=s.origin,
                )
                self.assertEqual(reply[0], 409)
                self.assertIn("changed", reply[1]["error"])
                self.assertIn(
                    "Owner one", call(path="/api/tasks/T001/brief")[1]["brief"]
                )
                self.cmd("submit", note="Ready", evidence=["ok"])
                code, review = call(
                    dict(action="next-review", actor="http"), origin=s.origin
                )
                self.assertEqual((code, review["selected"]), (200, "T001"))
                self.assertEqual(
                    call(
                        dict(action="approve", actor="two", id="T001", version=4),
                        origin=s.origin,
                    )[0],
                    409,
                )
                self.assertEqual(
                    call(
                        dict(action="approve", actor="http", id="T001", version=4),
                        origin=s.origin,
                    )[0],
                    200,
                )
                self.assertEqual(call()[1], self.board.state())
            finally:
                s.shutdown()
                thread.join(timeout=1)


if __name__ == "__main__":
    unittest.main()
