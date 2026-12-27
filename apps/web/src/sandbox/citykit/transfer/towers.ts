import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import { offset, plate, rail, rect, skin } from './folds'
import { type Plan, signed } from './plan'
import type { Abutment } from './piers'
import { pocket } from './recess'

const warning = metal.optic(0xe36c3b)

// The hazard light is the uppermost point of the 162 m survey. No
// decorative aerial, fixture or boiler may pass through that datum.
function beacon(d: Plan, x: number, z: number, base: number, height: number) {
  const { top: f, g, dark, leg, steel, edge, mid } = d
  const at = (w: number, b: number, t: number, finish = steel) =>
    plate(f, rect(x - w, x + w, -z - w, -z + w, w * 0.41), b, t, finish, finish, 0, finish, finish)
  if (!mid) {
    plate(f, rect(x - 0.932, x + 0.932, -z - 0.932, -z + 0.932),
      base - 0.262, height - 0.788, leg, steel)
    at(1.046, height - 0.882, height, warning)
    g.lamp([x, height, z], warning[0], 5.062, 1)
    return
  }
  at(1.968, base - 0.206, base + 1.876, leg)
  at(0.919, base + 1.691, height - 1.191)
  at(1.274, height - 1.382, height - 0.687, dark)
  at(0.892, height - 0.762, height, warning)
  at(1.011, base + 2.249, base + 2.861, edge)
  g.lamp([x, height, z], warning[0], 5.062, 1)
}

// A deep downwind cowl over two dust precipitators. The angular neck,
// open throat and staggered stack heights read on the arrival profile.
function flue(d: Plan, q: Abutment, x: number, z: number, size: number, head: number, high: boolean) {
  const { top, front, end, dark, seal, steel, leg, edge, band, mid, fine } = d
  const b = size * 0.783
  const foot = rect(x - size, x + size, -z - b, -z + b, size * 0.327)
  const lip = offset(foot, 3.873, true)
  const h = head - 13.976
  skin(top, foot, q.head - 0.267, foot, h - 3.873, leg, steel)
  skin(top, foot, h - 3.873, lip, h, band, dark)
  skin(top, lip, h, lip, h + 3.714, seal)
  skin(top, lip, h + 3.714, foot, h + 7.587, steel)
  skin(top, foot, h + 7.587, foot, head, dark)
  const bore = offset(foot, 2.132, true)
  skin(top, foot, head, bore, head, edge, leg)
  skin(top, bore, head, bore, h + 4.159, seal)
  top.flat(bore, h + 4.159, dark)
  const n = fine ? 13 : mid ? 8 : 4
  const L = bore[0][0], R = bore[1][0]
  const a = bore[0][1], c = bore[5][1]
  for (let i = 0; i < n; i++) {
    const u = L + (R - L) * (i + 0.5) / n
    if (!mid)
      top.flat(rect(u - 0.816, u + 0.816, a, c), head - 1.317, steel)
    else
      rail(top, [[u, a - 0.081], [u, c + 0.081]], fine ? 0.831 : 1.129,
        head - 3.873, head - 1.515, steel, leg, dark)
  }
  const w = size * 0.616
  pocket(d, front, x - w, x + w, q.head + 2.677, h - 6.172, z + b,
    tile.vent, 2.832, high ? 3 : 2)
  pocket(d, d.back, -x - w, -x + w, q.head + 4.861, h - 5.147, -z + b,
    tile.rib, 2.627, mid ? 4 : 2)
  if (high) beacon(d, x + size - 1.523, z, head, 162)
  if (!mid) return
  const side = end(q.s)
  const u = -q.s * z
  pocket(d, side, u - b * 0.576, u + b * 0.576, q.head + 3.153, h - 6.459,
    q.s * x + size, tile.rib, 2.473, 2)
  for (const side of signed) {
    const X = x + side * (size - 1.451)
    rail(front, [[X, q.head - 0.042], [X, h - 4.012]], 2.186,
      z + b - size * 0.291, z + b + 0.586, dark, seal)
    rail(front, [[X, q.head + 4.117], [X, h - 6.124]], 0.876,
      z + b + 0.377, z + b + 1.223, steel, seal)
  }
  if (fine)
    for (let j = 0; j < 4; j++) {
      const y = q.head + 3.387 + j * (h - q.head - 10.379) / 3
      const a = x + w + 2.428
      plate(front, rect(a - 1.97, a + 1.97, y, y + 1.438, 0.23),
        z + b - 2.189, z + b + 1.737, band, dark, 0.246)
    }
}

function deicer(d: Plan) {
  const { top, front, steel, dark, leg, seal, edge, band, mid, fine } = d
  const plate0 = rect(-7.514, 7.514, -39, 112, 4.369)
  const seal0 = offset(plate0, 1.544, true)
  skin(top, plate0, 99.863, plate0, 131.824, leg, dark)
  skin(top, plate0, 131.824, seal0, 133.368, steel)
  top.flat(seal0, 133.368, dark)
  pocket(d, front, -5.203, 5.203, 103, 129.37, 39, tile.ribbon, 3.781, 1)
  pocket(d, d.back, -4.773, 4.773, 104.224, 129.029, 112, tile.vent, 2.498)
  // A comb of air knives recirculates heat at the edge of each door.
  const n = fine ? 13 : mid ? 9 : 4
  for (let i = 0; i < n; i++) {
    const z = -33 + (i + 0.5) * 94 / n
    const run = rect(-5.541, 5.541, z - 4.892, z - 0.132, 1.361)
    plate(top, run, 133.221, 137.416, i % 3 ? steel : edge, seal, mid ? 0.84 : 0)
    if (mid) top.applique(tile.vent, 0x879194, -3.77, 3.77, z - 3.876, z - 1.316, 137.449)
  }
  const mast = rect(-5.464, 5.464, 68.993, 109.234, 3.272)
  plate(top, mast, 132.66, 153, edge, steel, 1.261, leg)
  for (const s of signed) {
    const q = d.end(s)
    pocket(d, q, s * 89 - 15, s * 89 + 15, 136.341, 149.72, 5.464, tile.vent, 1.93, 2)
    rail(top, [[s * 4.237, 76.18], [s * 4.237, 98.186]], 1.851, 152.114, 154.152, band, dark)
  }
  beacon(d, 0, -99, 153, 162)
}

function rainTower(d: Plan, q: Abutment) {
  const { top, front, steel, dark, leg, seal, edge, mid } = d
  const x = q.x + 6.319
  const core = rect(x - 19, x + 19, 29, 109, 7.167)
  const cab = offset(core, -6.326, true)
  const brow = offset(cab, 3.617, true)
  skin(top, core, q.head - 0.086, core, 119.674, leg, dark)
  skin(top, core, 119.674, cab, 126, steel)
  skin(top, cab, 126, cab, 143.383, dark, edge)
  skin(top, cab, 143.383, brow, 147, edge)
  top.flat(brow, 147, steel)
  pocket(d, d.back, -x - 14.581, -x + 14.581, 126.554, 142.551, 115.326, tile.ribbon, 3.744, 3)
  pocket(d, d.back, -x - 10.834, -x + 10.834, q.head + 4.487, 116.768, 109, tile.vent, 3.214, 2)
  pocket(d, front, x - 11.067, x + 11.067, q.head + 4.142, 117.518, -29, tile.offices, 4.617, 3)
  pocket(d, front, x - 14.381, x + 14.381, 126.498, 142.668, -22.674, tile.ribbon, 4.391, 3)
  for (const s of signed) {
    const face = d.end(s)
    const u = 69 * s
    pocket(d, face, u - 32.73, u + 32.73, 126.573, 142.715, s * x + 25.326, tile.ribbon, 2.747, 5)
    if (mid) pocket(d, face, u - 29.814, u + 29.814, q.head + 7.326, 114, s * x + 19, tile.rib, 3.394, 3)
    rail(top, [[x + s * 12.387, 39.87], [x + s * 12.387, 97.67]], 4.374, 146.77, 149.2, leg, dark)
    rail(front, [[x + s * 10.072, 144.787], [x + s * 10.072, 151.674]], 1.729, -31.61, -25.828, steel, seal)
  }
  const pod = rect(x - 6.73, x + 6.73, 41.412, 63.329, 3.118)
  plate(top, pod, 146.854, 152.553, leg, dark, 1.66, edge)
  beacon(d, x, -51, 152.553, 162)
}

export function towers(d: Plan, q: Abutment) {
  if (d.dry && q.s > 0) {
    flue(d, q, q.x + 25.874, -69.36, 22.473, 155, true)
    flue(d, q, q.x - 27.018, -36.72, 15.957, 127.834, false)
  } else if (d.ice && q.s > 0) deicer(d)
  else if (!d.ice && !d.dry && q.s > 0) rainTower(d, q)
}
