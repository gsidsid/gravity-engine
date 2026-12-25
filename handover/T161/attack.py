"""Can a client without a key keep real pilots out of the server, or stop its world?

Run under apps/host/disposable.sh:  attack.py SERVER_BINARY [SECONDS] [NAME-FILTER]
One pilot joins before each attack and has to stay. Another joins again and again, with a
simulated round trip, and every try has to work. Attackers know the address and the origin."""
import asyncio, base64, json, multiprocessing as mp, os, re, shutil, signal, socket, struct, subprocess, sys, tempfile, time
BIN, SECS = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 10
ONLY = sys.argv[3] if len(sys.argv) > 3 else ""
SITE = "https://play.example.org"
KEYS = {str(i): f"{i:02x}" * 20 for i in range(1, 5)}
DIR = tempfile.mkdtemp(prefix="t110-")

# --- a small client: protobuf, WebSocket, pilot
def vi(n):
    out = b""
    while n > 127: out += bytes([n & 127 | 128]); n >>= 7
    return out + bytes([n])
def f(k, v): return vi(k << 3) + vi(v) if isinstance(v, int) else vi(k << 3 | 2) + vi(len(v)) + v
def fields(b):
    i, out = 0, {}
    def rv():
        nonlocal i; n = s = 0
        while True:
            c = b[i]; i += 1; n |= (c & 127) << s; s += 7
            if c < 128: return n
    while i < len(b):
        t = rv()
        if t & 7 == 0: v = rv()
        elif t & 7 == 2: n = rv(); v = b[i:i + n]; i += n
        elif t & 7 == 1: v = b[i:i + 8]; i += 8
        else: v = b[i:i + 4]; i += 4
        out[t >> 3] = v
    return out
def frame(data, op=2):
    m, n = os.urandom(4), len(data)
    h = bytes([128 | op]) + (bytes([128 | n]) if n < 126 else bytes([254]) + struct.pack(">H", n))
    return h + m + bytes(c ^ m[i % 4] for i, c in enumerate(data))
def packet(world, session, seq, kind, body):
    return frame(f(1, 1) + f(3, world.encode()) + f(4, b"main") + (f(5, session) if session else b"") + f(6, seq) + f(kind, body))
def upgrade(): return (f"GET /ws HTTP/1.1\r\nHost: x\r\nOrigin: {SITE}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\n"
                       f"Sec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\n\r\n").encode()
def hello(world, grant): return packet(world, b"", 1, 10, f(1, grant) + f(2, 1) + f(3, 1) + f(4, FEATURE) + f(5, RULES) + f(6, CONTENT))
src = open("apps/universe/src/lib.rs").read()
# RULES=... in the environment tries a server built from older code.
const = lambda n: (os.environ.get(n) or re.search(rf'const {n}: &str = "([^"]+)"', src)[1]).encode()
RULES, CONTENT, FEATURE = const("RULES"), const("CONTENT"), const("FEATURE")
# Closed connections keep their port for 30 s. Take them from 20000 to 48999, because the
# system hands out 49152 and up to every program on this machine.
NEXT = None
def own_port(s):
    global NEXT
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    for _ in range(200):
        with NEXT.get_lock(): NEXT.value += 1; n = 20000 + NEXT.value % 29000
        try: return s.bind(("127.0.0.1", n))
        except OSError: pass
    raise OSError("no port left")
def dial(port, hard=False):
    s = socket.socket(); s.settimeout(5); own_port(s); s.connect(("127.0.0.1", port))
    s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
    if hard: s.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack("ii", 1, 0))
    return s
def grant(port, actor, delay=0):
    s = dial(port); time.sleep(delay)
    s.sendall(f"POST /grant/{actor} HTTP/1.1\r\nHost: x\r\nOrigin: {SITE}\r\nAuthorization: Bearer {KEYS[str(actor)]}\r\nContent-Length: 0\r\n\r\n".encode())
    raw = b""
    while not (b"\r\n\r\n" in raw and re.search(rb"[0-9a-f-]{36}", raw.partition(b"\r\n\r\n")[2])) and (c := s.recv(4096)): raw += c
    s.close(); head, _, body = raw.partition(b"\r\n\r\n")
    assert b" 200 " in head[:20], "grant: " + head[:30].decode("latin1")
    return re.search(rb"[0-9a-f-]{36}", body)[0]
class Pilot:
    def __init__(self, port, world, actor, delay=0):
        """Every answer takes `delay` to come back, as for a pilot far away."""
        self.world, self.seq = world, 1
        g = grant(port, actor, delay); time.sleep(delay)
        self.s = dial(port); self.buf = b""; self.s.sendall(upgrade())
        while b"\r\n\r\n" not in self.buf: self.buf += self.more()
        head, _, self.buf = self.buf.partition(b"\r\n\r\n"); assert b" 101 " in head[:20], head[:30]
        time.sleep(delay); self.s.sendall(hello(world, g))
        first = self.read(); assert 11 in first, "not welcomed: " + str(first.get(18))
        self.session = first[5]
    def more(self):
        c = self.s.recv(65536)
        if not c: raise ConnectionError("closed")
        return c
    def read(self):
        while True:
            b = self.buf
            if len(b) >= 2:
                n, h = b[1] & 127, 2
                if n == 126 and len(b) >= 4: n, h = struct.unpack(">H", b[2:4])[0], 4
                elif n == 126: n = 1 << 30
                if len(b) >= h + n:
                    op, data = b[0] & 15, b[h:h + n]; self.buf = b[h + n:]
                    if op == 8: raise ConnectionError("closed: " + data[2:].decode())
                    if op == 2: return fields(data)
                    continue
            self.buf += self.more()
    def fly(self, until):
        """Acknowledges frames until the given time. Returns how many came."""
        n = 0
        while time.time() < until:
            p = self.read()
            if 15 in p:
                fr = fields(p[15]); n += 1
                if fr.get(11, 0) + 1 >= fr.get(12, 1):
                    self.seq += 1
                    self.s.sendall(packet(self.world, self.session, self.seq, 16, f(1, fr[13]) + f(2, fr.get(9, 0)) + f(4, fr[13])))
        return n

# --- attackers, each in processes of their own
def attacker(kind, port, world, rate, until, opened):
    async def go():
        loop, held, tasks, n = asyncio.get_running_loop(), [], set(), 0
        async def one():
            s = socket.socket(); s.setblocking(False)
            s.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack("ii", 1, 0))
            try:
                own_port(s); await loop.sock_connect(s, ("127.0.0.1", port))
                with opened.get_lock(): opened.value += 1
                send = lambda b: loop.sock_sendall(s, b)
                if kind == "sockets": await send(upgrade())
                elif kind == "half requests": await send(b"GET /ws HTTP/1.1\r\nHost: x\r\n")
                elif kind == "slow requests":
                    for c in upgrade():
                        await send(bytes([c])); await asyncio.sleep(.2)
                elif kind == "slow bodies":
                    await send(b"POST /grant/1 HTTP/1.1\r\nHost: x\r\nOrigin: " + SITE.encode() + b"\r\nContent-Length: 1000000\r\n\r\n")
                    while True: await send(b"x" * 10); await asyncio.sleep(.2)
                elif kind == "wrong grants, never closing":
                    await send(upgrade()); await loop.sock_recv(s, 4096)
                    await send(hello(world, os.urandom(18).hex().encode()))
                elif kind == "slow frames":
                    await send(upgrade()); await loop.sock_recv(s, 4096); await send(bytes([130, 254, 100, 0]))
                    while True: await send(b"x"); await asyncio.sleep(.2)
                elif kind == "pings":
                    await send(upgrade()); await loop.sock_recv(s, 4096)
                    while True: await send(frame(b"x" * 100, 9) * 20); await asyncio.sleep(.001)
                elif kind == "many requests, no reading":
                    while True: await send(b"GET / HTTP/1.1\r\nHost: x\r\n\r\n" * 200)
                elif kind == "http/2":
                    await send(b"PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n" + bytes([0, 0, 0, 4, 0, 0, 0, 0, 0]))
                elif kind == "open and reset": s.close(); return
                elif kind == "wrong keys":
                    await send(b"POST /grant/1 HTTP/1.1\r\nHost: x\r\nOrigin: " + SITE.encode() + b"\r\nAuthorization: Bearer " + b"z" * 40 + b"\r\nContent-Length: 0\r\n\r\n")
                    await loop.sock_recv(s, 4096); s.close(); return
                held.append(s)
                if len(held) > 400: held.pop(0).close()
            except (OSError, ValueError): s.close()
        start = time.time()
        while time.time() < until:
            due = int((time.time() - start) * rate)
            while n < due and len(tasks) < 600:
                t = loop.create_task(one()); tasks.add(t); t.add_done_callback(tasks.discard); n += 1
            n = max(n, due - 50); await asyncio.sleep(.002)
        for t in tasks: t.cancel()
        for s in held: s.close()
    asyncio.run(go())
def keyed_loop(port, world, rate, until, opened):
    """A pilot with a key who joins again and again and never closes."""
    held, due = [], time.time()
    while time.time() < until:
        due += 1 / rate; time.sleep(max(0, due - time.time()))
        try:
            g = grant(port, 4)
            s = dial(port, True); s.sendall(upgrade()); s.recv(4096); s.sendall(hello(world, g)); held.append(s)
            with opened.get_lock(): opened.value += 1
        except (OSError, AssertionError): time.sleep(.01)
        while len(held) > 200: held.pop(0).close()
def resident(port, world, until, out):
    try: p = Pilot(port, world, 1); out.put(("up", 0)); out.put(("stayed", p.fly(until)))
    except Exception as e: out.put(("LOST", repr(e)[:80]))
def newcomer(port, world, delay, until, out):
    ok, bad = 0, {}
    while time.time() < until:
        try: Pilot(port, world, 2, delay).s.close(); ok += 1
        except Exception as e: k = repr(e)[:60]; bad[k] = bad.get(k, 0) + 1
        time.sleep(.1)
    out.put((ok, bad))

def sockets(pid):
    r = subprocess.run(["lsof", "-nP", "-a", "-p", str(pid), "-iTCP", "-sTCP:ESTABLISHED,CLOSE_WAIT"], capture_output=True, text=True)
    return max(0, len(r.stdout.splitlines()) - 1)
def cpu(pid):
    t = subprocess.run(["ps", "-o", "time=", "-p", str(pid)], capture_output=True, text=True).stdout.strip().split(":")
    return sum(float(x) * 60 ** i for i, x in enumerate(reversed(t))) if t[0] else 0
def trial(kind, rate, delay):
    name = f"{kind} {rate}/s, pilot {int(delay * 1000)} ms away"
    if ONLY not in name: return
    world = "t110." + re.sub(r"\W+", "-", name)
    keys = os.path.join(DIR, "keys.json"); open(keys, "w").write(json.dumps(KEYS))
    log = os.path.join(DIR, "log")
    p = subprocess.Popen([BIN, "--world", world, "--port", "0", "--operator-port", "0", "--actors", "4", "--metrics", "60", "--recover-stalls", "--origin", SITE, "--keys", keys],
                         stdout=open(log, "w"), stderr=subprocess.STDOUT)
    for _ in range(100):
        line = next((l for l in open(log) if '"port":' in l and l.endswith("\n")), "")
        if line: break
        time.sleep(.1)
    if not line: print(name, "| no start:", open(log).read()[-300:], p.poll(), flush=True); p.kill(); return
    port = json.loads(line)["port"]; out, new, opened = mp.Queue(), mp.Queue(), mp.Value("i", 0)
    end = time.time() + SECS + 1
    stay = mp.Process(target=resident, args=(port, world, end + 1, out)); stay.start(); first = out.get(timeout=20)
    crowd = [mp.Process(target=attacker, args=(kind, port, world, rate / 3, end, opened)) for _ in range(3 if rate else 0)] if kind != "one keyed pilot rejoining" \
        else [mp.Process(target=keyed_loop, args=(port, world, rate / 4, end, opened)) for _ in range(4)]
    for c in crowd: c.start()
    time.sleep(1)
    join = mp.Process(target=newcomer, args=(port, world, delay, end, new)); join.start()
    most = 0; busy, since = cpu(p.pid), time.time()
    while time.time() < end - .5 and p.poll() is None: most = max(most, sockets(p.pid)); time.sleep(.3)
    busy = (cpu(p.pid) - busy) / (time.time() - since)
    ok, bad = new.get(timeout=60); last = out.get(timeout=30) if first[0] == "up" else first
    for c in crowd + [join, stay]: c.join(10); c.terminate()
    died = p.poll()
    if died is None: p.send_signal(signal.SIGTERM); p.wait(15)
    text = open(log).read(); lag = [json.loads(l)["lag_us"]["max"] for l in text.splitlines() if '"lag_us":{' in l]
    said = re.search(r"safe frontier lag[^\"\n]*|panicked[^\n]*", text)
    print(f"{name:62} opened {opened.value / (SECS + 1):5.0f}/s | joined {ok} of {ok + sum(bad.values())} | resident {last[0]} | most sockets {most} | server used {busy:.1f} cores | lag max {max(lag, default=0) // 1000} ms, pauses {text.count(chr(34) + 'hold' + chr(34))}"
          + (f" | SERVER ENDED {died}: {said[0] if said else ''}" if died is not None else "") + (f" | {bad}" if bad else ""), flush=True)

if __name__ == "__main__":
    mp.set_start_method("fork"); NEXT = mp.Value("i", 0)
    try:
        trial("nothing", 0, .2)
        for kind in ("sockets", "half requests", "slow requests", "slow bodies", "wrong grants, never closing", "slow frames", "pings",
                     "many requests, no reading", "http/2", "open and reset", "wrong keys"):
            trial(kind, 200, .05)
        for rate, delay in ((400, .2), (1000, .05), (1000, .2), (3000, .02)): trial("sockets", rate, delay)
        for rate in (20, 60, 150, 300): trial("one keyed pilot rejoining", rate, .05)
    finally: shutil.rmtree(DIR)
