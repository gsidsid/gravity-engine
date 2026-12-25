"""Temporary fixtures. The optional --browser check uses a disposable loopback desk."""

import io
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import coverage_sources as scan
import coverage_report as report
import dashboard
from tools.validation import suite


def plan_example(root):
    """Seed only synthetic inputs and receipts in the caller's private fixture."""

    def put(name, value):
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(value if isinstance(value, str) else json.dumps(value))

    recipes = {r.name: r for r in suite.recipes()}
    (root / "apps").mkdir(exist_ok=True)
    keys = {key for r in recipes.values() for key in r.modules} | {"unassigned"}
    for key in keys:
        put(f"crates/{key}/Cargo.toml", f'[package]\nname="gravity-{key}"\nversion="1"')
        put(f"crates/{key}/src/lib.rs", "pub fn sample() {}")
    put(
        "Cargo.lock",
        "".join(
            f'[[package]]\nname="gravity-{k}"\nversion="1"\n' for k in sorted(keys)
        ),
    )
    put(
        "work/packages.json",
        [dict(id="G04", gate=1, title="Example", evidence="Example", depends=[])],
    )
    modules = scan.inventory()
    for name, overrides in (
        ("native-runtime", {}),
        ("client-web", dict(passed=3, failed=1, exit_code=1, result="failed")),
        ("native-timers", dict(passed=0)),
        ("native-spatial", dict(command_sha256="1" * 64)),
        ("native-authority", dict(gates=["G01"])),
        ("native-flight", dict(changed=True)),
    ):
        r = recipes[name]
        put(
            f"evidence/progress/checks/{name}.json",
            dict(
                format=1,
                name=name,
                result="passed",
                finished="2026-01-01T03:02:01Z",
                passed=2,
                failed=0,
                ignored=0,
                exit_code=0,
                command_sha256=r.digest,
                modules={m: modules[m]["revision"] for m in r.modules},
                gates=r.gates,
                note="private string",
            )
            | overrides,
        )
    return root / "crates/runtime/src/lib.rs"


def load_summary(seconds=1800):
    count = seconds * 60
    through = count + 1800
    tick = through + 120
    return dict(
        workload=dict(seconds=seconds, actors=32, warm=30),
        provenance=dict(source="a" * 64),
        aggregate=dict(
            after=1800,
            through=through,
            simulation_us=dict(n=count, p99=11999),
            lag_us=dict(n=count, p99=99999, max=711000),
        ),
        database=dict(
            tick=tick,
            commands=32,
            events=61,
            deliveries=61,
            queued=0,
            fsync="on",
            commit="on",
        ),
        verified=dict(history=dict(tick=tick, replayed=tick, actions=32, events=61)),
    )


class Fixtures(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        for mod in (scan, report):
            ctx = patch.multiple(
                mod, ROOT=self.root, OUT=self.root / "evidence/progress"
            )
            ctx.start()
            self.addCleanup(ctx.stop)
        for folder in ["apps", "crates", "evidence/progress/checks"]:
            (self.root / folder).mkdir(parents=True, exist_ok=True)

    def put(self, key, value):
        p = self.root / key
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(value if isinstance(value, str) else json.dumps(value))

    def receipt(self, argv, output=None, exit_code=0):
        """Run against the disposable inventory. Optionally replay captured stdout."""
        name = "receipt"
        args = SimpleNamespace(name=name, module=["a"], gates=["G02"], command=argv)
        stream = io.TextIOWrapper(io.BytesIO(), encoding="utf-8")
        self.addCleanup(stream.close)
        with patch.object(scan.sys, "stdout", stream):
            if output is None:
                status = scan.check(args)
            else:
                fixture = SimpleNamespace(
                    stdout=io.BytesIO(output.encode()), wait=lambda: exit_code
                )
                with patch.object(scan.subprocess, "Popen", return_value=fixture):
                    status = scan.check(args)
        record = json.loads(stream.buffer.getvalue().splitlines()[-1])
        path = self.root / record["receipt"]
        result = json.loads(path.read_text())
        self.assertEqual(result["result"], record["result"])
        self.assertEqual(status == 0, result["result"] == "passed")
        self.assertNotIn("private string", path.read_text())
        return tuple(result[k] for k in ("result", "passed", "failed", "ignored"))

    def test_node_summary_receipts(self):
        self.rust_chain()
        for marker in ("#", "ℹ"):
            report = "\n".join(
                f"\x1b[36m{marker} {line}\x1b[0m"
                for line in (
                    "tests 18",
                    "suites 1",
                    "pass 18",
                    "fail 0",
                    "cancelled 0",
                    "skipped 0",
                    "todo 0",
                    "duration_ms 301",
                )
            )
            self.assertEqual(
                self.receipt(
                    ["npm", "test", "--prefix", "apps/web"],
                    "private string\n" + report + "\n",
                ),
                ("passed", 18, 0, 0),
            )
        failed = "# tests 8\n# pass 3\n# fail 1\n# cancelled 1\n# skipped 2\n# todo 1\n"
        self.assertEqual(self.receipt(["node", "--test"], failed), ("failed", 3, 2, 3))
        self.assertEqual(
            self.receipt(["node", "--test"], failed + failed), ("failed", 6, 4, 6)
        )

    def test_python_summary_receipts(self):
        self.rust_chain()
        runner = [sys.executable, "-m", "unittest"]
        success = "Ran 1 test in 0.004s\r\n\r\nOK\n"
        mixed = "Ran 7 tests in 0.032s\n\nFAILED (failures=1, errors=1, skipped=2, expected failures=1, unexpected successes=1)"
        self.assertEqual(self.receipt(runner, success + mixed, 1), ("failed", 2, 3, 3))
        skipped = "Ran 4 tests in 0.012s\n\nOK (skipped=2, expected failures=1)"
        self.assertEqual(self.receipt(runner, skipped), ("passed", 1, 0, 3))
        # A successful process cannot hide a failing suite from a wrapper script.
        self.assertEqual(self.receipt(["verify"], mixed), ("failed", 1, 3, 3))

    def test_zero_skipped_incomplete_and_non_test_commands(self):
        self.rust_chain()
        for output, rc, ignored in (
            ("TAP version 13\n1..0\n", 0, 0),
            ("# tests 0\n# pass 0\n# fail 0", 0, 0),
            ("ℹ tests 1\nℹ pass 0\nℹ fail 0\nℹ skipped 1", 0, 1),
            ("Ran 0 tests in 0.000s\n\nOK", 0, 0),
            ("Ran 0 tests in 0.000s\n\nNO TESTS RAN", 5, 0),
            ("Ran 2 tests in 0.003s\n\nOK (skipped=2)", 0, 2),
        ):
            self.assertEqual(
                self.receipt(["verify"], output, rc), ("empty", 0, 0, ignored)
            )
        for output in ("Ran 18 tests in 1.023s", "# tests 4\n# pass 2\n# fail 0\n"):
            self.assertEqual(self.receipt(["verify"], output)[0], "failed")
        self.assertEqual(
            self.receipt(["node", "build.mjs"], "private string"), ("passed", 0, 0, 0)
        )
        self.assertEqual(self.receipt(["false"], "", 1), ("failed", 0, 0, 0))

    def test_rust_group_summaries_and_empty_filters(self):
        self.rust_chain()
        cargo = ["/opt/bin/cargo", "test", "-p", "gravity-a"]
        ok = "test result: ok. 3 passed; 0 failed; 2 ignored; 0 measured; 1 filtered out; finished in 0.00s\n"
        empty = "test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 4 filtered out; finished in 0.00s\n"
        self.assertEqual(self.receipt(cargo, ok + empty + ok), ("passed", 6, 0, 4))
        self.assertEqual(self.receipt(cargo, empty), ("empty", 0, 0, 0))
        self.assertEqual(self.receipt(cargo, "No summary"), ("empty", 0, 0, 0))
        self.assertEqual(
            self.receipt(["cargo", "check"], "Finished"), ("passed", 0, 0, 0)
        )
        self.assertEqual(self.receipt(cargo, ok, 1), ("failed", 3, 0, 2))

    @unittest.skipUnless(shutil.which("node"), "Node unavailable")
    def test_live_node_tap_and_spec_in_disposable_workspace(self):
        self.rust_chain()
        self.put(
            "suite.mjs",
            """
import test from 'node:test'
test('normal',()=>{})
test.skip('ignored',()=>{})
test.todo('later',()=>{})
""",
        )
        for reporter in ("tap", "spec"):
            cmd = ["node", "--test", "--test-reporter=" + reporter, "suite.mjs"]
            self.assertEqual(self.receipt(cmd), ("passed", 1, 0, 2))

    @unittest.skipUnless(
        shutil.which("npm") and shutil.which("node"), "npm unavailable"
    )
    def test_web_npm_command_in_disposable_workspace(self):
        self.rust_chain()
        self.put(
            "apps/web/package.json",
            {
                "private": True,
                "scripts": {
                    "test": "node --test --test-concurrency=1 tests/*.test.mjs"
                },
            },
        )
        self.put(
            "apps/web/tests/example.test.mjs",
            """
import test from 'node:test'
for (let i = 0; i < 18; i++) test('example ' + i, () => {})
""",
        )
        with patch.dict(
            os.environ,
            npm_config_cache=str(self.root / ".npm"),
            npm_config_offline="true",
            npm_config_update_notifier="false",
        ):
            self.assertEqual(
                self.receipt(["npm", "test", "--prefix", "apps/web"]),
                ("passed", 18, 0, 0),
            )

    def test_live_unittest_in_disposable_workspace(self):
        self.rust_chain()
        self.put(
            "suite.py",
            """
import unittest
class Demo(unittest.TestCase):
    def test_normal(self): pass
    @unittest.skip("example")
    def test_later(self): pass
""",
        )
        self.assertEqual(
            self.receipt([sys.executable, "-B", "-m", "unittest", "suite"]),
            ("passed", 1, 0, 1),
        )
        self.put("suite.py", "import unittest")
        self.assertEqual(
            self.receipt([sys.executable, "-B", "-m", "unittest", "suite"]),
            ("empty", 0, 0, 0),
        )

    def rust_chain(self):
        self.put(
            "Cargo.lock",
            "".join(
                f'[[package]]\nname="gravity-{name}"\nversion="1"\n'
                for name in ("a", "b", "c", "d")
            ),
        )
        for key, dep in (("a", None), ("b", "a"), ("c", "b"), ("d", None)):
            edge = f'[dependencies]\ngravity-{dep}={{path="../{dep}"}}\n' if dep else ""
            self.put(
                f"crates/{key}/Cargo.toml",
                f'[package]\nname="gravity-{key}"\nversion="1"\n' + edge,
            )
            self.put(f"crates/{key}/src/lib.rs", "pub fn ready() {}")

    def changed(self, before):
        after = scan.inventory()
        return {k for k in before if before[k]["revision"] != after[k]["revision"]}

    def test_standalone_cargo_tests_are_local_to_their_owner(self):
        self.rust_chain()
        baseline = scan.inventory()
        for file in ("tests/contract.rs", "tests/prompt/main.rs"):
            key = "crates/a/" + file
            self.put(key, "#[test] fn runs() {}")
            self.assertEqual(self.changed(baseline), {"a"})
            inserted = scan.inventory()
            self.put(key, "#[test] fn checks_new_case() {}")
            self.assertEqual(self.changed(inserted), {"a"})
            (self.root / key).unlink()
            self.assertEqual(self.changed(inserted), {"a"})
            self.assertEqual(self.changed(baseline), set())
        self.put("crates/a/src/lib.rs", "pub fn changed() {}")
        self.assertEqual(self.changed(baseline), {"a", "b", "c"})

    def test_shared_sources_and_unknown_builds_stay_in_dependency_scope(self):
        self.rust_chain()
        key = "crates/a/tests/contract.rs"
        self.put(key, "pub fn check() {}")
        for source in (
            'include!("../tests/contract.rs");',
            '#[path = "../tests/contract.rs"] mod shared;',
            '#[cfg_attr(unix, path = "../tests/contract.rs")] mod shared;',
            'const RAW:&[u8] = include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"),"/tests/contract.rs"));',
            'const S: &str = include_str!(env!("TEST_ARTIFACT"));',
            'pub fn read() { let _ = std::fs::read("tests/contract.rs"); }',
        ):
            with self.subTest(source=source):
                self.put("crates/a/src/lib.rs", source)
                baseline = scan.inventory()
                self.assertIsNone(baseline["a"]["issue"])
                self.put(key, "pub fn check() {} // " + source[:5])
                self.assertEqual(self.changed(baseline), {"a", "b", "c"})
                self.put(key, "pub fn check() {}")
        self.put("crates/a/src/lib.rs", "pub fn ready() {}")
        for build in ("build.rs", "setup/prepare.rs"):
            if build != "build.rs":
                self.put(
                    "crates/a/Cargo.toml",
                    f'[package]\nname="gravity-a"\nbuild="{build}"',
                )
            self.put(f"crates/a/{build}", "fn main() { generated::emit(); }")
            baseline = scan.inventory()
            self.put(key, "// " + build)
            self.assertEqual(self.changed(baseline), {"a", "b", "c"})
            (self.root / "crates/a" / build).unlink()
        for target in (
            '[lib]\npath="tests/contract.rs"',
            '[[bin]]\nname="app"\npath="tests/contract.rs"',
            "autotests=false",
        ):
            self.put("crates/a/Cargo.toml", '[package]\nname="gravity-a"\n' + target)
            baseline = scan.inventory()
            self.put(key, "// " + target[:5])
            self.assertEqual(self.changed(baseline), {"a", "b", "c"})

    def test_imported_files_follow_their_importer(self):
        self.rust_chain()
        self.put("crates/a/tests/contract.rs", "pub fn data() {}")
        self.put(
            "crates/b/src/lib.rs",
            """
            #[path = "../../a/tests/contract.rs"] mod reused;
            include!(r#"../../../examples/custom/algorithm.rs"#);
            const BYTES: &[u8] = include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/../../examples/custom/asset.dat"));
        """,
        )
        self.put(
            "examples/custom/algorithm.rs",
            'pub const MARK:&str = include_str!("magic.txt");',
        )
        self.put("examples/custom/magic.txt", "initial")
        self.put("examples/custom/asset.dat", "binary contents")
        baseline = scan.inventory()
        self.assertIsNone(baseline["b"]["issue"])
        for path in ("examples/custom/magic.txt", "examples/custom/asset.dat"):
            self.put(path, "changed")
            self.assertEqual(self.changed(baseline), {"b", "c"})
            baseline = scan.inventory()
        self.put("crates/a/tests/contract.rs", "pub fn changed() {}")
        self.assertEqual(self.changed(baseline), {"a", "b", "c"})
        (self.root / "examples/custom/asset.dat").unlink()
        incomplete = scan.inventory()
        self.assertTrue(incomplete["b"]["issue"])
        self.assertTrue(incomplete["c"]["issue"])

    def test_dependency_closure_lock_and_workspace_configuration(self):
        self.rust_chain()
        self.put(
            "Cargo.toml",
            '[workspace.dependencies]\nrenamed={package="gravity-a", path="crates/a"}',
        )
        self.put(
            "crates/b/Cargo.toml",
            "[package]\nname=\"gravity-b\"\n[target.'cfg(unix)'.dependencies]\nrenamed.workspace=true",
        )

        def lock(deep, other):
            self.put(
                "Cargo.lock",
                f"""
[[package]]
name="gravity-a"
dependencies=["intermediate 1"]
[[package]]
name="intermediate"
dependencies=["deep"]
[[package]]
name="deep"
version="{deep}"
[[package]]
name="unrelated"
version="{other}"
""",
            )

        lock(1, 1)
        first = scan.inventory()
        self.assertEqual(first["c"]["closure"], ["a", "b", "c"])
        lock(1, 2)
        self.assertEqual(self.changed(first), set())
        lock(2, 2)
        self.assertEqual(self.changed(first), {"a", "b", "c"})
        for path in (
            ".cargo/config.toml",
            ".cargo/config",
            "rust-toolchain.toml",
            "Cargo.toml",
        ):
            before = scan.inventory()
            self.put(path, "[build]\njobs=1")
            self.assertEqual(self.changed(before), set(before))

    def test_external_tools_fixtures_and_berthing_coverage(self):
        for key in (
            "berthing",
            "timers",
            "universe",
            "workshop",
            "experiment",
            "processes",
        ):
            self.put(f"crates/{key}/Cargo.toml", f'[package]\nname="gravity-{key}"')
            self.put(f"crates/{key}/src/lib.rs", "pub fn entry() {}")
        self.put("Cargo.lock", '[[package]]\nname="gravity-berthing"')
        for path, owners in (
            ("examples/deadweight/port-run.json", {"berthing"}),
            ("profiles/berthing.toml", {"berthing"}),
            ("architecture/edits.json", {"timers"}),
            ("examples/workshop/shipyard.json", {"workshop", "experiment"}),
            ("examples/commerce/main.rs", {"processes"}),
            ("tools/load.py", {"universe"}),
            ("tools/workshop.py", {"workshop"}),
            ("tools/catalog.py", {"processes", "berthing"}),
        ):
            baseline = scan.inventory()
            self.put(path, "initial")
            self.assertEqual(self.changed(baseline), owners)
            self.assertFalse(any(scan.inventory()[k]["implemented"] for k in owners))
        mapping = json.loads((report.HERE / "coverage_map.json").read_text())
        self.assertTrue(
            {"G20", "G21", "G25"}.issubset(
                g["id"] for g in mapping if "berthing" in g["modules"]
            )
        )

    def test_older_receipt_is_not_rewritten_or_reinterpreted(self):
        self.rust_chain()
        with patch.object(scan, "FINGERPRINT", "prior-policy"):
            previous = scan.inventory()
        key = "evidence/progress/checks/prior.json"
        self.put(
            key,
            dict(
                format=1,
                name="prior",
                result="passed",
                modules={"b": previous["b"]["revision"]},
            ),
        )
        raw = (self.root / key).read_bytes()
        current = scan.inventory()
        self.assertIs(report.receipts(current)[0]["current"], False)
        self.assertEqual((self.root / key).read_bytes(), raw)
        self.put("crates/a/Cargo.toml", "[package")
        self.assertTrue(scan.inventory()["c"]["issue"])

    def test_plan_matches_runner_without_repeated_scans_or_execution(self):
        with patch.object(suite, "ROOT", self.root):
            source = plan_example(self.root)
            with patch.object(
                report, "inventory", wraps=scan.inventory
            ) as inventory, patch.object(
                report, "receipts", wraps=report.receipts
            ) as receipts, patch.object(
                suite.subprocess, "run", side_effect=AssertionError
            ):
                snapshot = report.report()
                inventory.assert_called_once()
                receipts.assert_called_once()
            plan = snapshot["verification"]
            cli = suite.plan(suite.recipes())
            statuses = {r["name"]: r["status"] for r in plan["checks"]}
            self.assertEqual(statuses, {r["name"]: r["status"] for r in cli["checks"]})
            self.assertEqual(plan["unmapped"], ["unassigned"])
            self.assertEqual(
                set(statuses.values()),
                {
                    "current",
                    "failed",
                    "scope",
                    "command",
                    "changed",
                    "empty",
                    "pending",
                },
            )
            self.assertEqual(statuses["native-runtime"], "current")
            self.assertEqual(statuses["native-timers"], "empty")
            self.assertEqual(statuses["client-web"], "failed")
            self.assertNotIn("private string", json.dumps(snapshot))
            # A focused command can pass without matching the plan.
            self.assertEqual(snapshot["modules"]["spatial"]["state"], "passed")
            self.assertEqual(statuses["native-spatial"], "command")
            source.write_text("pub fn edited_later() {}")
            later = report.report()["verification"]
            self.assertEqual(
                next(r for r in later["checks"] if r["name"] == "native-runtime")[
                    "status"
                ],
                "changed",
            )
            with patch.object(report, "OUT", self.root / "no-evidence"):
                clean = report.report()
                self.assertEqual(clean["checks"], [])
                self.assertEqual(
                    {r["status"] for r in clean["verification"]["checks"]}, {"pending"}
                )
                self.assertFalse(report.OUT.exists())

    def test_dependency_invalidation_and_isolation(self):
        self.put("Cargo.lock", '[[package]]\nname="gravity-a"\nversion="1"\n')
        for k in ("a", "b", "c"):
            edge = '[dependencies]\ngravity-a={path="../a"}\n' if k == "b" else ""
            self.put(
                f"crates/{k}/Cargo.toml",
                f'[package]\nname="gravity-{k}"\nversion="1"\n' + edge,
            )
            self.put(f"crates/{k}/src/lib.rs", "// baseline")
        first = scan.inventory()
        self.put(".local/requirements/tree.json", "unrelated")
        self.put("apps/.hidden/package.json", {"name": "hidden"})
        self.assertEqual(scan.inventory(), first)
        self.put("crates/a/src/lib.rs", "// changed")
        changed = scan.inventory()
        self.assertNotEqual(first["a"]["revision"], changed["a"]["revision"])
        self.assertNotEqual(first["b"]["revision"], changed["b"]["revision"])
        self.assertEqual(first["c"]["revision"], changed["c"]["revision"])

    def test_stale_failure_and_missing_evidence(self):
        self.assertEqual(report.status([], [], True), "source")
        self.assertEqual(report.status([], [], False), "open")
        self.assertEqual(report.status([], ["x"], True), "recorded")
        a = dict(name="example", current=True, result="failed")
        b = dict(a, result="passed")
        self.assertEqual(report.status([a, b], [], True), "failed")
        self.assertEqual(report.status([b, a], [], True), "passed")
        self.assertEqual(report.status([dict(b, current=False)], [], True), "stale")
        self.assertEqual(
            report.status([b, dict(a, name="integration")], [], True), "failed"
        )

    def test_partial_metrics_never_claim_replay(self):
        self.put(
            ".local/live-1/server.ndjson",
            '{"actors":32,"secret":"hidden"}\n{"simulation_us":{"p99":7200},"tick":3600}\n{"partial":',
        )
        item = report.benchmark("live-1", "one", 1800)
        self.assertEqual(item["status"], "live")
        self.assertEqual(item["elapsed"], 30)
        self.assertNotIn("hidden", json.dumps(item))
        self.put(
            ".local/live-1/server.ndjson",
            {
                "aggregate": {
                    "simulation_us": {"p99": 7200, "n": 108000},
                    "after": 1800,
                    "through": 109800,
                }
            },
        )
        self.assertEqual(report.benchmark("live-1", "one", 1800)["status"], "replaying")
        self.put(
            ".local/live-1/summary.json",
            {"verified": {"history": {"tick": 109920, "replayed": 109919}}},
        )
        self.assertEqual(report.benchmark("live-1", "one", 1800)["status"], "failed")

    def test_hostile_string_escaped_for_static_html(self):
        html = dashboard.html({"name": "</script><b>outside</b>"})
        self.assertNotIn("<b>outside</b>", html)
        self.assertIn(r"\u003c/script\u003e", html)

    def test_replay_p99_and_continuity_are_independent(self):
        run = load_summary()

        def trial():
            self.put("evidence/world/live-1.json", run)
            return report.benchmark(*report.TRIALS[0])

        before = trial()
        self.assertEqual(before["status"], "verified")
        self.assertIs(before["p99_target_met"], True)
        self.assertIsNone(before["pacing"]["uninterrupted"])
        run["workload"]["recover_stalls"] = True
        run["pacing"] = dict(
            holds=1, held_s=0.71023, uninterrupted=False, p99_target_met=True
        )
        after = trial()
        self.assertEqual(after["status"], "verified")
        self.assertIs(after["p99_target_met"], True)
        self.assertEqual(
            after["pacing"],
            dict(recover_stalls=True, holds=1, held_s=0.71023, uninterrupted=False),
        )
        run["pacing"].update(holds=0, held_s=0, uninterrupted=True)
        for metric, limit in (("simulation_us", 12000), ("lag_us", 100000)):
            run["aggregate"][metric]["p99"] = limit
            self.assertIsNone(trial()["p99_target_met"])  # Report contradicts sample.
            run["pacing"]["p99_target_met"] = False
            over = trial()
            self.assertEqual(over["status"], "verified")
            self.assertIs(over["p99_target_met"], False)
            self.assertIs(over["pacing"]["uninterrupted"], True)
            run["aggregate"][metric]["p99"] -= 1
            run["pacing"]["p99_target_met"] = True
        run["database"]["queued"] = 1
        self.assertEqual(trial()["status"], "failed")
        self.assertIs(trial()["p99_target_met"], True)

    def test_short_or_incomplete_reports_do_not_imply_full_coverage(self):
        run = load_summary(22)
        run["pacing"] = dict(
            holds=1, held_s=0.71, uninterrupted=False, p99_target_met=True
        )
        self.put("evidence/world/stall-recovery.json", run)
        self.put("evidence/world/overnight.json", run)
        full = load_summary()
        full["aggregate"]["lag_us"]["n"] -= 1
        self.put("evidence/world/live-2.json", full)
        progress = report.load_progress()
        self.assertEqual(len(progress["trials"]), 5)
        self.assertEqual(progress["probe"]["status"], "verified")
        self.assertEqual(progress["probe"]["pacing"]["held_s"], 0.71)
        self.assertEqual(progress["trials"][-1]["status"], "failed")
        self.assertEqual(progress["trials"][-1]["planned_seconds"], 30600)
        trial = progress["trials"][1]
        self.assertEqual(trial["status"], "verified")
        self.assertIsNone(trial["p99_target_met"])
        full["aggregate"]["lag_us"]["n"] += 1
        full["aggregate"]["lag_us"]["p99"] = False
        self.put("evidence/world/live-2.json", full)
        self.assertIsNone(report.benchmark(*report.TRIALS[1])["p99_target_met"])

    def test_pause_history_survives_a_different_build_and_retry(self):
        first = dict(
            status="paused",
            started="2026-01-02T04:00:00Z",
            source="a" * 64,
            observation="private draft",
            last_full_sample=dict(tick=1800),
        )
        other = dict(first, started="2026-01-02T05:00:00Z", last_full_sample=None)
        current = dict(
            first,
            started="2026-01-02T06:00:00Z",
            source="b" * 64,
            samples=[dict(tick=1800), dict(tick=3600)],
            stop_reason="safe frontier lag exceeded at tick 3602 (516000 us), writer paused",
            pacing=dict(holds=1, held_s=0.55),
        )
        self.put("evidence/world/paused-3.json", first)
        self.put("evidence/world/paused-3b.json", other)
        self.put("evidence/world/paused-3c.json", current)
        self.put(
            "evidence/world/paused-3-c.json", current
        )  # Alternate name, same start.
        self.put("evidence/world/paused-churn-b.json", dict(other, stop_tick=84))
        progress = report.load_progress()
        self.assertEqual(progress["trials"][2]["status"], "stopped")
        self.assertEqual(progress["trials"][3]["status"], "stopped")
        self.assertEqual(len(progress["attempts"]), 4)
        self.assertEqual(progress["attempts"][0]["stop_tick"], 3602)
        self.assertEqual(progress["attempts"][0]["sample_tick"], 3600)
        self.assertEqual(progress["attempts"][0]["pacing"]["held_s"], 0.55)
        self.assertEqual(progress["attempts"][-1]["sample_tick"], 1800)
        self.assertIsNone(progress["attempts"][-1]["stop_tick"])
        self.put("evidence/world/live-3.json", load_summary())
        self.put(
            ".local/live-3.log",
            dict(ticks=108480, warm=6, recover_stalls=True, source="c" * 64),
        )
        self.put(
            ".local/live-3/server.ndjson",
            '{"actors":32}\n{"hold":{"wall_us":509123,"world":"private draft"}}\n'
            '{"tick":2160,"simulation_us":{"n":1800,"p99":4500}}\n{"hold":',
        )
        live = report.load_progress()
        self.assertEqual(live["attempts"], progress["attempts"])
        trial = live["trials"][2]
        self.assertEqual(
            (trial["status"], trial["elapsed"], trial["seconds"]), ("live", 30, 1800)
        )
        self.assertEqual(trial["source"], "c" * 64)
        self.assertEqual(
            trial["pacing"],
            dict(recover_stalls=True, holds=1, held_s=0.509123, uninterrupted=False),
        )
        self.assertIsNone(trial["p99_target_met"])
        self.assertNotIn("private draft", json.dumps(live))
        os.utime(self.root / ".local/live-3/server.ndjson", (1, 1))
        self.assertEqual(report.load_progress()["trials"][2]["status"], "stale")
        self.put(".local/live-3.log", "RuntimeError: private draft")
        self.assertEqual(report.load_progress()["trials"][2]["status"], "failed")

    def test_unsafe_and_malformed_load_records_are_isolated(self):
        self.put(
            ".local/requirements/tree.json",
            dict(status="paused", started="2026-01-02T04:00:00Z"),
        )
        self.put("evidence/world/paused-3.json", "{" * 10000)
        self.put("evidence/world/paused-3b.json", " " * (512 * 1024) + "{}")
        self.put(
            "evidence/world/paused-3c.json",
            dict(status="paused", started="private draft"),
        )
        (self.root / "evidence/world/paused-3d.json").symlink_to(
            self.root / ".local/requirements/tree.json"
        )
        self.put("evidence/world/stall-recovery.json", dict(workload=[]))
        self.put(".local/live-3/provenance.json", dict(source="/private draft"))
        self.put(
            ".local/live-3/server.ndjson",
            '{"actors":32}\n{"hold":{"wall_us":"private draft"}}',
        )
        self.put("evidence/world/live-1.json", load_summary())
        with self.assertRaises(ValueError):
            report.benchmark("requirements", "other", 1800)
        progress = report.load_progress()
        self.assertEqual(progress["attempts"], [])
        self.assertIsNone(progress["probe"])
        self.assertEqual(progress["trials"][0]["status"], "verified")
        self.assertIsNone(progress["trials"][2]["pacing"]["held_s"])
        self.assertNotIn("private draft", json.dumps(progress))
        self.assertNotIn(".local/", json.dumps(progress))


def workspace():
    """Probe the actual dependency graph with two virtual edits. No Cargo or disk writes."""
    from functools import lru_cache

    sys.path.insert(0, str(scan.ROOT))
    from tools import catalog, checks
    from tools.coverage import coverage_sources as current

    read = lru_cache(maxsize=None)(current.read)
    files = current.files

    @lru_cache(maxsize=None)
    def listing(here, *, cargo=False):
        return tuple(files(here, cargo=cargo))

    spatial = current.ROOT / "crates/spatial"
    test = spatial / "tests/_desk_synthetic.rs"
    assert not test.exists()

    def added(here, *, cargo=False):
        yield from listing(here, cargo=cargo)
        if here == spatial:
            yield test

    def read_test(path, limit=4194304):
        return b"#[test] fn alternate_case() {}" if path == test else read(path, limit)

    def read_library(path, limit=4194304):
        value = read(path, limit)
        return (
            value + b"\n// synthetic edit" if path == spatial / "src/lib.rs" else value
        )

    with patch.object(current, "read", read), patch.object(current, "files", listing):
        assert current.EXTRAS is checks.EXTRAS
        base = catalog.module_info({"packages": []})
        assert not any(row["issue"] for row in base.values())

        def changed():
            return {
                k
                for k, row in current.inventory().items()
                if base[k]["revision"] != row["revision"]
            }

        with patch.object(current, "read", read_test), patch.object(
            current, "files", added
        ):
            assert changed() == {"spatial"}
        with patch.object(current, "read", read_library):
            affected = changed()
            assert affected == set(base["spatial"]["affected"])
        print(
            f"{len(base)} modules scanned. Adding one spatial test changed only spatial. Editing src/lib.rs changed all {len(affected)} affected revisions."
        )


def browser():
    import subprocess
    from threading import Thread

    sys.path.insert(0, str(scan.ROOT))
    from tools.desk import Desk, Tree

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        world = root / "evidence/world"
        world.mkdir(parents=True)
        run = load_summary()
        run["aggregate"]["simulation_us"]["p99"] = 12000
        run["pacing"] = dict(
            holds=1, held_s=0.625, uninterrupted=False, p99_target_met=False
        )
        stop = dict(
            status="paused",
            started="2026-01-01T03:02:01Z",
            source="b" * 64,
            stop_tick=84,
        )
        for key, record in (
            ("live-1", run),
            ("paused-3", stop),
            ("stall-recovery", load_summary(22)),
        ):
            (world / f"{key}.json").write_text(json.dumps(record))
        stream = root / ".local/churn/server.ndjson"
        stream.parent.mkdir(parents=True)
        stream.write_text(
            json.dumps(
                dict(
                    tick=108000,
                    simulation_us=dict(p99=11200, n=1800),
                    lag_us=dict(p99=109234, n=1800),
                )
            )
        )
        out = root / "evidence/progress"
        late = root / "late.json"
        with patch.multiple(scan, ROOT=root, OUT=out), patch.multiple(
            report, ROOT=root, OUT=out
        ), patch.object(suite, "ROOT", root):
            source = plan_example(root)
            value = report.report()
            source.write_text("pub fn changed() {}")
            late.write_text(json.dumps(report.report()))
        file = root / "index.html"
        file.write_text(dashboard.html(value))
        with patch.object(dashboard, "snapshot", return_value=value), Desk(
            0, Tree(root / "drafts"), dashboard
        ) as desk:
            thread = Thread(
                target=desk.serve_forever, kwargs=dict(poll_interval=0.05), daemon=True
            )
            thread.start()
            try:
                subprocess.run(
                    [
                        "node",
                        "--input-type=module",
                        "-",
                        desk.origin,
                        file.as_uri(),
                        str(late),
                    ],
                    cwd=Path(__file__).resolve().parent,
                    check=True,
                    timeout=40,
                    text=True,
                    input=r"""
import {chromium} from '../../apps/web/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const [live, offline, late] = process.argv.slice(2)
const afterEdit = JSON.parse(readFileSync(late, 'utf8'))
const b = await chromium.launch({channel: process.env.GRAVITY_BROWSER || 'chrome'})
try {
  const p = await b.newPage()
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  p.on('request', req => { if (req.method() !== 'GET') errors.push(req.method()) })
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {value:{writeText: text => { window.copied = text }}})
  })
  p.setDefaultTimeout(4000)
  const panel = p.locator('#runs')
  for (const url of [live, offline]) {
    await p.goto(url)
    await p.locator('[data-run="churn"]').click()
    assert.match(await panel.innerText(), /Sample p99 outside target/)
    assert.doesNotMatch(await panel.innerText(), /p99 target missed/)
    assert.match(await panel.innerText(), /Reconnects · Last sample/)
    assert.match(await panel.innerText(), /skipped by request/)
    await p.locator('[data-run="live-1"]').click()
    assert.match(await panel.innerText(), /1 of 5 replayed/)
    assert.match(await panel.innerText(), /p99 target missed/)
    assert.match(await panel.innerText(), /1 hold · 0.625 s/)
    await p.locator('#run-details summary').click()
    assert.match(await panel.innerText(), /at the limit/)
    await p.locator('[data-run="live-3"]').click()
    assert.match(await panel.innerText(), /Stopped at tick 84/)
    await p.locator('#run-probe summary').click()
    assert.match(await panel.innerText(), /Excluded from totals/)
    await p.locator('[data-run="live-1"]').click()
    if (url === live) {
      await Promise.all([p.waitForResponse(r => r.url().endsWith('/api/progress')), p.locator('#refresh').click()])
      await p.waitForFunction(() => !refreshing)
      assert.equal(await panel.locator('details[open]').count(), 2)
    }
    for (const width of [1400, 1024, 710, 390, 320]) {
      await p.setViewportSize({width, height:900})
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth), 'overflow at ' + width)
    }
    await p.goto(url + '#verification')
    await p.locator('#planSummary').waitFor()
    const visible = p.locator('#matrix [data-id]')
    const detail = p.locator('#detail')
    assert.equal(await visible.count(), afterEdit.verification.checks.length)
    assert.ok(await visible.count() >= 44)
    assert.match(await p.locator('#planSummary').innerText(), /unassigned/)
    await p.locator('[data-filter="failed"]').click()
    assert.equal(await visible.count(), 2)
    await p.locator('[data-id="native-timers"]').click()
    assert.match(await detail.innerText(), /No matching tests ran/)
    await p.locator('[data-id="client-web"]').click()
    assert.match(await detail.innerText(), /3 passed · 1 failed/)
    await p.locator('#copyRerun').click()
    assert.equal(await p.evaluate(() => window.copied), 'python3 tools/validation/suite.py --name client-web --run --fresh')
    await p.locator('#detail summary').click()
    assert.match(await detail.innerText(), /npm test --prefix apps\/web/)
    await p.locator('[data-filter="stale"]').click()
    assert.equal(await visible.count(), 3)
    await p.locator('[data-id="native-spatial"]').click()
    assert.match(await detail.innerText(), /does not match the required command/)
    await p.locator('[data-filter="open"]').click()
    await p.selectOption('#checkModule','web')
    assert.equal(await visible.count(), 1)
    assert.match(await detail.innerText(), /client-sdk/)
    await p.selectOption('#checkModule','')
    await p.locator('[data-filter="all"]').click()
    await p.locator('[data-id="database-universe"]').click()
    await p.locator('#detail summary').click()
    assert.match(await detail.innerText(), /apps\/host\/disposable.sh/)
    for (const width of [1460, 1024, 981, 710, 601, 390, 320]) {
      await p.setViewportSize({width, height:900})
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page overflow at ' + width)
      assert.ok(await detail.evaluate(el => el.scrollWidth <= el.clientWidth), 'detail overflow at ' + width)
    }
    await p.locator('[data-tab="modules"]').click()
    await p.locator('[data-id="runtime"]').click()
    await p.locator('[data-plan="runtime"]').click()
    assert.equal(await p.inputValue('#checkModule'), 'runtime')
    assert.equal(await visible.count(), 1)
    assert.match(await detail.innerText(), /latest run matches/)
    if (url === live) {
      await p.locator('#detail summary').click()
      await p.route('**/api/progress', route => route.fulfill({json:afterEdit}), {times:1})
      await p.locator('#refresh').click()
      await p.waitForFunction(() => document.querySelector('#detail').textContent.includes('Source inputs changed'))
      assert.equal(await p.inputValue('#checkModule'), 'runtime')
      assert.equal(await detail.locator('details[open]').count(), 1)
      assert.match(await detail.innerText(), /Prior · passed/)
    }
    await p.locator('[data-tab="packages"]').click()
    await p.locator('[data-plan="G04"]').click()
    assert.equal(await p.inputValue('#query'), 'G04')
    assert.ok(await visible.count() > 1)
  }
  assert.deepEqual(errors, [])
  console.log('Live and offline load panels passed at five widths, including replay with a missed target, prior stop, hold, probe and refresh')
  console.log('Live and offline checks passed at seven widths, including failure, late edit, filtered navigation, copy and no writes')
} finally { await b.close() }
""",
                )
            finally:
                desk.shutdown()
                thread.join(timeout=1)


if __name__ == "__main__":
    if sys.argv[1:] == ["--browser"]:
        browser()
    elif sys.argv[1:] == ["--workspace"]:
        workspace()
    else:
        unittest.main()
