import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type V } from '../../vessel/geometry'
import { stock, sweep } from '../../urban/terminal/profiles'
import { cartridge } from './heads'
import { high, low } from './survey'

const dark = metal.elastic(0x1c252a), steel = metal.satin(0x818786)
const zinc = metal.turned(0x9aa4a3)

/** A central-divider tower. The equipment envelope starts at the
 * original 1.05 m median cap. The low chord clears the flyover and
 * keeps all transverse work above the signed vehicle envelope. */
export function spanLight(g: Works, theme: PortTheme, lod: number, underpass: boolean) {
  const h = underpass ? low : high
  const cold = theme === 'ice', dry = theme === 'badlands'
  const t = g.g, p = stock[theme], detailed = lod === 2
  const shell = dry ? p.rib : cold ? p.frame : p.flank
  const lens = metal.optic(cold ? 0xffd291 : dry ? 0xffd7a2 : 0xdaf8ec)
  const axes: [V, V, V] = [Y, X, Z]
  if (!lod) t.box(p.frame, [0, (h + .904) * .5, 0], [.604, h - 1.142, .348])
  else {
    t.loft(p.frame, [
      [1.033, .514, .208, .066], [1.366, .514, .208, .066], [1.577, .348, .193, .057],
      [h - 2.473, .187, .147, .047], [h - 2.204, .321, .172, .063],
      [h - .207, .321, .172, .063], [h - .13, .237, .116, .046],
    ], [0, 0, 0], axes)
    // The bus is clamped to the broad face, never the traffic edge.
    t.beam(dark, [.326, 1.477, 0], [.181, h - 2.446, 0], .103, .163)
    const count = underpass ? 2 : 4
    for (let i = 0; i < count; i++) {
      const u = (i + .684) / count
      const x = .348 - .161 * u
      t.box(i === 0 ? p.trim : steel, [0, 1.577 + (h - 4.05) * u, 0],
        [x * 2 + .092, .131, .405], .038)
    }
    // One face carries a bolted isolator. The other protects the feed
    // with a striped cast cover visible at a driver's seated eye level.
    t.box(p.frame, [.374, 2.102, 0], [.194, .917, .324], detailed ? .036 : 0)
    t.box(dark, [.472, 2.103, 0], [.041, .815, .29], detailed ? .013 : 0)
    const warning = metal.stripe(cold ? 0xffb65d : dry ? 0xe7ddc2 : 0xe2b44c)
    for (const mid of [1.911, 2.094, 2.277])
      t.beam(warning, [.494, mid - .091, -.091], [.494, mid + .091, .091], .069, .011)
    if (detailed) {
      for (const v of [1.771, 2.427])
        t.pipe(zinc, [.486, v, 0], [.509, v, 0], .026, 6)
      t.box(dark, [-.336, 2.077, 0], [.063, .641, .259], .027)
      t.box(steel, [-.376, 2.077, 0], [.034, .541, .216], .011)
      for (const y of [1.881, 2.288]) t.pipe(zinc, [-.386, y, 0], [-.402, y, 0], .028, 6)
    }
  }
  for (const s of [-1, 1]) {
    // A continuous 45° knee crosses the line of the cabinet. All three
    // climates share the mounting datums and use different load paths.
    const a: V = [0, h - 2.064, s * .082], b: V = [0, h - 2.064, s * .907]
    const c: V = [0, h - 1.238, s * 1.733], e: V = [0, h - 1.238, s * 7.464]
    if (!lod) {
      t.beam(shell, a, c, .347, .373)
      t.beam(p.frame, [0, h - 1.238, s * 1.596], e, .354, .389)
    } else {
      const rail = ([x, y, z]: V, m: number, half: number): V[] => {
        const at = (u: number, v: number): V => [x + u, y + v, z - s * v * m]
        return [at(-half, -.114), at(-half + .043, -.157), at(half - .043, -.157),
          at(half, -.114), at(half, .127), at(half - .061, .188),
          at(-half + .061, .188), at(-half, .127)]
      }
      const knee = Math.SQRT2 - 1
      sweep(g, [rail(a, 0, .281), rail(b, knee, .281), rail(c, knee, .236), rail(e, 0, .172)],
        [steel, dark, steel, shell, p.flank, p.frame, p.flank, shell], p.frame)
    }
    if (dry) {
      t.beam(p.rib, [0, h - .514, s * .086], [0, h - .514, s * 3.17], .232, .263)
      t.beam(p.frame, [0, h - .514, s * 3.08], [0, h - 1.238, s * 3.804], .206, .268)
    } else if (cold) {
      t.beam(p.flank, [0, h - .413, s * .126], [0, h - 1.204, s * .917], .239, .197)
      t.beam(p.flank, [0, h - 1.204, s * .842], [0, h - 1.204, s * 2.109], .201, .218)
    } else {
      t.beam(steel, [0, h - .346, s * .098], [0, h - 1.167, s * 5.692], .112, .097)
    }
    for (const u of [3.992, 6.747]) {
      const far = u > 5
      const width = cold ? 1.743 : dry ? 2.171 : 1.913
      cartridge(g, lod, 0, h - 1.921, s * u, width, far ? 1.663 : 1.327, .556, lens, shell)
      if (lod) {
        t.box(far ? p.rib : p.frame, [0, h - 1.016, s * u], [.817, .193, .537], .077)
        if (detailed) for (const q of [-1, 1]) {
          t.box(dark, [q * .308, h - .913, s * u], [.139, .087, .319], .031)
          t.pipe(zinc, [q * .308, h - .883, s * u], [q * .308, h - .827, s * u], .043, 6)
        }
      }
    }
  }
}
