// The district hulls are in survey units. All handling gear that depends
// on an actual person, a container or a rail gauge lives in metres instead.
import { type Shell } from '../../vessel/geometry'
import { sides, up, type Drawing, type Region, type Stage } from '../engineering'
import { amber, cladding, fleet, lamp, rim, seal, steel, stop, web, chrome, intake } from './stock'

export const deck = 1.75
export const runway = 16.14
export const railAxis = 8.35
export const transfer = -9.712

// A saddle joins two bearing pedestals. Stay inside the swept volume of
// the bridge wheels and leave the centre clear right through to the deck.
function runwayBeam(g: Shell, region: Region, main: boolean, d: Drawing, s: number) {
  const { pier, trim, paint } = fleet[region]
  const z = railAxis * s
  const shoe = region === 'ice' ? 0.66 : region === 'badlands' ? 0.39 : 0.18
  const back = z + shoe * s
  const soffit = runway - 1.29
  if (main) {
    g.box(pier, [0, runway - 0.645, z], [19.26, 1.29, 1.24])
    for (const t of sides) {
      g.loft(
        pier,
        [
          [deck - 0.08, 0.842, 0.684, 0, 8.46 * t, -back],
          [soffit, 0.482, 0.427, 0, 7.83 * t, -z],
        ],
        [0, 0, 0],
        up,
      )
    }
    // Central expansion joint and compression shoe. The outboard face
    // takes wind load off the travelling rail on high-profile yards.
    g.loft(
      pier,
      [
        [deck - 0.08, 0.716, 0.581, 0, 0, -back],
        [soffit, 0.351, 0.427, 0, 0, -z],
      ],
      [0, 0, 0],
      up,
    )
    g.loft(
      trim,
      [
        [runway, 0.314, 0.463, 0],
        [19.74, 0.157, 0.157, 0],
      ],
      [s * 9.18, 0, z],
      up,
    )
    g.box(stop, [s * 9.18, 19.87, z], [0.313, 0.26, 0.313])
  } else {
    // Cap strips, web stiffeners and the lower maintenance ledge.
    g.box(web, [0, soffit - 0.013, z], [19.32, 0.139, 1.42])
    g.box(trim, [0, runway - 0.078, z], [19.35, 0.156, 1.414])
    g.box(paint, [0, runway - 0.831, z + 0.619 * s], [19.08, 0.162, 0.062])
    g.box(seal, [0, soffit + 0.231, z - 0.628 * s], [18.71, 0.268, 0.059])
    for (let i = -d.bays; i <= d.bays; i++) {
      const x = (9.32 * i) / d.bays
      g.box(steel, [x, runway - 0.693, z], [0.092, 1.116, 1.358])
      if (i < d.bays)
        g.box(lamp, [x + 4.66 / d.bays, soffit + 0.207, z - 0.656 * s], [4.18 / d.bays, 0.067, 0.047])
    }
    for (const t of [-1, 0, 1]) {
      const x = 8.46 * t,
        upper = 7.83 * t
      g.loft(
        web,
        [
          [deck - 0.09, 1.061, 0.799, 0.218],
          [deck + 0.314, 0.97, 0.722, 0.162],
          [deck + 0.879, 0.817, 0.68, 0.084],
        ],
        [x, 0, back],
        up,
      )
      g.box(trim, [x, deck + 0.894, back], [1.691, 0.144, 1.423])
      g.loft(
        pier,
        [
          [13.31, 0.488, 0.467, 0.11],
          [soffit - 0.052, 1.052, 0.643, 0.163],
        ],
        [upper, 0, z],
        up,
      )
      g.box(web, [upper, soffit - 0.279, z], [2.12, 0.172, 1.347])
      const brace = (side: number) => {
        // Offset the knee inward. It meets the column in the upper third
        // instead of straying through the equipment at the foot of the pier.
        const a = upper + side * 0.232,
          b = upper + side * 2.76
        g.beam(pier, [a, 10.33, z + s * shoe * 0.36], [b, soffit, z], 0.46, 0.479)
        g.beam(
          trim,
          [a, 10.33, z + 0.232 * s + s * shoe * 0.36],
          [b, soffit, z + 0.232 * s],
          0.329,
          0.055,
        )
        g.box(steel, [b, soffit - 0.168, z], [0.791, 0.307, 0.824])
      }
      if (t < 1) brace(1)
      if (t > -1) brace(-1)
      // The recessed central web returns around each cheek. Flanges
      // follow the true rake, including the outward batter on ice.
      for (const edge of sides) {
        const foot = x + edge * (t ? 0.822 : 0.69),
          nose = upper + edge * (t ? 0.467 : 0.337)
        g.loft(
          steel,
          [
            [deck + 0.948, 0.047, 0.698, 0, foot, -back + shoe * 0.062 * s],
            [soffit - 0.499, 0.047, 0.513, 0, nose, -z],
          ],
          [0, 0, 0],
          up,
        )
      }
      g.loft(
        web,
        [
          [deck + 0.921, 0.193, 0.077, 0, x, -back - 0.68 * s],
          [soffit - 0.128, 0.168, 0.073, 0, upper, -z - 0.416 * s],
        ],
        [0, 0, 0],
        up,
      )
      g.loft(
        trim,
        [
          [deck + 0.921, 0.097, 0.025, 0, x, -back - 0.749 * s],
          [soffit - 0.128, 0.087, 0.022, 0, upper, -z - 0.487 * s],
        ],
        [0, 0, 0],
        up,
      )
    }
    g.box(web, [s * 9.18, 19.692, z], [0.44, 0.122, 0.46])
    g.box(steel, [s * 9.18, 19.814, z], [0.377, 0.086, 0.409])
    g.box(web, [s * 9.18, 18.071, z + 0.328 * s], [0.247, 0.429, 0.126])
    g.box(lamp, [s * 9.18, 18.071, z + 0.39 * s], [0.171, 0.298, 0.043])
  }
}

// The shore side is laid out by function. Refrigerated buildings couple to
// pressure locks, the quarry discharges through sloping feed chutes, and the
// open quay has a raised transfer edge. No offices inside the crane path.
function receiver(g: Shell, alt: number, main: boolean, region: Region, d: Drawing) {
  const { pier, trim, paint } = fleet[region]
  if (region === 'badlands') {
    const n = alt + 1
    for (let i = 0; i < n; i++) {
      const x = 14 * ((i + 0.5) / n - 0.5),
        w = 6.72 / n
      if (main) {
        g.loft(
          pier,
          [
            [deck - 0.068, w * 0.37, 0.723, 0],
            [6.52, w, 1.85, 0],
            [7.012, w, 1.85, 0],
          ],
          [x, 0, 5.28],
          up,
        )
        g.box(seal, [x, 7.083, 5.28], [w * 1.92, 0.167, 3.52])
      } else {
        for (const t of sides) {
          g.box(trim, [x, 7.234, 5.28 + t * 1.846], [2 * w, 0.451, 0.213])
          g.box(steel, [x + t * (w - 0.122), 7.234, 5.28], [0.236, 0.453, 3.63])
          for (const j of sides) {
            g.beam(
              pier,
              [x + t * w * 0.82, deck - 0.039, 5.28 + j * 1.38],
              [x + t * w * 0.82, 6.766, 5.28 + j * 1.664],
              0.276,
              0.329,
            )
            g.box(web, [x + t * w * 0.82, deck + 0.163, 5.28 + j * 1.38], [0.47, 0.343, 0.527])
          }
        }
        for (let j = -5 + alt; j <= 5 - alt; j++)
          g.box(steel, [x + (w * j) / (6 - alt), 7.183, 5.28], [0.069, 0.145, 3.54])
      }
    }
    return
  }
  const arctic = region === 'ice'
  if (arctic || alt === 1) {
    const r = arctic ? [5.71, 6.62, 7.48][alt] : 8.23
    const span = arctic ? [5.38, 7.12, 6.71][alt] : 6.24
    const inlet = arctic ? 3.164 : 3.734
    const depth = 7.19 - inlet
    const z = inlet + depth * 0.5
    if (main) {
      g.loft(
        pier,
        [
          [deck - 0.06, span, depth * 0.5, 0.388],
          [r - 1.64, span, depth * 0.5, 0.388],
          [r, span - 0.423, depth * 0.381, 0.293],
        ],
        [0, 0, z],
        up,
      )
      g.box(trim, [0, r - 0.067, z], [span * 1.914, 0.281, depth * 0.861])
    } else {
      const n = arctic ? alt + 2 : 4
      const pitch = (2 * span - 1.43) / n
      for (let j = 0; j < n; j++) {
        const x = pitch * (j + 0.5 - n * 0.5)
        g.box(seal, [x, (deck + r) * 0.5 - 0.917, inlet], [pitch - 0.105, r - deck - 1.719, 0.199])
        g.box(
          cladding,
          [x, (deck + r) * 0.5 - 0.907, inlet - 0.079],
          [pitch - 0.58, r - deck - 2.082, 0.126],
        )
        g.box(web, [x, r - 1.693, inlet - 0.06], [pitch - 0.049, 0.276, 0.432])
        g.box(lamp, [x, r - 1.846, inlet - 0.184], [pitch * 0.67, 0.063, 0.172])
        for (const t of sides)
          g.box(
            paint,
            [x + t * (pitch * 0.5 - 0.153), (deck + r) * 0.5 - 0.788, inlet - 0.126],
            [0.129, r - deck - 1.576, 0.181],
          )
      }
      g.box(intake, [0, r + 0.17, z], [span * 1.413, 0.38, depth * 0.4])
      for (let i = -d.bays; i <= d.bays; i++) {
        const x = (span * 0.832 * i) / d.bays
        g.beam(trim, [x, r - 1.663, inlet - 0.031], [x, r, inlet + depth * 0.123], 0.096, 0.137)
      }
    }
  } else {
    const z = alt === 2 ? 4.33 : 5.71
    const h = alt === 2 ? 1.032 : 0.502
    if (main) {
      g.loft(
        web,
        [
          [deck - 0.022, 8.67, 1.284, 0.347],
          [deck + h, 8.49, 1.148, 0.283],
        ],
        [0, 0, z],
        up,
      )
      // The rail siding takes a sheltered marshalling desk on the
      // reverse side of the raised transfer bed. The quay stays open.
      if (alt === 2) {
        g.loft(
          pier,
          [
            [deck - 0.106, 4.643, 0.731, 0.189],
            [4.873, 4.763, 0.949, 0.207],
            [6.083, 4.418, 1.066, 0.259],
          ],
          [-2.44, 0, 6.371],
          up,
        )
        g.box(trim, [-2.44, 6.117, 6.291], [9.469, 0.26, 2.43])
      }
    } else {
      if (alt === 2) {
        g.box(seal, [-2.44, 5.341, 5.375], [8.563, 1.027, 0.201])
        g.box([0x344d55, 0.193, 30], [-2.44, 5.342, 5.292], [8.416, 0.764, 0.089])
        g.box(steel, [-2.44, 5.977, 5.088], [9.143, 0.171, 0.573])
        g.box(lamp, [-2.44, 5.881, 4.924], [7.818, 0.058, 0.142])
        for (let i = -3; i <= 3; i++) {
          const x = -2.44 + i * 1.32
          g.box(pier, [x, 5.371, 5.248], [0.09, 1.177, 0.122])
          g.beam(web, [x, 3.015, 5.644], [x, 4.918, 5.341], 0.147, 0.132)
        }
      }
      for (const t of sides) {
        g.box(steel, [0, deck + h + 0.047, z + t * 0.689], [16.61, 0.104, 0.154])
        g.box(rim, [0, deck + h + 0.119, z + t * 0.689], [16.51, 0.058, 0.087])
        for (let i = -4; i <= 4; i++) {
          const x = i * 1.73
          g.box(trim, [x, deck + h * 0.39, z + t * 1.212], [1.164, 0.086, 0.106])
          g.box(amber, [x + 0.709, deck + h * 0.39, z + t * 1.211], [0.083, 0.139, 0.161])
        }
      }
    }
  }
}

export function yards(g: Shell, alt: number, stage: Stage, d: Drawing, region: Region = 'alpine') {
  const main = stage === 'mass'
  if (stage === 'motion') {
    // Distant legacy charts have no open ground or per-building access
    // survey. Keep their silhouette on the same bearing datum.
    const { paint } = fleet[region]
    for (const s of sides) {
      g.box(web, [0, runway + 0.272, s * railAxis], [3.39, 0.544, 0.917])
      g.box(paint, [s * 0.842, runway + 0.95, 0], [0.537, 0.874, 16.98])
      for (const t of sides) g.box(seal, [s * 0.58, 14.353, t * 0.612], [0.089, 5.27, 0.089])
    }
    g.box(steel, [0, 11.67, 0], [2.112, 0.474, 2.282])
    return
  }
  if (main) {
    g.loft(
      fleet[region].floor,
      [
        [0, 9.846, 9.936, 1.059],
        [deck, 9.696, 9.84, 1.051],
      ],
      [0, 0, 0],
      up,
    )
  }
  for (const s of sides) runwayBeam(g, region, main, d, s)
  receiver(g, alt, main, region, d)
}

// The simple stock on older closed-lot surveys moves in its original
// animation slot. On open ground a metre-scale unit rides the actual rail.
export function freight(g: Shell, style: Region) {
  g.loft(
    web,
    [
      [-2.11, 0.076, 0.147, 0.047],
      [-1.824, 0.163, 0.258, 0.064],
      [1.824, 0.163, 0.258, 0.064],
      [2.11, 0.076, 0.147, 0.047],
    ],
    [0, 2.212, transfer],
  )
  g.loft(
    fleet[style].paint,
    [
      [-1.474, 0.345, 0.242, 0.056],
      [1.322, 0.345, 0.242, 0.056],
      [1.701, 0.199, 0.196, 0.067, -0.134],
    ],
    [0, 2.682, transfer],
  )
  g.box(chrome, [0, 2.361, transfer - 0.251], [3.742, 0.073, 0.041])
}
