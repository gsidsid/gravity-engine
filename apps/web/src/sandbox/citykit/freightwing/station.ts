import type { Yard } from '../../urban/admiralty/works'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { plan, signed } from '../transfer/plan'
import { type Plane, type Point, plate, rect, rail } from '../transfer/folds'

const stop = metal.optic(0xe26439)
const yellow = metal.optic(0xffba68)
const oxide = metal.grit(0x534c42)

// The negative wing uses the cargo floor as its datum. It has the same
// fabrication standards as the upper apron but a different bearing level.
export function station(yard: Yard) {
  const d = plan(yard.g, yard.theme, yard.lod, 321)
  const local = (f: Plane) => ({ ...f, slab: 0.0001 })
  const stripe = d.ice ? metal.enamel(0x3f788a) : metal.enamel(0xb98342)
  return {
    ...d, yard, oxide, stop, yellow, stripe,
    front: local(d.front), top: local(d.top), back: local(d.back), end: (s: number) => local(d.end(s)),
  }
}
export type Station = ReturnType<typeof station>

// Railings have a toe board and an intermediate guard on reachable
// surfaces. Consecutive posts span an exact integral number of bays.
export function guard(d: Station, f: Plane, l: number, r: number, y: number, z: number) {
  if (!d.mid) return
  const { fine, dark, steel, edge, stripe } = d
  const n = Math.max(1, Math.ceil((r - l) / (fine ? 3.461 : 7.518)))
  const path = (h: number): Point[] => [[l, y + h], [r, y + h]]
  rail(f, path(1.279), 0.188, z - 0.093, z + 0.109, edge, steel, dark)
  if (fine) {
    rail(f, path(0.639), 0.104, z - 0.081, z + 0.085, steel, d.leg, dark)
    rail(f, path(0.095), 0.278, z - 0.107, z + 0.097, steel, dark, dark)
  }
  for (let i = 0; i <= n; i++) {
    const x = l + 0.118 + (r - l - 0.236) * i / n
    rail(f, [[x, y - 0.081], [x, y + 1.338]], 0.184,
      z - 0.112, z + 0.122, i === 0 || i === n ? stripe : steel, dark, dark)
  }
}

// Lamp and shield share a bearing. Their status can be read on the
// first approach even while the fine grilles and rails are unavailable.
export function beacon(d: Station, x: number, z: number, base: number, y: number, hot: boolean) {
  const { top, steel, leg, dark, yellow, stop, mid } = d
  const beacon = hot ? stop : yellow
  const k = Math.min(0.912, (y - base) * 0.271)
  const shape = (v: number) => rect(x - v, x + v, -z - v, -z + v, mid ? 0.374 * v : 0)
  plate(top, shape(k), base - 0.173, y - k, steel, leg)
  plate(top, shape(k * 0.872), y - k - 0.081, y, beacon, beacon, 0, beacon, dark)
  if (mid)
    plate(top, shape(k * 1.276), y - k * 1.492, y - k * 0.914, dark, steel, k * 0.151, leg, dark)
  d.g.lamp([x, y, z], beacon[0], hot ? 5.039 : 3.412, hot ? 1 : -1)
}

// Positive-Z service vestibules have a dark brush seal and lighting
// buried in the underside of the lintel. Every door reaches the slab.
export function dock(d: Station, x: number, width: number, z: number, h: number, index: number) {
  const { front: f, seal, dark, leg, steel, edge, stripe, glow, mid, fine } = d
  const w = width * 0.5, k = Math.min(h * 0.316, 4.541)
  const path: Point[] = [
    [x - w, 0], [x - w, h - k], [x - w + k, h],
    [x + w - k, h], [x + w, h - k], [x + w, 0],
  ]
  rail(f, path, 2.169, z - 0.12, z + 4.753, leg, dark)
  const leaf: Point[] = [
    [x - w, 0], [x + w, 0], [x + w, h - k],
    [x + w - k, h], [x - w + k, h], [x - w, h - k],
  ]
  plate(f, leaf, z - 0.08, z + 0.551, seal, dark)
  f.applique(tile.shutter, d.ice ? 0x65767c : 0x786f62, x - w + 1.187, x + w - 1.187,
    0.064, h - k + 0.486, z + 0.643)
  const span = w - k
  rail(f, [[x - span, h], [x + span, h]], 0.583, z + 4.632, z + 4.956, glow, seal)
  if (!mid) return
  for (const s of signed) {
    const q = x + w * s, u = q + s * 0.143
    plate(f, rect(q - 1.648, q + 1.648, 0, 6.679, 0.882), z + 2.883, z + 5.722, steel, dark, 0.362, edge)
    rail(f, [[u, 0.83], [u, 5.759]], 0.931, z + 5.461, z + 5.891, stripe, dark)
    rail(f, [[q, 7.123], [q, h - k - 0.467]], 0.647,
      z + 4.648, z + 5.083, index % 3 ? edge : stripe, seal)
    if (fine) {
      for (let j = 0; j < 4; j++) {
        const y = 1.376 + j * 1.213
        rail(f, [[u - 0.639, y], [u + 0.639, y]], 0.326, z + 5.743, z + 6.185, dark, seal)
      }
      rail(f, [[q, 8.111], [q, 9.613]], 0.442, z + 4.961, z + 5.162, index % 3 ? glow : d.stop, dark)
    }
  }
  const n = fine ? 7 : 3
  for (let j = 1; j < n; j++) {
    const y = (h - k) * j / n
    rail(f, [[x - w + 1.221, y], [x + w - 1.221, y]], 0.225,
      z + 0.536, z + 0.847, steel, seal)
  }
}
