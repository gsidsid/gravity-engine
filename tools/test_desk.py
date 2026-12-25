"""Exercise the desk in a disposable folder. Never touches the user's notes."""

from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from tools.desk import (
    Tree,
    Desk,
    Conflict,
    encode,
    decode,
    filtered,
    markdown,
    validate,
    LIMIT,
)


def item(key, children=None):
    return dict(
        id=key,
        title="Δv & orbit — " + key,
        notes="<node>\nunder 20 kg",
        links=["flight", "G09"],
        status="idea",
        children=children or [],
    )


class Page:
    def snapshot(self):
        return {"ready": True}

    def html(self, data):
        return "<html>local</html>"


class Notes(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.tree = Tree(Path(self.tmp.name) / "notes")

    def test_write_reload_filter_and_undo(self):
        doc = self.tree.read()
        doc["roots"] = [item("orbit", [item("burn", [item("reserve")])])]
        doc["roots"][0]["children"][0]["status"] = "active"
        saved = self.tree.save(doc)
        self.assertEqual(Tree(self.tree.home).read(), saved)
        self.assertEqual(filtered(saved["roots"], link="G01"), [])
        matches = filtered(saved["roots"], status="active", link="G09")
        self.assertEqual(matches[0]["children"][0]["children"], [])
        self.assertIn("        - [ ] Δv & orbit — reserve", markdown(saved))
        changed = self.tree.save({**saved, "roots": []})
        self.assertNotEqual(saved["revision"], changed["revision"])
        (backup,) = self.tree.home.glob("history/*.json")
        self.assertEqual(decode(backup.read_bytes())["roots"], doc["roots"])
        self.assertEqual(backup.stat().st_mode & 0o077, 0)
        self.assertEqual(
            self.tree.save({**changed, "roots": doc["roots"]})["roots"], doc["roots"]
        )
        with self.assertRaises(Conflict):
            self.tree.save(saved)

    def test_concurrent_saves_do_not_overwrite(self):
        prefix = self.tree.read()

        def write(i):
            try:
                return self.tree.save({**prefix, "roots": [item(str(i))]})
            except Conflict:
                return None

        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(filter(bool, pool.map(write, range(16))))
        self.assertEqual(results, [self.tree.read()])

    def test_invalid_writes_preserve_state(self):
        doc = self.tree.read()
        rows = [item("leaf")]
        for i in range(32):
            rows = [item(str(i), rows)]
        for roots in (
            [[item("a")]],
            [item("x", [item("x")])],
            [item("../")],
            [dict(item("a"), status="delete")],
            rows,
            [dict(item("a"), notes="a" * 32769)],
        ):
            with self.assertRaises(ValueError):
                self.tree.save(dict(doc, roots=roots))
            self.assertEqual(doc, self.tree.read())
        self.assertRaises(ValueError, validate, [item("a"), {}])
        self.assertRaises(ValueError, decode, b" " * (LIMIT + 1))
        self.assertRaises(ValueError, decode, b'{"a":1,"a":2}')

    def test_local_origin_and_roundtrip(self):
        with Desk(0, self.tree, Page()) as s:
            worker = Thread(
                target=s.serve_forever, kwargs={"poll_interval": 0.025}, daemon=True
            )
            worker.start()

            def call(path, doc=None, origin=None, **headers):
                c = HTTPConnection("127.0.0.1", s.server_port, timeout=2)
                if origin:
                    headers["Origin"] = origin
                if doc is not None:
                    headers["Content-Type"] = "application/json"
                c.request(
                    "GET" if doc is None else "PUT",
                    path,
                    encode(doc) if doc is not None else None,
                    headers,
                )
                res = c.getresponse()
                raw = res.read()
                c.close()
                return res.status, raw

            try:
                path = "/api/requirements"
                data = dict(self.tree.read(), roots=[item("A", [item("B")])])
                self.assertEqual(call("/", **{"Sec-Fetch-Site": "cross-site"})[0], 200)
                self.assertEqual(call(path, Host="bad.invalid")[0], 403)
                self.assertEqual(call(path, **{"Sec-Fetch-Site": "cross-site"})[0], 403)
                self.assertEqual(call(path, data)[0], 403)
                self.assertEqual(call(path, data, "https://bad.invalid")[0], 403)
                code, raw = call(path, data, s.origin)
                self.assertEqual(code, 200)
                self.assertEqual(decode(raw)["roots"], data["roots"])
                self.assertEqual(call(path, data, s.origin)[0], 409)
                self.assertEqual(call(path + ".json")[1], raw)
                self.assertIn("Δv".encode(), call(path + ".md")[1])
                self.assertEqual(call("/api/progress")[0], 200)
                self.assertEqual(
                    call("/files/evidence/%2e%2e/.local/requirements/tree.json")[0], 404
                )
                self.assertEqual(call("/files/evidence/world/forecast.ndjson")[0], 200)
            finally:
                s.shutdown()
                worker.join(2)


if __name__ == "__main__":
    unittest.main()
