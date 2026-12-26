import { seating, seatPitch } from '../districts/furniture'
import type { V } from '../vessel/geometry'
import type { Yard, Pose } from '../port/fabrication'
import { type Works, tile } from '../port/kit'
import { legend, label } from '../port/legends'
import { frost, railStops } from '../port/arcticPlan'
import { outfit, type Station } from '../port/groundOps'
import {
  Rig,
  signs,
  steel,
  iron,
  graphite,
  metal,
  glass,
  alloy,
  brass,
  ivory,
  amber,
  signal,
  up,
} from '../motorpool/shop'
import { covered, lines } from './bores'

// Longitudinal centres of the cabins. Each boarding module serves exactly
// two doors at their actual offsets, measured from the same rail datum.
export const pitch = 23.62
export const threshold = 7.19
const floor = 1.166
const slate = 0x39474a,
  stone = 0x827d70,
  teal = 0x2c5558,
  ruby = 0xb45832
const inward: V = [-1, 0, 0],
  down: V = [0, -1, 0]

function lining(g: Works) {
  // Only the continuous roll-formed pieces stretch with the section.
  // Expansion frames and boarding fixtures retain real-world dimensions.
  g.box(graphite, [0, 6.624, 0], [20.351, 0.571, 100])
  for (const s of signs) {
    g.box(slate, [s * 9.986, 2.714, 0], [0.423, 7.637, 100])
    g.box(iron, [s * 9.321, -0.177, 0], [1.31, 1.685, 100])
    g.box(steel, [s * 8.546, 6.187, 0], [2.74, 0.427, 100])
    g.box(iron, [s * 6.934, 6.258, 0], [0.428, 0.351, 100])
    g.box(teal, [s * 9.657, 3.711, 0], [0.319, 1.121, 100])
    g.box(alloy, [s * 9.687, 1.671, 0], [0.223, 0.158, 100])
  }
}

function portal(g: Works, near: boolean) {
  const r = new Rig(g, 'carrier', { detail: near ? 'near' : 'road' })
  r.box(iron, 0, 6.129, 0, 20.33, 1.329, 1.211, 0.117)
  for (const s of signs) {
    const x = s * 9.584
    r.box(steel, x, 2.387, 0, 1.176, 6.912, 1.233, 0.117)
    r.beam(steel, [s * 9.465, 4.187, 0], [s * 7.726, 5.961, 0], 0.749, 1.236)
    r.box(slate, s * 4.268, 5.717, 0, 6.191, 0.684, 1.302, 0.081)
    r.strip([s * 2.998, 5.367, 0], [s * 5.673, 5.367, 0], down, 0.259)
    g.lamp([s * 4.151, 5.249, 0], 0xd9e1d1, 6.17, -0.67)
    for (const t of signs) {
      const p = s * 7.244
      r.box(ruby, p, 6.101, t * 0.623, 1.613, 1.196, 0.207, 0.067)
      r.box(steel, s * 3.228, 6.432, t * 0.637, 6.713, 0.438, 0.238, 0.032)
      r.strip([s * 6.839, 5.773, 0.741 * t], [s * 7.651, 5.773, 0.741 * t], [0, 0, t], 0.079, signal)
      if (!near) continue
      for (let i = -1; i <= 1; i++) {
        r.screw([p + i * 0.605, 6.451, t * 0.732], [0, 0, t], 0.051)
        r.box(iron, s * (9.496 + i * 0.216), 3.139, t * 0.626, 0.088, 2.971, 0.063, 0.011)
      }
    }
    if (!near) continue
    for (const t of signs) {
      r.pipe(brass, [s * 9.239, 0.948, 0.719 * t], [s * 9.239, 4.415, 0.719 * t], 0.086, 11)
      for (const h of [1.426, 2.326, 3.981])
        r.pipe(iron, [s * 9.239, h, 0.719 * t], [s * 9.239, h + 0.08, 0.719 * t], 0.112, 12)
    }
  }
}

/** A deep canopy with an illuminated sign in a recessed return. At
 * Frost the hall roof is much higher and needs extra suspension rods. */
function canopy(r: Rig, edge: number, z: number) {
  const x = edge + 1.399
  const y = r.frost ? 5.656 : 5.168
  const ceiling = r.frost ? 12.539 : 6.097
  const s = Math.sign(z)
  for (const hand of signs) {
    const v = z + hand * 2.211
    r.box(steel, x, (y + ceiling) * 0.5, v, 0.137, ceiling - y, 0.162, 0.027)
    r.box(iron, x, y + 0.389, v, 0.392, 0.591, 0.344, 0.042)
    if (r.near) r.pipe(alloy, [x, y + 0.612, v], [x, ceiling, v], 0.107, 14)
  }
  r.box(slate, x, y, z, 1.771, 0.398, 6.694, 0.133)
  r.box(iron, x, y - 0.211, z, 1.211, 0.263, 6.206, 0.092)
  for (const h of signs)
    r.strip([x + 0.367 * h, y - 0.354, z - 2.806], [x + 0.367 * h, y - 0.354, z + 2.806], down, 0.147)
  r.g.lamp([x, y - 0.584, z], 0xffdba3, 6.27, -0.92)
  const dz = z + s * 2.133
  r.box(iron, x, y - 0.711, dz, 2.36, 0.792, 0.236, 0.071)
  for (const h of signs) {
    const a = dz + h * 0.169
    legend(r.g.g, h * s > 0 ? label.transit : label.wayOut, [x, y - 0.702, a], 2.037, 0.486, 0.71, [
      h,
      0,
      0,
    ])
    if (!r.near) continue
    for (const v of signs) {
      r.box(alloy, x, y - 0.701 + 0.319 * v, a, 2.183, 0.067, 0.133, 0.014)
      r.box(steel, x + v * 1.061, y - 0.701, a, 0.069, 0.616, 0.127, 0.011)
    }
  }
}

// The local +X axis runs away from the track on both sides. A solid
// sill and compression doors open to the station behind the liner.
function exits(r: Rig) {
  const x = 9.264
  r.box(iron, x + 0.228, 2.871, 0, 0.656, 3.489, 4.731, 0.133)
  for (const t of signs) {
    const z = 0.921 * t
    r.cheek(
      steel,
      -1,
      x - 0.111,
      [
        [z - 0.892, 1.17],
        [z - 0.892, 3.575],
        [z - 0.714, 3.784],
        [z + 0.711, 3.784],
        [z + 0.892, 3.575],
        [z + 0.892, 1.17],
      ],
      0.094,
      0.03,
      metal,
      0.111,
    )
    r.cheek(
      0x385860,
      -1,
      x - 0.18,
      [
        [z - 0.647, 2.364],
        [z - 0.647, 3.486],
        [z + 0.652, 3.486],
        [z + 0.652, 2.225],
        [z - 0.516, 2.225],
      ],
      0.077,
      0.022,
      glass,
      0.162,
    )
    r.box(teal, x - 0.171, 2.65, t * 2.047, 0.266, 2.994, 0.293, 0.081)
    r.strip([x - 0.334, 2.466, t * 2.038], [x - 0.334, 3.197, t * 2.038], inward, 0.071)
    if (!r.near) continue
    for (const h of [1.379, 1.917, 3.657]) r.screw([x - 0.119, h, z + 0.671 * t], inward, 0.033)
    r.pipe(alloy, [x - 0.227, 2.082, z - 0.619], [x - 0.227, 2.082, z + 0.619], 0.032, 10)
    r.box(iron, x + 0.244, 2.499, t * 4.131, 0.338, 1.881, 2.318, 0.159)
    r.g.face(tile.vent, x + 0.066, 2.498, t * 4.131, 2.036, 1.461, -1, 0x808789)
  }
  // Continuous handrail along the walls outside the loading zone.
  for (const side of signs) {
    const y = 2.232,
      a = side * 5.604,
      b = side * 10.519
    r.pipe(alloy, [9.469, y, a], [9.469, y, b], 0.048, r.near ? 13 : 6)
    for (const v of [a, (a + b) * 0.5, b]) r.pipe(steel, [9.469, y, v], [9.851, y, v], 0.052, 9)
    if (!r.near) continue
    const z = side * 8.061
    r.box(iron, 9.626, 3.131, z, 0.264, 1.362, 3.698, 0.103)
    r.box(slate, 9.467, 3.127, z, 0.121, 1.137, 3.486, 0.069)
    for (const t of signs) {
      r.screw([9.38, 3.398, z + t * 1.571], inward, 0.036)
      r.screw([9.38, 2.727, z + t * 1.571], inward, 0.036)
    }
    legend(
      r.g.g,
      side > 0 ? label.baggage : label.wayOut,
      [9.349, 3.139, z],
      2.66,
      0.642,
      0.429,
      [0, 0, 1],
    )
  }
  r.box(ruby, x - 0.103, 4.174, 0, 0.876, 0.646, 4.744, 0.077)
  legend(r.g.g, label.stairs, [x - 0.583, 4.168, 0], 2.167, 0.512, 0.44, [0, 0, 1])
}

function platform(g: Works, polar: boolean, near: boolean) {
  const r = new Rig(g, 'carrier', { detail: near ? 'near' : 'road', site: polar ? 'frost' : 'range' })
  const edge = polar ? 8.698 : 6.648
  const end = polar ? 15.191 : 9.769
  const h = polar ? -0.391 : 0.562
  r.box(stone, (edge + end) * 0.5, (h + floor) * 0.5, 0, end - edge, floor - h, pitch)
  r.box(slate, edge + 0.03, (h + floor - 0.173) * 0.5, 0, 0.18, floor - h - 0.173, pitch, 0.03)
  r.box(alloy, edge + 0.093, floor - 0.061, 0, 0.299, 0.126, pitch, 0.016)
  r.box(amber, edge + 0.629, floor + 0.009, 0, 0.133, 0.024, pitch, 0.006)
  if (polar) {
    // Nine broad raking treads reach the original concourse at y = 61.18.
    for (let i = 0; i < 9; i++) {
      const y = floor - ((i + 1) * (floor + 0.351)) / 9
      const x = end + (i + 0.5) * 0.396
      r.box(stone, x, y - 0.097, 0, 0.396, 0.194, pitch)
      r.box(ruby, x + 0.158, y - 0.031, 0, 0.078, 0.071, pitch)
    }
    if (near) {
      r.hose(
        alloy,
        [
          [end - 0.277, floor, 0],
          [end - 0.277, floor + 0.968, 0],
          [end - 0.136, floor + 1.077, 0],
          [end + 0.109, floor + 1.077, 0],
          [end + 3.563, 0.768, 0],
          [end + 3.909, 0.768, 0],
          [end + 4.044, 0.667, 0],
          [end + 4.044, -0.351, 0],
        ],
        0.058,
        13,
      )
      r.pipe(steel, [end + 1.774, 0.241, 0], [end + 1.774, 1.495, 0], 0.052, 12)
    }
  } else exits(r)
  for (const t of signs) {
    const z = threshold * t
    canopy(r, edge, z)
    r.box(iron, edge + 0.088, floor - 0.043, z, 0.307, 0.138, 2.467, 0.031)
    r.strip(
      [edge + 0.071, floor + 0.043, z - 1.091],
      [edge + 0.071, floor + 0.043, z + 1.091],
      up,
      0.076,
      signal,
    )
    if (!near) continue
    for (const side of signs) {
      const v = z + 1.372 * side
      r.box(ivory, edge + 1.651, floor + 0.017, v, 1.898, 0.019, 0.098, 0.004)
      r.box(ivory, edge + 2.619, floor + 0.017, v + 0.217 * side, 0.093, 0.019, 0.497, 0.004)
      for (let i = 0; i < 11; i++) {
        const u = edge + 0.779 + i * 0.177
        r.box(amber, u, floor + 0.021, v + side * 0.245, 0.089, 0.023, 0.258, 0.005)
      }
    }
    g.roof(tile.grating, edge + 2.135, floor + 0.035, z, 0.936, 2.048, 0x74797a)
  }
  if (!near) return
  for (let i = -31; i <= 31; i++) {
    const z = i * 0.374
    if (Math.abs(Math.abs(z) - threshold) < 1.5) continue
    r.box(steel, edge + 0.38, floor + 0.009, z, 0.29, 0.028, 0.062, 0.007)
    if (i % 3 === 0) r.screw([edge + 0.134, floor + 0.008, z], up, 0.023)
  }
}

// The boarding deck ends above the running structure. A recessed
// traction cabinet and a wrap-around guard close each drop.
function stopEnd(g: Works, polar: boolean, near: boolean) {
  const r = new Rig(g, 'carrier', { site: polar ? 'frost' : 'range', detail: near ? 'near' : 'road' })
  const edge = polar ? 8.698 : 6.648,
    end = polar ? 15.191 : 8.964
  const count = polar ? 5 : 2
  const width = end - edge - 0.416
  const reach = (polar ? 3.5 : 1.5) * pitch
  for (const t of signs) {
    const z = t * (reach - (polar ? 0.178 : 0.437))
    const x = edge + 0.278
    for (let i = 0; i <= count; i++) {
      const a = x + (width * i) / count
      r.box(iron, a, floor + 0.537, z, 0.108, 1.147, 0.129, 0.016)
      r.box(steel, a, floor + 0.056, z, 0.231, 0.142, 0.231, 0.024)
      if (i === 0) {
        r.box(ruby, a, floor + 1.167, z, 0.229, 0.374, 0.244, 0.034)
        r.strip([a - 0.063, floor + 1.37, z], [a + 0.063, floor + 1.37, z], up, 0.113, signal)
        g.lamp([a, floor + 1.399, z], 0xff913b, 0.682)
      }
      if (i === count || !near) continue
      const d = width / count
      r.box(slate, a + d * 0.5, floor + 0.412, z, 0.885 * d, 0.531, 0.081, 0.034)
      r.box(alloy, a + d * 0.5, floor + 0.723, z, 0.876 * d, 0.061, 0.089, 0.012)
      if (i === 0 || i === count - 1)
        legend(
          g.g,
          label.warning,
          [a + d * 0.5, floor + 0.417, z + t * 0.076],
          0.681 * d,
          0.176 * d,
          0,
          [t, 0, 0],
        )
      for (const s of signs) r.screw([a + s * 0.071, floor + 0.129, z], up, 0.024)
    }
    for (const h of [0.809, 1.105])
      r.pipe(
        h > 1 ? alloy : steel,
        [x, floor + h, z],
        [x + width, floor + h, z],
        h > 1 ? 0.064 : 0.039,
        near ? 13 : 5,
      )
    if (!polar) continue
    for (const s of signs) {
      const a = edge + 3.22 + s * 1.54
      r.box(iron, a, 0.407, reach * t, 2.994, 1.177, 0.011)
      r.box(slate, a, 0.423, (reach + 0.03) * t, 2.692, 0.884, 0.079, 0.021)
      if (!near) continue
      r.end(tile.vent, alloy, a, 0.432, (reach + 0.079) * t, 2.39, 0.647, t)
      for (const side of signs) {
        r.box(alloy, a + 1.429 * side, 0.474, (reach + 0.042) * t, 0.093, 1.173, 0.177, 0.019)
        for (const h of [0.098, 0.822])
          r.screw([a + 1.429 * side, h, (reach + 0.135) * t], [0, 0, t], 0.03)
      }
    }
  }
}

function seatRow(g: Works, near: boolean) {
  // The district row includes the first 161 mm of its foundation.
  // Seat and foot heights align with the step nosing, with a clear
  // 1.4 m rear aisle at the stair landing.
  if (near) {
    seating(g.g, 0, 0, true)
    return
  }
  g.box(iron, [0, 0.449, 0], [3.429, 0.136, 0.149])
  for (const s of signs) g.box(steel, [1.271 * s, 0.31, 0], [0.216, 0.344, 0.344])
  for (let i = -2; i <= 2; i++) {
    const x = i * seatPitch
    g.box(teal, [x, 0.628, -0.04], [0.616, 0.132, 0.46])
    g.beam(slate, [x, 0.577, 0.162], [x, 1.281, 0.339], 0.618, 0.141)
  }
}

export function platforms(y: Yard, polar: boolean) {
  const stations: Pose[] = []
  const bays: Pose[] = [],
    ends: Pose[] = [],
    benches: Pose[] = []
  const crew: Station[] = []
  if (polar) {
    for (const [i, [x, z]] of railStops.entries())
      stations.push([x, frost.railway.h + 0.531, z, i < 2 ? 0 : 1])
  } else {
    const shells: Pose[] = []
    const frames: Pose[] = []
    for (const line of lines) {
      const { x, z, bed, east, stops } = line
      const place = (d: number): Pose => (east ? [d, bed, z, 1] : [x, bed, d, 0])
      for (const [a, b] of covered(line)) {
        const pose = place((a + b) * 0.5)
        pose[6] = (b - a) / 100
        shells.push(pose)
        frames.push(place(a + 0.688), place(b - 0.688))
      }
      for (const d of stops) stations.push(place(d))
    }
    y.order('Express • lining', lining, ...shells)
    y.order('Express • portal', (g) => portal(g, false), ...frames)
    y.detail('Express • portal', (g) => portal(g, true), 84)
  }
  const count = polar ? 3 : 1
  for (const [i, [x, h, z, turn = 0]] of stations.entries()) {
    for (const hand of signs) {
      const side = turn + (hand > 0 ? 0 : 2)
      const a = side * Math.PI * 0.5,
        c = Math.round(Math.cos(a)),
        s = Math.round(Math.sin(a))
      ends.push([x, h, z, side])
      if (polar)
        for (let j = -2; j <= 2; j += 2) {
          const u = 13.199,
            v = j * pitch + (j === 0 ? 2.902 : -2.802)
          benches.push([x + c * u + s * v, h + floor - 0.161, z - s * u + c * v, side + 1])
        }
      for (let j = -count; j <= count; j++) bays.push([x + s * j * pitch, h, z + c * j * pitch, side])
      const u = polar ? 11.716 : 8.343,
        v = (((7 * i + hand * 2) % 3) - 1) * pitch + hand * 3.72
      if ((i + hand) % 3 !== 0 && !(i === 0 && hand < 0))
        crew.push([
          'crew',
          x + c * u + s * v,
          h + floor,
          z - s * u + c * v,
          side - 0.934 + 0.21 * Math.sin(i),
          i * 3 + hand,
        ])
    }
  }
  y.order('Express • boarding', (g) => platform(g, polar, false), ...bays)
  y.detail('Express • boarding', (g) => platform(g, polar, true), 72)
  y.order('Express • end guard', (g) => stopEnd(g, polar, false), ...ends)
  y.detail('Express • end guard', (g) => stopEnd(g, polar, true), 149)
  if (benches.length) {
    y.order('Express • seating', (g) => seatRow(g, false), ...benches)
    y.detail('Express • seating', (g) => seatRow(g, true), 76)
  }
  outfit(y, polar ? 'frost' : 'range', crew)
}
