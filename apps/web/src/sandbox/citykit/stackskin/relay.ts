import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, type Axes, X, Z } from '../../vessel/geometry'

const iron = metal.carbon(0x373e40), nickel = metal.satin(0x939793)
const glass = metal.ceramic(0xc2bfb1), gasket = metal.elastic(0x212325)
const light = metal.optic(0xf2553e), sides = [-1, 1]

/** Receiver pedestals seat directly on a measured service path, between
 * the plant discharge and the parapet. Their surveyed volume is 4.22 m
 * square. h includes the red obstruction lens and every aerial tip. */
export function relay(g: Works, theme: PortTheme, lod: number, at: V, h: number, circuit: number) {
  const t = g.g, fine = lod === 2, mid = lod > 0
  const cold = theme === 'ice', dust = theme === 'badlands'
  const skin = cold ? metal.enamel(0x79868d) : dust ? metal.grit(0x8d6e56) : metal.enamel(0x4b6565)
  const trim = metal.enamel(cold ? 0xa35c35 : dust ? 0xb18041 : 0xb0ad91)
  const p = (x: number, y: number, z: number): V => [at[0] + x, at[1] + y, at[2] + z]
  const box = (m: Coating, x: number, y: number, z: number, w: number, height: number, d: number, cut = 0) =>
    t.box(m, p(x, y, z), [w, height, d], fine ? cut : 0)
  const legs = (circuit + (cold ? 1 : dust ? 2 : 0)) % 3
  const post = (x: number, z: number, low: number, top: number, width: number, m = iron) =>
    box(m, x, (low + top) / 2, z, width, top - low, width, width * 0.08)
  const obstruction = (x: number, z: number) => box(light, x, h - 0.119, z, 0.236, 0.238, 0.238)
  box(skin, 0, 0.281, 0, 2.41, 0.634, 2.08, 0.097)
  if (legs === 0) {
    // A crossed pair of polarised sector antennae. The cold plant uses
    // a continuous heated sheath, the dry port a separate dust shield.
    const top = h - 0.28, low = Math.max(1.17, top - Math.min(3.71, h * 0.381))
    post(0, 0, 0.513, h - 0.174, cold ? 0.397 : 0.28)
    for (const sign of sides) {
      const y = sign < 0 ? low : top - 0.678
      box(nickel, 0, y, 0, 2.14, 0.175, 0.213)
      const x = sign * 0.937
      box(cold ? glass : skin, x, (low + top) / 2 - 0.169, 0.234,
        dust ? 0.584 : 0.416, top - low + 0.241, 0.423, 0.066)
      if (!mid) continue
      post(x, -0.077, low - 0.186, top - 0.231, 0.16, nickel)
      box(trim, x, top - 0.292, 0.25, dust ? 0.611 : 0.439, 0.103, 0.481)
      if (cold) box(iron, x, low + 0.124, 0.264, 0.475, 0.489, 0.472, 0.037)
      else if (dust) box(nickel, x, top - 0.033, 0.516, 0.677, 0.101, 0.788, 0.03)
      else t.pipe(gasket, p(x, low, -0.103), p(0, low, -0.103), 0.084, 8)
      if (fine) {
        for (let j = 1; j < 4; j++) {
          box(iron, x, low + (top - low) * j / 4, -0.092, 0.318, 0.096, 0.359)
        }
      }
    }
    obstruction(0, 0)
  } else if (legs === 1) {
    // Enclosed polar bore, open dry reflector or satin-backed uplink.
    // The ring, backplate, horn and trunnions share the same 45° axis.
    const r = Math.min(h * 0.299, dust ? 1.939 : cold ? 1.567 : 1.738)
    const y = h - 1.131 * r, q = Math.SQRT1_2
    const axes: Axes = [[0, q, q], X, [0, q, -q]]
    const pt = (x: number, v: number, d: number): V => p(x, y + (v + d) * q, (d - v) * q)
    const steps = fine ? 32 : mid ? 20 : 10
    const hub = p(0, y, 0)
    post(0, -0.237, 0.489, y - 0.091, cold ? 0.791 : 0.552)
    box(trim, 0, y - 0.244, -0.209, 1.134, 0.488, 0.766, 0.059)
    if (!mid) t.turn(skin, hub, [[-0.12 * r, 0], [0.238 * r, r], [0.329 * r, r], [0.063 * r, 0]], steps, axes)
    else {
      t.turn(iron, hub, [[-0.162 * r, 0], [-0.157 * r, 0.349 * r],
        [-0.039 * r, 0.622 * r], [0.222 * r, r], [0.33 * r, r]], steps, axes)
      if (cold) {
        t.turn(glass, hub, [[0.33 * r, r], [0.41 * r, 0.913 * r], [0.41 * r, 0]], steps, axes)
        t.turn(trim, hub, [[0.246 * r, 0.996 * r], [0.271 * r, 1.031 * r], [0.32 * r, 1.031 * r],
          [0.324 * r, 0.994 * r]], steps, axes)
      } else {
        t.turn(dust ? trim : nickel, hub, [[0.33 * r, r], [0.33 * r, 0.929 * r],
          [0.142 * r, 0.621 * r], [0.03 * r, 0.336 * r], [0, 0]], steps, axes)
      }
      if (fine) {
        for (let i = 0; i < 8; i++) {
          const a = Math.PI * i * 0.25
          const here = (x: number, z: number) => pt(r * x * Math.cos(a), r * x * Math.sin(a), r * z)
          t.beam(skin, here(0.27, -0.172), here(0.93, 0.126), 0.134, 0.113)
        }
        for (const sign of sides)
          t.pipe(nickel, p(sign * 0.487, y - 0.231, -0.242), p(sign * 0.768, y - 0.231, -0.242), 0.187, 12)
      }
    }
    if (!cold || !mid) {
      t.pipe(iron, pt(0, 0, 0.711 * r), pt(0, 0, 0.957 * r), 0.129 * r, mid ? 10 : 6)
      for (const sign of sides) t.beam(nickel, pt(sign * 0.947 * r, 0, 0.267 * r),
        pt(0, 0, 0.817 * r), 0.057 * r, 0.043 * r)
    }
  } else {
    // A separately earthed weather mast serves a pair of outward-looking
    // probes. The sensor head is clear of the hot exhaust at the foot.
    const level = h * 0.688, x = -0.334, z = -0.041
    post(x, z, 0.464, level + 0.379, dust ? 0.452 : 0.347, skin)
    post(x, z, level + 0.124, h - 0.154, 0.176, nickel)
    box(iron, 0.323, level, z, 2.974, 0.198, 0.237)
    box(cold ? trim : glass, 1.337, level + 0.241, z, 0.862, 0.357, 0.453, 0.064)
    post(-1.025, z, level - 0.081, level + 0.833, 0.133, nickel)
    obstruction(x, z)
    if (mid) {
      t.pipe(iron, p(-1.025, level + 0.662, z), p(-1.025, level + 0.963, z), 0.149, 10)
      for (const sign of sides) {
        const a = level * (sign > 0 ? 0.638 : 0.461)
        box(trim, x, a, z, 0.493, 0.132, 0.518)
        if (fine) box(gasket, x + 0.323, a, z, 0.211, 0.073, 0.263)
      }
      if (fine) {
        t.pipe(nickel, p(x + 0.356, 0.558, z), p(x + 0.356, level, z), 0.067, 8)
        for (let j = 0; j < 4; j++)
          box(iron, 1.127 + 0.146 * j, level + 0.281, z + 0.221, 0.067, 0.236, 0.069)
      }
    }
  }
  if (!mid) return
  const y = cold ? 0.961 : 0.794
  box(iron, -0.755, y, 0.311, 0.747, 2 * y - 1.072, 0.983, 0.064)
  box(trim, -0.736, y, 0.802, 0.637, cold ? 0.611 : 0.41, 0.136, 0.043)
  if (!fine) return
  const panel = (z: number) => [p(-1.002, y + 0.158, z), p(-0.472, y + 0.158, z),
    p(-0.472, y - 0.158, z), p(-1.002, y - 0.158, z)]
  const face = panel(0.876), seat = panel(0.869)
  const out: V[] = [[0, 1, 0], X, [0, -1, 0], [-1, 0, 0]]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([face[i], face[j], seat[j], seat[i]], gasket, out[i])
  }
  g.sheet(tile.equipment, 0xa6a7a5, face, Z)
  for (const sign of sides) {
    const u = sign * 0.911
    box(gasket, u, 0.137, -0.738, 0.411, 0.334, 0.831, 0.059)
    t.pipe(nickel, p(u, 0.431, -0.738), p(u, 0.662, -0.738), 0.111, 6)
  }
}

// Service strips on the lower occupied terraces. Keep every existing
// crane aisle, projected sign, roof terrace and approach clear through
// all climate and detail changes. Blank wings retain the full service lane.
const terraces: Partial<Record<number, [number, number, number, number]>> = {
  52: [20, 96, 3, 7.3], 53: [33, 182, -6, 10.4], 57: [49, 169, 11, 9.4],
  59: [-21, 182, -10, 8.93], 60: [49, 161, -12, 8.71], 61: [58, 237, 13, 13.61],
  62: [-20, 247, 9, 10.37], 64: [-46, 179, 12, 6.9], 65: [63, 258, 14, 8.74],
  66: [19, 381, -1, 12.26], 67: [-62, 262, 4, 10.43],
}
const strata = [
  [66, 82, 10, 9.58], [42, 213, 11.2, 11.33], [24, 147, -12.15, 8.31], [-74, 186, -18.5, 12.51],
  [46, 74, -2.04, 8.32], [51, 238, -12.76, 9.12], [-39, 106, -11.2, 6.72], [57, 154, -14.7, 8.61],
]

// Signed locations on the commercial towers' weather decks. The receivers
// share their specified height with nearby plant. They cannot add height to
// a building, obstruct a projected sign or change the approach clearance.
export function cityRelay(g: Works, theme: PortTheme, family: number, variant: number, lod: number) {
  const strip = terraces[family]
  if (strip) {
    const [x, y, z, h] = strip
    relay(g, theme, lod, [x, y, z], h, family)
  } else if (family >= 68 && family < 76) {
    const [x, y, z, h] = strata[family - 68]
    relay(g, theme, lod, [x, y, z], h, family)
  } else if (family === 5) {
    const y = [64, 96, 144][variant] - (theme === 'ice' ? 10.7 : 7.8) - variant * 1.15
    const d = 15.98 * (theme === 'badlands' ? 0.824 : 0.886)
    relay(g, theme, lod, [variant === 1 ? -4 : 4, y, -0.808 * d], 6.76 + 0.47 * variant, variant)
  } else if (family === 6) {
    const y = [100, 164, 228][variant] - 8.7 - variant * 1.62
    const x = (23.86 + 27 * (variant === 2 ? 0.214 : 0.165)) * 0.5
    relay(g, theme, lod, [-x, y, -10.42], 7.41 + 1.72 * variant, variant + 1)
  } else if (family === 9) {
    relay(g, theme, lod, [-57.27, 354, -8.13], 9.63, 0)
  } else if (family === 10) {
    relay(g, theme, lod, [61.27, 267, 3.43], 10.54, 1)
  } else if (family === 11) {
    relay(g, theme, lod, [-62, 318, 26.97], 11.22, 2)
  } else if (family === 12) {
    relay(g, theme, lod, [62.42, 220, -9.76], 10.44, 1)
  } else if (family === 13) {
    const h = 544 - (theme === 'ice' ? 48 : theme === 'badlands' ? 36 : 42)
    for (const side of sides) relay(g, theme, lod, [side * 73.84, h + 0.06, -7.18], 12.76, side + 2)
  } else if (family === 15) {
    const y = 746 * (theme === 'ice' ? 0.966 : theme === 'badlands' ? 0.958 : 0.954)
    relay(g, theme, lod, [theme === 'ice' ? -20.15 : -15.37, y, 0], 15.84, 2)
  }
}
