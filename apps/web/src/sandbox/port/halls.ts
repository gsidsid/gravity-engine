import { type V, add, mul, sub } from '../vessel/geometry'
import {
  type Works,
  coat,
  steel,
  aluminium,
  concrete,
  cream,
  oxide,
  safety,
  carbon,
  blue,
  tile,
} from './kit'
import { workshop } from './industry'

// Raked portal frames, specified as a section through each maintenance bay.
// Coordinates are lateral offset / half-span, height / roof datum.
type Profile = [number, number][]
const assembly: Profile = [
  [-1, 0.591],
  [-0.943, 0.675],
  [-0.758, 0.739],
  [-0.564, 0.797],
  [-0.436, 0.832],
  [-0.398, 0.844],
  [-0.387, 0.927],
  [-0.284, 0.954],
  [-0.142, 0.969],
  [0, 0.973],
  [0.13, 0.969],
  [0.258, 0.957],
  [0.382, 0.931],
  [0.398, 0.844],
  [0.553, 0.819],
  [0.729, 0.768],
  [0.935, 0.691],
  [1, 0.591],
]
const transfer: Profile = [
  [-1, 0.63],
  [-0.902, 0.68],
  [-0.711, 0.694],
  [-0.495, 0.719],
  [-0.206, 0.773],
  [0.087, 0.833],
  [0.379, 0.902],
  [0.618, 0.961],
  [0.66, 0.966],
  [0.691, 0.78],
  [0.888, 0.733],
  [1, 0.63],
]
const depot: Profile = [
  [-1, 0.592],
  [-0.967, 0.64],
  [-0.848, 0.726],
  [-0.619, 0.825],
  [-0.427, 0.881],
  [-0.273, 0.916],
  [-0.136, 0.935],
  [0, 0.938],
  [0.136, 0.935],
  [0.273, 0.916],
  [0.427, 0.881],
  [0.619, 0.825],
  [0.848, 0.726],
  [0.967, 0.64],
  [1, 0.592],
]

function lintel(t: number, a: V, b: V): V {
  return add(a, mul(sub(b, a), t))
}

export function hangar(
  g: Works,
  s: number,
  x: number,
  z: number,
  width: number,
  depth: number,
  h: number,
  open: boolean,
) {
  const main = s > 0 && open
  const profile = main ? assembly : open ? transfer : depot
  const y = h * profile[0][1],
    r = width * 0.5
  const front = x + s * depth * 0.5
  const at = (d: number, a: number, b: number): V => [front - s * d, a, z + b]
  const face = (id: number, d: number, a: number, b: number, w: number, v: number, tint = 0xffffff) =>
    g.face(id, front - s * d, a, z + b, w, v, s, tint)
  const crown = (i: number, d: number, lift = 0) => at(d, h * profile[i][1] + lift, r * profile[i][0])
  // The roof structure cantilevers beyond the sliding doors. The upper
  // clerestory and the lifting tracks are continuous across each opening.
  g.box(concrete, [x, 0.114, z], [depth + 0.434, 0.322, width + 0.61])
  const line = [
    -3.348,
    -0.629,
    depth * 0.219,
    depth * 0.421,
    depth * 0.616,
    depth * 0.805,
    depth + 1.777,
  ]
  const base = main ? aluminium : open ? 0xb3b1a6 : 0x7a7d78
  for (let i = 0; i < profile.length - 1; i++) {
    const [u, a] = profile[i],
      [v, b] = profile[i + 1]
    const out: V = [0, (v - u) * r, (a - b) * h]
    const vertical = Math.abs(a - b) > 2.6 * (v - u)
    for (let j = 0; j < line.length - 1; j++) {
      const left = line[j],
        right = line[j + 1]
      const skylight = vertical || (main && (i === 2 || i === 14) && j > 1 && j < 6)
      const t = skylight ? tile.glazing : tile.roof
      const tint = skylight ? 0xc2c4b7 : (i * 5 + j * 3) % 7 ? base : 0xa39f91
      g.sheet(t, tint, [crown(i, left), crown(i + 1, left), crown(i + 1, right), crown(i, right)], out)
      if (skylight) g.beam(steel, crown(i, left, 0.128), crown(i + 1, left, 0.128), 0.343)
    }
    g.sheet(
      0,
      steel,
      [
        crown(i, -3.394, -0.375),
        crown(i + 1, -3.394, -0.375),
        crown(i + 1, depth + 1.662, -0.375),
        crown(i, depth + 1.662, -0.375),
      ],
      mul(out, -1),
    )

    // Set the upper windows deep inside the edge and back trusses.
    const glazing = open && Math.abs((u + v) * 0.5) < 0.757
    for (const [d, way] of [
      [2.43, s],
      [depth, -s],
    ]) {
      const lower = d === depth ? y : y + 1.081
      const topLeft = crown(i, d),
        topRight = crown(i + 1, d)
      const ledgeLeft = at(d, Math.min(lower, topLeft[1]), u * r)
      const ledgeRight = at(d, Math.min(lower, topRight[1]), v * r)
      const skin = glazing ? tile.glazing : tile.metal
      g.sheet(
        skin,
        glazing ? cream : aluminium,
        [topLeft, topRight, ledgeRight, ledgeLeft],
        [way, 0, 0],
      )
      if (open) {
        const nudge: V = [-0.188 * way, 0, 0]
        g.sheet(
          tile.rib,
          steel,
          [add(topLeft, nudge), add(topRight, nudge), add(ledgeRight, nudge), add(ledgeLeft, nudge)],
          [-way, 0, 0],
        )
      }
      if (glazing) g.beam(steel, ledgeLeft, topLeft, 0.376)
    }
    // Independent pairs of chords and tension members, visible in profile,
    // across the roof, and inside the hall from the runway.
    for (const j of [0, 2, 4, 6]) {
      const d = line[j],
        eave = j === 0
      const lift = eave ? 1.337 : main ? 1.06 : 0.724
      const a = crown(i, d, lift),
        b = crown(i + 1, d, lift)
      const c = crown(i, d, -0.661),
        f = crown(i + 1, d, -0.661)
      g.beam(eave ? aluminium : steel, a, b, 0.342, 0.571)
      g.beam(steel, c, f, 0.246, 0.407)
      g.beam(steel, c, a, 0.217, 0.381)
      const mid = lintel(0.5, c, f)
      g.beam(steel, a, mid, 0.177, 0.271)
      g.beam(steel, mid, b, 0.177, 0.271)
      if (eave)
        g.beam(
          main ? cream : concrete,
          crown(i, d - 0.226, 0.776),
          crown(i + 1, d - 0.226, 0.776),
          0.614,
          0.167,
        )
    }
    if (i % 3 === 0) g.beam(steel, crown(i, -3.381, 0.225), crown(i, depth + 1.711, 0.225), 0.167)
    if (open) {
      const bottom = at(-1.721, y + 0.744, u * r),
        corner = at(-1.721, y + 0.744, v * r)
      const mid = lintel(0.5, bottom, corner)
      g.beam(steel, bottom, crown(i, -1.721, -0.32), 0.318)
      g.beam(blue, crown(i, -1.721, -0.42), mid, 0.227)
      g.beam(blue, crown(i + 1, -1.721, -0.42), mid, 0.227)
    }
  }
  // Reinforced service side, frequently visible first on initial approach.
  const rear = front - s * depth
  g.box(steel, [rear, y * 0.5, z], [0.727, y, width])
  for (let i = 0; i < 8; i++) {
    const off = ((i - 3.5) * width) / 8
    g.face(
      tile.metal,
      rear - s * 0.41,
      y * 0.5,
      z + off,
      width / 8 - 0.164,
      y - 0.221,
      -s,
      i % 3 === 0 ? aluminium : cream,
    )
    g.face(tile.windows, rear - s * 0.544, y * 0.768, z + off, width / 8 - 0.842, 2.923, -s)
    g.box(steel, at(depth + 0.639, y * 0.5, off - width / 16), [1.153, y, 0.573])
    g.beam(
      aluminium,
      at(depth + 2.277, 0.17, off - width / 16),
      at(depth + 0.86, y * 0.482, off - width / 16),
      0.543,
    )
    if (i % 3 === 1) g.face(tile.vent, rear - s * 0.751, y * 0.505, z + off, 5.183, 3.517, -s)
  }
  g.box(steel, at(depth + 0.864, y * 0.658, 0), [0.96, 0.482, width])
  g.box(concrete, at(depth + 0.65, 1.051, 0), [0.824, 2.106, width])
  for (const offset of [width * 0.233, -width * 0.141]) {
    g.box(blue, at(depth + 1.371, 3.114, offset), [1.964, 6.312, 9.373])
    g.face(tile.shutter, rear - s * 2.381, 3.118, z + offset, 8.641, 5.736, -s)
    g.box(aluminium, at(depth + 1.483, 6.565, offset), [4.288, 0.539, 10.871])
    g.lamp(at(depth + 2.891, 6.142, offset), 0xffcb87, 2.482)
  }
  // Plate-clad flying buttresses rise from isolated concrete footings to
  // the ends of the external roof trusses. Glazing is recessed behind them.
  for (const side of [-1, 1]) {
    const b = side * r
    g.box(steel, at(depth * 0.5, y * 0.5, b), [depth, y, 0.73])
    for (let row = 0; row < 8; row++) {
      const u = (depth * row) / 8,
        v = (depth * (row + 1)) / 8
      const panel = (id: number, lo: number, hi: number, tint: number, shift = 0.441) =>
        g.sheet(
          id,
          tint,
          [
            at(u, hi, b + side * shift),
            at(v, hi, b + side * shift),
            at(v, lo, b + side * shift),
            at(u, lo, b + side * shift),
          ],
          [0, 0, side],
        )
      panel(tile.metal, 0.412, y * 0.643, row % 3 ? base : cream)
      panel(tile.glazing, y * 0.648, y * 0.871, cream)
      panel(tile.rib, y * 0.874, y, aluminium)
      if (row === 1 || row === 2 || row === 6) panel(tile.vent, y * 0.342, y * 0.55, cream, 0.527)
      if (row % 2 === 0) {
        g.g.loft(
          coat(concrete),
          [
            [0, 1.54, 1.107, 0.164],
            [2.657, 1.287, 0.871, 0.121],
          ],
          at(u, 0, b + side * 1.307),
          [
            [0, 1, 0],
            [1, 0, 0],
            [0, 0, -1],
          ],
        )
        g.beam(steel, at(u, 2, b + side * 1.733), at(u, y + 0.641, b + side * 0.48), 1.194, 0.736)
        g.beam(aluminium, at(u, 2, b + side * 2.099), at(u, y + 1.201, b + side * 0.849), 0.521, 0.776)
        g.beam(blue, at(u, y * 0.69, b + side * 1.044), at(u, y * 1.037, b - side * 1.111), 0.492)
      } else {
        g.box(carbon, at(u, y * 0.5, b + side * 0.617), [0.469, y, 0.579])
        g.pipe(steel, at(u, 0, b + side * 0.967), at(u, y, b + side * 0.967), 0.202)
      }
    }
    for (const [level, w] of [
      [0.64, 0.521],
      [0.868, 0.373],
      [0.996, 0.683],
    ])
      g.box(steel, at(depth * 0.5, y * level, b + side * 0.592), [depth + 2.661, w, 1.284])
    g.box(concrete, at(depth * 0.5, 0.99, b + side * 0.671), [depth + 0.97, 1.946, 0.588])
    g.box(steel, at(depth * 0.5, y * 0.784, b - side * 2.41), [depth, 0.752, 0.883])
    g.box(safety, at(depth * 0.5, y * 0.742, b - side * 2.41), [depth, 0.384, 0.57])
    g.pipe(steel, at(0, 2.684, b + side * 1.412), at(depth, 2.684, b + side * 1.412), 0.287)
    g.pipe(oxide, at(0, 3.483, b + side * 1.412), at(depth, 3.483, b + side * 1.412), 0.147)
  }

  // Double header with an open cable race and suspended lighting gantry.
  g.box(carbon, at(-0.272, y - 0.32, 0), [5.647, 1.554, width + 2.482])
  g.box(steel, at(-0.32, y + 0.906, 0), [5.656, 0.907, width + 2.618])
  g.box(aluminium, at(-3.08, y + 1.351, 0), [0.927, 0.238, width + 2.79])
  g.box(main ? oxide : blue, at(-3.161, y - 0.83, 0), [0.621, 0.577, width + 2.554])
  if (main) {
    g.box(blue, at(-2.527, y + 3.896, -width * 0.181), [1.201, 4.668, 17.481])
    face(tile.company, -3.184, y + 3.896, -width * 0.181, 17.337, 4.463)
  }
  for (let j = 0; j < 7; j++) {
    const offset = ((j - 3) * width) / 7.6
    g.box(steel, at(-3.254, y - 0.844, offset), [0.91, 0.776, 1.23])
    face(tile.light, -3.721, y - 0.849, offset, 0.928, 0.477)
    g.lamp(at(-3.777, y - 0.991, offset), 0xffcb89, j % 2 ? 3.04 : 4.287)
  }
  for (const side of [-1, 1]) {
    const w = open ? width * (main ? 0.194 : side > 0 ? 0.263 : 0.159) : width * 0.499
    const mid = side * (r - w * 0.5)
    const count = open ? 4 : 7
    for (let i = 0; i < count; i++) {
      const off = mid + ((i - (count - 1) * 0.5) * w) / count
      const d = 1.613 + 1.153 * (1 + (i * side) / count)
      const hw = (w / count) * 0.5
      g.box(steel, at(d, y * 0.48, off), [0.75, y * 0.958, 2 * hw + 0.21])
      face(tile.door, d - 0.446, y * 0.471, off, 2 * hw - 0.216, y * 0.923, open ? 0xacafa9 : 0xa8aaa7)
      face(tile.glazing, d - 0.492, y * 0.677, off, 2 * hw - 0.132, 1.389, cream)
      g.box(blue, at(d - 0.612, y * 0.476, off + hw), [0.763, y * 0.94, 0.233])
      g.box(aluminium, at(d - 0.619, y * 0.069, off), [0.612, 0.493, 2 * hw])
    }
    const b = side * (r - 1.676)
    g.box(steel, at(-0.19, y * 0.48, b), [3.211, y * 0.962, 2.37])
    g.beam(steel, at(-2.881, 0.432, b), at(-1.154, y * 0.63, b), 1.718, 0.971)
    g.box(concrete, at(-2.192, 1.041, b), [3.23, 2.131, 3.318])
    g.box(oxide, at(-1.58, y * 0.774, b), [0.984, 0.513, 2.418])
    face(tile.checker, -3.833, 0.869, b, 2.736, 0.849)
    if (main && side === 1) {
      g.box(blue, at(-1.92, y * 0.639, b - 1.741), [0.616, 5.379, 5.613])
      face(tile.number, -2.287, y * 0.639, b - 1.741, 5.271, 5.052)
    }
    // Paired drain and conduit run, then a maintenance handrail.
    for (const k of [0, 0.669]) {
      g.pipe(carbon, at(-0.061, 0, b - side * (2.57 + k)), at(-0.061, y, b - side * (2.57 + k)), 0.242)
    }
    const edge = side * (r - w)
    for (const h of [y * 0.417, y * 0.417 + 1.228])
      g.beam(steel, at(-1.574, h, b), at(-1.574, h, edge), 0.152)
    g.box(steel, at(-0.963, y * 0.417, mid), [1.769, 0.251, w])
    for (let j = 0; j < 8; j++) {
      const v = b + ((edge - b) * j) / 7
      g.beam(safety, at(-1.574, y * 0.417, v), at(-1.574, y * 0.417 + 1.245, v), 0.097)
    }
  }
  if (!open) return
  g.box(steel, at(depth * 0.814, y * 0.5, 0), [2, y, width - 2])
  g.box(0x686965, at(depth * 0.438, 0.189, 0), [depth * 0.871, 0.239, width - 3])
  workshop(g, front, s, z, width, depth, y)
  const beam = at(depth * 0.282, y * 0.741, 0)
  for (const t of [-1, 1]) {
    const d = depth * 0.282 + t * 1.413
    g.box(safety, at(d, y * 0.741, 0), [0.73, 1.716, width - 2])
    g.box(steel, at(d, y * 0.741 - 0.831, 0), [1.33, 0.224, width - 1.941])
    for (let j = 0; j < 16; j++) {
      const u = ((j - 7.5) * width) / 16
      g.box(steel, at(d + t * 0.393, y * 0.741, u), [0.174, 1.617, 0.147])
    }
  }
  const winch = add(beam, [0, -1.22, -7.73])
  g.box(oxide, winch, [4.293, 1.78, 2.437])
  for (const v of [-0.365, 0.365])
    g.pipe(carbon, add(winch, [0, 0, v]), add(winch, [0, -4, 0]), 0.061, 5)
  g.box(safety, add(winch, [0, -4, 0]), [0.65, 0.831, 1.03])
  for (let k = 0; k < 5; k++)
    for (const t of [-1, 1]) {
      const b = t * width * 0.213
      const d = 5 + 0.149 * k * depth
      const q = at(d, y - 0.81, b)
      for (const dx of [-2.65, 2.65])
        g.beam(steel, at(d + dx, h * 0.917, b), at(d + dx, y - 0.81, b), 0.101)
      g.box(steel, q, [6.674, 0.192, 0.603])
      g.sheet(
        tile.light,
        0xffdd97,
        [
          add(q, [-3, -0.14, -0.23]),
          add(q, [3, -0.14, -0.23]),
          add(q, [3, -0.14, 0.23]),
          add(q, [-3, -0.14, 0.23]),
        ],
        [0, -1, 0],
      )
    }
}
