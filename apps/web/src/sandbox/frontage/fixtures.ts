import { type Optic, opticUV, coveUV } from './guides'
import { metal } from '../port/metalwork'
import { type Works, coat, tile, up } from '../port/kit'
import { type V, Y, along } from '../vessel/geometry'
import { stock, finish, frame, clad, sides, polygon, type Ring, plate } from './stock'

const glass = {
  edge: { source: tile.ice, body: 0x3a777d, light: 0x8fd2f8, filament: 0x339bc7 },
  caution: { source: tile.orange, body: 0xb55214, light: 0xf69c59, filament: 0xdd7325 },
  clear: { source: tile.light, body: 0x62878a, light: 0xffecd3, filament: 0xd3bd95 },
}

// Recessed countersunk hex-drive fastener. The black socket is a cut, with
// a polished upper lip and a floor below the washer.
export function stud(g: Works, x: number, y: number, z: number, scale = 1) {
  const p: V = [x, y, z]
  const r = 0.031 * scale
  g.g.turn(
    metal.carbon(),
    p,
    [
      [0, 0.037 * scale],
      [0.001, 0.035 * scale],
      [0.001, 0.032 * scale],
    ],
    18,
    up,
  )
  g.g.turn(
    metal.turned(),
    p,
    [
      [0.0007, r],
      [0.003, 0.932 * r],
      [0.004, 0.711 * r],
      [0.004, 0.484 * r],
    ],
    24,
    up,
  )
  g.g.turn(
    metal.carbon(),
    p,
    [
      [0.004, 0.525 * r],
      [0.002, 0.424 * r],
      [0, 0.424 * r],
    ],
    6,
    up,
    0,
    Math.PI * 2,
    true,
  )
  g.g.turn(
    metal.elastic(),
    p,
    [
      [0.0003, 0.441 * r],
      [0.0003, 0],
    ],
    6,
    up,
  )
}

export function glint(g: Works, optic: Optic, mode = 0, at: V = [0, 0.039, 0]) {
  g.lamp(at, glass[optic].light, 0.223, mode)
}

/** Bidirectional threshold light. Local surface datum y=0, x along the
 * row, positive z toward the aircraft. The well is cut through the whole
 * face, including the outer seal. No solid plate passes above its lenses. */
export function threshold(
  g: Works,
  optic: Optic,
  fine: boolean,
  width: number,
  depth: number,
  cove = false,
) {
  const tint = cove ? coveUV : opticUV[optic]
  const rim: Ring = [0.576, 0.31, 0.083, 0]
  const { body, source, filament } = glass[optic]
  if (!fine) {
    const frameSize: Ring = [0.493, 0.234, 0, 0.008]
    clad(
      g,
      finish.plate,
      () => frame(g, stock.alloy, 0, 0, [width * 0.5, depth * 0.5, 0, 0], frameSize),
      tint,
    )
    clad(
      g,
      finish.optic,
      () => frame(g, stock.bronze, 0, 0, frameSize, [0.351, 0.125, 0, -0.011]),
      tint,
    )
    g.roof(source, 0, -0.011, 0, 0.702, 0.25)
    return
  }
  const cover = cove ? finish.edge : finish.optic
  clad(g, finish.plate, () => frame(g, stock.alloy, 0, 0, [width / 2, depth / 2, 0, 0], rim), tint)
  const seal: Ring = [0.569, 0.303, 0.08, -0.004]
  const base: Ring = [0.534, 0.271, 0.061, -0.008]
  const bevel: Ring = [0.502, 0.239, 0.047, 0.011]
  const opening: Ring = [0.383, 0.161, 0.038, 0.011]
  const chamfer: Ring = [0.369, 0.152, 0.034, 0.005]
  const projection: Ring = [0.364, 0.147, 0.033, -0.009]
  const sill: Ring = [0.345, 0.128, 0.028, -0.031]
  frame(g, stock.ebonite, 0, 0, rim, seal)
  clad(
    g,
    cover,
    () => {
      frame(g, stock.ceramic, 0, 0, seal, base)
      frame(g, stock.satin, 0, 0, base, bevel)
      frame(g, stock.bronze, 0, 0, bevel, opening)
      frame(g, stock.satin, 0, 0, opening, chamfer)
      frame(g, stock.alloy, 0, 0, chamfer, projection)
      frame(g, stock.deep, 0, 0, projection, sill)
    },
    tint,
  )
  g.g.face(polygon(0, 0, sill), coat(stock.gap), Y)
  for (const s of sides) {
    const z = 0.062 * s
    const span = 0.285
    const outline: V[] = [
      [-span, -0.017, z - s * 0.032],
      [span, -0.017, z - s * 0.032],
      [span, -0.002, z + s * 0.032],
      [-span, -0.002, z + s * 0.032],
    ]
    const segment = (a: number, b: number, y: number, z: number, x: number) => {
      const v = (u: number, v: number): V => [u, y + 0.228 * v, z + s * v]
      g.g.face([v(a, -x), v(a, x), v(b, x), v(b, -x)], metal.optic(filament), Y)
    }
    g.g.face(outline, metal.glass(), Y)
    for (let j = -5; j <= 5; j++) {
      segment(j * 0.048 - 0.0206, j * 0.048 + 0.0206, -0.008, z, 0.025)
    }
    clad(g, finish.vitreous, () => {
      g.g.face(
        [outline[3], outline[2], [span, -0.031, z + s * 0.058], [-span, -0.031, z + s * 0.058]],
        coat(body),
        Y,
      )
      g.g.face(
        [outline[0], outline[1], [span, -0.031, z - s * 0.044], [-span, -0.031, z - s * 0.044]],
        coat(body),
        Y,
      )
    })
    for (const q of sides) {
      stud(g, q * 0.439, 0.011, 0.163 * s)
      g.box(stock.ebonite, [q * 0.312, -0.018, z], [0.053, 0.024, 0.109], 0.007)
      g.box(stock.satin, [q * 0.312, -0.004, z], [0.023, 0.012, 0.075], 0.004)
      for (let i = 0; i < 3; i++)
        g.box(stock.alloy, [s * (0.156 + i * 0.061), 0.012, q * 0.211], [0.023, 0.002, 0.019])
    }
    for (let j = -2; j <= 2; j++)
      g.g.box(metal.satin(), [j * 0.096, -0.014, z], [0.006, 0.034, 0.101], 0.001)
    // Coated registration keys in the centre of each tool land.
    g.g.beam(metal.carbon(), [s * 0.409, 0.011, 0], [s * 0.476, 0.011, 0], 0.004, 0.033, 0.0009)
    g.g.beam(metal.amber(), [s * 0.413, 0.013, 0], [s * 0.472, 0.013, 0], 0.003, 0.023, 0.0008)
  }
  clad(g, cover, () => {
    g.box(stock.satin, [0, -0.018, 0], [0.684, 0.041, 0.045], 0.008)
    g.box(stock.alloy, [0, 0.002, 0], [0.625, 0.006, 0.017])
    for (const s of sides) {
      for (let i = 0; i < 7; i++)
        g.box(stock.satin, [(i - 3) * 0.092, -0.016, s * 0.115], [0.034, 0.018, 0.028])
    }
  })
}

// The tie-down's fixed cruciform lug sits below the walking surface.
// The ring is faceted only at its retaining nut, with a dark elastomer boot.
export function mooring(g: Works, fine: boolean, width: number, depth: number) {
  const rim: Ring = [0.387, 0.382, 0.103, 0]
  const sill: Ring = [0.38, 0.375, 0.1, -0.003]
  const seat: Ring = [0.296, 0.296, 0.145, -0.004]
  const well: Ring = [0.247, 0.247, 0.119, -0.146]
  clad(g, finish.plate, () => frame(g, stock.ceramic, 0, 0, [width / 2, depth / 2, 0, 0], rim), coveUV)
  frame(g, stock.ebonite, 0, 0, rim, sill)
  const rimSeat: Ring = [0.282, 0.282, 0.127, -0.015]
  clad(
    g,
    finish.mooring,
    () => {
      frame(g, stock.satin, 0, 0, sill, seat)
      frame(g, stock.satin, 0, 0, seat, rimSeat)
      frame(g, stock.alloy, 0, 0, rimSeat, well)
      g.g.band(metal.elastic(), [0, 0, 0], -0.145, -0.106, 0.25, 0.191, 0.005, fine ? 28 : 12, up)
      // The load pin passes through the wall of the well. The four
      // shoulders bear on its conical seat. No unsupported bar ends.
      for (const d of sides) {
        for (const alongX of [false, true]) {
          const basis = along([0, 0, 0], alongX ? [d, 0, 0] : [0, 0, d])
          const c: V = [0, -0.055, 0]
          const rod = alongX ? metal.turned(stock.bronze) : metal.satin()
          g.g.turn(
            rod,
            c,
            [
              [0.037, 0.037],
              [0.181, 0.037],
              [0.204, 0.046],
              [0.229, 0.046],
              [0.242, 0.041],
              [0.289, 0.041],
            ],
            fine ? 18 : 8,
            basis,
          )
          if (fine) {
            g.g.turn(
              metal.carbon(),
              c,
              [
                [0.212, 0.046],
                [0.214, 0.048],
                [0.227, 0.048],
                [0.229, 0.046],
              ],
              18,
              basis,
            )
            g.g.turn(
              metal.turned(),
              c,
              [
                [0.232, 0.046],
                [0.236, 0.054],
                [0.241, 0.054],
                [0.244, 0.046],
              ],
              18,
              basis,
            )
          }
        }
      }
      g.g.turn(
        metal.turned(stock.bronze),
        [0, 0, 0],
        [
          [-0.103, 0.0],
          [-0.103, 0.047],
          [-0.095, 0.061],
          [-0.021, 0.061],
          [-0.009, 0.05],
          [-0.009, 0.014],
        ],
        fine ? 24 : 10,
        up,
      )
      g.g.turn(
        metal.carbon(),
        [0, 0, 0],
        [
          [-0.011, 0.015],
          [-0.011, 0.0],
        ],
        6,
        up,
      )
    },
    coveUV,
  )
  g.g.face(polygon(0, 0, well), coat(stock.gap), Y)
  if (!fine) return
  for (const d of sides) {
    for (const s of sides) stud(g, 0.285 * d, -0.003, 0.271 * s, 0.82)
    for (const j of [-1, 0, 1]) plate(g, stock.safety, -0.002, 0.044 * j, 0.329 * d, 0.014, 0.021)
  }
}
