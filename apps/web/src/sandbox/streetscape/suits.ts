import {
  Shell,
  X,
  Y,
  Z,
  tau,
  add,
  mul,
  sub,
  cross,
  unit,
  type Coating,
  type V,
  type Axes,
} from '../vessel/geometry'

export type Duty = 'reader' | 'passenger' | 'porter' | 'attendant'
const rubber: Coating = [0x171c1f, 0.74, 2]
const seal: Coating = [0x22282a, 0.34, 1]
const zinc: Coating = [0x97a09d, 0.27, 1]
const boot: Coating = [0x4b4036, 0.62, 2]
const light: Coating = [0xe0dac7, 0.381, 0]
const safety: Coating = [0xee9030, 0.423, 2]
const oilskin: Coating = [0x9a5131, 0.662, 2]
const jeans: Coating = [0x39464b, 0.77, 2]
const merino: Coating = [0x205852, 0.71, 2]
const fleece: Coating = [0xb8ada0, 0.79, 2]
const webbing: Coating = [0x3d3934, 0.84, 2]
const brass: Coating = [0xc69763, 0.39, 1]
const visor: Coating = [0x364348, 0.14, 5]
const turquoise: Coating = [0x78e6ed, 0.38, 3]
const gold: Coating = [0xf49539, 0.23, 3]
const front: Axes = [[0, 0, -1], X, Y]
const sides = [-1, 1]

// Cut the pattern normal to each limb, through shaping darts at the
// joints. Rings share indices. Ripples gather at seams and cuffs and
// follow their tangent instead of changing the person's proportions.
type Cut = [along: number, width: number, depth: number, forward?: number]
function tailor(g: Shell, dye: Coating, a: V, b: V, cuts: Cut[], steps = 16, crease = 0) {
  const direction = sub(b, a),
    axis = unit(direction)
  const fore = unit(cross(axis, Math.abs(axis[0]) > 0.96 ? Z : X)),
    side = cross(fore, axis)
  const rings = cuts.map(([t, w, d, l = 0], i) => {
    const c = add(add(a, mul(direction, t)), mul(fore, l))
    const fold = i && i + 1 < cuts.length ? crease : 0
    return Array.from({ length: steps }, (_, j) => {
      const q = (tau * j) / steps,
        r = 1 + fold * (Math.cos(5 * q + 14 * t) + 0.6 * Math.sin(q * 2 + 31 * t))
      const pattern = add(mul(side, r * w * Math.cos(q)), mul(fore, r * d * Math.sin(q)))
      return add(c, pattern)
    })
  })
  const base = g.pos.length / 3
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i]
    const near = rings[Math.max(0, i - 1)],
      far = rings[Math.min(rings.length - 1, i + 1)]
    for (let j = 0; j < steps; j++) {
      const k = (j + 1) % steps,
        p = (j + steps - 1) % steps
      const normal = unit(cross(sub(r[k], r[p]), sub(far[j], near[j])))
      g.vertex(r[j], normal, dye)
      if (i) {
        const m = base + i * steps
        g.idx.push(m + j - steps, m + j, m + k, m + j - steps, m + k, m + k - steps)
      }
    }
  }
  g.face(rings[0], dye, mul(axis, -1))
  g.face(rings[rings.length - 1], dye, axis)
}

function flightBoot(g: Shell, x: number, z: number) {
  const form: Axes = [Z, X, Y]
  const insole: V = [x, 0.038, z]
  g.loft(
    rubber,
    [
      [-0.208, 0.055, 0.018, 0.009],
      [-0.181, 0.073, 0.026, 0.012],
      [-0.087, 0.079, 0.026, 0.013],
      [0.013, 0.061, 0.026, 0.013],
      [0.086, 0.065, 0.026, 0.01],
    ],
    insole,
    form,
  )
  for (let j = 0; j < 8; j++)
    g.box(seal, [x, 0.011, z - 0.183 + j * 0.036], [j < 4 ? 0.126 : 0.113, 0.022, 0.019], 0.005)
  g.loft(
    boot,
    [
      [-0.202, 0.049, 0.023, 0.016],
      [-0.171, 0.07, 0.036, 0.019],
      [-0.092, 0.069, 0.039, 0.019],
      [-0.049, 0.062, 0.052, 0.018, 0, 0.018],
      [0.024, 0.058, 0.061, 0.024, 0, 0.019],
      [0.077, 0.061, 0.043, 0.018],
    ],
    [x, 0.081, z],
    form,
  )
  g.loft(
    seal,
    [
      [-0.211, 0.05, 0.018, 0.013],
      [-0.179, 0.072, 0.03, 0.012],
      [-0.151, 0.072, 0.032, 0.011],
    ],
    [x, 0.08, z - 0.001],
    form,
  )
  tailor(
    g,
    boot,
    [x, 0.082, z],
    [x, 0.247, z],
    [
      [0, 0.055, 0.064],
      [0.47, 0.069, 0.071],
      [0.76, 0.071, 0.073],
      [1, 0.057, 0.061],
    ],
  )
  for (let j = 0; j < 3; j++) {
    const y = 0.116 + j * 0.021
    g.beam(
      webbing,
      [x - 0.053, y - 0.006, z - 0.111 + 0.018 * j],
      [x + 0.058, y + 0.018, z - 0.102 + 0.018 * j],
      0.012,
      0.008,
    )
  }
  g.box(brass, [x, 0.179, z - 0.067], [0.055, 0.015, 0.014], 0.003)
  g.box(rubber, [x, 0.12, z + 0.057], [0.094, 0.118, 0.047], 0.01)
}

// The knees of seated passengers clear the underside of the hand-held
// terminal. The boot treads rest on the platform at y=0 in both poses.
function trousers(g: Shell, s: number, sitting: boolean, hip: V) {
  const ankle: V = [s * (sitting ? 0.125 : 0.159), 0.152, sitting ? -0.473 + 0.026 * s : 0.093 * s]
  const knee: V = [
    s * (sitting ? 0.134 : 0.141),
    sitting ? 0.511 : 0.512,
    sitting ? -0.424 : -0.061 + 0.066 * s,
  ]
  const thigh: V = [s * 0.091, hip[1], 0.005]
  flightBoot(g, ankle[0], ankle[2])
  tailor(
    g,
    jeans,
    ankle,
    knee,
    [
      [0.048, 0.067, 0.072],
      [0.127, 0.068, 0.07],
      [0.153, 0.072, 0.077],
      [0.226, 0.079, 0.078],
      [0.291, 0.068, 0.078],
      [0.434, 0.073, 0.083],
      [0.513, 0.072, 0.082],
      [0.673, 0.064, 0.071],
      [0.799, 0.071, 0.076],
      [0.865, 0.077, 0.074],
      [1.069, 0.072, 0.072],
    ],
    16,
    0.044,
  )
  tailor(
    g,
    webbing,
    ankle,
    knee,
    [
      [0.118, 0.077, 0.084],
      [0.181, 0.078, 0.085],
    ],
    14,
  )
  tailor(
    g,
    jeans,
    knee,
    thigh,
    [
      [-0.123, 0.063, 0.064],
      [-0.029, 0.076, 0.078],
      [0.195, 0.081, 0.087],
      [0.256, 0.081, 0.088],
      [0.306, 0.085, 0.09],
      [0.574, 0.096, 0.101],
      [0.73, 0.092, 0.102],
      [1, 0.084, 0.091],
    ],
    18,
    0.034,
  )
  tailor(
    g,
    webbing,
    knee,
    thigh,
    [
      [0.25, 0.087, 0.094],
      [0.332, 0.09, 0.097],
    ],
    16,
  )
  const k = add(knee, [0, 0.003, -0.059])
  g.loft(
    webbing,
    [
      [-0.031, 0.053, 0.062, 0.027],
      [0.011, 0.066, 0.073, 0.023],
      [0.042, 0.051, 0.063, 0.021],
    ],
    k,
    front,
  )
  g.loft(
    seal,
    [
      [0.037, 0.049, 0.057, 0.022],
      [0.051, 0.039, 0.043, 0.014],
    ],
    k,
    front,
  )
  for (let j = -1; j <= 1; j++) g.box(webbing, add(k, [0, j * 0.018, -0.051]), [0.065, 0.006, 0.005])
  const bag = add(knee, mul(sub(thigh, knee), 0.568))
  const side: Axes = [[s, 0, 0], sitting ? Z : Y, sitting ? Y : Z]
  g.loft(
    jeans,
    [
      [0.081, 0.102, 0.063, 0.014],
      [0.113, 0.097, 0.058, 0.012],
      [0.119, 0.088, 0.053, 0.011],
    ],
    bag,
    side,
  )
  g.box(
    webbing,
    add(bag, [s * 0.12, sitting ? 0 : 0.057, sitting ? 0.062 : 0]),
    [0.016, 0.062, 0.118],
    0.006,
    side,
  )
  g.box(
    zinc,
    add(bag, [s * 0.126, sitting ? 0 : 0.049, sitting ? 0.059 : 0]),
    [0.008, 0.021, 0.027],
    0.003,
    side,
  )
}

function helmet(g: Shell, head: V, duty: Duty) {
  const start = g.pos.length
  const shell =
    duty === 'porter' ? safety : duty === 'reader' ? light : duty === 'attendant' ? merino : oilskin
  const base: V = [0, -0.146, 0],
    top: V = [0, 0.165, 0]
  tailor(
    g,
    seal,
    base,
    top,
    [
      [0.02, 0.076, 0.095],
      [0.109, 0.115, 0.123],
      [0.28, 0.131, 0.143],
      [0.493, 0.145, 0.157],
      [0.731, 0.128, 0.149],
      [0.869, 0.104, 0.116],
      [0.971, 0.046, 0.054],
    ],
    28,
  )
  // Curved polarised shield within a compressible gasket. The viewer
  // sees the same rays move across the glass as the wearer looks around.
  tailor(
    g,
    visor,
    base,
    top,
    [
      [0.138, 0.111, 0.132, 0.029],
      [0.205, 0.129, 0.148, 0.029],
      [0.36, 0.14, 0.158, 0.029],
      [0.497, 0.141, 0.157, 0.029],
      [0.61, 0.138, 0.152, 0.029],
      [0.708, 0.121, 0.146, 0.029],
      [0.759, 0.109, 0.144, 0.029],
    ],
    32,
  )
  tailor(
    g,
    shell,
    base,
    top,
    [
      [0.693, 0.144, 0.184, 0.014],
      [0.766, 0.14, 0.177, 0.008],
      [0.818, 0.127, 0.144],
      [0.903, 0.102, 0.118],
      [0.96, 0.071, 0.074],
      [0.988, 0.039, 0.045],
      [1, 0.019, 0.021],
    ],
    32,
  )
  tailor(
    g,
    seal,
    base,
    top,
    [
      [0.666, 0.144, 0.186, 0.013],
      [0.692, 0.145, 0.187, 0.014],
    ],
    32,
  )
  tailor(
    g,
    shell,
    base,
    top,
    [
      [0, 0.084, 0.093, 0.014],
      [0.054, 0.108, 0.111, 0.017],
      [0.139, 0.117, 0.139, 0.036],
      [0.187, 0.114, 0.143, 0.032],
    ],
    28,
  )
  for (const s of sides) {
    const ear: Axes = [[s, 0, 0], Y, Z]
    g.loft(
      shell,
      [
        [0.091, 0.102, 0.099, 0.035],
        [0.13, 0.094, 0.083, 0.029],
        [0.146, 0.069, 0.076, 0.022],
      ],
      [0, -0.026, 0.046],
      ear,
    )
    g.band(seal, [0, 0.001, 0.006], 0.126, 0.153, 0.067, 0, 0.006, 18, ear)
    g.band(zinc, [0, 0.001, 0.006], 0.153, 0.163, 0.058, 0, 0.003, 24, ear)
    g.band(rubber, [0, 0.001, 0.006], 0.162, 0.165, 0.046, 0, 0.001, 20, ear)
    g.box(s === 1 ? gold : turquoise, [s * 0.166, 0.001, 0.007], [0.003, 0.006, 0.051])
    g.pipe(zinc, [s * 0.125, -0.024, -0.041], [s * 0.095, -0.105, -0.115], 0.012, 8)
    g.box(seal, [s * 0.044, -0.103, -0.163], [0.058, 0.027, 0.02], 0.006)
    for (let j = -1; j <= 1; j++)
      g.box(zinc, [s * 0.044 + j * 0.013, -0.102, -0.172], [0.006, 0.019, 0.004])
    g.box(rubber, [0.106 * s, 0.076, -0.114], [0.037, 0.018, 0.037], 0.004)
    g.box(light, [0.106 * s, 0.076, -0.133], [0.026, 0.007, 0.006], 0.002)
  }
  g.box(seal, [0, -0.024, 0.14], [0.129, 0.096, 0.039], 0.015)
  for (let j = -2; j <= 2; j++) g.box(zinc, [j * 0.021, -0.027, 0.16], [0.009, 0.057, 0.007])
  // The shell is pressure formed. A retaining band locks the edge of
  // the visor to the side seals without piercing its optical surface.
  for (const s of sides) {
    for (const y of [-0.08, 0.037]) {
      g.turn(
        zinc,
        [s * 0.139, y, 0.045],
        [
          [0.002, 0.009],
          [0.01, 0.008],
          [0.011, 0],
        ],
        8,
        [[s, 0, 0], Y, Z],
      )
    }
    g.turn(
      brass,
      [0, 0.002, 0.001],
      [
        [0.158, 0.038],
        [0.159, 0.043],
        [0.167, 0.044],
      ],
      24,
      [[s, 0, 0], Y, Z],
      -0.77,
      2.21,
    )
    g.box(seal, [s * 0.109, 0.082, 0.056], [0.028, 0.019, 0.086], 0.007)
    for (let j = -2; j <= 2; j++)
      g.box(zinc, [s * 0.122, 0.082, 0.054 + 0.012 * j], [0.005, 0.011, 0.006])
  }
  const angle =
    duty === 'reader' ? -0.415 : duty === 'porter' ? -0.139 : duty === 'attendant' ? -0.251 : 0.048
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (let i = start; i < g.pos.length; i += 3) {
    const y = g.pos[i + 1],
      z = g.pos[i + 2],
      v = g.norm[i + 1],
      w = g.norm[i + 2]
    g.pos[i] += head[0]
    g.pos[i + 1] = head[1] + c * y - s * z
    g.pos[i + 2] = head[2] + s * y + c * z
    g.norm[i + 1] = c * v - s * w
    g.norm[i + 2] = s * v + c * w
  }
}

function jacket(g: Shell, hip: V, shoulder: V, duty: Duty) {
  const curve = sub(shoulder, hip)
  const centre = (t: number) => add(hip, mul(curve, t))
  const cloth =
    duty === 'porter' ? safety : duty === 'passenger' ? oilskin : duty === 'attendant' ? merino : fleece
  tailor(
    g,
    jeans,
    hip,
    shoulder,
    [
      [-0.155, 0.119, 0.081],
      [-0.09, 0.156, 0.113],
      [0.163, 0.17, 0.112],
    ],
    20,
  )
  tailor(
    g,
    cloth,
    hip,
    shoulder,
    [
      [0.015, 0.173, 0.121],
      [0.102, 0.177, 0.137],
      [0.211, 0.162, 0.123],
      [0.316, 0.147, 0.122],
      [0.381, 0.166, 0.13],
      [0.414, 0.166, 0.128],
      [0.451, 0.153, 0.113],
      [0.519, 0.167, 0.131],
      [0.643, 0.177, 0.137],
      [0.824, 0.195, 0.136],
      [0.919, 0.219, 0.133],
      [1.012, 0.217, 0.124],
      [1.069, 0.159, 0.11],
      [1.112, 0.121, 0.097],
    ],
    24,
    0.025,
  )
  tailor(
    g,
    webbing,
    hip,
    shoulder,
    [
      [0.144, 0.175, 0.141],
      [0.235, 0.172, 0.135],
    ],
    24,
  )
  const belt = centre(0.182)
  g.box(rubber, add(belt, [0, 0, -0.151]), [0.113, 0.067, 0.032], 0.01)
  g.box(zinc, add(belt, [0, 0, -0.167]), [0.096, 0.044, 0.014], 0.005)
  g.box(seal, add(belt, [0, 0, -0.176]), [0.062, 0.031, 0.009])
  // Two insulated hose connections beneath the shoulder yoke. The
  // passenger has a compact backpack, the reader's tank is off the seat.
  for (const s of sides) {
    if (duty !== 'reader' && duty !== 'attendant') {
      g.loft(
        seal,
        [
          [-0.183, 0.051, 0.039, 0.019],
          [-0.126, 0.066, 0.053, 0.034],
          [0.134, 0.064, 0.058, 0.033],
          [0.186, 0.048, 0.041, 0.021],
        ],
        add(centre(0.64), [s * 0.084, 0, 0.159]),
        [Y, X, Z],
      )
      g.box(cloth, add(centre(0.642), [s * 0.084, 0.014, 0.197]), [0.113, 0.273, 0.083], 0.021)
      for (const rise of [-0.071, 0.097])
        g.box(webbing, add(centre(0.642), [s * 0.084, rise, 0.233]), [0.123, 0.031, 0.031], 0.008)
      g.box(zinc, add(centre(0.218), [s * 0.107, 0, 0.111]), [0.065, 0.055, 0.041], 0.009)
    }
    const pouch = add(centre(0.105), [s * 0.129, 0, -0.089])
    g.box(jeans, pouch, [0.086, 0.096, 0.057], 0.014)
    g.box(webbing, add(pouch, [0, 0.032, -0.025]), [0.09, 0.037, 0.018], 0.006)
    g.box(zinc, add(pouch, [0, 0.02, -0.034]), [0.021, 0.019, 0.007])
    const anchors: V[] = [
      add(centre(1.048), [0.132 * s, 0.019, 0.061]),
      add(centre(1.077), [0.124 * s, 0.006, -0.024]),
      add(centre(0.971), [0.129 * s, 0.01, -0.12]),
      add(centre(0.816), [0.118 * s, 0.002, -0.133]),
      add(centre(0.614), [0.093 * s, 0, -0.144]),
      add(centre(0.25), [0.079 * s, 0, -0.134]),
    ]
    for (let j = 1; j < anchors.length; j++) {
      g.beam(webbing, anchors[j - 1], anchors[j], 0.045, 0.013, 0.002)
    }
    const connector = add(centre(0.787), [s * 0.117, 0.008, -0.139])
    g.box(seal, connector, [0.066, 0.088, 0.028], 0.008)
    g.band(zinc, connector, 0.01, 0.027, 0.024, 0.016, 0.003, 16, front)
    g.box(s === 1 ? gold : turquoise, add(connector, [0, -0.031, -0.016]), [0.028, 0.005, 0.008])
    g.box(zinc, add(centre(0.422), [s * 0.089, 0, -0.145]), [0.058, 0.029, 0.018], 0.004)
    g.box(rubber, add(centre(0.422), [s * 0.089, 0.003, -0.154]), [0.034, 0.009, 0.004])
  }
  const stem = add(centre(0.633), [0, 0, -0.148])
  g.beam(seal, add(belt, [0, 0.036, -0.129]), add(centre(0.983), [0, 0, -0.153]), 0.011, 0.016)
  g.box(duty === 'porter' ? light : jeans, stem, [0.114, 0.13, 0.052], 0.012)
  g.box(seal, add(stem, [0, 0.022, -0.028]), [0.099, 0.059, 0.012], 0.004)
  g.box(zinc, add(stem, [0.024, 0.022, -0.035]), [0.033, 0.041, 0.008])
  g.box(turquoise, add(stem, [-0.021, 0.022, -0.035]), [0.033, 0.008, 0.008])
  for (let i = -2; i <= 2; i++)
    g.box(webbing, add(stem, [i * 0.018, -0.035, -0.026]), [0.009, 0.029, 0.007])
  tailor(
    g,
    rubber,
    hip,
    shoulder,
    [
      [1.014, 0.114, 0.115],
      [1.203, 0.103, 0.11],
    ],
    20,
  )
  tailor(
    g,
    zinc,
    hip,
    shoulder,
    [
      [1.096, 0.14, 0.132],
      [1.125, 0.143, 0.137],
      [1.148, 0.123, 0.121],
    ],
    20,
  )
  tailor(
    g,
    seal,
    hip,
    shoulder,
    [
      [1.144, 0.122, 0.121],
      [1.185, 0.121, 0.119],
    ],
    20,
  )
}

function gloved(g: Shell, wrist: V, direction: V, s: number) {
  const hand = add(wrist, mul(direction, 0.095))
  tailor(
    g,
    rubber,
    wrist,
    hand,
    [
      [-0.13, 0.037, 0.035],
      [0.231, 0.043, 0.039],
      [0.827, 0.049, 0.031],
      [1, 0.048, 0.026],
    ],
    12,
  )
  const u = unit(cross(direction, X))
  const side = unit(cross(u, direction))
  for (let i = 0; i < 4; i++) {
    const knuckle = add(hand, mul(side, (i - 1.5) * 0.0215))
    const length = i === 3 ? 0.046 : i === 1 ? 0.064 : 0.057
    const joint = add(add(knuckle, mul(direction, length * 0.652)), mul(u, 0.006))
    const tip = add(joint, add(mul(direction, length * 0.348), mul(u, 0.017)))
    g.pipe(seal, knuckle, joint, 0.012, 7, 0.011)
    g.pipe(rubber, joint, tip, 0.011, 7, 0.009)
  }
  const t = add(hand, mul(side, -s * 0.056))
  g.pipe(boot, add(wrist, mul(side, -s * 0.024)), t, 0.019, 8, 0.015)
  g.pipe(rubber, t, add(t, mul(u, 0.031)), 0.015, 8, 0.011)
}

function arms(g: Shell, s: number, shoulder: V, duty: Duty) {
  const seated = duty === 'reader'
  const staff = duty === 'attendant'
  const cloth = staff ? merino : duty === 'porter' ? safety : seated ? fleece : oilskin
  const arm = add(shoulder, [s * 0.205, -0.012, 0])
  const elbow = add(arm, [
    s * (seated ? 0.021 : 0.043),
    -0.316,
    seated ? -0.073 : staff ? -0.147 : 0.021,
  ])
  const forearm: V = staff
    ? [-0.093 * s, -0.007, -0.255]
    : seated
      ? [-0.084 * s, -0.037, -0.225]
      : duty === 'porter' && s === 1
        ? [-0.135, 0.098, -0.223]
        : [-0.013 * s, -0.231, -0.118 + 0.028 * s]
  const wrist = add(elbow, forearm)
  tailor(
    g,
    cloth,
    arm,
    elbow,
    [
      [-0.23, 0.036, 0.044],
      [-0.172, 0.071, 0.073],
      [0, 0.084, 0.088],
      [0.187, 0.083, 0.091],
      [0.238, 0.082, 0.083],
      [0.409, 0.068, 0.075],
      [0.458, 0.072, 0.07],
      [0.562, 0.065, 0.073],
      [0.723, 0.061, 0.067],
      [0.813, 0.063, 0.073],
      [1, 0.06, 0.063],
      [1.106, 0.052, 0.058],
    ],
    16,
    0.039,
  )
  tailor(
    g,
    duty === 'porter' ? light : webbing,
    arm,
    elbow,
    [
      [0.286, 0.085, 0.089],
      [0.382, 0.076, 0.082],
    ],
    16,
  )
  tailor(
    g,
    cloth,
    elbow,
    wrist,
    [
      [-0.159, 0.049, 0.054],
      [0.039, 0.061, 0.065],
      [0.259, 0.064, 0.069],
      [0.438, 0.063, 0.065],
      [0.529, 0.056, 0.059],
      [0.654, 0.057, 0.062],
      [0.821, 0.047, 0.051],
      [0.975, 0.043, 0.039],
    ],
    16,
    0.032,
  )
  tailor(
    g,
    jeans,
    elbow,
    wrist,
    [
      [0.109, 0.073, 0.079],
      [0.393, 0.071, 0.076],
      [0.486, 0.067, 0.071],
    ],
    16,
    0.027,
  )
  tailor(
    g,
    seal,
    elbow,
    wrist,
    [
      [0.811, 0.054, 0.06],
      [0.972, 0.052, 0.05],
    ],
    16,
  )
  tailor(
    g,
    zinc,
    elbow,
    wrist,
    [
      [0.846, 0.056, 0.061],
      [0.891, 0.055, 0.059],
    ],
    16,
  )
  const grip = seated ? unit([-0.451 * s, -0.547, -0.713]) : unit(forearm)
  gloved(g, wrist, grip, s)
  const patch = add(arm, [s * 0.068, -0.046, -0.019])
  g.box(seal, patch, [0.025, 0.067, 0.097], 0.006)
  g.box(light, add(patch, [s * 0.014, 0.005, 0]), [0.01, 0.048, 0.083], 0.003)
  for (const j of [-1, 0, 1])
    g.box(j === 1 ? safety : webbing, add(patch, [s * 0.02, 0, j * 0.018]), [0.006, 0.027, 0.011])
}

// A rugged field reader with a laminated, recessed display. The tilt
// keeps the lower edge on the traveller's thighs and the screen in view.
function slate(g: Shell, adjust = 0) {
  const body: V = [0, 0.698 + adjust, -0.542]
  const u: V = [0, 0.53, -0.848],
    v: V = [0, 0.848, 0.53]
  const frame: Axes = [X, u, v]
  g.box(seal, body, [0.263, 0.184, 0.019], 0.008, frame)
  g.box(zinc, add(body, mul(v, 0.009)), [0.251, 0.176, 0.006], 0.002, frame)
  g.box(rubber, add(body, mul(v, 0.012)), [0.238, 0.16, 0.006], 0.002, frame)
  for (let j = 0; j < 5; j++) {
    const start = add(add(body, mul(v, 0.016)), mul(u, 0.057 - j * 0.025))
    const w = j ? 0.139 - 0.01 * j : 0.214
    g.box(
      j ? turquoise : gold,
      add(start, [0.107 - w * 0.5, 0, 0]),
      [w, j ? 0.005 : 0.012, 0.002],
      0,
      frame,
    )
  }
  for (const s of sides)
    g.box(webbing, [s * 0.102, 0.698 + adjust, -0.542], [0.021, 0.187, 0.027], 0.004, frame)
}

export function suit(duty: Duty, g: Shell = new Shell(true), heightAdjustment = 0) {
  const reading = duty === 'reader'
  const hip: V = [0, reading ? 0.619 + heightAdjustment : 0.951, 0]
  const shoulder = add(hip, [0, reading ? 0.499 : 0.529, reading ? -0.164 : -0.028])
  const head = add(shoulder, [0, 0.203, reading ? -0.072 : -0.023])
  for (const side of sides) trousers(g, side, reading, hip)
  jacket(g, hip, shoulder, duty)
  for (const side of sides) arms(g, side, shoulder, duty)
  helmet(g, head, duty)
  if (reading) slate(g, heightAdjustment)
  return g
}
