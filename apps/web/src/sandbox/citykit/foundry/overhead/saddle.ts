// Dust docks. The travelling lead rides on flanged wheels. A guarded
// drop carriage uses a counterweight to return the plug if power fails.
// Parallel side hoses share saddle clamps, with a long flexible feed loop
// provided for each stage of travel.
import { X, Y, Z, add, along, type V, type Shell } from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  bezier,
  carbon,
  front,
  lateral,
  seal,
  shade,
  sides,
  socketHead,
  steel,
  strand,
  vertical,
} from '../form.ts'
import { weld, scuff, weep } from '../wear.ts'
import { contact, dustHead, chargeSeat, shoe } from './contact.ts'
import {
  aft,
  bronze,
  charcoal,
  dog,
  down,
  heat,
  ivory,
  joist,
  kingpin,
  lettering,
  loom,
  mill,
  nut,
  oxide,
  primer,
  tar,
  warm,
  zinc,
} from './hardware.ts'

const shale = metal.grit(0x514742)
const dry = metal.enamel(0x74513c)
const steelBlue = metal.satin(0x475051)
const leaf = metal.ceramic(0x96866f)
const trackZ = 0.106
const arch = [-1.509, -0.438, 0.758]
const trolley: V = [shoe[0], 5.296, trackZ]
const axis = (s: number) => (s > 0 ? front : aft)

function ringBeam(g: Shell, fine: boolean) {
  for (const s of sides) {
    const p = chargeSeat(s)
    g.box(shale, add(p, [0, -0.035, 0]), [0.419, 0.07, 0.748], 0.008)
    g.loft(
      dry,
      [
        [-0.414, 0.097, 0.261, 0.022, -0.061 * s, -0.134],
        [-0.272, 0.113, 0.257, 0.012, -0.05 * s, -0.088],
        [-0.173, 0.141, 0.279, 0.013, -0.01 * s, -0.027],
        [-0.061, 0.156, 0.303, 0.015],
      ],
      p,
      vertical,
    )
    for (const t of sides) {
      const at = add(p, [0, -0.218, 0.196 * t + 0.052])
      g.pipe(mill, add(at, [-0.186, 0, 0]), add(at, [0.184, 0, 0]), 0.039, fine ? 18 : 7)
      if (!fine) continue
      for (const q of sides) nut(g, add(p, [q * 0.167, -0.07, t * 0.324]), down, 0.022, true)
    }
    // Split ledger. Packing leaves level the rail on sloping castings.
    g.box(steelBlue, add(p, [-0.034 * s, -0.342, 0.166]), [0.356, 0.079, 0.509], 0.007)
  }
  joist(g, steelBlue, [-1.779, 5.387, trackZ], [1.703, 5.387, trackZ], 0.219, 0.252, 0.034)
  // The running strips are beside the web. Every wheel is tangent to
  // their upper face. These small shoulders matter in the far drawing.
  for (const s of sides) {
    g.box(mill, [-0.026, 5.316, trackZ + s * 0.077], [3.363, 0.009, 0.092], 0.0016)
    const x = s === 1 ? 1.243 : -1.736
    g.box(charcoal, [x, 5.306, trackZ], [0.073, 0.171, 0.341], 0.007)
    g.box(heat, [x - s * 0.027, 5.3, trackZ], [0.053, 0.16, 0.317], 0.007)
  }
  joist(g, shale, [-1.71, 5.495, -0.412], [1.721, 5.495, -0.412], 0.157, 0.128, 0.017)
  for (const s of sides) {
    const x = 1.429 * s
    g.beam(steel, [x, 5.52, -0.452], [x, 5.532, 0.273], 0.058, 0.147, 0.006)
  }
  // Lapped ceramic scales intercept grit before it can reach the race.
  // They stop short of the front flange to leave the wheels accessible.
  for (let j = 0; j < 9; j++) {
    const x = -1.476 + j * 0.373
    const h = 5.578 + 0.026 * (j % 2)
    g.loft(
      j === 6 ? primer : shade(leaf, 0.89 + 0.083 * Math.cos(7 * j)),
      [
        [-0.652, 0.148, 0.011, 0.004, -0.019, 0.042],
        [-0.538, 0.192, 0.016, 0.004, -0.009, 0.014],
        [-0.457, 0.193, 0.014, 0.004, 0, 0],
        [0.366, 0.19, 0.011, 0.003, 0, -0.089],
        [0.442, 0.163, 0.012, 0.004, 0.034, -0.123],
      ],
      [x, h, 0],
      front,
    )
    if (fine) {
      g.box(dog, [x, 5.638, -0.496], [0.063, 0.117, 0.066], 0.006)
      socketHead(g, [x, 5.6965, -0.496], Y, 0.017)
    }
  }
  if (fine) {
    for (let i = 0; i < 13; i++) {
      const x = -1.609 + 0.232 * i
      g.box(shale, [x, 5.395, trackZ - 0.026], [0.019, 0.169, 0.043], 0.003)
      g.band(zinc, [x, 5.399, trackZ], 0.011, 0.029, 0.023, 0, 0.003, 12, front)
      socketHead(g, [x, 5.399, trackZ + 0.029], Z, 0.011)
    }
    for (const s of sides) {
      const x = s === 1 ? 1.243 : -1.736
      nut(g, [x, 5.306, trackZ + 0.1705], front, 0.024, true)
    }
  }
}

function saddle(g: Shell, x: number, end: boolean, fine: boolean) {
  const n = fine ? 26 : 10
  const p: V = [x, 5.143, trackZ]
  for (const s of sides) {
    const d = axis(s)
    for (const q of sides) {
      const c: V = [x + q * 0.142, 5.3915, trackZ]
      g.turn(
        zinc,
        c,
        [
          [0.03, 0],
          [0.03, 0.058],
          [0.037, 0.071],
          [0.129, 0.071],
          [0.136, 0.081],
          [0.147, 0.083],
          [0.157, 0.072],
          [0.157, 0],
        ],
        n,
        d,
      )
      g.band(charcoal, c, 0.15, 0.219, 0.033, 0, 0.005, n, d)
      const b = add(c, [0, 0, 0.211 * s])
      kingpin(g, b, d, 0.048, fine)
    }
    const base = add(p, [0, 0, s * 0.183])
    g.loft(
      end ? primer : steelBlue,
      [
        [-0.036, 0.092, 0.019, 0.006],
        [0.021, 0.147, 0.024, 0.006],
        [0.17, 0.193, 0.018, 0.006],
        [0.235, 0.21, 0.025, 0.008],
        [0.279, 0.182, 0.026, 0.009],
      ],
      base,
      vertical,
    )
    if (fine) {
      for (const t of sides) socketHead(g, add(base, [t * 0.092, 0.057, s * 0.022]), d[0], 0.014)
      g.box(tar, add(base, [0, 0.147, 0.019 * s]), [0.199, 0.064, 0.013], 0.004)
      for (let i = 0; i < 6; i++)
        g.box(
          i === 1 ? primer : mill,
          add(base, [0.029 * (i - 2.5), 0.145, 0.026 * s]),
          [0.016, 0.029, 0.005],
        )
    }
  }
  g.band(dog, p, -0.224, 0.222, 0.076, 0, 0.007, n, front)
  kingpin(g, add(p, [0, 0, 0.219]), front, 0.061, fine, leaf)
  g.box(steelBlue, add(p, [0, -0.113, 0]), [end ? 0.453 : 0.337, 0.149, 0.316], 0.022)
  for (const s of sides) {
    const b = add(p, [0.118 * s, -0.18, 0.011])
    g.box(dry, b, [0.068, 0.141, 0.336], 0.009)
    if (fine) socketHead(g, add(b, [0, 0, 0.168]), Z, 0.016)
  }
}

// The straight drops blend into a half circle with the exact same
// tangent at either end. Separate stocks identify the earth and feed.
function loop(g: Shell, i: number, fine: boolean) {
  const x = arch[i] + 0.118,
    end = arch[i + 1] - 0.118,
    r = (end - x) / 2
  const flat = i ? 3.818 : 4.241
  const n = fine ? 28 : 11
  const point = (d: number, z: number): V => {
    if (d < 0) return [x, flat - d, z]
    if (d > Math.PI) return [end, flat + d - Math.PI, z]
    return [x + r * (1 - Math.cos(d)), flat - r * Math.sin(d), z]
  }
  for (let j = 0; j < 3; j++) {
    const z = -0.008 + j * 0.124
    const p: V[] = [[x, 4.991, z]]
    for (let k = 0; k <= n; k++) p.push(point((k * Math.PI) / n, z))
    p.push([end, 4.991, z])
    strand(g, j === 1 ? bronze : loom, p, j === 1 ? 0.035 : 0.047, fine ? 14 : 6)
    for (const v of [x, end]) {
      g.band(carbon, [v, 0, z], 4.8, 4.963, 0.055, 0, 0.009, fine ? 18 : 8, vertical)
      g.band(dog, [v, 0, z], 4.844, 4.877, 0.061, 0.043, 0.004, fine ? 17 : 7, vertical)
    }
  }
  const clip = (q: number) => {
    const p = point(q, 0.116)
    const d = along(point(q - 0.023, 0.116), point(q + 0.023, 0.116))
    g.box(i ? steelBlue : oxide, p, [0.067, 0.123, 0.344], 0.009, d)
    if (fine)
      for (const s of sides) {
        const m = add(p, [0, 0, s * 0.172])
        socketHead(g, m, axis(s)[0], 0.017)
      }
  }
  for (const q of [0.363, Math.PI / 2, Math.PI - 0.309]) clip(q)
  if (!fine) return
  for (const u of [x, end]) {
    const count = i ? 5 : 2
    for (let k = 0; k < count; k++) {
      const y = flat + 0.146 + k * 0.164
      const jacket: V = [u, y, 0.115]
      g.box(tar, jacket, [0.103, 0.048, 0.333], 0.013)
      g.box(k % 4 === 0 ? primer : zinc, add(jacket, [0, 0, 0.164]), [0.071, 0.031, 0.015], 0.003)
    }
  }
  const shell: Array<V> = []
  for (let j = 0; j < 41; j++) {
    const a = (Math.PI * j) / 40
    const p = point(a, 0.24)
    shell.push(add(p, [Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0.043]))
  }
  strand(g, metal.cord(0x574e43), shell, 0.0046, 7)
}

function carriage(g: Shell, fine: boolean) {
  const n = fine ? 28 : 8
  // Telescopic, non-rotating drop mast with two wiping seals. The exposed
  // end is protected by a boot, with a locking clevis on the shoe side.
  const mast: V = add(shoe, [0, 1.034, 0])
  g.loft(
    steelBlue,
    [
      [-0.266, 0.089, 0.091, 0.022],
      [-0.172, 0.127, 0.117, 0.024],
      [0.845, 0.127, 0.118, 0.026],
      [1.227, 0.166, 0.139, 0.031],
      [1.283, 0.121, 0.106, 0.018],
    ],
    mast,
    vertical,
  )
  g.band(mill, shoe, 0.291, 0.918, 0.074, 0, 0.008, n, vertical)
  g.band(steel, shoe, 0.66, 0.813, 0.145, 0, 0.014, n, vertical)
  g.band(seal, shoe, 0.602, 0.721, 0.116, 0, 0.011, n, vertical)
  g.band(leaf, shoe, 0.74, 0.773, 0.149, 0.105, 0.003, n, vertical)
  const folds = fine ? 11 : 6
  for (let i = 0; i < folds; i++) {
    const h = 0.301 + (i * 0.321) / folds,
      pitch = 0.321 / folds
    g.turn(
      tar,
      shoe,
      [
        [h, 0.073],
        [h + pitch * 0.436, 0.105],
        [h + pitch * 0.593, 0.104],
        [h + pitch, 0.073],
      ],
      n,
      vertical,
    )
  }
  const bar: V = [1.054, 4.415, -0.021]
  g.beam(zinc, [0.736, 4.472, 0.073], bar, 0.096, 0.113, 0.006)
  g.pipe(heat, add(bar, [0, -0.763, 0]), add(bar, [0, 0.587, 0]), 0.029, fine ? 20 : 6)
  g.beam(dog, add(bar, [0, -0.722, 0]), add(shoe, [0, 0.919, 0]), 0.051, 0.063, 0.004)
  g.band(steel, bar, -0.669, -0.094, 0.056, 0, 0.007, n, vertical)
  const rack: V = [0.776, 4.267, 0.269]
  g.loft(
    dry,
    [
      [-0.364, 0.117, 0.059, 0.013],
      [-0.327, 0.141, 0.076, 0.019],
      [0.238, 0.139, 0.073, 0.017],
      [0.352, 0.118, 0.061, 0.021],
    ],
    rack,
    vertical,
  )
  const gauge: V = add(rack, [0, 0.02, 0.077])
  milled(g, carbon, gauge, 0.219, 0.459, 0.042, 0.022, 0.006, fine ? 6 : 1)
  g.box(tar, add(gauge, [0, 0, 0.017]), [0.19, 0.371, 0.029], 0.011)
  const count = fine ? 18 : 6
  for (let i = 0; i < count; i++) {
    const y = gauge[1] - 0.15 + (i * 0.305) / (count - 1)
    g.box(
      i === 3 ? warm : mill,
      [gauge[0] - 0.021, y, gauge[2] + 0.032],
      [i % 4 ? 0.069 : 0.121, 0.007, 0.006],
    )
  }
  // A separate lead outside the mast accommodates feed travel.
  formedTube(
    g,
    loom,
    [
      [0.873, 5.041, 0.222],
      [0.923, 4.893, 0.413],
      [0.942, 4.057, 0.407],
      [0.851, 3.602, 0.284],
    ],
    0.023,
    0.106,
    fine ? 13 : 7,
  )
  g.box(charcoal, add(shoe, [0.087, 0.828, 0.065]), [0.073, 0.156, 0.106], 0.01)
  if (!fine) return
  const elbows = fine ? 3 : 1
  for (let j = 0; j < elbows; j++) {
    const y = 3.528 + j * 0.241
    g.band(zinc, [1.054, y, -0.021], 0.226, 0.249, 0.063, 0.051, 0.004, 16, vertical)
  }
  for (const s of sides)
    for (const t of sides) socketHead(g, add(gauge, [s * 0.091, t * 0.206, 0.021]), Z, 0.011)
  stamp(g, '31', add(rack, [-0.017, 0.286, 0.068]), 0.053, ivory, X, Y, 0.001)
  weep(g, add(gauge, [0.071, 0.154, 0.0315]), [0.008, -0.139, 0], Z, 0.024, 72)
  const p = add(mast, [0.014, 0.247, -0.102])
  g.box(steelBlue, p, [0.186, 0.525, 0.072], 0.013)
  for (let i = 0; i < 11; i++) {
    const y = p[1] - 0.2 + i * 0.04
    g.beam(steel, [0.724, y, 0.034], [0.823, y + 0.019, 0.039], 0.019, 0.012)
  }
}

function ballast(g: Shell, fine: boolean) {
  const n = fine ? 36 : 12,
    p: V = [1.473, 5.223, -0.309]
  // The balance drum runs just behind the rail. The working cable runs
  // from its top quadrant to the clevis on the sliding fork.
  const hook: V = [p[0] + 0.177, 4.673, p[2]]
  const tail = add(shoe, [0.038, 0.305, -0.04])
  g.band(dog, p, -0.143, 0.143, 0.169, 0, 0.007, n, front)
  g.band(loom, p, -0.12, 0.119, 0.177, 0.151, 0.004, n, front)
  for (const s of sides) {
    const axis = s === 1 ? front : aft
    g.band(primer, p, 0.114, 0.144, 0.209, 0.116, 0.003, n, axis)
    g.band(mill, p, 0.137, 0.218, 0.048, 0, 0.007, n, axis)
    g.beam(frameSteel, add(p, [0, -0.028, s * 0.18]), add(p, [0, 0.315, s * 0.18]), 0.064, 0.121, 0.008)
    kingpin(g, add(p, [0, 0, s * 0.216]), axis, 0.063, fine)
  }
  strand(
    g,
    loom,
    bezier(
      add(p, [-0.173, 0, 0]),
      [1.289, 4.914, -0.309],
      [0.961, 3.373, -0.368],
      tail,
      fine ? 36 : 12,
    ),
    0.017,
    fine ? 10 : 6,
  )
  g.pipe(loom, [hook[0], 5.224, hook[2]], hook, 0.019, n)
  g.band(zinc, hook, -0.179, 0.097, 0.056, 0, 0.008, n, vertical)
  const weight = add(hook, [-0.155, -0.341, 0])
  g.box(dog, add(weight, [0.069, 0.099, 0]), [0.278, 0.385, 0.251], 0.018)
  for (let j = 0; j < 7; j++) {
    const y = weight[1] - 0.393 + j * 0.071
    g.loft(
      j === 5 ? primer : shade(shale, 0.818 + 0.037 * j),
      [
        [-0.187, 0.027, 0.132, 0.008],
        [-0.166, 0.033, 0.165, 0.012],
        [0.166, 0.033, 0.165, 0.012],
        [0.189, 0.027, 0.132, 0.008],
      ],
      [weight[0], y, weight[2]],
      lateral,
    )
  }
  for (const s of sides) {
    const c: V = add(weight, [s * 0.131, 0, 0.001])
    g.band(zinc, c, -0.45, 0.061, 0.022, 0, 0.003, n, vertical)
    nut(g, add(c, [0, -0.45, 0]), down, 0.036, fine)
  }
  // Keeper rails through the moving balance stack. A pair of angle
  // plates retain the sliding shoes and stop dust entering the brake.
  for (const s of sides) {
    const z = weight[2] + s * 0.173
    g.beam(steelBlue, [1.319, 5.539, z], [1.317, 3.657, z], 0.058, 0.047, 0.007)
    for (const h of [3.944, 4.362]) {
      const m: V = [1.364, h, z]
      g.box(steel, m, [0.157, 0.071, 0.08], 0.006)
      if (fine) socketHead(g, add(m, [0, 0, s * 0.04]), axis(s)[0], 0.016)
    }
  }
}

const frameSteel = metal.satin(0x4a4843)

export function slip(g: Shell, fine: boolean) {
  contact(g, fine)
  dustHead(g, fine)
  ringBeam(g, fine)
  for (let i = 0; i < arch.length; i++) saddle(g, arch[i], i === 2, fine)
  loop(g, 0, fine)
  loop(g, 1, fine)
  carriage(g, fine)
  ballast(g, fine)
  feeder(g, fine)
}

// Dead-end drawer for the isolation transformer. Two independent sheaths
// go through sealed glands into the first cable clamp. A folded shutter
// slides down in front of the breaker before removal of the filter.
function feeder(g: Shell, fine: boolean) {
  const p: V = [-1.268, 5.022, -0.431]
  g.box(dog, add(p, [0, 0.365, 0]), [0.465, 0.343, 0.238], 0.018)
  g.loft(
    shale,
    [
      [-0.384, 0.173, 0.183, 0.025, 0.032],
      [-0.294, 0.266, 0.211, 0.028],
      [0.286, 0.261, 0.198, 0.022],
      [0.396, 0.188, 0.18, 0.021, 0.023],
    ],
    p,
    lateral,
  )
  g.box(charcoal, add(p, [-0.038, 0, -0.189]), [0.509, 0.437, 0.081], 0.011)
  g.box(frameSteel, add(p, [-0.038, 0.014, -0.225]), [0.456, 0.37, 0.046], 0.009)
  const access: V = add(p, [-0.055, 0.088, -0.257])
  g.box(dog, access, [0.372, 0.138, 0.039], 0.011)
  g.box(tar, add(access, [0.049, 0, -0.018]), [0.191, 0.072, 0.018], 0.005)
  const n = fine ? 16 : 7
  for (const s of sides) {
    const x = p[0] + s * 0.122
    g.band(heat, [x, 4.772, -0.382], -0.059, 0.037, 0.061, 0, 0.007, n, vertical)
    formedTube(
      g,
      loom,
      [
        [x, 4.765, -0.382],
        [x, 4.57, -0.377],
        [-1.519 + s * 0.088, 4.568, -0.231],
        [-1.519 + s * 0.088, 4.976, -0.027],
      ],
      0.033,
      0.089,
      fine ? 13 : 7,
    )
  }
  const pin: V = [1.054, 4.956, -0.021]
  g.beam(steelBlue, [0.801, 5.031, 0.044], pin, 0.117, 0.122, 0.008)
  g.band(steel, pin, -0.105, 0.114, 0.069, 0, 0.012, n, front)
  kingpin(g, add(pin, [0, 0, 0.11]), front, 0.063, fine, dry)
  // Protective half-shroud terminating at the upper rod eye.
  const high = add(trolley, [0.056, -0.482, 0.169])
  g.box(dry, high, [0.331, 0.222, 0.137], 0.018)
  g.box(charcoal, add(high, [0, 0, 0.069]), [0.264, 0.159, 0.041], 0.008)
  const saddle: V = [1.498, 3.681, -0.309]
  g.box(dog, saddle, [0.452, 0.058, 0.43], 0.007)
  for (const s of sides) g.box(oxide, add(saddle, [0, 0.05, 0.102 * s]), [0.279, 0.071, 0.084], 0.008)
  if (!fine) return
  stamp(g, 'C13', add(high, [0, 0.011, 0.0895]), 0.083, lettering, X, Y, 0.0014)
  for (const s of sides) {
    socketHead(g, add(high, [0.117 * s, 0.047, 0.0895]), Z, 0.01)
    for (const t of sides) nut(g, add(saddle, [s * 0.167, -0.029, 0.158 * t]), down, 0.019, true)
    weld(
      g,
      add(saddle, [-0.129, -0.029, 0.148 * s]),
      add(saddle, [0.126, -0.029, 0.148 * s]),
      down[0],
      0.004,
    )
    scuff(
      g,
      add(high, [0.133 * s, -0.031, 0.0685]),
      add(high, [0.129 * s, -0.067, 0.0685]),
      Z,
      0.005,
      40 + s,
    )
    nut(g, add(p, [s * 0.183 - 0.038, 0.165, -0.248]), aft, 0.016, true)
  }
  stamp(g, 'I', add(access, [-0.107, 0, -0.0195]), 0.061, lettering, aft[1], Y, 0.001)
  for (let i = 0; i < 5; i++)
    g.box(
      i === 3 ? warm : frameSteel,
      add(access, [0.106 - 0.03 * i, 0, -0.028]),
      [0.019, 0.039, 0.004],
      0.001,
    )
  for (let i = 0; i < 6; i++) {
    const y = p[1] - 0.029 - 0.022 * i
    g.beam(zinc, [-1.442, y, -0.69], [-1.134, y, -0.684], 0.019, 0.032, 0.003)
  }
  for (let j = 0; j < 7; j++) {
    const x = -1.54 + 0.081 * j
    g.box(steelBlue, [x, 4.777, -0.469], [0.038, 0.081, 0.206], 0.004)
  }
  // Galvanic jumpers over each return shoe. Individual parallel leads
  // pass beneath the roof panel and enter a bonded earth block.
  for (let j = 0; j < 2; j++) {
    const end = add(trolley, [-0.043, 0.122, -0.069 - j * 0.044])
    const start: V = [-1.463, 5.43, -0.484 + j * 0.045]
    const path = bezier(
      start,
      [-0.81, 4.768, -0.477 + j * 0.04],
      [-0.027, 5.263, -0.204 + j * 0.056],
      end,
      39,
    )
    strand(g, j ? loom : bronze, path, 0.0136, 9)
    for (const k of [11, 27]) {
      g.band(dog, path[k], -0.027, 0.027, 0.022, 0.012, 0.003, 12, along(path[k - 1], path[k + 1]))
    }
  }
}
