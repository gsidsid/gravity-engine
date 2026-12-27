import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { deck, facade, flank, type Plane, type Point, plate, rail, rect } from '../transfer/folds'
import { finishedWorks } from '../surface.ts'
import type { Stop } from './stops'

export const sides = [-1, 1]

export function support(w: Works, theme: PortTheme, stop: Stop, close: boolean, active: boolean) {
  const g = finishedWorks(w, theme, 'court-' + stop.id)
  const ice = theme === 'ice', dry = theme === 'badlands'
  const dark = metal.carbon(ice ? 0x263b47 : dry ? 0x353230 : 0x283738)
  const leg = metal.enamel(ice ? 0x465f6d : dry ? 0x6e5543 : 0x405851)
  const steel = metal.satin(ice ? 0x84969c : dry ? 0x837764 : 0x75837c)
  const seal = metal.elastic(0x161e20)
  const glass = metal.glass(ice ? 0x30434c : dry ? 0x203438 : 0x193335)
  const strip = metal.enamel(ice ? 0xbc7334 : dry ? 0xae7c3d : 0x96794b)
  const light = metal.optic(ice ? 0xf2b875 : dry ? 0x98cad0 : 0xbadbd2)
  const chalk = metal.ceramic(ice ? 0xc2cecb : dry ? 0xb6a28a : 0xb9bba9)
  const local = (p: Plane) => ({ ...p, slab: 0.0001 })
  const front = local(facade(g)), top = local(deck(g))
  const end = (s: number) => local(flank(g, s))
  return { g, stop, ice, dry, dark, leg, steel, seal, glass, strip, light, chalk, front, top, end, active, close }
}
export type Bench = ReturnType<typeof support>

// The underside, not the top flange, is the hanger datum. A new frame
// can use the same stock at 4.6, 5.2, 6.22, 6.88 or 7.22 m soffit height.
export function carrier(d: Bench, y: number, depth: number) {
  const { stop, front: f, top, dark, leg, steel, chalk, seal, light, strip, ice, dry, active, close } = d
  const half = stop.size[0] * 0.5 - 0.618
  const x = half - 0.427
  const member = rect(-half - 0.217, half + 0.217, y, y + 0.782, 0.224)
  plate(f, member, -depth, depth, leg, steel, active ? 0.087 : 0, chalk, dark)
  for (const s of sides) {
    const u = half * s
    const a = ice ? 0.338 : 0.303
    plate(top, rect(u - a, u + a, -depth + 0.037, depth - 0.037, 0.211),
      0, y + 0.214, dark, leg)
    const c = 0.539
    plate(top, rect(u - c, u + c, -depth - 0.238, depth + 0.238, 0.203),
      0, 0.712, steel, dark, active ? 0.112 : 0)
    const spine: Point[] = [
      [u, 0.472], [u, y - 0.382], [u - s * 0.796, y + 0.414], [s * (x - 0.986), y + 0.414],
    ]
    rail(f, spine, 0.319, depth - 0.094, depth + 0.121, ice ? chalk : steel, seal, dark)
    if (!active) continue
    rail(f, spine, 0.107, depth + 0.121, depth + 0.181, strip, dark)
    for (let i = 0; i < (close ? 6 : 3); i++) {
      const v = 0.961 + (y - 1.81) * i / (close ? 5 : 2)
      rail(f, [[u - 0.228, v], [u + 0.228, v]], 0.139, depth - 0.126, depth + 0.218, steel, dark)
    }
  }
  rail(f, [[-x + 1.337, y + 0.248], [x - 1.337, y + 0.248]], 0.179,
    depth - 0.052, depth + 0.077, light, seal)
  // Snow sheds have a heating duct, dust traps have transverse fins,
  // and rain screens collect through two raised edge troughs.
  const crown = y + 0.782
  if (ice) {
    const duct: Point[] = [
      [-half + 0.676, 0.217], [-0.783, 0.217], [-0.288, -0.278], [half - 0.871, -0.278],
    ]
    rail(top, duct, 0.592, crown - 0.036, crown + 0.334, chalk, dark)
    if (active) rail(top, duct, 0.172, crown + 0.334, crown + 0.399, strip, seal)
  } else if (dry) {
    const k = Math.max(3, Math.round(x / (active ? 0.372 : 1.163)))
    for (let j = 0; j < k; j++) {
      const u = x * ((2 * j + 1) / k - 1)
      rail(top, [[u, -depth + 0.182], [u, depth - 0.182]], active ? 0.288 : 0.49,
        crown - 0.071, crown + 0.237, steel, dark)
    }
  } else {
    for (const k of sides) {
      const q = (depth - 0.237) * k
      rail(top, [[-x, q], [x, q]], 0.361, crown - 0.053, crown + 0.266, dark, steel)
    }
  }
  if (!active) return
  const n = Math.ceil(half / 2.36)
  for (let j = 0; j < n; j++) {
    const a = -x + 2 * x * j / n, b = a + 2 * x / n
    f.applique(tile.rib, 0x7f8987, a + 0.201, b - 0.207, y + 0.424, y + 0.661, depth + 0.103)
    if (!close) continue
    for (const s of sides) {
      const u = s < 0 ? a + 0.087 : b - 0.087
      rail(f, [[u, y + 0.094], [u, y + 0.712]], 0.086, depth - 0.067, depth + 0.157, steel, seal)
    }
  }
}

export function barricade(d: Bench, f: Plane, l: number, r: number, y: number, z: number) {
  const { active, close, steel, seal, dark, strip } = d
  const n = Math.max(2, Math.ceil((r - l) / (active ? 1.545 : 2.765)))
  rail(f, [[l, y + 1.154], [r, y + 1.154]], 0.111, z - 0.039, z + 0.039, strip, steel, dark)
  if (active)
    rail(f, [[l + 0.013, y + 0.533], [r - 0.013, y + 0.533]], 0.083, z - 0.034, z + 0.034, dark, steel, seal)
  for (let i = 0; i <= n; i++) {
    const u = l + 0.069 + (r - l - 0.138) * i / n
    rail(f, [[u, y - 0.048], [u, y + 1.17]], 0.097, z - 0.053, z + 0.053, steel, dark, seal)
    if (close)
      plate(f, rect(u - 0.113, u + 0.113, y + 0.032, y + 0.137, 0.016), z - 0.067, z + 0.093,
        dark, steel, 0.017, steel, dark)
  }
}
