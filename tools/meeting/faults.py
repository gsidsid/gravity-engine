"""Put one fault at a time into the ground and see which tests notice.

    python3 tools/meeting/faults.py NAME...
"""
import subprocess, sys, time

L = "crates/environment/src/planet/landform.rs"
M = "crates/environment/src/planet/mod.rs"
G = "crates/environment/src/planet/landform/glacier.rs"
F={
'none':(L,'let clear = 1. -','let clear = 1.0 -'),
'ice at sea':(M,'(0., 0., 0.)\n        };','(fade(g.ice / 4.), g.till.clamp(0., 1.), 0.)\n        };'),
'airless first':(M,'if ice > 0.5 {\n            Biome::Glacier\n        } else if d.air.layers.is_empty() {\n            Biome::Basalt','if d.air.layers.is_empty() {\n            Biome::Basalt\n        } else if ice > 0.5 {\n            Biome::Glacier'),
'sand under plants':(M,'1. - Cover::held(plain_k, rain)','1.'),
'no dune biome':(M,'} else if sand > 0.5 {\n            Biome::Dune\n','} else if sand > 5. {\n            Biome::Dune\n'),
'valley floor on lava':(L,'let clear = 1. - ramp(lava, 0., 0.2 * glaciers.deep(self));','let clear = 1.;'),
'blocks from the slope of lava':(L,'if s.volcanoes.is_some() {\n                old.slope()','if false {\n                old.slope()'),
'moraines from the slope of the rock':(G,'let steep = lean.slope();','let steep = gap.slope();'),
'dunes in glacier valleys':(L,'supply *= (1. - carved.scour) / (1. + cut * cut);','let _ = cut;'),
'dunes on fine land':(L,'let mut land = self.watered(memo, field, wide).0;','let mut land = self.watered(memo, field, spacing).0;'),
}
for name, (path, old, new) in F.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]:
        continue
    text = open(path).read()
    assert text.count(old) == 1, name
    open(path, "w").write(text.replace(old, new))
    try:
        t = time.time()
        r = subprocess.run(["cargo", "test", "--locked", "--release", "-p", "gravity-environment", "--no-fail-fast", "--test", "meeting", "--test", "glacier"], capture_output=True, text=True)
        bad = [l.split()[1] for l in r.stdout.splitlines() if l.startswith("test ") and "FAILED" in l]
        found = "CAUGHT by " + ", ".join(bad) if bad else "not caught" if r.returncode == 0 else "DID NOT BUILD " + r.stderr[-1500:]
        print(f"{name}: {found} ({time.time() - t:.0f} s)", flush=True)
    finally:
        open(path, "w").write(text)
