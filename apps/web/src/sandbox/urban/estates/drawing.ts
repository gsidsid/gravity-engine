import { section } from '../stacks/windows'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { clients as leases } from './ledger'
import { sections, type Wing } from './sections'

// The design datum is the outside face of the structure. Recesses,
// reveals and occupied terraces are cut into that envelope.
export function drawing(g: Works, theme: PortTheme, index: number, lod: number) {
  const p = stock[theme],
    lease = leases[index]
  const [u, v, height] = lease.size
  const cold = theme === 'ice',
    hot = theme === 'badlands'
  const back = metal.grit(cold ? 0x68717a : hot ? 0x644b40 : 0x555e5e)
  const deck = metal.grit(cold ? 0x909da1 : hot ? 0x805e49 : 0x78776a)
  const soffit = metal.grit(hot ? 0x514037 : cold ? 0x424c52 : 0x415356)
  const concrete = metal.grit(cold ? 0xb8baba : hot ? 0xa98367 : 0xb2b3a5)
  const ceramic = hot ? p.trim : cold ? p.rib : p.shell
  const lining = hot ? metal.enamel(0xb86437) : cold ? metal.amber(0xb06f45) : metal.enamel(0x427668)
  const core = hot ? metal.carbon(0x473635) : cold ? metal.carbon(0x38454e) : metal.carbon(0x354441)
  return {
    g,
    p,
    index,
    lease,
    style: section(theme, lease.name, lease.use === 3),
    lod,
    u,
    v,
    height,
    wings: sections[lease.name],
    cold,
    hot,
    back,
    deck,
    soffit,
    concrete,
    ceramic,
    lining,
    core,
    near: lod === 2,
    theme,
  }
}
export type Drawing = ReturnType<typeof drawing>
export type Point = [x: number, z: number]
export const down: V = [0, -1, 0]
export function corner([l, r, b, f, , , skin, cut]: Wing, _lod: number) {
  const k = Math.min(
    (r - l) * 0.31,
    (f - b) * 0.31,
    cut ?? (skin === 'garden' ? 3.5 : skin === 'hall' ? 2 : skin === 'screen' ? 1.6 : 0),
  )
  return k
}
export function outline(wing: Wing, k: number, inset = 0): Point[] {
  const l = wing[0] + inset,
    r = wing[1] - inset,
    b = wing[2] + inset,
    f = wing[3] - inset
  if (k === 0)
    return [
      [l, f],
      [r, f],
      [r, b],
      [l, b],
    ]
  const d = Math.max(0.15, k - (2 - Math.SQRT2) * inset)
  return [
    [l + d, f],
    [r - d, f],
    [r, f - d],
    [r, b + d],
    [r - d, b],
    [l + d, b],
    [l, b + d],
    [l, f - d],
  ]
}

export function roofline(site: Drawing, wing: Wing) {
  const [, , , , lo, hi] = wing
  const crown = hi === site.height
  // Reserve actual plant volume in the measured crown. Storeys above
  // lower terraces always sit on the full original bearing surface.
  const rise = crown ? Math.min((hi - lo) * 0.31, site.height * 0.051 + 1.23, 5.35) : 0
  return { crown, y: hi - rise, rise }
}
