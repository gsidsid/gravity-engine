import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { both, type Site } from './frame'
import { plate } from './rigging'
import { shed } from './plateyard'

const gasket = metal.elastic(0x1e2323)
const iron = metal.carbon(0x424743)
const porcelain = metal.ceramic(0xaaa798)
const stop = metal.optic(0xf07236)
const proceed = metal.optic(0xb7dbb0)

// The centre island carries a separate inspection room below the
// overhead vanes. Its sill and side glazing both face moving trains.
// Leave the running beds free all the way through the station.
export function inspection(b: Site) {
  const { t, p, fine, mid, dry, ice } = b
  const front = ice ? 69.22 : dry ? 67.81 : 68.37
  shed(b, [-8.41, 6.41, 62.448, front], 3.74, 1.173, [
    [5.82, p.frame],
    [6.307, p.rib],
    [10.622, ice ? porcelain : p.frame, tile.glazing, 0, tile.ribbon],
    [11.28, p.dark],
    [12.11, ice ? b.zinc : p.rib],
  ], p.frame, false, 6.44)
  t.box(p.frame, [-1, 12.239, front - 1.671], [17.68, 0.619, 8.013])
  for (const s of both) {
    const x = -1 + s * 6.32
    t.box(p.rib, [x, mid ? 2.61 : 2.14, 65.294], [1.674, mid ? 3.34 : 4.28, 3.63], mid ? 0.25 : 0)
    if (!mid) continue
    t.box(p.dark, [x, 0.731, 65.29], [2.08, 1.462, 4.31], fine ? 0.227 : 0)
    t.box(p.trim, [x, 1.114, 67.381], [1.652, 0.336, 0.214])
  }
  if (!mid) return
  const x = -1
  t.box(b.zinc, [x, 12.431, front + 2.274], [17.491, 0.493, 0.58])
  t.box(b.lamp, [x, 12.168, front + 2.352], [12.61, 0.19, 0.213])
  if (dry) {
    // A shade rack stands clear of the track signal sight line.
    for (const s of both) t.box(iron, [x + s * 6.83, 9.227, front + 0.643],
      [0.44, 6.578, 2.191])
    for (const h of [8.183, 9.91, 11.478])
      t.box(b.zinc, [x, h, front + 1.36], [14.33, 0.259, 1.16])
  } else if (ice) {
    t.box(p.rib, [x, 6.019, front + 0.31], [14.69, 0.52, 1.189])
    t.box(b.lamp, [x, 6.172, front + 0.904], [10.697, 0.092, 0.139])
    if (fine) for (const s of both)
      t.box(p.frame, [x + s * 4.173, 6.218, front + 0.328], [0.228, 0.311, 1.066])
  } else {
    // Rain drains inside the split valance and drops past both ends.
    for (const s of both) {
      const q = x + s * 7.813
      t.pipe(b.rail, [q, 5.806, front + 0.529], [q, 12.31, front + 0.529], 0.234, fine ? 12 : 8)
      t.box(iron, [q, 5.914, front - 0.416], [1.164, 0.914, 2.351])
    }
  }
  if (!fine) return
  for (const i of [-1, 1]) {
    const q = x + i * 3.074
    t.box(gasket, [q, 11.39, front + 0.213], [4.737, 0.638, 0.542])
    t.box(i > 0 ? proceed : stop, [q, 11.426, front + 0.491], [3.574, 0.151, 0.098])
    for (const s of both) {
      const a = q + s * 2.086
      t.pipe(b.rail, [a, 11.439, front + 0.419], [a, 11.439, front + 0.544], 0.124, 8)
    }
  }
  t.box(gasket, [x, 2.027, 64.19], [7.484, 3.849, 0.779], 0.16)
  for (const s of both) {
    const q = x + s * 1.649
    t.box(p.rib, [q, 1.853, 64.587], [3.264, 3.537, 0.282], 0.044)
    t.box(iron, [q, 2.51, 64.722], [2.676, 1.239, 0.238])
    t.box(p.glass, [q, 2.519, 64.842], [2.371, 0.947, 0.118])
    t.box(b.rail, [q - s * 1.407, 1.468, 64.76], [0.074, 0.748, 0.207])
  }
}

// Each crossing has two separate signal heads fixed to its own soffit.
// The vehicle way below them is 16 m wide. Entry and return indications
// can be read from the end of the opposite platform.
export function signal(b: Site, x: number, s: number) {
  const { p, t, fine, mid } = b
  t.box(p.frame, [x, 13.6, 58.7], [1.64, 3.18, 7])
  t.box(gasket, [x, 13.579, 62.602], [1.474, 3.04, 1.051], mid ? 0.14 : 0)
  const lit = (x < 0) === (s < 0) ? 1 : -1
  for (const i of both) {
    const y = 13.593 + i * 0.618
    const m = i === lit ? (i < 0 ? proceed : stop) : p.glass
    if (!fine) {
      t.box(m, [x, y, 63.134], [0.638, 0.639, 0.167])
      continue
    }
    t.pipe(p.frame, [x, y, 63.074], [x, y, 63.27], 0.473, 16)
    t.pipe(m, [x, y, 63.237], [x, y, 63.341], 0.323, 16)
    t.box(b.zinc, [x, y + 0.493, 63.47], [1.007, 0.113, 0.84])
  }
  if (fine) {
    t.box(gasket, [x, 12.327, 63.161], [1.217, 0.337, 0.187])
    plate(b, label.interlock, [x, 12.314, 63.26], 1.141, 0.253, 0.4)
  }
}

// Keep the upper transfer deck open to daylight between the two truss
// lines. End bearings rest on the island and the outer track abutments.
export function portal(b: Site, x: number) {
  const { t, p, mid, fine } = b
  const width = x < 0 ? 35 : 33
  const centre = x < 0 ? -29.5 : 26.5
  for (const z of [-46, -16, -4, 22.4, 39.2]) {
    const l = centre - width / 2, r = centre + width / 2
    t.box(p.frame, [centre, 29.837, z], [width + 1.158, 3.36, 2.61])
    t.box(b.rail, [centre, 28.137, z], [width + 0.47, 0.472, 3.011])
    if (!mid) continue
    for (const s of both) {
      const q = centre + s * (width * 0.5 - 1.741)
      t.box(p.rib, [q, 26.972, z], [5.11, 2.411, 3.889], fine ? 0.351 : 0)
      t.box(gasket, [q, 28.016, z], [5.627, 0.477, 3.114])
    }
    if (fine) {
      t.box(gasket, [centre, 27.788, z], [width - 9.87, 0.452, 1.215])
      t.box(b.lamp, [centre, 27.569, z], [width - 10.631, 0.098, 0.845])
      for (const a of [l + 8.311, centre, r - 8.311])
        t.box(b.rail, [a, 27.617, z], [0.187, 0.54, 1.28])
    }
  }
}

// Bank of ventilating casings in the open gallery behind the signal
// bridge. A clear drain separates the jackets from the intake flashing.
export function monitor(b: Site) {
  const { p, t, dry, ice, mid, fine } = b
  const top = dry ? 59.4 : ice ? 61.11 : 60.317
  const width = ice ? 21.4 : dry ? 14.6 : 17.86
  shed(b, [-width, width, -3.144, 36.83], 46.5, 2.17, [
    [48.06, p.dark],
    [51.13, ice ? porcelain : p.flank],
    [top - 1.037, p.frame, tile.ribbon, tile.vent, dry ? tile.vent : tile.glazing],
    [top, p.rib],
  ], b.zinc, true, 13.45)
  if (dry) {
    for (let i = 0; i < 7; i++) {
      const a = -10.5 + 3.5 * i
      t.loft(b.retaining, [[59.4, 0.619, 18.41, 0.334], [62, 0.619, 18.41, 0.334]],
        [a, 0, 16.847], [Y, X, Z])
      if (mid) t.box(iron, [a, 61.774, 16.84], [1.582, 0.326, 36.407])
    }
  } else if (ice) {
    for (const z of [0.32, 33.42]) {
      t.box(p.frame, [0, 61.555, z], [39.6, 0.89, 2.412])
      if (mid) t.box(p.rib, [0, 61.585, z], [39.181, 0.572, 2.903])
    }
  } else {
    for (const x of [-15.363, 15.363]) {
      t.box(p.flank, [x, 61.1585, 16.843], [2.131, 1.683, 36.171])
      if (mid) t.box(b.zinc, [x, 61.704, 16.843], [2.872, 0.366, 36.041])
      if (fine) for (const z of [0.157, 16, 33.677])
        t.box(p.frame, [x, 60.988, z], [2.927, 1.413, 0.353])
    }
  }
}
