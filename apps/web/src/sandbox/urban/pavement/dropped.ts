import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import type { Lines } from './lines'
import { spans, type Gap } from './loading'
import { across, mix, palette, type Paint, way } from './surface'

// The raised loading kerb has a stainless scuff nosing. Short returns
// taper to grade without leaving a vertical wheel stop. Cut out only
// the cast portions, so the aprons occupy the entire shutter approaches.
export function dropped(
  g: Works,
  d: Lines,
  p: Paint,
  dx: number,
  dz: number,
  u: number,
  link: number,
  phase: number,
  gaps: Gap[],
) {
  const ice = p === palette('ice'),
    dust = p === palette('badlands')
  const rise = ice ? 0.086 : dust ? 0.112 : 0.102
  const edge = u - (link === 2 ? 14.91 : link === 1 ? 34.62 : 21.48)
  const depth = 0.129
  const inlet = dx * dz < 0
  const meter = inlet ? 14.84 : phase ? 11.15 : 16.45
  const half = inlet ? 0.364 : ice ? 0.454 : 0.682
  const cuts: Gap[] = [...gaps, [meter - half, meter + half]]
  cuts.sort((a, b) => a[0] - b[0])
  const face = metal.grit(mix(p.walk, p.seam, 0.36))
  const cap = metal.grit(mix(p.paver, p.walk, 0.53))
  const toe = metal.satin(mix(p.shade, p.paint, 0.27))
  const warning = metal.stripe(mix(p.paint, p.trim, 0.69))
  const normal: V[] = [
    [0, 1, -dz],
    [0, 1, -dz],
    [0, 1, 0],
    [0, 1, dz],
  ]
  const profile = (x: number, h: number): V[] => {
    const q = (w: number, y: number): V => [dx * x, y, dz * (way + w)]
    return [q(0, 0), q(0.009, h * 0.753), q(0.035, h), q(0.105, h), q(depth, 0)]
  }
  spans(across + 0.036, edge, cuts, (a, b) => {
    const run = b - a
    if (run < 1.63) return
    const slope = Math.min(1.51, run * 0.42)
    const h = rise * Math.min(1, slope / 1.25)
    d.cut(
      [
        [a, way],
        [b, way],
        [b, way + depth],
        [a, way + depth],
      ],
      null,
    )
    let prev = profile(a, 0)
    const pour = (x: number, y: number, ramp: boolean) => {
      const next = profile(x, y)
      const stock = [face, toe, ramp ? warning : cap, face]
      for (let j = 0; j < 4; j++) {
        const l = prev[j],
          r = next[j],
          u = next[j + 1],
          v = prev[j + 1]
        if (ramp) {
          g.g.face([l, r, u], stock[j], normal[j])
          g.g.face([l, u, v], stock[j], normal[j])
        } else g.g.face([l, r, u, v], stock[j], normal[j])
      }
      prev = next
    }
    pour(a + slope, h, true)
    pour(b - slope, h, false)
    pour(b, 0, true)
  })
}
