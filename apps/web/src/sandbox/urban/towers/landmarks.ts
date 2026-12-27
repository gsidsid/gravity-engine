import { occupied } from '../../citykit/stackskin/rooms'
import { type Works, aluminium, carbon, coat, steel, tile } from '../../port/kit'
import { course, facade, fan, marker, slab, zinc } from '../../port/fabrication'
import { type V } from '../../vessel/geometry'
import { type Building, curtain, fold, hall } from './frame'

// Dimensions in metres. The shafts are let in to the transfer decks. Broad
// faces take the port's measured room glazing, folds and shoulders are solid.
const skins = {
  alpine: { shell: 0xcee1d9, edge: 0x477873, windows: 0x65ac9d, light: 0x94eaff, dark: 0x213936 },
  ice: { shell: 0xb5c6ce, edge: 0xb74c21, windows: 0xa5bebd, light: 0xff9934, dark: 0x384651 },
  badlands: { shell: 0x98745c, edge: 0xd17537, windows: 0xb3836c, light: 0x35f6fe, dark: 0x353032 },
}
type Landmark = Building & { lod: number; sign: number; base: number; paint: (typeof skins)['alpine'] }
type Station = [y: number, x: number, z: number, halfWidth: number, halfDepth: number]
type Plan = [number, number]

function lightStrip(
  g: Works,
  colour: number,
  x: number,
  z: number,
  w: number,
  foot: number,
  top: number,
  side = 1,
) {
  facade(g, tile.ice, [x, (foot + top) * 0.5, z], w, top - foot, 'z', side, colour)
}

// Flat service blades register to vertical bearings. Each return carries a
// continuous strip behind a projecting lip.
function blade(b: Landmark, shell: number, stations: Station[], lit: number, face = 1) {
  const { g, detail } = b
  const at = ([y, x, z, w, d]: Station, s: number, t: number, offset = 0): V => [
    x + w * s,
    y,
    z + d * t + t * offset,
  ]
  if (!detail) {
    for (const end of [0, stations.length - 1]) {
      const a = stations[end]
      g.g.face([at(a, -1, 1), at(a, 1, 1), at(a, 1, -1), at(a, -1, -1)], coat(shell), [
        0,
        end ? 1 : -1,
        0,
      ])
    }
  }
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      c = stations[i]
    if (!detail) {
      for (const s of [-1, 1]) {
        g.g.face(
          [at(a, s, 1), at(a, s, -1), at(c, s, -1), at(c, s, 1)],
          coat(s === face ? shell : b.theme === 'ice' ? 0x7d929e : b.paint.edge),
          [s, 0, 0],
        )
        g.g.face([at(a, -1, s), at(a, 1, s), at(c, 1, s), at(c, -1, s)], coat(shell), [0, 0, s])
      }
      // A raised thermal return follows the outer flank of each snow
      // shield above the upper occupied floors.
      if (b.theme === 'ice' && shell === b.paint.shell) {
        const outer = a[1] > 0 ? 1 : -1
        const point = (p: Station, t: number): V => [
          p[1] + outer * (p[3] + 0.096),
          p[0],
          p[2] + p[4] * t,
        ]
        g.sheet(
          tile.rib,
          0xc8c3ac,
          [point(c, -0.34), point(c, 0.34), point(a, 0.34), point(a, -0.34)],
          [outer, 0, 0],
        )
        g.sheet(
          tile.orange,
          0xff9849,
          [point(c, 0.369), point(c, 0.453), point(a, 0.453), point(a, 0.369)],
          [outer, 0, 0],
        )
      }
      if (lit)
        g.sheet(
          tile.ice,
          lit,
          [
            at(c, -0.79, face, 0.089),
            at(c, -0.52, face, 0.089),
            at(a, -0.52, face, 0.089),
            at(a, -0.79, face, 0.089),
          ],
          [0, 0, face],
        )
    } else {
      g.sheet(
        tile.rib,
        0x7b8a86,
        [
          at(c, 0.12, face, 0.101),
          at(c, 0.82, face, 0.101),
          at(a, 0.82, face, 0.101),
          at(a, 0.12, face, 0.101),
        ],
        [0, 0, face],
      )
      const x = at(a, -0.88, face, 0.087),
        y = at(c, -0.88, face, 0.087)
      g.beam(steel, x, y, 0.269, 0.316)
    }
  }
}

// A closed sky lobby. Shape the outer edge in plan, then pull the glass
// in behind both sheltering lips. Only the lit reveal follows the full sweep.
function skyLobby(b: Landmark, level: number, width: number, depth: number, colour: number) {
  const { g, paint, detail, h } = b
  const x = 1 - 1.36 / width, z = 1 - 1.36 / depth
  const plan: Plan[] = [
    [-x, 1], [x, 1], [1, z], [1, -z], [x, -1], [-x, -1], [-1, -z], [-1, z],
  ]
  const A = Math.min(13, 4.8 + 0.009 * h)
  function rim(y: number, k: number): V[] {
    return plan.map(([x, z]) => [x * width * k, level + y * A, z * depth * k])
  }
  const foot = rim(-1.26, 1),
    out = rim(-0.87, 1),
    lip = rim(-0.58, 1)
  const sill = rim(-0.38, 1),
    head = rim(0.63, 1),
    shade = rim(0.78, 1),
    roof = rim(1.1, 1)
  const drip = rim(0.777, 1.004),
    trim = rim(0.829, 1.004)
  if (!detail) {
    // The weather deck below closes the floor.
    g.g.face(roof, coat(paint.shell), [0, 1, 0])
  }
  for (let i = 0; i < plan.length; i++) {
    const j = (i + 1) % plan.length
    const toward: V = [out[i][2] - out[j][2], 0, out[j][0] - out[i][0]]
    const band = (a: V[], c: V[], rgb: number, id = 0) => {
      const p = [c[i], c[j], a[j], a[i]]
      if (id) g.sheet(id, rgb, p, toward)
      else g.g.face(p, coat(rgb), toward)
    }
    if (!detail) {
      band(foot, out, paint.dark)
      band(out, lip, colour, tile.ice)
      band(lip, sill, paint.edge)
      band(sill, head, paint.windows, tile.ribbon)
      band(head, shade, paint.dark)
      band(shade, roof, paint.shell)
    } else {
      g.beam(steel, sill[i], head[i], 0.82, 0.99)
      band(drip, trim, zinc)
      const d = Math.hypot(toward[0], toward[2])
      const n = Math.max(1, Math.ceil(d / 16))
      const post = (a: V[], q: number): V => [
        (a[i][0] * (1 - q) + a[j][0] * q) * 1.003,
        a[i][1],
        (a[i][2] * (1 - q) + a[j][2] * q) * 1.003,
      ]
      for (let k = 1; k < n; k++) {
        const p = post(sill, k / n),
          t = post(head, k / n)
        p[1] -= 0.29 * A
        t[1] += 0.31 * A
        g.beam(paint.shell, p, t, 0.39, 0.47)
      }
    }
  }
}

// Twin entrance scales. The civic hall retains its three-metre front doors.
// The buttresses above them carry a transfer concourse and a tall display
// wall. The three recessed plates are the mounting planes for city media.
function podium(b: Landmark) {
  const { g, u, v, h, podium: y, base, detail, sign: s, paint } = b
  hall(b)
  const portal = s * 0.48 * u
  const cinema = Math.max(0.08 * h, 14 + 0.25 * u)
  if (!detail) {
    curtain(
      g,
      0,
      0,
      u * 0.875,
      v * 0.832,
      y,
      base - 2.16,
      Math.min(1.8, 0.093 * Math.min(u, v)),
      paint.edge,
      tile.glazing,
      paint.windows,
    )
    course(
      g,
      paint.shell,
      [0, 0, 0],
      [base - 2.15, u * 0.888, v * 0.851, 1.93],
      [base, u * 0.888, v * 0.851, 1.93],
    )
    for (const side of [-1, 1]) {
      // Each outer bearing completes the return on the entrance side.
      const x = side * u
      fold(
        g,
        paint.shell,
        [
          [x * 0.76, y - 0.44],
          [x * 0.97, y - 0.44],
          [x * 0.97, base + 7.2],
          [x * 0.76, base + 7.2],
        ],
        v * 0.5,
        v - 1.54,
      )
      lightStrip(g, paint.light, x * 0.817, v - 1.45, 0.67, y + 0.4, base - 0.74)
      // Roof chords and external lift bays give the elevated concourse
      // its own street frontage, behind the media wing.
      fold(
        g,
        paint.dark,
        [
          [x * 0.347, y - 0.21],
          [x * 0.403, y - 0.21],
          [x * 0.403, base - 2.89],
          [x * 0.347, base - 2.89],
        ],
        v * 0.717,
        v * 0.895,
      )
      g.box(paint.edge, [x * 0.52, base - 2.715, v * 0.841], [u * 0.462, 1.36, 0.184 * v])
      lightStrip(g, paint.light, x * 0.51, v * 0.933 + 0.053, u * 0.361, base - 2.961, base - 2.521)
    }
    // Recessed commercial strip, standing clear of the door lintel.
    g.box(paint.dark, [0, 8, v - 2.55], [u * 0.77, 2.77, 3.9])
    g.box(paint.edge, [0, 9.51, v - 2.42], [u * 0.81, 0.46, 4.31])
    lightStrip(g, paint.light, 0, v - 0.319, u * 0.727, 6.34, 6.61)
    g.box(paint.shell, [0, 6.42, v - 2.679], [u * 0.784, 0.48, 4.54])
    // Integral hoist casing below the first sky lobby.
    const tall = 0.17 * h
    const shoulder = 0.225 * h
    fold(
      g,
      paint.shell,
      [
        [portal - u * 0.22, base - 0.72],
        [portal + u * 0.217, base - 0.72],
        [portal + u * 0.217, 0.327 * h],
        [portal - u * 0.22, 0.327 * h],
      ],
      v * 0.364,
      v - 1.637,
    )
    g.box(carbon, [portal, shoulder, v - 1.47], [u * 0.345, tall + 1.81, 1.24])
    for (const side of [-1, 1])
      lightStrip(
        g,
        side > 0 ? paint.light : paint.edge,
        portal + side * u * 0.184,
        v - 1.549,
        0.29,
        0.137 * h,
        0.308 * h,
      )
    g.box(paint.dark, [0, cinema, -v * 0.77], [u * 1.14, u * 0.5 + 2.69, v * 0.46 - 1.68])
    g.box(paint.edge, [0, cinema - u * 0.25 - 1.16, -v * 0.76], [u * 1.19, 1.16, v * 0.48 - 1.09])
    lightStrip(
      g,
      paint.light,
      0,
      -v + 0.43,
      u * 0.993,
      cinema - u * 0.25 - 1.43,
      cinema - u * 0.25 - 0.9,
      -1,
    )
  } else {
    // Lower arcade. Splayed supports are placed between paired shop fronts.
    const pairs = Math.max(2, Math.min(6, Math.floor(u / 10)))
    for (const side of [-1, 1]) {
      for (let j = 1; j < pairs; j++) {
        const x = side * (4 + ((u - 9) * j) / pairs)
        g.box(steel, [x, 3.43, v - 3.76], [0.52, 6.44, 1.46])
        g.beam(paint.shell, [x, 3.12, v - 3.68], [x, 6.62, v - 0.87], 0.51, 0.68)
        g.box(paint.dark, [x, 0.61, v - 3.217], [0.82, 1.216, 1.43])
        lightStrip(g, paint.light, x, v - 3.008, 0.149, 1.88, 3.74)
        g.box(paint.edge, [x, 5.26, v - 2.06], [1.4, 0.26, 1.24])
      }
      const x = portal + side * 0.176 * u
      g.box(zinc, [x, 0.226 * h, v - 1.453], [0.37, 0.175 * h, 0.492])
      for (const sign of [-1, 1]) {
        const edge = sign * (v - 2.17)
        g.box(steel, [side * u * 0.721, base + 0.193, edge * 0.7], [1.44, 1.73, 3.58])
      }
      g.box(steel, [side * u * 0.579, cinema, -v + 1.4], [0.46, 0.5 * u + 2.21, 1.62])
      // Canopied maintenance entrance under each end of the arcade.
      const service = side * u * 0.621
      g.box(steel, [service, 2.216, v - 3.75], [4.41, 4.43, 1.03])
      facade(g, tile.door, [service, 1.837, v - 3.18], 3.1, 3.644, 'z', 1)
      g.box(paint.shell, [service, 4.27, v - 2.47], [5.86, 0.447, 4.14])
      lightStrip(g, paint.light, service, v - 0.341, 4.39, 4.18, 4.317)
      for (const end of [-1, 1]) {
        g.beam(
          zinc,
          [service + end * 2.53, 4.415, v - 0.926],
          [service + end * 2.53, 6.96, v - 3.91],
          0.119,
          0.17,
        )
        g.box(paint.dark, [service + end * 2.12, 2.03, v - 3.31], [0.4, 4.03, 0.772])
      }
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = side * (u * 0.29 + 2.71 * j)
        g.box(steel, [x, base + 0.76, -v * 0.62], [2.61, 1.83, 5.02])
        g.roof(tile.grating, x, base + 1.709, -v * 0.62, 2.41, 4.77)
      }
    }
  }
}

// The top of the projector mounting plate is a fixed survey point shared
// with the media rig. A separate illuminated obstruction post reaches h.
function beacon(b: Landmark, start: number) {
  const { g, u, v, h, sign, detail, paint } = b
  const x = sign * 0.255 * u,
    width = Math.max(2.54, Math.min(4.52, 0.08 * u)),
    depth = Math.max(2.41, Math.min(4, v * 0.091))
  if (!detail) {
    course(
      g,
      b.theme === 'ice' ? paint.shell : paint.edge,
      [x, 0, 0],
      [start - 1.3, width, depth, 1],
      [h - 8.7, width, depth, 1],
      [h - 2.11, width, depth, 1],
    )
    g.box(paint.dark, [x, h - 2.22, 0], [5.01, 0.84, 4.65])
    const at = x + sign * 2.24
    g.box(steel, [at, h - 1.64, 0], [0.63, 2.62, 0.66])
    g.box(0xd84a31, [at, h - 0.29, 0], [0.71, 0.58, 0.761])
    g.lamp([at, h - 0.21, 0], marker, 8.2, 1)
    lightStrip(g, paint.light, x, depth + 0.147, width * 1.69, h - 6.43, h - 4.93)
  } else {
    for (const s of [-1, 1]) {
      const z = s * 1.921
      g.box(zinc, [x, h - 1.94, z], [3.86, 0.246, 0.252])
      g.pipe(aluminium, [x + s * 1.647, h - 2.236, z], [x + s * 1.647, h - 1.832, 0], 0.079, 7)
    }
  }
}

// Each glass run terminates at a full weather deck or a transfer joint.
// At close range external maintenance walks sit between the room storeys.
function shaft(
  b: Landmark,
  x: number,
  z: number,
  w: number,
  d: number,
  foot: number,
  top: number,
  roof = false,
) {
  const { g, paint, detail, theme } = b
  const k = Math.min(1.74, Math.min(w, d) * 0.11)
  const seal = Math.min(3.34, (top - foot) * 0.119)
  if (!detail) {
    curtain(occupied(g, theme, b.lod, b.family, 'office'), x, z, w, d, foot, top - seal, k, paint.dark, tile.glazing, paint.windows)
    slab(
      g,
      roof ? paint.shell : paint.dark,
      [x, top - seal * 0.5, z],
      [2 * w + 0.45, seal, 2 * d + 0.45],
      k + 0.47,
    )
  } else {
    const floors = Math.max(2, Math.round((top - foot - seal) / 3.6))
    const pitch = (top - foot - seal) / floors
    for (const side of [-1, 1]) {
      const interval = Math.max(theme === 'badlands' ? 6 : 8, Math.ceil(floors / 7))
      for (let level = 4; level < floors; level += interval) {
        const y = foot + level * pitch
        g.box(steel, [x, y, z + side * (d + 0.49)], [2 * (w - k), 0.49, 1.33])
        g.box(paint.shell, [x, y + 0.31, z + side * (d + 1.06)], [2 * (w - k) - 0.39, 0.22, 0.24])
      }
      if (roof) {
        const r = Math.min(d * 0.16, w * 0.29, 3.41)
        fan(g, x, top - 0.091, z + side * d * 0.62, r)
        g.box(zinc, [x, top + 0.21, z + side * d * 0.417], [r * 0.64, 0.65, d * 0.69])
      }
    }
  }
}

// Wind turbines are recessed into the machine room beneath the crown.
// Use a ventilated throat with a radial stator rather than a flat roof decal.
function intake(b: Landmark, x: number, y: number, z: number, r: number) {
  const { g, paint, detail } = b
  const centre: V = [x, y, z]
  if (!detail) {
    g.g.turn(
      coat(paint.shell),
      centre,
      [
        [-r * 0.61, r * 0.96],
        [0, r],
        [r * 0.081, r * 0.787],
        [-r * 0.32, r * 0.694],
      ],
      12,
      [
        [0, 0, 1],
        [1, 0, 0],
        [0, 1, 0],
      ],
    )
    facade(g, tile.turbine, [x, y, z - r * 0.304], 1.49 * r, 1.49 * r, 'z', 1)
  } else {
    g.pipe(steel, [x, y, z - r * 0.39], [x, y, z + r * 0.063], r * 0.227, 12, r * 0.153)
    for (let i = 0; i < 11; i++) {
      const a = (i * 2 * Math.PI) / 11
      const point = (q: number, t: number, m: number): V => [
        x + r * q * Math.sin(a + t),
        y + r * q * Math.cos(a + t),
        z + r * m,
      ]
      const hub = point(0.172, -0.2, 0.014),
        tip = point(0.754, 0.524, -0.139)
      g.g.face([hub, point(0.172, 0.211, -0.083), tip], coat(zinc), [0, 0, 1])
      g.g.face([hub, tip, point(0.737, 0.19, -0.114)], coat(aluminium), [0, 0, 1])
    }
  }
}

// A full bay terminates on a horizontal weather deck. In the valley,
// intake rotors occupy a separate dry machine room on the upper return.
// The load path, the blind vertical service ducts and the panes use
// the same bearing lines. These remain legible from across the basin.
function alpine(b: Landmark) {
  const { u, v, h, base, paint } = b
  const a = Math.min(13, 4.8 + 0.009 * h)
  const first = h * 0.372, second = h * 0.647, loft = h * 0.877, cap = h * 0.954
  shaft(b, 0, 0, u * 0.798, v * 0.705, base, first - 1.26 * a)
  skyLobby(b, first, u * 0.797, v * 0.703, paint.light)
  shaft(b, 0, 0, u * 0.678, v * 0.611, first + 1.1 * a, second - 1.26 * a)
  skyLobby(b, second, u * 0.677, v * 0.609, paint.light)
  shaft(b, 0, 0, u * 0.541, v * 0.526, second + 1.1 * a, loft)
  shaft(b, 0, 0, u * 0.416, v * 0.345, loft, cap, true)
  for (const side of [-1, 1]) {
    const rail = side * 0.789 * u
    blade(b, paint.shell, [[base - 0.36, rail, 0, u * 0.04, v * 0.41],
      [first + 0.963 * a, rail, 0, u * 0.04, v * 0.41]], paint.light)
    for (const end of [-1, 1]) {
      const px = side * 0.471 * u
      const pz = end * v * 0.52
      blade(b, paint.shell, [[second + a, px, pz, u * 0.041, v * 0.039],
        [loft - 1.24, px, pz, u * 0.041, v * 0.039]], paint.light, end)
    }
    const r = Math.min(u * 0.143, v * 0.244, (cap - loft) * 0.303)
    intake(b, side * u * 0.186, (cap + loft) * 0.5, v * 0.345 + r * 0.352, r)
  }
  beacon(b, cap)
}

function heat(b: Landmark, x: number, y: number, w: number, d: number) {
  const { g, detail, paint } = b
  const size = Math.min(d * 0.4, 5.63)
  if (!detail) {
    slab(g, paint.edge, [x, y, 0], [2 * w, size, 2 * d], Math.min(1.12, Math.min(w, d) * 0.2))
    for (const side of [-1, 1]) {
      lightStrip(
        g,
        paint.light,
        x,
        side * (d + 0.12),
        w * 1.216,
        y - size * 0.301,
        y + size * 0.21,
        side,
      )
      g.face(tile.orange, x + side * (w + 0.102), y, 0, d * 1.16, size * 0.41, side)
    }
  } else {
    for (const side of [-1, 1]) {
      for (const j of [-1, 1]) {
        g.pipe(
          zinc,
          [x - w * 0.59, y + size * j * 0.436, side * (d + 0.143)],
          [x + w * 0.59, y + size * j * 0.436, side * (d + 0.143)],
          0.129,
          6,
        )
      }
      const stations = Math.ceil(w / 6)
      for (let i = 0; i <= stations; i++)
        g.box(
          steel,
          [x + w * 1.19 * (i / stations - 0.5), y, side * (d + 0.21)],
          [0.319, size * 0.938, 0.48],
        )
    }
  }
}

// Polar operations. Paired heated lift towers above an enclosed exchange,
// linked by two insulated pipe walks. Each load is carried through to the
// same edge of the exchange. No diagonal cantilever or suspended upper ring.
function ice(b: Landmark) {
  const { u, v, h, base, paint } = b
  const a = Math.min(13, 4.8 + 0.009 * h)
  const first = h * 0.392, split = h * 0.585, collar = h * 0.809, cap = h * 0.966
  shaft(b, 0, 0, u * 0.763, v * 0.74, base, first - 1.26 * a)
  skyLobby(b, first, u * 0.761, v * 0.738, paint.light)
  shaft(b, 0, 0, u * 0.609, v * 0.69, first + 1.1 * a, split)
  for (const side of [-1, 1]) {
    const out = side * u * 0.737
    const x = side * u * 0.255
    blade(b, paint.shell, [[base - 0.17, out, 0, u * 0.101, v * 0.633],
      [first + 0.841 * a, out, 0, u * 0.101, v * 0.633]], paint.light)
    shaft(b, x, 0, u * 0.189, v * 0.556, split, collar)
    shaft(b, x, 0, u * 0.164, v * 0.397, collar, cap, true)
    for (const z of [-0.305 * v, 0.305 * v]) {
      const rail = side * u * 0.422
      blade(b, paint.shell, [[split - 0.296, rail, z, u * 0.034, v * 0.092],
        [cap - 0.86, rail, z, u * 0.034, v * 0.092]], paint.light, Math.sign(z))
    }
  }
  heat(b, 0, h * 0.698, u * 0.119, v * 0.281)
  heat(b, 0, h * 0.848, u * 0.124, v * 0.24)
  beacon(b, cap)
}

function crane(b: Landmark, deck: number) {
  const { g, u, v, h, sign: s, detail, paint } = b
  const post = -0.541 * s * u
  const z = -v * 0.437
  const lift = Math.min(u * 0.426, h * 0.082)
  const tip = s * 0.682 * u,
    tail = -s * 0.721 * u
  const y = deck + lift,
    cap = y + lift * 0.453
  const w = Math.min(2.67, lift * 0.18)
  const hook = s * u * 0.024
  if (!detail) {
    g.box(paint.edge, [post, (deck + cap) * 0.5, z], [w * 1.26, cap - deck + 0.7, 2.47 * w])
    // End stops at both rails keep the beam inside the installed footprint.
    for (const end of [tip, tail]) {
      g.box(steel, [end, (deck + y) * 0.5, z], [w * 0.79, lift + 0.47, w * 1.67])
      g.box(paint.dark, [end, deck + 0.41, z], [w * 1.19, 1.12, w * 1.96])
    }
    g.box(steel, [(tip + tail) * 0.5, y, z], [Math.abs(tip - tail), w, 1.42 * w])
    g.box(paint.edge, [tail + s * w * 1.63, y - w * 0.493, z], [w * 3.6, 2.78 * w, 2.07 * w])
    g.box(steel, [post + s * 1.58 * w, y - 0.72 * w, z + 1.29 * w], [w * 3.04, w * 1.76, w * 1.72])
    facade(
      g,
      tile.glazing,
      [post + s * 1.58 * w, y - 0.632 * w, z + 2.15 * w + 0.052],
      2.87 * w,
      1.236 * w,
      'z',
      1,
    )
    for (const end of [tip, tail])
      g.beam(
        zinc,
        [post, cap - 0.13, z],
        [end, y + 0.244, z],
        w * 0.143,
        w * (end === tip ? 0.12 : 0.17),
      )
    g.box(paint.edge, [hook, y - 0.476 * lift, z], [w * 3.51, w * 0.546, w * 0.698])
    for (const side of [-1, 1])
      g.beam(
        carbon,
        [hook + w * side, y, z + 0.22 * side],
        [hook + w * side, y - 0.476 * lift, z + 0.22 * side],
        0.13,
      )
    g.lamp([tip, y + w * 0.519, z], marker, 4.83, 1)
  } else {
    const a = post + s * w * 1.38
    const length = tip - a
    const count = Math.max(5, Math.min(18, Math.floor(Math.abs(length) / (w * 1.83))))
    for (const dir of [-1, 1]) {
      const front = z + dir * w * 0.824
      g.box(paint.edge, [(a + tip) * 0.5, y + w * 0.711, front], [Math.abs(length), 0.35, w * 0.41])
      g.box(steel, [(a + tip) * 0.5, y - w * 0.671, front], [Math.abs(length) + 0.41, 0.29, w * 0.43])
      for (let i = 0; i < count; i++) {
        const d = w * (i % 2 ? 0.7 : -0.7)
        g.beam(
          zinc,
          [a + (length * i) / count, y + d, front],
          [a + (length * (i + 1)) / count, y - d, front],
          0.247,
          0.248 + i * 0.001,
        )
      }
    }
  }
}

// The dry port has a heavy fan-haul gallery. The crane travelling along
// the rear parapet services the heat exchanger trains below the flight mast.
// A slot between the exchange hall and mast gives the hoist a clear run.
function copper(b: Landmark) {
  const { g, u, v, h, base, paint, detail } = b
  const a = Math.min(13, 4.8 + 0.009 * h)
  const first = h * 0.361, second = h * 0.58, deck = h * 0.837, cap = h * 0.958
  shaft(b, 0, 0, u * 0.809, v * 0.754, base, first - 1.26 * a)
  skyLobby(b, first, u * 0.807, v * 0.752, paint.light)
  shaft(b, 0, 0, u * 0.774, v * 0.682, first + 1.1 * a, second)
  shaft(b, 0, 0, u * 0.742, v * 0.621, second, deck)
  shaft(b, 0, 0, u * 0.392, v * 0.222, deck, cap, true)
  for (const side of [-1, 1]) {
    const x = side * u * 0.726
    const px = side * u * 0.54
    blade(b, paint.dark, [[base - 0.51, x, -0.14 * v, u * 0.096, v * 0.441],
      [deck - 0.789, x, -0.14 * v, u * 0.096, v * 0.441]], paint.light)
    blade(b, paint.shell, [[first + a, px, v * 0.601, u * 0.057, v * 0.105],
      [deck - 0.724, px, v * 0.601, u * 0.057, v * 0.105]], paint.light)
    for (let level = 0; level < 3; level++) {
      const y = second + (deck - second) * (0.194 + level * 0.306)
      if (!detail) {
        g.face(tile.vent, side * (u * 0.822 + 0.079), y, -v * 0.14,
          v * 0.614, Math.min(18, h * 0.045), side)
      } else {
        const y0 = y + Math.min(9, h * 0.0225)
        g.box(zinc, [side * u * 0.821, y0, -v * 0.14], [0.82, 0.31, v * 0.653])
      }
    }
    const r = Math.min(3.12, u * 0.091, v * 0.12)
    for (let i = 0; i < 3; i++) {
      const f = side * (0.104 + i * 0.193) * u
      if (!detail) slab(g, zinc, [f, deck + 0.58, v * 0.413], [2.13 * r, 1.22, 2.13 * r], r * 0.27)
      else fan(g, f, deck + 1.164, v * 0.413, r * 0.94)
    }
  }
  crane(b, deck)
  beacon(b, cap)
}

export function landmark(building: Building, lod = 1) {
  const { h, family, theme } = building
  const sign = family === 5 ? 1 : -1
  const b: Landmark = {
    ...building,
    lod,
    sign,
    podium: 11.71,
    base: Math.min(51, Math.max(22, h * 0.088)),
    paint: skins[theme],
  }
  podium(b)
  if (theme === 'alpine') alpine(b)
  else if (theme === 'ice') ice(b)
  else copper(b)
}
