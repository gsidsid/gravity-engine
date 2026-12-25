import { type Works, tile } from './kit'
import { conduit, slab, facade, handrail, zinc, armour, deck, running } from './fabrication'
import { sides, alloy as polar } from './arcticSkin'

// All coordinates relative to an outward-facing, +X loading seal.
// A short service loop bleeds the door before a lift can open. Its
// couplings and electrical locks are mounted on either side of the roll.
export function locks(
  g: Works,
  x: number,
  height: number,
  span: number,
  kind: number,
  near: boolean,
  ice: boolean,
) {
  const frame = ice ? polar.blue : armour,
    trim = ice ? polar.red : 0xb89652
  const shade = ice ? polar.shadow : 0x282e31
  g.box(shade, [x + 0.057, height * 0.484, 0], [0.31, 0.968 * height, 0.617])
  g.box(trim, [x + 0.246, height * 0.592, 0], [0.163, height * 0.667, 0.341])
  g.box(frame, [x + 0.301, height * 0.205, 0], [0.232, height * 0.369, 0.697])
  g.face(tile.checker, x + 0.424, 1.41, 0, 0.612, 0.651, 1)
  g.face(tile.light, x + 0.334, height * 0.722, 0, 0.144, height * 0.316, 1)
  const cross = height - 0.218
  for (const s of sides) {
    const z = span * s,
      bulk = 2 * span
    g.box(shade, [x + 0.127, 0.384, z], [0.34, 0.582, bulk - 0.227])
    g.box(frame, [x + 0.201, cross, z], [0.567, 0.797, bulk - 0.351])
    g.face(tile.grid, x + 0.498, cross, z, bulk * 0.793, 0.672, 1)
    g.face(s > 0 ? tile.ice : tile.light, x + 0.537, cross - 0.297, z, bulk * 0.533, 0.076, 1)
    for (const h of [0.572, height * 0.311, height * 0.646]) {
      const y = h === 0.572 ? 0.216 : 0.129
      g.box(h === 0.572 ? trim : frame, [x + 0.137, h, z], [0.144, y, bulk - 0.441])
    }
    const edge = s * (bulk - 0.649)
    g.box(frame, [x + 0.237, height * 0.51, edge], [0.516, height * 0.971, 1.027])
    g.face(tile.vent, x + 0.503, height * 0.761, edge, 0.847, 2.817, 1)
    g.face(tile.checker, x + 0.506, 1.391, edge, 0.829, 1.113, 1)
    g.pipe(zinc, [x + 0.521, 1.783, edge], [x + 0.521, height * 0.821, edge], 0.128, near ? 14 : 6)
    for (const h of [1.973, height * 0.477, height * 0.748]) {
      g.box(armour, [x + 0.413, h, edge], [0.549, 0.362, 0.726])
      g.face(tile.orange, x + 0.694, h, edge, 0.523, 0.143, 1)
    }
    // The narrow personnel lock and inspection windows anchor the scale
    // of the large-format door even from the street across the apron.
    const door = 1.63 * span * s
    if ((s === 1) !== (kind % 2 === 1)) {
      g.box(shade, [x + 0.234, 1.789, door], [0.401, 3.481, 2.329])
      g.face(tile.door, x + 0.451, 1.771, door, 1.871, 3.363, 1, 0xa8afad)
      g.box(frame, [x + 0.532, 3.612, door], [0.914, 0.234, 2.644])
      g.face(tile.light, x + 1.006, 3.549, door, 1.429, 0.082, 1)
      g.lamp([x + 0.913, 3.491, door], running, 1.723)
      g.box(trim, [x + 0.472, 1.173, door - s * 0.808], [0.13, 0.421, 0.119])
    } else {
      g.box(shade, [x + 0.181, 2.739, door], [0.356, 2.431, 1.552], 0.11)
      g.face(tile.number, x + 0.371, 2.739, door, 1.411, 2.133, 1, 0xc9bda7)
      g.face(tile.orange, x + 0.387, 1.662, door, 1.311, 0.134, 1)
    }
    const ledge = height * 0.617
    g.box(shade, [x + 0.167, ledge, z], [0.317, 1.17, span * 1.127])
    g.face(tile.windows, x + 0.339, ledge, z, span * 1.08, 0.931, 1, 0xb4c4c1)
    for (let i = 0; i < 5; i++) {
      const u = z - (i - 2) * span * 0.27
      g.box(i === 0 || i === 4 ? frame : shade, [x + 0.279, ledge, u], [0.181, 1.082, 0.102])
    }
    g.face(tile.checker, x + 0.313, 0.438, z * 0.883, span * 0.812, 0.162, 1)
    if (!near) continue
    const x1 = x + 0.258
    for (let i = 0; i < 8; i++) {
      const h = 0.77 + ((height - 1.277) * (i + 0.43)) / 8
      if (Math.abs(h - ledge) < 0.717) continue
      for (const q of sides) {
        const side = z + q * (span - 1.43)
        g.box(shade, [x1, h, side], [0.243, 0.285, 0.318])
        g.pipe(zinc, [x1, h, side], [x + 0.434, h, side], 0.073, 8)
        g.pipe(armour, [x + 0.433, h, side], [x + 0.442, h, side], 0.037, 6)
      }
    }
    for (let i = 0; i < 3; i++) {
      const y = cross - 0.329 - 0.203 * i,
        u = edge - 0.182 * i * s
      conduit(
        g,
        [
          [x + 0.646, 1.967, u],
          [x + 0.684, 4.173, u],
          [x + 0.682, y - 0.317, u],
          [x + 0.677, y, u - 0.219 * s],
          [x + 0.618, y, z * 1.33],
          [x + 0.361, y - 0.226, z * 1.32],
        ],
        0.072,
        i === 1 ? trim : zinc,
      )
    }
    for (const h of [1.12, 1.96, 2.748]) {
      g.box(frame, [x + 0.279, h, z * 0.295], [0.193, 0.277, 0.681], 0.061)
      g.face(tile.grating, x + 0.379, h, z * 0.295, 0.493, 0.137, 1)
    }
    if (kind % 2 === 0) {
      g.face(
        tile.workshop,
        x + 0.251,
        ledge - 1.237,
        z,
        span * 0.741,
        1.121,
        1,
        0xffedd7,
        (kind + Number(s === 1)) % 4,
      )
      for (const t of [-1, 1])
        g.box(shade, [x + 0.223, ledge - 1.241, z + t * span * 0.386], [0.123, 1.239, 0.138])
    }
  }
  if (near) {
    for (let k = 0; k < 5; k++) {
      const y = 1.12 + 0.416 * k
      g.box(zinc, [x + 0.442, y, 0], [0.067, 0.223, 0.419], 0.019)
      g.face(k === 3 ? tile.ice : tile.grating, x + 0.479, y, 0, 0.223, 0.119, 1)
    }
    g.box(shade, [x + 0.243, 3.723, 0], [0.343, 1.241, 1.093])
    g.face(tile.equipment, x + 0.423, 3.723, 0, 1.029, 1.124, 1)
  }
}

// Under the ring viaduct in Frost the avalanche doors are set back
// between reinforced ice abutments. A pressure walkway joins the two
// upper flanks. Hot return lines share the recess with the service carts.
export function viaductApron(g: Works, near: boolean) {
  const c = polar
  g.box(c.shale, [-13.47, 13.6, 0], [1.729, 27.2, 46.511])
  g.box(c.slate, [-11.58, 18.543, 0], [3.38, 0.776, 41.16])
  g.box(c.shadow, [-10.06, 18.632, 0], [0.468, 0.829, 41.285])
  g.box(c.shale, [-11.513, 23.439, 0], [4.43, 1.095, 43.72])
  g.face(tile.grid, -9.258, 23.53, 0, 39.981, 0.951, 1)
  g.face(tile.workshop, -9.234, 23.718, 0, 7.747, 1.649, 1, 0xe1d9c5, 0)
  if (near) handrail(g, [-9.931, 18.984, -18.637], [-9.931, 18.984, 18.637], 29)
  locks(g, -12.154, 16.82, 8.365, 2, near, true)
  for (const s of sides) {
    const z = 18.187 * s
    slab(g, c.armour, [0.771, 0.514, z], [32.69, 0.947, 4.421], 0.473)
    slab(g, c.slate, [1.441, 1.081, z], [31.21, 0.313, 4.121], 0.391)
    slab(g, c.blue, [-10.871, 9.474, z], [4.61, 18.997, 3.477], 0.642)
    g.face(tile.grid, -8.514, 11.469, z, 2.976, 12.384, 1)
    g.face(tile.orange, -8.493, 7.013, z, 0.317, 10.637, 1)
    const outer = s * 15.917
    for (const h of [2.933, 3.393, 7.298, 13.439]) {
      g.pipe(h < 3 ? c.copper : c.armour, [-9.07, h, z], [16.91, h, z], 0.234, near ? 13 : 7)
      if (near)
        for (let i = 0; i < 8; i++)
          g.pipe(c.zinc, [-7.902 + i * 3.2, h, z], [-7.744 + i * 3.2, h, z], 0.274, 14)
    }
    for (const x of [-6.25, 1.57, 10.19]) {
      slab(g, c.armour, [x, 9.523, z], [1.261, 17.842, 3.166], 0.23)
      g.beam(c.slate, [x, 11.912, s * 17.614], [x, 17.896, s * 12.647], 0.967, 1.511)
      g.beam(c.shadow, [x, 13.367, s * 17.556], [x, 17.927, s * 13.774], 0.467, 0.418)
      g.box(c.zinc, [x, 7.432, s * 16.293], [1.096, 0.826, 0.364])
      facade(g, tile.ice, [x, 7.443, s * 16.099], 0.907, 0.459, 'z', -s)
      g.lamp([x, 7.462, outer], c.remote, 2.376)
      for (const h of [2.733, 4.453, 11.842]) {
        g.box(h < 9 ? c.copper : deck, [x, h, s * 16.431], [1.197, 0.879, 0.617])
        facade(g, tile.grating, [x, h, s * 16.11], 1.136, 0.712, 'z', -s)
      }
      if (near)
        for (const q of sides)
          g.pipe(
            c.zinc,
            [x + 0.373 * q, 1.137, s * 16.137],
            [x + 0.373 * q, 6.986, s * 16.137],
            0.073,
            11,
          )
    }
    for (let i = 0; i < 6; i++) {
      const x = -7.798 + i * 4.21
      g.roof(tile.grating, x, 1.267, z, 3.764, 2.639)
      g.beam(c.zinc, [x, 1.111, outer], [x, 2.198, outer], 0.123)
      g.beam(c.zinc, [x, 2.198, outer], [x + 4.21, 2.198, outer], 0.093)
      if (i % 2 === 0) {
        facade(g, tile.checker, [x + 0.791, 0.781, s * 15.921], 2.483, 0.527, 'z', -s)
        g.lamp([x, 0.763, s * 15.858], c.lamp, 1.716)
      }
    }
    if (near) {
      for (let j = 0; j < 2; j++) {
        const x = -2.489 + 8.37 * j
        g.box(c.shale, [x, 2.847, s * 17.912], [3.116, 3.231, 1.679], 0.226)
        facade(g, tile.equipment, [x, 2.798, s * 16.982], 2.948, 3.129, 'z', -s)
        g.pipe(c.red, [x, 5.514, z], [x, 8.121, z], 0.376, 14)
      }
      handrail(g, [-8.111, 1.297, s * 18.41], [16.52, 1.297, s * 18.41], 18)
    }
  }
}
