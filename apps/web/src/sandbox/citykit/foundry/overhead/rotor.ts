// Dust district. A belt-driven two-register siren. A ring of open stator
// slots surrounds each impeller. The evacuating air enters from below.
// The compressor, belt, sand trap and service cage have separate datums.
import { add, mul, sub, unit, Y, Z, type V, type Shell } from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import { bezier, front, lateral, sides, socketHead, steel, strand, tau, vertical } from '../form.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  aft,
  boltRing,
  bronze,
  dog,
  down,
  heat,
  joist,
  kingpin,
  lettering,
  loom,
  mill,
  nut,
  polar,
  sector,
  warm,
  zinc,
} from './hardware.ts'
import { soundMount } from './wave.ts'

const casting = metal.satin(0x504e48)
const shroud = metal.enamel(0x634739)
const dust = metal.grit(0x655b4f)
const stucco = metal.ceramic(0x925f45)
const ore = metal.carbon(0x312d2a)
const shutter = metal.enamel(0x44484b)
const black = metal.elastic(0x23201f)
const web = metal.cord(0x332f2c)
const lacquer = metal.enamel(0x7e5638)
const hub: V = [-0.326, 5.448, -0.047]
const drive: V = [1.944, 5.448, -0.047]
const p = (d: number, a: number, r: number) => polar(hub, vertical, d, a, r)
const up = (d: number) => add(hub, [0, d, 0])

// Build a twisted vane as four longitudinal strips. The eye remains
// open between vanes and flows into each register without a false back.
function vane(g: Shell, d0: number, d1: number, a: number, fine: boolean) {
  const n = fine ? 15 : 4
  const q = (j: number, y: number, side: number) => {
    const t = j / n,
      r = 0.193 + 0.578 * t
    const theta = a - 0.19 * t - 0.259 * t * t + side * (0.037 - 0.013 * t)
    return p(y, theta, r)
  }
  const rows = Array.from({ length: n + 1 }, (_, j) => [
    q(j, d0, -1),
    q(j, d1, -1),
    q(j, d1, 1),
    q(j, d0, 1),
  ])
  for (let j = 1; j < rows.length; j++) {
    const a = rows[j - 1],
      b = rows[j]
    const u = unit(sub(a[0], a[3]))
    g.face([a[0], a[1], b[1], b[0]], casting, u)
    g.face([a[2], a[3], b[3], b[2]], ore, mul(u, -1))
    g.face([a[1], a[2], b[2], b[1]], bronze, Y)
    g.face([a[3], a[0], b[0], b[3]], dust, down[0])
  }
  g.face(rows[n], heat, sub(rows[n][0], up(d0)))
}

function compressor(g: Shell, fine: boolean) {
  const n = fine ? 56 : 17
  g.band(steel, hub, -1.154, 1.391, 0.142, 0, 0.019, n, vertical)
  g.turn(
    casting,
    hub,
    [
      [-0.891, 0.133],
      [-0.892, 0.171],
      [-0.732, 0.23],
      [-0.579, 0.212],
      [-0.377, 0.208],
      [-0.242, 0.219],
      [0.068, 0.231],
      [0.322, 0.268],
      [0.353, 0.286],
      [0.423, 0.271],
      [0.438, 0.137],
      [-0.891, 0.133],
    ],
    n,
    vertical,
  )
  // The lower and upper registers are separated by a radial diaphragm.
  g.band(ore, hub, -0.094, -0.031, 0.777, 0.202, 0.009, n, vertical)
  g.band(dog, hub, 0.342, 0.385, 0.771, 0.229, 0.012, n, vertical)
  for (const [d, e, k, phase] of [
    [-0.432, -0.091, 13, 0.136],
    [-0.039, 0.348, 9, 0.071],
  ]) {
    const pitch = tau / k
    for (let i = 0; i < k; i++) {
      const a = phase + i * pitch
      vane(g, d, e, a, fine)
      sector(
        g,
        bronze,
        hub,
        vertical,
        d + 0.013,
        e - 0.009,
        0.735,
        0.774,
        a - 0.519,
        a - 0.519 + 0.334 * pitch,
        fine ? 5 : 2,
      )
    }
    g.band(steel, hub, d - 0.007, d + 0.031, 0.779, 0.688, 0.007, n, vertical)
  }
}

function stator(g: Shell, fine: boolean) {
  const n = fine ? 72 : 21
  // The rotor has an minimum 30 mm radial running gap even at the
  // lower register. Port faces are separate castings with rounded lips.
  for (const [d, e, count, phase] of [
    [-0.419, -0.094, 14, 0.204],
    [0.037, 0.421, 11, 0.241],
  ]) {
    const pitch = tau / count,
      lo = d < 0
    for (let j = 0; j < count; j++) {
      const a = pitch * (j + phase),
        b = a + pitch * (lo ? 0.324 : 0.391)
      const material = j === 5 ? heat : lo ? casting : shroud
      sector(g, material, hub, vertical, d, e, 0.821, 0.957, a, b, fine ? 7 : 2)
      const q = (a + b) * 0.5
      sector(
        g,
        dog,
        hub,
        vertical,
        d + 0.017,
        e - 0.021,
        0.943,
        0.994,
        a + 0.013,
        b - 0.012,
        fine ? 6 : 2,
      )
      if (!fine) continue
      const normal = unit(sub(p(0, q, 1), hub))
      for (const y of [d + 0.066, e - 0.071]) socketHead(g, p(y, q, 0.992), normal, 0.017, mill)
      for (const u of [a + 0.012, b - 0.012])
        g.pipe(j % 4 === 0 ? heat : zinc, p(d + 0.036, u, 0.959), p(e - 0.026, u, 0.959), 0.013, 9)
    }
  }
  g.turn(
    dust,
    hub,
    [
      [-0.126, 0.824],
      [-0.128, 0.957],
      [-0.103, 1.058],
      [-0.036, 1.086],
      [0.033, 1.054],
      [0.05, 0.958],
      [0.051, 0.823],
      [-0.126, 0.824],
    ],
    n,
    vertical,
  )
  g.band(shutter, hub, -0.091, 0.014, 1.083, 1.024, 0.018, n, vertical)
  g.band(steel, hub, -0.068, -0.037, 1.093, 1.047, 0.005, n, vertical)
  // The lower casting returns over the incoming stream. Its bright
  // contraction bead can still be seen through the underside screen.
  g.turn(
    casting,
    hub,
    [
      [-0.759, 0.631],
      [-0.753, 1.149],
      [-0.714, 1.217],
      [-0.668, 1.229],
      [-0.607, 1.183],
      [-0.587, 1.109],
      [-0.597, 1.024],
      [-0.522, 0.967],
      [-0.416, 0.953],
      [-0.403, 0.839],
      [-0.458, 0.797],
      [-0.492, 0.681],
      [-0.61, 0.626],
      [-0.759, 0.631],
    ],
    n,
    vertical,
  )
  g.band(shroud, hub, -0.713, -0.606, 1.242, 1.154, 0.014, n, vertical)
  g.band(heat, hub, -0.776, -0.695, 0.754, 0.621, 0.016, n, vertical)
  g.band(ore, hub, -0.562, -0.506, 1.101, 0.93, 0.012, n, vertical)
  g.turn(
    ore,
    hub,
    [
      [0.406, 0.145],
      [0.406, 1.019],
      [0.439, 1.232],
      [0.527, 1.229],
      [0.574, 1.107],
      [0.644, 0.817],
      [0.691, 0.319],
      [0.589, 0.164],
      [0.406, 0.145],
    ],
    n,
    vertical,
  )
  g.turn(
    stucco,
    hub,
    [
      [0.351, 1.317],
      [0.351, 1.432],
      [0.383, 1.483],
      [0.466, 1.461],
      [0.591, 1.114],
      [0.623, 0.893],
      [0.563, 0.852],
      [0.474, 1.206],
      [0.451, 1.306],
      [0.351, 1.317],
    ],
    n,
    vertical,
  )
  g.band(shutter, hub, 0.341, 0.394, 1.487, 1.388, 0.019, n, vertical)
  // Behind the ceramic tiles a matched taper roller takes the load.
  g.turn(
    dog,
    hub,
    [
      [0.632, 0.145],
      [0.641, 0.497],
      [0.683, 0.508],
      [0.702, 0.439],
      [0.796, 0.373],
      [0.923, 0.341],
      [0.959, 0.327],
      [0.986, 0.14],
      [0.632, 0.145],
    ],
    n,
    vertical,
  )
  g.band(steel, hub, 0.93, 1.022, 0.295, 0.139, 0.011, n, vertical)
  if (!fine) return
  for (let j = 0; j < 14; j++) {
    const a = (tau * (j + 0.19)) / 14
    nut(g, p(-0.756, a, 1.058), down, 0.029, true, j === 2 ? bronze : mill)
    const v = p(0.516, a, 1.318),
      b = p(0.621, a, 0.894)
    g.beam(j % 5 ? dog : heat, v, b, 0.039, 0.051, 0.006)
    g.beam(j % 5 ? dog : heat, v, p(0.394, a, 1.473), 0.046, 0.053, 0.005)
    nut(g, p(0.615, a, 0.92), vertical, 0.024, true)
  }
  boltRing(g, hub, vertical, 0.684, 0.48, 12, 0.018, 0.1)
}

function intake(g: Shell, fine: boolean) {
  const n = fine ? 56 : 18
  // Spun bird guard. Six forged webs bridge between the bearing carrier
  // and the lower ring so the compressor is serviceable as a unit.
  g.turn(
    shroud,
    hub,
    [
      [-1.213, 0.111],
      [-1.214, 0.222],
      [-1.182, 0.311],
      [-1.126, 0.348],
      [-0.981, 0.344],
      [-0.942, 0.284],
      [-0.942, 0.204],
      [-1.061, 0.154],
      [-1.213, 0.111],
    ],
    n,
    vertical,
  )
  g.band(mill, hub, -1.157, -1.083, 0.365, 0.313, 0.011, n, vertical)
  kingpin(g, up(-1.206), down, 0.216, fine, dog)
  g.band(zinc, hub, -0.822, -0.753, 0.927, 0.828, 0.013, n, vertical)
  for (let j = 0; j < 6; j++) {
    const a = (tau * (j + 0.221)) / 6
    const x = p(-0.986, a, 0.308),
      y = p(-0.762, a, 0.908)
    g.beam(j === 1 ? heat : dog, x, y, 0.107, 0.076, 0.009)
    g.beam(ore, add(x, [0, -0.036, 0]), add(y, [0, -0.038, 0]), 0.057, 0.141, 0.008)
    if (!fine) continue
    nut(g, p(-0.813, a, 0.891), down, 0.025, true)
    const u = p(-1.02, a, 0.419),
      v = p(-0.863, a, 0.862)
    g.pipe(steel, u, v, 0.012, 9)
  }
  const count = fine ? 8 : 4
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count,
      r = 0.347 + u * 0.477,
      d = -1.013 + 0.177 * u
    g.band(
      i === count - 1 ? heat : ore,
      hub,
      d - 0.012,
      d + 0.009,
      r + 0.014,
      r - 0.007,
      0,
      n,
      vertical,
    )
  }
  if (!fine) return
  for (let j = 0; j < 24; j++) {
    const a = (tau * (j + 0.556)) / 24
    g.pipe(black, p(-1.01, a, 0.332), p(-0.818, a, 0.883), 0.009, 8)
  }
}

const primary = 0.464,
  secondary = 0.218
function sheave(g: Shell, o: V, r: number, fine: boolean) {
  const n = fine ? 44 : 11
  g.turn(
    casting,
    o,
    [
      [1.001, 0.092],
      [1.001, r + 0.017],
      [1.022, r + 0.032],
      [1.053, r + 0.032],
      [1.066, r - 0.011],
      [1.116, r - 0.011],
      [1.128, r + 0.018],
      [1.149, r + 0.018],
      [1.164, r - 0.01],
      [1.22, r - 0.01],
      [1.23, r + 0.031],
      [1.267, r + 0.031],
      [1.283, r + 0.014],
      [1.283, r - 0.048],
      [1.241, r - 0.064],
      [1.242, 0.11],
      [1.001, 0.092],
    ],
    n,
    vertical,
  )
  g.band(mill, o, 1.227, 1.344, 0.167, 0, 0.011, n, vertical)
  g.band(shutter, o, 1.331, 1.368, 0.139, 0, 0.009, n, vertical)
  nut(g, add(o, [0, 1.368, 0]), vertical, 0.067, fine, heat)
  if (!fine) return
  for (let i = 0; i < 6; i++) {
    const a = (tau * (i + 0.111)) / 6
    if (r > 0.3) {
      const q = polar(o, vertical, 1.256, a, 0.154)
      g.beam(dog, q, polar(o, vertical, 1.261, a, r - 0.036), 0.043, 0.056, 0.008)
      socketHead(g, polar(o, vertical, 1.2825, a, r - 0.013), Y, 0.017)
    }
    socketHead(g, polar(o, vertical, 1.344, a, 0.145), Y, 0.011)
  }
}

// True common tangents keep both sides of each belt straight. The
// through section narrows into the matching vee in each pulley.
function belts(g: Shell, fine: boolean) {
  sheave(g, hub, primary, fine)
  sheave(g, drive, secondary, fine)
  const angle = Math.acos((primary - secondary) / (drive[0] - hub[0]))
  const run = (o: V, r: number, a: number, b: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => ({ o, r, t: a + ((b - a) * i) / n }))
  const path = run(hub, primary, angle, tau - angle, fine ? 41 : 9).concat(
    run(drive, secondary, -angle, angle, fine ? 26 : 7),
  )
  for (const d of [1.091, 1.191]) {
    const points = path.map(({ o, r, t }) => {
      const q = (y: number, e: number) => polar(o, vertical, d + y, t, r + e)
      return [
        q(-0.019, -0.016),
        q(-0.026, 0.024),
        q(-0.021, 0.031),
        q(0.024, 0.031),
        q(0.028, 0.023),
        q(0.021, -0.016),
      ]
    })
    for (const [i, row] of points.entries()) {
      const j = (i + 1) % points.length,
        v = points[j]
      const n: V = [Math.cos(path[i].t), 0, -Math.sin(path[i].t)]
      for (let k = 0; k < row.length; k++) {
        const h = (k + 1) % row.length
        const out = k === 2 ? n : k === 5 ? mul(n, -1) : k < 2 ? down[0] : Y
        g.face([row[k], v[k], v[h], row[h]], k === 1 || k === 3 ? black : web, out)
      }
    }
  }
  // Guard the nip at the large pulley. Keep an opening along the
  // inspection side so the matching crowns and grooves remain visible.
  sector(g, shroud, hub, vertical, 0.956, 1.326, 0.56, 0.586, 1.52, 4.857, fine ? 44 : 13)
  sector(g, casting, hub, vertical, 1.304, 1.347, 0.492, 0.611, 1.522, 4.861, fine ? 42 : 12)
  for (const s of sides) {
    const z = hub[2] + s * 0.568
    g.beam(shutter, [-0.304, 6.711, z], [0.782, 6.711, z - 0.122 * s], 0.116, 0.058, 0.009)
    g.beam(dust, [-0.301, 6.471, z], [1.711, 6.471, z - 0.176 * s], 0.094, 0.057, 0.009)
    g.beam(zinc, [-0.347, 6.479, z], [-0.347, 6.074, z], 0.074, 0.066, 0.01)
    for (let j = 0; j < 4; j++) {
      const x = -0.241 + 0.319 * j
      g.beam(
        dog,
        [x, 6.699, z - (0.113 * s * (x + 0.301)) / 1.083],
        [x, 6.481, z - (0.175 * s * (x + 0.301)) / 2.022],
        0.056,
        0.043,
        0.007,
      )
      if (fine)
        nut(
          g,
          [x, 6.706, z + s * (0.024 - (0.12 * (x + 0.304)) / 1.086)],
          s > 0 ? front : aft,
          0.017,
          true,
        )
    }
  }
}

function bridge(g: Shell, fine: boolean) {
  for (const s of sides) {
    const c = soundMount(s)
    g.box(dust, add(c, [0, -0.044, 0]), [0.716, 0.088, 2.039], 0.012)
    g.box(ore, add(c, [0, -0.093, 0]), [0.621, 0.048, 1.881], 0.011)
    for (const t of sides) {
      const z = c[2] + t * 0.754,
        x = c[0]
      const seat: V = [x, 6.991, z]
      g.band(black, seat, -0.107, 0.149, 0.176, 0, 0.014, fine ? 24 : 8, vertical)
      g.band(mill, seat, -0.011, 0.07, 0.195, 0.147, 0.009, fine ? 24 : 8, vertical)
      g.box(shutter, seat, [0.526, 0.171, 0.312], 0.024)
      g.box(casting, [x, 6.978, z], [0.36, 0.212, 0.354], 0.019)
      if (fine)
        for (const u of sides) {
          for (const dz of [0.363, 0.886])
            nut(g, [x + u * 0.297, 7.132, c[2] + t * dz], down, 0.028, true)
        }
      const end: V = [hub[0] + s * 0.427, 6.074, z]
      const at: V = [x - s * 0.159, 6.937, z]
      joist(g, s === 1 ? shutter : casting, at, end, 0.241, 0.174, 0.029)
      g.box(casting, end, [0.311, 0.203, 0.248], 0.027)
      g.band(heat, end, -0.057, 0.051, 0.139, 0, 0.013, fine ? 22 : 7, front)
      const p = add(end, [0, 0, t * 0.129])
      kingpin(g, p, t > 0 ? front : aft, 0.095, fine, zinc)
      if (fine) {
        g.beam(
          dog,
          add(end, [0, 0.031, t * 0.072]),
          add(at, [0, 0.026, t * 0.086]),
          0.038,
          0.031,
          0.006,
        )
        const lug = add(at, [0, -0.006, t * 0.107])
        g.box(zinc, lug, [0.123, 0.179, 0.064], 0.011)
        nut(g, add(lug, [0, 0, t * 0.032]), t > 0 ? front : aft, 0.022, true)
      }
    }
    // The main rail passes above the pulley rim. The two off-centre
    // ears below the horizontal rail leave a clear belt tunnel.
    joist(g, dog, [c[0], 6.999, -0.912], [c[0], 6.999, 0.827], 0.175, 0.347, 0.024)
    if (s === -1) g.box(ore, [-1.944, 6.817, -0.047], [0.344, 0.28, 1.716], 0.019)
  }
}

// An inverted induction motor with cast cooling ribs, shaft seal and
// shielded starter. A four-legged cradle supports it clear of the drive.
function motor(g: Shell, fine: boolean) {
  const n = fine ? 43 : 12
  g.turn(
    shutter,
    drive,
    [
      [-0.412, 0],
      [-0.412, 0.237],
      [-0.343, 0.318],
      [-0.283, 0.349],
      [0.496, 0.349],
      [0.586, 0.394],
      [0.661, 0.397],
      [0.728, 0.342],
      [0.773, 0.321],
      [0.817, 0.316],
      [0.849, 0.194],
      [0.919, 0.173],
      [0.947, 0.118],
      [1.066, 0.107],
      [1.066, 0],
    ],
    n,
    vertical,
  )
  g.band(dog, drive, 0.816, 0.877, 0.274, 0, fine ? 0.013 : 0, n, vertical)
  g.band(steel, drive, 0.909, 1.033, 0.126, 0, fine ? 0.018 : 0, n, vertical)
  g.band(black, drive, 0.883, 0.954, 0.172, 0.117, 0.012, n, vertical)
  g.band(casting, drive, 0.39, 0.513, 0.419, 0.313, 0.014, n, vertical)
  g.band(lacquer, drive, -0.352, -0.234, 0.419, 0.247, 0.016, n, vertical)
  const k = fine ? 23 : 15
  for (let i = 0; i < k; i++) {
    const a = (tau * (i + 0.211)) / k
    const q = polar(drive, vertical, 0.065, a, 0.357)
    g.box(i === 2 ? bronze : casting, q, [0.101, 0.688, 0.027], fine ? 0.005 : 0, [
      [Math.cos(a), 0, -Math.sin(a)],
      Y,
      [Math.sin(a), 0, Math.cos(a)],
    ])
    if (fine && i % 4 === 0)
      g.pipe(
        steel,
        polar(drive, vertical, -0.293, a, 0.411),
        polar(drive, vertical, 0.454, a, 0.411),
        0.016,
        11,
      )
  }
  g.band(ore, drive, -0.489, -0.314, 0.321, 0, fine ? 0.029 : 0, n, vertical)
  g.band(dog, drive, -0.518, -0.453, 0.337, 0.24, fine ? 0.009 : 0, n, vertical)
  const q = add(drive, [0, -0.532, 0])
  kingpin(g, q, down, 0.243, fine)
  for (const s of sides) {
    const z = drive[2] + s * 0.716
    const h = drive[2] + s * 0.424
    const foot: V = [drive[0], 6.009, h]
    g.beam(dust, foot, [drive[0], 6.932, z], 0.127, 0.164, 0.018)
    g.box(shutter, foot, [0.317, 0.184, 0.289], 0.028)
    kingpin(g, add(foot, [0, 0, s * 0.138]), s === 1 ? front : aft, 0.089, fine)
    g.beam(dog, foot, [drive[0] + 0.029, 5.187, h - 0.023 * s], 0.067, 0.058, 0.011)
    g.box(casting, [drive[0] + 0.029, 5.187, h - 0.023 * s], [0.131, 0.119, 0.098], 0.013)
    if (fine)
      for (const t of sides)
        socketHead(g, [drive[0] + t * 0.121, 6.002, h + s * 0.1445], [0, 0, s], 0.019)
    g.beam(
      shutter,
      [1.711, 6.471, hub[2] + s * 0.392],
      [1.913, 6.425, h + s * 0.178],
      0.069,
      0.072,
      0.012,
    )
  }
  // Armoured starter on the service side and a braided earth going
  // directly to the motor cap. The cable is clipped to the outer rail.
  const c: V = [2.407, 5.555, 0.007]
  g.loft(
    lacquer,
    [
      [-0.284, 0.259, 0.16, 0.037],
      [-0.196, 0.287, 0.183, 0.046],
      [0.214, 0.291, 0.191, 0.034],
      [0.266, 0.271, 0.173, 0.031],
    ],
    c,
    front,
  )
  milled(g, black, [2.409, 5.556, 0.277], 0.481, 0.277, 0.047, 0.037, 0.005)
  milled(g, shutter, [2.409, 5.556, 0.299], 0.448, 0.249, 0.032, 0.026, 0.006)
  g.box(dust, [2.319, 5.561, 0.313], [0.166, 0.121, 0.026], 0.008)
  g.box(warm, [2.546, 5.561, 0.312], [0.078, 0.018, 0.023], 0.004)
  formedTube(
    g,
    loom,
    [
      [2.428, 5.693, 0.014],
      [2.428, 6.15, 0.014],
      [2.041, 6.377, 0.463],
      [1.987, 6.963, 0.679],
    ],
    0.042,
    0.146,
    fine ? 17 : 7,
  )
  const a: V = [2.558, 5.405, 0.008],
    b: V = [2.167, 5.045, 0.063]
  g.band(zinc, [2.216, 5.042, 0.061], -0.03, 0.082, 0.041, 0, 0.004, fine ? 18 : 7, lateral)
  g.band(heat, [2.216, 5.042, 0.061], 0.071, 0.093, 0.032, 0, 0.003, fine ? 17 : 6, lateral)
  strand(
    g,
    bronze,
    bezier(a, [2.613, 4.783, 0.011], [2.413, 5.047, 0.063], b, fine ? 22 : 6),
    0.017,
    fine ? 11 : 6,
  )
  for (const q of [a, [2.428, 5.711, 0.014] as V])
    g.band(mill, q, -0.064, 0.062, 0.067, 0, 0.011, fine ? 19 : 8, vertical)
  if (!fine) return
  boltRing(g, drive, down, 0.518, 0.291, 8, 0.016, 0.27)
  boltRing(g, drive, vertical, 0.877, 0.224, 8, 0.016, 0.218)
  stamp(g, 'R3', [2.319, 5.561, 0.326], 0.054, lettering)
  for (const s of sides)
    for (const t of sides) socketHead(g, [2.409 + s * 0.187, 5.556 + t * 0.092, 0.315], Z, 0.012)
  weep(g, [2.586, 5.638, 0.315], [0.003, -0.047, 0], Z, 0.016, 78)
  scuff(g, [2.299, 5.473, 0.315], [2.389, 5.481, 0.315], Z, 0.009, 16)
}

// A dedicated intake-side sand screen. A deep opening under the armoured
// lip feeds fixed chevron louvers. The split frame also braces the lower
// siren flange against lateral loads at the end of a transit cut.
function screen(g: Shell, fine: boolean) {
  const c: V = [-2.177, 5.677, -0.087]
  for (const s of sides) {
    const z = c[2] + s * 0.701
    const a: V = [-1.899, 6.783, z],
      b: V = [-2.064, 4.849, z]
    const foot: V = [-1.244, 4.756, -0.047 + s * 0.642]
    g.beam(casting, a, b, 0.124, 0.161, 0.016)
    g.beam(shutter, b, foot, 0.147, 0.131, 0.012)
    g.beam(dog, [-1.968, 5.633, z], [-1.455, 4.788, z], 0.089, 0.078, 0.009)
    g.box(shroud, b, [0.217, 0.277, 0.241], 0.021)
    g.box(ore, foot, [0.212, 0.131, 0.183], 0.017)
    const pin = add(b, [0, 0, s * 0.121])
    kingpin(g, pin, s === 1 ? front : aft, 0.084, fine)
    if (fine) for (const t of sides) nut(g, [-1.244 + t * 0.061, 4.69, foot[2]], down, 0.021, true)
    g.loft(
      shroud,
      [
        [-0.863, 0.126, 0.065, 0.014, 0.024],
        [-0.761, 0.171, 0.067, 0.011, -0.016],
        [0.596, 0.207, 0.069, 0.016, -0.087],
        [0.736, 0.224, 0.069, 0.021, -0.021],
        [0.86, 0.183, 0.061, 0.016, 0.089],
      ],
      add(c, [0, 0, s * 0.564]),
      vertical,
    )
  }
  g.loft(
    shutter,
    [
      [-0.178, 0.285, 0.818, 0.04],
      [-0.126, 0.39, 0.834, 0.047],
      [0.046, 0.414, 0.847, 0.051],
      [0.175, 0.335, 0.733, 0.059, 0.071],
    ],
    [-2.179, 6.621, -0.041],
    vertical,
  )
  g.box(dust, [-2.181, 4.814, c[2]], [0.446, 0.139, 1.156], 0.024)
  const k = 11
  for (let i = 0; i < k; i++) {
    const y = 4.861 + 0.146 * i,
      x = -2.264 + 0.091 * Math.sin(i * 0.549)
    const q: V = [x, y, c[2]]
    g.loft(
      i === 4 ? heat : casting,
      [
        [-0.158, 0.032, 0.553, 0.011, 0.031],
        [-0.134, 0.029, 0.548, 0.009, 0.036],
        [0.019, 0.026, 0.543, 0.009, -0.016],
        [0.113, 0.024, 0.551, 0.008, 0.014],
      ],
      q,
    )
    if (fine)
      for (const t of sides)
        g.pipe(zinc, add(q, [-0.103, 0.052, 0.498 * t]), add(q, [0.083, 0.023, 0.498 * t]), 0.011, 8)
  }
  g.box(ore, [-2.224, 5.694, 0.515], [0.289, 1.332, 0.119], 0.028)
  g.box(lacquer, [-2.224, 5.694, 0.589], [0.25, 1.29, 0.068], 0.021)
  g.box(black, [-2.224, 5.777, 0.621], [0.164, 0.547, 0.025], 0.011)
  for (let j = 0; j < 5; j++) {
    const y = 5.605 + 0.082 * j
    g.beam(j === 3 ? heat : dog, [-2.289, y, 0.639], [-2.161, y, 0.639], 0.038, 0.041, 0.007)
  }
  g.box(dust, [-2.223, 6.182, 0.625], [0.164, 0.163, 0.021], 0.01)
  if (!fine) return
  stamp(g, 'C2', [-2.223, 6.182, 0.6355], 0.067, lettering)
  for (const s of sides)
    for (const y of [5.134, 5.356, 6.268]) socketHead(g, [-2.224 + 0.081 * s, y, 0.623], Z, 0.015)
  weep(g, [-2.316, 5.334, 0.623], [0.006, -0.144, 0], Z, 0.024, 89)
  scuff(g, [-2.151, 5.426, 0.623], [-2.151, 5.278, 0.623], Z, 0.011, 12)
  weld(g, [-2.142, 4.839, 0.491], [-2.062, 4.839, 0.491], Z, 0.005, 78)
}

export function chopper(g: Shell, fine: boolean) {
  compressor(g, fine)
  stator(g, fine)
  intake(g, fine)
  belts(g, fine)
  bridge(g, fine)
  motor(g, fine)
  screen(g, fine)
}
