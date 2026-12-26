"""png.py IN.ppm OUT.png"""
import struct, sys, zlib

data = open(sys.argv[1], "rb").read()
_, size, _, pixels = data.split(b"\n", 3)
w, h = map(int, size.split())


def chunk(tag, body):
    return struct.pack(">I", len(body)) + tag + body + struct.pack(">I", zlib.crc32(tag + body))


rows = b"".join(b"\0" + pixels[y * w * 3 : (y + 1) * w * 3] for y in range(h))
head = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
open(sys.argv[2], "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))
