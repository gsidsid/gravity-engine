"""Same rows, same order, same recovery? Run: apps/host/disposable.sh python3 compare.py BOTH_PROGRAM"""
import hashlib, os, random, signal, subprocess, sys, time
B, BASE = sys.argv[1], os.environ["GRAVITY_PG_DIR"]
random.seed(159); bad = []
def check(name, ok, more=""):
    print("ok  " if ok else "BAD ", name, more, flush=True)
    if not ok: bad.append(name)
def both(*a, ok=True):
    r = subprocess.run([B, *map(str, a)], capture_output=True, text=True)
    if ok and r.returncode: check(" ".join(map(str, a)), False, r.stderr[-300:])
    return r
def sql(q):
    r = subprocess.run(["psql", "-qAtX", "-v", "ON_ERROR_STOP=1", "-c", q], capture_output=True)
    assert r.returncode == 0, r.stderr.decode(); return r.stdout
COLS = {"mail": "domain,actor,seq,tick,event", "history": "domain,tick,fence,from_us,at_us,inputs,effects,digest", "frontier": "domain,rules,genesis,fence,tick,at_us,checkpoint,digest",
        "cuts": "domain,tick,rules,at_us,state,digest", "outcomes": "actor,command,domain,tick,payload,reply"}
def dump(u, fences=True):
    out = {}
    for t, c in COLS.items():
        if not fences: c = c.replace("fence,", "")
        out[t] = hashlib.sha256(sql(f"COPY (SELECT {c} FROM gravity.{t} WHERE universe='{u}' ORDER BY {c}) TO STDOUT")).hexdigest()[:12]
    return out
def rows(u, t="mail"): return int(sql(f"SELECT count(*) FROM gravity.{t} WHERE universe='{u}'"))
def audit(u, name):
    a, b = both("before", "audit", u).stdout, both("after", "audit", u).stdout
    check(name, a == b and a.startswith("audit ok"), a.strip()); return a

print("== the same world saved by both versions")
for kind, ticks in (("mixed", 16), ("large", 4)):
    times = {}
    for v in ("before", "after"):
        r = both(v, "run", f"{kind}.{v}", ticks, kind)
        times[v] = {l.split()[1]: l.split()[2] for l in r.stdout.splitlines()[1:]}
    a, b = dump(f"{kind}.before"), dump(f"{kind}.after")
    for t in a: check(f"{kind}: {t}", a[t] == b[t], f"{rows(kind + '.before', t)} rows")
    print("     events in a tick: ms before, ms now:", ", ".join(f"{n}: {times['before'][n]}, {times['after'][n]}" for n in sorted(times["before"], key=int)))
    audit(f"{kind}.before", f"{kind}: both versions replay the old world"); audit(f"{kind}.after", f"{kind}: both versions replay the new world")

print("== one world handed back and forth")
for v, until in (("before", 6), ("after", 12), ("before", 16)): both(v, "run", "swap", until, "mixed")
a, b = dump("swap", False), dump("mixed.before", False)
for t in a: check(f"handed over: {t}", a[t] == b[t])
audit("swap", "handed over: replay")

print("== a tick that fails halfway leaves nothing")
for v in ("before", "after"):
    u = f"clash.{v}"; both(v, "run", u, 2, "crowd")
    sql(f"INSERT INTO gravity.mail SELECT '{u}','main',64,max(seq)+30,99,'x' FROM gravity.mail WHERE universe='{u}' AND actor=64")
    was = dump(u); r = both(v, "run", u, 3, "crowd", ok=False)
    check(f"{v}: refused and nothing stored", r.returncode != 0 and "mail_pkey" in r.stderr and dump(u, False)["mail"] == dump(u, False)["mail"] and
          {k: x for k, x in dump(u).items() if k != "frontier"} == {k: x for k, x in was.items() if k != "frontier"}, r.stderr.strip()[-90:])
    sql(f"DELETE FROM gravity.mail WHERE universe='{u}' AND tick=99"); both(v, "run", u, 3, "crowd"); audit(u, f"{v}: goes on after the conflict is gone")

def restart():
    subprocess.run(["pg_ctl", "-D", f"{BASE}/data", "-m", "immediate", "-w", "stop"], capture_output=True)
    subprocess.run(["pg_ctl", "-D", f"{BASE}/data", "-o", f"-k {BASE} -h '' -c unix_socket_permissions=0700 -p 5432", "-l", f"{BASE}/postgres.log", "-w", "start"],
                   capture_output=True, env={**os.environ, "LC_ALL": "C"}, check=True)
print("== killed in the middle of saves")
for what in ("program", "database"):
    torn, N, reached, cut = 0, 24 if what == "program" else 10, [], 0
    for n in range(N):
        u = f"kill.{what}.{n}"
        p = subprocess.Popen([B, "after", "run", u, "100000", "crowd"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        p.stdout.readline(); p.stdout.readline(); time.sleep(random.uniform(0, .4))
        if what == "database": restart()
        p.send_signal(signal.SIGKILL); said = p.stdout.read().splitlines(); p.wait()
        time.sleep(.05)
        while int(sql("SELECT count(*) FROM pg_stat_activity WHERE backend_type='client backend' AND pid<>pg_backend_pid()")): time.sleep(.02)
        tick, ev, hist, last = map(int, sql(f"SELECT (SELECT tick FROM gravity.frontier WHERE universe='{u}'),(SELECT count(*) FROM gravity.mail WHERE universe='{u}'),(SELECT count(*) FROM gravity.history WHERE universe='{u}'),(SELECT max(tick) FROM gravity.mail WHERE universe='{u}')").decode().split("|"))
        acked = int(said[-1].split()[0]) if said and said[-1].count(" ") == 2 else 0
        if not (ev == 8320 * tick and hist == tick == last and tick >= acked): torn += 1
        reached.append(tick); more = both("after", "run", u, tick + 1, "crowd").stdout.split()
        if more[1] != str(tick) or more[2] != str(tick + 1) or rows(u) != 8320 * (tick + 1): torn += 1
    check(f"{what} killed {N} times: only whole ticks, none lost that was reported", torn == 0, f"stopped at ticks {reached}, each went on by one")
    audit(u, f"{what}: both versions replay it")
print("== opening a world again after 40 crowded ticks since its last snapshot")
both("after", "run", "slow", 40, "crowd"); t = time.time(); both("after", "run", "slow", 40, "crowd"); print(f"     {rows('slow')} events, {time.time() - t:.1f} s")
print("dead rows from cut-off saves:", sql("SELECT n_dead_tup FROM pg_stat_user_tables WHERE relname='mail'").decode().strip())
print("ALL OK" if not bad else f"{len(bad)} BAD: {bad}"); sys.exit(bool(bad))
