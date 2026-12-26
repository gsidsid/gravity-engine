import { transferGalleries } from './office'
import { dutyOf, relativeTime } from './duties'
import type { Motion, Pose, Yard } from '../port/fabrication'
import { tile, type Works } from '../port/kit'
import {
  Rig,
  carbon,
  metal,
  glass,
  graphite,
  steel,
  alloy,
  amber,
  gasket,
  chrome,
  scan,
  signs,
  up,
} from '../motorpool/shop'

// In-road load cells and a protected optical head on the shoulder. The
// widest trailer can overhang its wheel line by 50 cm at either end.
function balance(g: Works, copper: boolean, near: boolean) {
  const r = new Rig(g, 'cargo', {
    site: copper ? 'copper' : 'range',
    paint: copper ? 0xbd683c : 0xc6c5b3,
    detail: near ? 'near' : 'road',
  })
  const x = 3.19,
    z = 6.27
  const ground = 0.038
  for (const s of signs) {
    // The running lamps are separate from the stop paint. Keep the four
    // patches clear of the vehicle shader's dark contact projection.
    g.roof(0, s * 2.397, ground, 0, 0.326, 12.69, graphite)
    g.roof(0, s * 2.545, ground + 0.002, 0, 0.027, 12.52, alloy)
    g.roof(0, s * 2.154, ground, 0, 0.058, 12.33, 0xcab581)
    g.roof(0, s * 1.37, ground, 6.66, 2.23, 0.266, 0xd2c5a2)
    g.roof(0, s * 1.47, ground, 7.08, 2.03, 0.089, 0xd2c5a2)
    for (const p of signs) {
      g.roof(0, s * 1.543, ground, p * 5.71, 1.06, 0.153, 0xcca252)
      g.roof(tile.orange, s * 2.39, ground + 0.006, p * 6.08, 0.171, 0.241)
      if (near) {
        for (let b = 0; b < 5; b++) r.screw([s * 2.274, ground, p * (0.681 + b * 1.374)], up, 0.021)
      }
    }
  }
  r.cover(
    steel,
    0.152,
    [
      [x - 0.52, z - 1.09],
      [x - 0.27, z - 1.36],
      [x + 0.26, z - 1.36],
      [x + 0.52, z - 1.09],
      [x + 0.52, z + 0.87],
      [x + 0.31, z + 1.13],
      [x - 0.28, z + 1.13],
      [x - 0.52, z + 0.87],
    ],
    0.163,
    0.027,
    metal,
    0.117,
  )
  r.pod(
    r.dark,
    [
      [z - 0.47, x, 0.771, 0.294, 0.58],
      [z - 0.369, x, 0.79, 0.388, 0.663],
      [z + 0.238, x, 0.88, 0.386, 0.77],
      [z + 0.506, x, 0.871, 0.298, 0.701],
    ],
    0.318,
    carbon,
  )
  r.pipe(graphite, [x, 1.289, z], [x, 2.58, z], 0.229, 18)
  for (const [y, m] of [
    [1.483, alloy],
    [1.576, r.paint],
    [1.862, steel],
    [1.946, amber],
  ])
    r.pipe(m, [x, y, z], [x, y + 0.081, z], 0.259, 18)
  // Cast housing with a raked front, glass over the ranging heads, a
  // shading hood and a sacrificial lower impact bar. All units in metres.
  r.pod(
    r.paint,
    [
      [z - 0.571, x, 2.53, 0.293, 0.359],
      [z - 0.48, x, 2.537, 0.37, 0.45],
      [z - 0.343, x, 2.517, 0.397, 0.494],
      [z + 0.358, x, 2.465, 0.386, 0.43],
      [z + 0.603, x, 2.47, 0.301, 0.271],
    ],
    0.41,
  )
  r.pod(
    graphite,
    [
      [z - 0.643, x, 2.572, 0.295, 0.231],
      [z - 0.563, x, 2.568, 0.348, 0.283],
      [z - 0.415, x, 2.569, 0.355, 0.302],
    ],
    0.39,
    carbon,
  )
  r.pod(
    0x264348,
    [
      [z - 0.663, x, 2.563, 0.267, 0.197],
      [z - 0.642, x, 2.563, 0.284, 0.212],
    ],
    0.338,
    glass,
  )
  r.strip([x - 0.218, 2.432, z - 0.667], [x + 0.218, 2.432, z - 0.667], [0, 0, -1], 0.031, scan)
  g.lamp([x, 2.431, z - 0.684], r.light, 0.67)
  for (const s of signs) {
    const u = x + s * 0.276
    r.pipe(steel, [u, 0.14, z - 0.927], [u, 1.112, z - 0.927], 0.073, 14)
    r.pipe(amber, [u, 0.57, z - 0.927], [u, 0.742, z - 0.927], 0.075, 14)
  }
  r.beam(steel, [x - 0.354, 1.064, z - 0.927], [x + 0.354, 1.064, z - 0.927], 0.165)
  r.end(tile.checker, r.ivory, x, 1.059, z - 1.013, 0.597, 0.099, -1)
  if (!near) return
  for (const s of signs) {
    const u = x + s * 0.128
    r.socket(alloy, [u, 2.598, z - 0.665], [0, 0, -1], s < 0 ? 0.102 : 0.071, 0.047)
    r.screw([x + s * 0.314, 0.153, z + 0.812], up)
    r.screw([x + s * 0.324, 0.153, z - 0.691], up)
    const face = x + s * 0.405
    r.cheek(
      r.paint,
      s,
      face,
      [
        [z - 0.216, 0.323],
        [z + 0.129, 0.323],
        [z + 0.322, 0.515],
        [z + 0.322, 1.276],
        [z - 0.216, 1.276],
      ],
      0.052,
      0.009,
      metal,
      0.048,
    )
    for (let k = 0; k < 9; k++)
      r.box(graphite, face + s * 0.007, 0.628 + 0.053 * k, z + 0.031, 0.028, 0.029, 0.329, 0.008)
    r.socket(steel, [face, 2.46, z + 0.023], [s, 0, 0], 0.206, 0.042)
    for (const b of signs) {
      r.screw([face, 1.186, z + b * 0.169], [s, 0, 0], 0.016)
      r.screw([face, 0.546, z + b * 0.169], [s, 0, 0], 0.016)
    }
    const x0 = x + s * 0.118
    r.hose(
      gasket,
      [
        [x0, 1.411, z + 0.341],
        [x0, 1.531, z + 0.422],
        [x0, 1.823, z + 0.393],
        [x0, 1.956, z + 0.302],
        [x0, 2.156, z + 0.302],
      ],
      0.041,
      13,
    )
    r.pipe(chrome, [x0, 2.043, z + 0.302], [x0, 2.146, z + 0.302], 0.057, 12)
  }
  r.shield(
    steel,
    -1,
    z - 0.482,
    [
      [x - 0.19, 0.315],
      [x + 0.19, 0.315],
      [x + 0.203, 1.24],
      [x - 0.203, 1.24],
    ],
    0.04,
    0.017,
    metal,
    0.031,
  )
  r.end(tile.equipment, 0x9a998e, x, 0.712, z - 0.486, 0.314, 0.384, -1)
}

function sweep(g: Works) {
  for (const s of signs) {
    g.roof(tile.ice, s * 2.401, 0.049, 0, 0.182, 0.661)
    g.roof(tile.ice, s * 2.401, 0.049, -0.459, 0.182, 0.096)
    g.lamp([s * 2.401, 0.076, 0], 0x8bdbff, 0.89)
  }
}
function ease(amount: number) {
  const f = Math.min(1, Math.max(0, amount))
  return f * f * (3 - 2 * f)
}

export function weighStations(y: Yard, vehicles: Motion[], copper = false) {
  type Stop = { pose: Pose; period: number; arrivals: [number, number][] }
  const stops = new Map<string, Stop>()
  for (const track of vehicles) {
    const { calls, period, lane } = dutyOf(track)!
    for (const [i, { pose, centre, dwell }] of calls.entries()) {
      const key = lane + '-' + i
      if (!stops.has(key)) stops.set(key, { pose, period, arrivals: [] })
      stops.get(key)!.arrivals.push([centre, dwell])
    }
  }
  const plates: Pose[] = [],
    tracks: Motion[] = []
  for (const { pose, arrivals, period } of stops.values()) {
    plates.push(pose)
    const [x, h, z, turn = 0] = pose
    const a = (turn * Math.PI) / 2,
      s = Math.sin(a),
      c = Math.cos(a)
    y.imprints.push([x + 3.19 * c + 6.27 * s, h, z - 3.19 * s + 6.27 * c, turn, 1.04, 2.42])
    tracks.push((t) => {
      let phase = 0
      for (const [centre, dwell] of arrivals) {
        const dt = relativeTime(t, centre, period)
        if (dt < -0.5 * dwell || dt > 3.7) continue
        phase = ease(0.5 + dt / dwell) - ease((dt - 2.1) / 1.6)
        break
      }
      const d = 11.02 * phase - 5.51
      return [x + s * d, h, z + c * d, turn]
    })
  }
  if (!copper) transferGalleries(y, plates)
  const label = copper ? 'Copper' : 'Range'
  const key = label + ' • load cells'
  y.order(key, (g) => balance(g, copper, false), ...plates)
  y.detail(key, (g) => balance(g, copper, true), 66)
  y.motion(label + ' • axle scan', sweep, ...tracks)
}
