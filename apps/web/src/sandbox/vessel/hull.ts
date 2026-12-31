import { flightPaint as p } from './finish'
import { Shell, type Coating, type V, pi, add, mul, along, X } from './geometry'
import { mix, ramp, pressureBody, resolveHull, defaultHull, type HullShape } from './shape'
import { type Skin, skin, region, outward, pressure, recess, trace } from './skin'
import { engines } from './drives'
import { aerofoils, type Moving } from './outfit'

export const bayHalf = 0.827
const aft = (a: number) => -4.874 + 1.271 * Math.sin(a) ** 2
const fore = (a: number) => 4.387 - 1.237 * Math.sin(a) ** 2
const windscreen = (a: number) => 9.866 - 0.027 * ramp(0, 0.62, a) - 4.482 * ramp(0.594, 1.184, a)
const brow = (a: number) => 10.872 - 1.763 * Math.sin(a) ** 2
const stern = () => -9.32

/** A ruled bay opening in the pressure shell. Both bay and insert use
 * the same longitudinal and circumferential datum, even after refits. */
export function bay(body: Skin): Skin {
  return (u, v, d) => {
    const a = v * bayHalf
    return body(mix(aft(a), fore(a), u), a, d)
  }
}

type Cut = (a: number) => number
function between(body: Skin, start: Cut, end: Cut, a0: number, a1: number): Skin {
  return (u, v, d) => {
    const a = mix(a0, a1, v)
    return body(mix(start(a), end(a), u), a, d)
  }
}

function crew(g: Shell, body: Skin, s: number) {
  // Narrow blast frames sweep from the forward eyebrow to the aft jamb.
  // The window itself is 34 mm below the surrounding nickel lip.
  const cuts = [0, 0.03, 0.537, 0.571, bayHalf, 1.006, 1.161, 1.217]
  for (let j = 1; j < cuts.length; j++) {
    const a = cuts[j - 1],
      b = cuts[j]
    const fn = between(body, windscreen, brow, a, b)
    const outer = outward(s, (a + b) * 0.5)
    const count = Math.max(2, Math.round((b - a) * 22))
    if (a === 0 || a === 0.537 || a === 1.161) {
      skin(g, p.graphite, fn, outer, 9, count)
      skin(g, p.polished, region(fn, [0, 1, 0.51, 0.76]), outer, 9, 2, { depth: 0.009 })
      continue
    }
    const mullion = (v: number) => mix(0.338, 0.282, (a + (b - a) * v) / 1.217)
    const ribs = [0, 0.045, -1, -2, 0.953, 1]
    const edge = (key: number, v: number) =>
      key === -1 ? mullion(v) : key === -2 ? mullion(v) + 0.041 : key
    for (let i = 1; i < ribs.length; i++) {
      const panel: Skin = (u, v, d) => fn(mix(edge(ribs[i - 1], v), edge(ribs[i], v), u), v, d)
      const h = i === 2 || i === 4
      if (h) {
        skin(g, p.canopy, panel, outer, 7, count, { depth: -0.034 })
        for (const t of [0, 1]) {
          const hit = panel(t, 0.5)
          skin(g, p.rubber, (u, v) => panel(t, u, -0.034 * v), [t ? -1 : 1, 0, 0], count, 1)
          skin(
            g,
            p.rubber,
            (u, v) => panel(u, t, -0.034 * v),
            [0, (t ? 1 : -1) * Math.sin(t ? b : a), s * (t ? -1 : 1) * Math.cos(t ? b : a)],
            7,
            1,
          )
          if (i === 4 && a === 1.006 && t === 0) {
            g.pipe(p.steel, hit, add(hit, mul(outer, 0.018)), 0.061, 10)
          }
        }
      } else {
        skin(g, p.carbon, panel, outer, 2, count)
        skin(g, i === 3 ? p.steel : p.tungsten, region(panel, [0.33, 0.68, 0, 1]), outer, 2, count, {
          depth: 0.007,
        })
      }
    }
  }
  const lip = between(body, windscreen, brow, 1.217, 1.333)
  skin(g, p.carbon, lip, outward(s, 1.277), 16, 3)
  skin(g, p.nickel, region(lip, [0.04, 0.964, 0.019, 0.133]), outward(s, 1.277), 16, 1, {
    depth: 0.012,
  })
  skin(g, p.warm, region(lip, [0.095, 0.387, 0.375, 0.553]), outward(s, 1.277), 6, 2, { depth: 0.012 })
  // Warm inspection strip is shielded by a dark anti-glare peak.
  trace(g, p.graphite, (u) => lip(mix(0.087, 0.402, u), 0.294, 0.047), 0.039, 6)
}

// Retain the underside mating surfaces when refitting the editable loft.
// The lift collars meet the keel. Farther forward the landing cassettes
// also need their outboard shoulders, below the crew glazing and nameplate.
function fittedSkin(shape: HullShape, side: number): Skin {
  const loft = pressure(pressureBody(shape), side)
  const stock = pressure(pressureBody(defaultHull), side)
  return (x, a, depth) => {
    const bank = Math.abs(x)
    const collar = ramp(0.74, 2.074, bank) * ramp(5.896, 4.353, bank) * ramp(1.91, 2.415, a)
    const saddle = ramp(1.872, 3.728, x) * ramp(1.537, 1.947, a)
    const weight = Math.max(collar, saddle)
    if (weight === 1) return stock(x, a, depth)
    const p = loft(x, a, depth)
    if (!weight) return p
    const q = stock(x, a, depth)
    return [x, mix(p[1], q[1], weight), mix(p[2], q[2], weight)]
  }
}

function pressureSkin(g: Shell, s: number, shape: HullShape) {
  const body = fittedSkin(shape, s)
  const bands = [0, 0.337, bayHalf, 1.217, 1.333, 1.742, 2.15, 2.67, pi]
  for (let j = 1; j < bands.length; j++) {
    const a = bands[j - 1],
      b = bands[j],
      o = outward(s, (a + b) * 0.5)
    const k = Math.ceil((b - a) * (a === 0.337 || a === bayHalf ? 22 : 11))
    const sheet = (m: Coating, l: Cut, r: Cut, n: number, seam = true) => {
      const fn = between(body, l, r, a, b)
      skin(g, m, fn, o, n, k, { seam })
      return fn
    }
    const flank = a >= 1.333 && a < 2.15
    const underside = a >= 2.15
    const trim = (i: Coating) => (underside ? p.shield : i)
    sheet(a < 1.217 ? p.darkTile : p.shield, stern, () => -8.734, 3)
    sheet(
      a < 1.217 ? p.nickel : p.graphite,
      () => -8.734,
      () => -8.622,
      1,
      false,
    )
    const rear = sheet(
      trim(a < 0.337 ? p.darkTile : a < bayHalf ? p.tile : p.graphite),
      () => -8.622,
      aft,
      12,
    )
    if (a < 0.337) {
      skin(g, p.carbon, region(rear, [0.167, 0.831, 0.117, 0.86]), o, 11, 3, { depth: 0.024 })
      for (let i = 0; i < 11; i++) {
        const u = 0.184 + i * 0.059
        skin(g, i === 1 ? p.zinc : p.tungsten, region(rear, [u, u + 0.029, 0.149, 0.822]), o, 1, 4, {
          depth: 0.062,
        })
      }
    }
    if (a >= bayHalf) {
      sheet(trim(a < 1.217 ? p.graphite : a < 1.333 ? p.zinc : p.darkTile), aft, fore, 21)
    }
    const shoulder = sheet(
      trim(a === 0 ? p.newTile : a < 1.217 ? p.tile : a < 1.333 ? p.graphite : p.ice),
      fore,
      windscreen,
      14,
    )
    if (a === 0.337) {
      // Curved inspection panels and a replacement under the escape hinge.
      skin(g, s > 0 ? p.grey : p.ecru, region(shoulder, [0.192, 0.743, 0.074, 0.806]), o, 8, 5, {
        seam: true,
        depth: 0.021,
      })
      skin(g, p.steel, region(shoulder, [0.722, 0.741, 0.198, 0.411]), o, 1, 3, { depth: 0.029 })
    }
    if (flank || underside) {
      sheet(trim(a < 1.74 ? p.ice : p.tile), windscreen, brow, 9)
    }
    sheet(a < 1.217 ? p.graphite : trim(p.zinc), brow, (t) => brow(t) + 0.118, 2, false)
    sheet(
      a < 1.217 ? p.tile : trim(a < 1.333 ? p.vermilion : p.grey),
      (t) => brow(t) + 0.118,
      (t) => 11.56 + 0.07 * Math.cos(t),
      8,
    )
    sheet(
      a < 1.333 ? p.darkTile : p.shield,
      (t) => 11.56 + 0.07 * Math.cos(t),
      () => 11.883,
      4,
    )
    // Forward pressure bulkhead and the structural aft wall close both ends.
    for (const x of [-9.32, 11.883]) {
      skin(
        g,
        p.graphite,
        (u, v) => [x, ...mul(body(x, mix(a, b, v)), u).slice(1)] as V,
        mul(X, Math.sign(x)),
        2,
        k,
      )
    }
  }
  // Seat the forward pitch actuator in a metal-lined scallop behind
  // the bowed pressure glass. Its actual bell belongs to the RCS rig.
  const socketCap = region(body, [8.408, 9.795, 0.214, 0.668])
  skin(g, p.carbon, socketCap, outward(s, 0.43), 10, 6, { depth: 0.018 })
  skin(g, p.zinc, region(socketCap, [0.117, 0.971, 0.084, 0.926]), outward(s, 0.43), 9, 6, {
    depth: 0.034,
    seam: true,
  })
  trace(g, p.steel, (u) => socketCap(0.112, 0.083 + u * 0.817, 0.036), 0.028, 7)
  const socket = bay(body)
  recess(g, p.graphite, socket, outward(s, 0.382), 24, 11, -0.824)
  // The recessed seat bears the locking shoes for all mission inserts.
  const side = region(socket, [0, 1, 0.934, 1])
  skin(g, p.steel, side, outward(s, 0.785), 24, 2, { depth: -0.014 })
  skin(g, p.polished, region(side, [0, 1, 0.241, 0.363]), outward(s, 0.785), 24, 1, { depth: -0.003 })
  crew(g, body, s)
  const title = region(body, [5.88, 8.68, 1.361, 1.567])
  skin(g, p.ice, title, outward(s, 1.46), 14, 4, { mark: { row: 0, reverse: s < 0 }, depth: 0.026 })
  const stripe = region(body, [3.28, 7.864, 1.611, 1.637])
  skin(g, p.vermilion, stripe, outward(s, 1.61), 18, 1, { depth: 0.02 })
  // Recessed annular inspection socket and its fastened pressure flange.
  const mount = body(5.187, 1.359)
  const normal = outward(s, 1.359),
    axis = along([0, 0, 0], normal)
  g.band(p.graphite, mount, -0.09, 0.047, 0.352, 0, 0.021, 24, axis)
  g.band(p.zinc, mount, 0.035, 0.073, 0.291, 0.22, 0.012, 24, axis)
  g.band(p.tungsten, mount, 0.044, 0.061, 0.192, 0, 0.006, 16, axis)
  g.band(p.shadow, mount, 0.059, 0.067, 0.136, 0.091, 0.002, 16, axis)
  for (let j = 0; j < 6; j++) {
    const a = (j * pi) / 3 + 0.077 * s
    const at = add(mount, add(mul(axis[1], 0.259 * Math.cos(a)), mul(axis[2], 0.259 * Math.sin(a))))
    g.band(p.shadow, at, 0.071, 0.077, 0.019, 0, 0, 6, axis)
  }
  // Paired separation brakes and the yellow release key are flush with the skin.
  const hinge = region(body, [5.784, 6.745, 1.734, 1.934])
  skin(g, p.graphite, hinge, outward(s, 1.731), 5, 3, { depth: 0.023 })
  skin(g, p.zinc, region(hinge, [0.043, 0.663, 0.041, 0.943]), outward(s, 1.731), 3, 3, {
    depth: 0.033,
  })
  for (const u of [0.174, 0.43, 0.73]) {
    trace(g, u === 0.73 ? p.amber : p.steel, (v) => hinge(u, mix(0.063, 0.93, v), 0.062), 0.031, 5)
  }
  // Locking catch and cable tunnel on either side of the dorsal bay.
  const tunnel = region(socket, [0.093, 0.783, 0.921, 0.984])
  trace(g, p.graphite, (u) => tunnel(u, 0.314, 0.019), 0.061, 15)
  trace(g, p.zinc, (u) => tunnel(u, 0.613, 0.019), 0.024, 15)
  for (const t of [0.09, 0.21, 0.255, 0.684, 0.768, 0.922]) {
    trace(g, p.steel, (u) => tunnel(t + u * 0.015, 0.312, 0.019), 0.069, 2)
  }
}

// This order matches the flight model's hinge lines and detached parts.
export const hullParts = ['flight chassis', 'left elevon', 'right elevon', 'left rudder', 'right rudder'] as const
export function flightHull(shape: HullShape) {
  const body = new Shell(true)
  const side = () => ({ elevon: new Shell(true), rudder: new Shell(true) })
  const left = side(), right = side()
  chassis(body, shape, [left, right])
  return [body, left.elevon, right.elevon, left.rudder, right.rudder]
}

/** `moving` takes the control surfaces of the left and the right side. */
export function chassis(g: Shell, input?: Partial<HullShape>, moving?: readonly [Moving, Moving]) {
  const shape = resolveHull(input)
  for (const s of [-1, 1]) {
    pressureSkin(g, s, shape)
    aerofoils(g, s, shape, moving?.[s < 0 ? 0 : 1])
  }
  engines(g, shape)
  const nose: V = [0, 0, 0]
  // Docking probe is recessed, with captured rollers and independent
  // latches. The collar at x=12 remains the shared axial docking datum.
  g.band(p.graphite, nose, 11.763, 11.928, 1.103, 0.62, 0.033, 48)
  g.band(p.steel, nose, 11.907, 11.945, 1.069, 0.918, 0.009, 48)
  g.band(p.darkTile, nose, 11.886, 11.953, 0.97, 0.891, 0.013, 48)
  g.band(p.shadow, nose, 11.873, 11.9, 0.908, 0, 0.006, 48)
  g.band(p.tungsten, nose, 11.895, 11.959, 0.843, 0.725, 0.019, 48)
  g.band(p.polished, nose, 11.94, 11.976, 0.753, 0.733, 0.005, 48)
  g.band(p.carbon, nose, 11.895, 11.914, 0.606, 0.143, 0.014, 40)
  g.band(p.steel, nose, 11.9, 11.939, 0.374, 0.188, 0.014, 36)
  g.band(p.shadow, nose, 11.901, 11.931, 0.191, 0, 0, 24)
  for (let i = 0; i < 18; i++) {
    const a = (i * pi) / 9 + 0.097
    const pad: V = [0, 0.998 * Math.cos(a), 0.998 * Math.sin(a)]
    g.band(p.carbon, pad, 11.942, 11.96, 0.043, 0, 0, 7)
    if (i % 3 === 0) g.band(p.polished, pad, 11.957, 11.989, 0.031, 0, 0.004, 6)
    if (i % 3 !== 1) continue
    const jaw = (m: Coating, x: number, y: number, r: number, h: number, d: number) =>
      g.turn(
        m,
        nose,
        [
          [x, h],
          [x, r],
          [y, r],
          [y, h],
          [x, h],
        ],
        4,
        undefined,
        a - d,
        a + d,
      )
    jaw(p.steel, 11.914, 11.977, 0.836, 0.488, 0.134)
    jaw(p.graphite, 11.967, 12, 0.718, 0.532, 0.112)
    jaw(i % 2 ? p.hazard : p.nickel, 11.991, 12, 0.612, 0.581, 0.071)
  }
}
