import { specify, standardOf } from '../../citykit/letterpress/measure'
import { type Works } from '../../port/kit'
import { course, type Pose, slab, type Yard } from '../../port/fabrication'
import { Rig, alloy, carbon, gasket, graphite, metal, signs, steel, up } from '../../motorpool/shop'
import { letters } from '../../frontage/sign'
import type { Bearing } from './bearings'
import { blue, brass, iron, oxide, silver, slate } from './structure'

const stone = 0xa39e8f,
  schist = 0x696a61
const zero: [number, number, number] = [0, 0, 0]

// Every pier uses a common cast-in socket at the shoulder and toe.
// Only the continuous centre extrusion changes height.
function bed(g: Works) {
  course(g, schist, zero, [0, 1.59, 2.674, 0.476], [1, 1.493, 2.572, 0.414])
}

function toe(g: Works, detail: boolean) {
  course(
    g,
    stone,
    zero,
    [-0.01, 1.506, 2.608, 0.432],
    [0.41, 1.462, 2.553, 0.435],
    [0.672, 1.226, 2.262, 0.371],
  )
  slab(g, slate, [0, 0.743, 0], [2.32, 0.185, 4.342], 0.379)
  if (!detail) return
  const r = new Rig(g, 'carrier', { detail: 'near' })
  slab(g, iron, [0, 0.677, 0], [2.418, 0.056, 4.453], 0.376)
  for (const side of signs) {
    const s = side
    for (const v of [0.53, 1.595])
      for (const t of signs) {
        const x = s * 1.062,
          z = t * v
        r.disc(
          alloy,
          [x, 0.822, z],
          up,
          [
            [0, 0.092],
            [0.055, 0.092],
            [0.066, 0.079],
            [0.066, 0],
          ],
          12,
        )
        r.disc(
          iron,
          [x, 0.883, z],
          up,
          [
            [0, 0.069],
            [0.062, 0.069],
            [0.071, 0.054],
            [0.071, 0],
          ],
          6,
        )
      }
    // Below the splice, a side entry gives access to the drainage leg
    // and fibre tray without removing the cast concrete shell.
    const z = s * 2.555
    r.shield(
      iron,
      s,
      z,
      [
        [-0.897, 0.063],
        [0.897, 0.063],
        [0.897, 0.432],
        [-0.897, 0.432],
      ],
      0.134,
      0.015,
      carbon,
      0.044,
    )
    for (let j = -5; j <= 5; j++) {
      r.beam(
        slate,
        [j * 0.143 - 0.047, 0.076, z + 0.033 * s],
        [j * 0.143 + 0.03, 0.424, z + 0.033 * s],
        0.04,
        0.091,
      )
    }
    for (const t of signs) {
      r.socket(brass, [t * 0.816, 0.231, z + 0.023 * s], [0, 0, s], 0.057)
      r.box(steel, t * 1.338, 0.186, 1.782 * s, 0.351, 0.229, 0.492, 0.046)
      r.strip([t * 1.52, 0.185, 1.619 * s], [t * 1.52, 0.185, 1.944 * s], [t, 0, 0], 0.06)
    }
  }
}

function shaft(g: Works, detail: boolean) {
  // Recessed graphite spine and twin cast fins. Their chamfers continue
  // to the Y of the crosshead. A chase either side contains the drains.
  slab(g, slate, [0, 0.5, 0], [1.095, 1, 2.674], 0.113)
  for (const s of signs) {
    course(
      g,
      stone,
      zero,
      [0, 0.921, 0.759, 0.23, 0, s * 1.164],
      [1, 0.839, 0.661, 0.198, 0, s * 1.166],
    )
    if (!detail) continue
    // The mast geometry will be stretched in Y. Keep it to constant
    // profiles, with transverse clamps attached at the fixed joints.
    for (const u of [-0.212, 0, 0.223]) {
      const x = 0.671 * s
      g.pipe(u === 0 ? brass : alloy, [x, 0, u], [x, 1, u], u === 0 ? 0.101 : 0.074, 14)
    }
    g.box(steel, [s * 0.586, 0.5, 0], [0.141, 1, 0.741])
    for (const t of signs)
      course(
        g,
        schist,
        zero,
        [0, 0.036, 0.178, 0.021, t * 0.899, s * 1.015],
        [1, 0.036, 0.166, 0.021, t * 0.814, s * 1.016],
      )
  }
}

function saddle(g: Works, detail: boolean) {
  // Coordinates relative to rail top. Two independent bearings sit on
  // a load-spreading fork, under the keel of the ribbed guideway.
  course(
    g,
    stone,
    zero,
    [-4.521, 0.886, 1.871, 0.295],
    [-4.14, 0.901, 2.025, 0.295],
    [-3.109, 1.119, 4.43, 0.406],
    [-2.753, 1.093, 4.43, 0.362],
  )
  for (const s of signs) {
    slab(g, iron, [0, -2.423, 1.753 * s], [1.929, 0.676, 1.294], 0.135)
    g.box(blue, [0, -2.874, 4.411 * s], [1.44, 0.268, 0.176])
    g.lamp([0, -2.963, 4.577 * s], 0xffdfac, 3.67, -0.93)
  }
  if (!detail) return
  const r = new Rig(g, 'carrier', { detail: 'near' })
  slab(g, slate, [0, -2.76, 0], [2.171, 0.085, 8.593], 0.371)
  slab(g, blue, [0, -4.439, 0], [1.907, 0.223, 3.937], 0.341)
  for (const s of signs) {
    const h = 1.753 * s
    for (let i = 0; i < 4; i++)
      slab(g, i === 3 ? alloy : steel, [0, -2.651 + 0.125 * i, h], [2.002, 0.048, 1.42], 0.136)
    // Sloped web inserts and inspection sockets follow the offset cast
    // surface. The long dark return is a channel for the collector pipe.
    for (const t of signs) {
      const near = 0.91 * t,
        far = 1.134 * t
      r.panel(
        blue,
        [
          [near, -4.179, 1.461 * s],
          [near, -4.179, 1.092 * s],
          [far, -2.933, 1.883 * s],
          [far, -2.933, 3.591 * s],
        ],
        [t, 0, 0],
        0.102,
        0.026,
        metal,
        0.083,
      )
      r.beam(steel, [near, -4.223, 1.628 * s], [far, -3.046, 3.827 * s], 0.121, 0.112)
      r.socket(alloy, [far, -2.982, 3.818 * s], [t, 0, 0], 0.092)
      r.socket(alloy, [near, -4.19, 1.75 * s], [t, 0, 0], 0.062)
    }
    // An asymmetric service hood sheds rain and shields the line light.
    const z = 4.496 * s
    r.box(graphite, 0, -2.913, z, 1.27, 0.209, 0.11, 0.041)
    r.box(alloy, 0, -2.798, z, 1.377, 0.046, 0.224, 0.014)
    r.strip([-0.553, -2.937, z + 0.061 * s], [0.553, -2.937, z + 0.061 * s], [0, 0, s], 0.08)
    r.strip([-0.527, -3.026, z], [0.527, -3.026, z], [0, -1, 0], 0.063)
    for (const t of signs) r.screw([t * 0.67, -2.915, z + 0.011 * s], [0, 0, s], 0.034)
    const x = s * 0.974
    r.box(gasket, x, -3.685, 0, 0.237, 0.691, 1.428, 0.078)
    for (const t of signs) {
      r.hose(
        alloy,
        [
          [s * 0.664, -4.65, t * 0.198],
          [s * 0.779, -4.411, t * 0.211],
          [s * 1.146, -4.084, t * 0.213],
          [s * 1.201, -3.83, t * 0.216],
          [s * 1.204, -3.418, t * 0.216],
          [s * 1.179, -3.18, t * 0.331],
          [s * 0.864, -2.895, t * 0.466],
        ],
        0.074,
        14,
      )
    }
    r.box(slate, s * 1.199, -3.671, 0, 0.197, 0.21, 0.881, 0.046)
    for (const t of signs) r.screw([s * 1.297, -3.665, 0.337 * t], [s, 0, 0])
  }
}

function pod(g: Works) {
  const r = new Rig(g, 'carrier', { detail: 'near' })
  // A lockable inspection panel sits in the shadow of the shaft. No
  // fittings are stretched with pier height.
  r.box(graphite, 0.89, 1.612, 0, 0.301, 1.328, 0.836, 0.048)
  r.cheek(
    blue,
    1,
    1.076,
    [
      [-0.38, 1.01],
      [0.38, 1.01],
      [0.38, 2.198],
      [0.215, 2.279],
      [-0.38, 2.279],
    ],
    0.064,
    0.014,
    metal,
    0.046,
  )
  r.box(iron, 1.084, 1.941, 0.013, 0.043, 0.399, 0.578, 0.019)
  letters(g, 'AC', [1.109, 2.008, 0.018], [0, 0, -1], [0, -1, 0], 0.115, silver, false, standardOf(g))
  letters(g, 'TR2', [1.109, 1.864, 0.018], [0, 0, -1], [0, -1, 0], 0.056, brass, false, standardOf(g))
  for (let j = 0; j < 6; j++) r.box(iron, 1.076, 1.169 + j * 0.043, 0.012, 0.032, 0.021, 0.528, 0.008)
  for (const side of signs) {
    r.screw([1.077, 1.077, 0.31 * side], [1, 0, 0])
    r.screw([1.077, 2.157, 0.31 * side], [1, 0, 0])
    r.box(alloy, 1.079, 1.551, 0.281 * side, 0.072, 0.16, 0.039, 0.011)
  }
}

function crown(g: Works) {
  slab(g, schist, [0, -4.275, 0], [2.346, 0.748, 8.326], 0.238)
  slab(g, slate, [0, -3.315, 0], [1.609, 1.201, 8.174], 0.101)
  slab(g, stone, [0, -2.543, 0], [2.413, 0.386, 8.399], 0.208)
  for (const s of signs) {
    g.box(oxide, [0, -3.139, 3.89 * s], [1.744, 1.7, 0.244])
    g.lamp([0, -3.211, 4.062 * s], 0xffc572, 3.02, -0.93)
  }
}

export function viaduct(yard: Yard, supports: Bearing[][]) {
  const sockets: Pose[] = [],
    bases: Pose[] = [],
    shafts: Pose[] = [],
    caps: Pose[] = [],
    bearings: Pose[] = [],
    bridges: Pose[] = []
  for (const line of supports)
    for (const { at, feet } of line) {
      const q = (-2 * Math.atan2(at.s, at.c)) / Math.PI
      for (const { x, z, bottom, level } of feet) {
        sockets.push([x, bottom, z, q, 1, level - bottom, 1])
        bases.push([x, level, z, q])
        const h = level + 0.783
        shafts.push([x, h, z, q, 1, at.y - h - 4.47, 1])
      }
      if (feet.length === 1) caps.push([at.x, at.y, at.z, q])
      else {
        const dz = (feet[1].offset + feet[0].offset) / 2
        bearings.push([at.x, at.y, at.z, q])
        bridges.push([
          at.x - dz * at.s,
          at.y,
          at.z + dz * at.c,
          q,
          1,
          1,
          (feet[1].offset - feet[0].offset + 4.86) / 8.326,
        ])
      }
    }
  const place = (
    name: string,
    poses: Pose[],
    build: (g: Works, detail: boolean) => void,
    range: number,
  ) => {
    if (!poses.length) return
    const key = 'Intercity • ' + name
    yard.order(key, (g) => build(g, false), ...poses)
    yard.detail(key, (g) => build(g, true), range)
  }
  if (sockets.length) yard.order('Intercity • sockets', bed, ...sockets)
  place(
    'anchor seats',
    bases,
    (g, detail) => {
      toe(g, detail)
      if (detail) pod(specify(g, standardOf(yard)))
    },
    137,
  )
  place('pier shafts', shafts, shaft, 163)
  place('expansion joints', caps, saddle, 168)
  if (bridges.length) {
    yard.order('Intercity • crossbeams', crown, ...bridges)
    yard.order(
      'Intercity • motorway bearings',
      (g) => {
        for (const s of signs) {
          slab(g, blue, [0, -2.329, s * 1.752], [1.867, 0.429, 1.433], 0.14)
          slab(g, steel, [0, -2.291, s * 1.752], [1.918, 0.072, 1.48], 0.14)
        }
      },
      ...bearings,
    )
  }
}
