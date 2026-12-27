import { type Block, bounds } from './frame'

// Find the outermost load-bearing wall below a projecting room. Measure
// again at the root of the bracket to follow the taper of that wall.
export function brackets(b: Block) {
  const { site, m, lo, cut } = b
  if (!site.lod || lo === site.base || b.shaft) return
  const { g, p, ice, copper, rock, accent, fine } = site
  const toe = bounds(m, lo, b.head)
  for (const s of [-1, 1]) {
    const side = s < 0 ? 0 : 1
    const edge = toe[side]
    let overhang = Infinity
    let wall
    for (const other of site.masses) {
      if (other[1] > lo - 7 || other[2] < lo) continue
      const [a, c, d, e] = bounds(other, lo, other[2])
      if (c < toe[0] + 4 || a > toe[1] - 4 || e < toe[2] + 9 || d > toe[3] - 9) continue
      const run = s * (edge - (s < 0 ? a : c))
      if (run < overhang) {
        wall = other
        overhang = run
      }
    }
    if (!wall || overhang < 11.34) continue
    const h = Math.min(24.48, overhang * 0.734, (lo - wall[1]) * 0.634)
    const base = lo - h
    const foot = bounds(wall, base, wall[2])
    const near = Math.min(toe[3] - cut * 0.63, foot[3] - 3.763)
    const far = Math.max(toe[2] + cut * 0.63, foot[2] + 3.763)
    if (near - far < 4.156) continue
    const x = foot[side] - s * 4.719
    const end = edge - s * (3.246 + cut * 0.354)
    if (s * (end - x) < 7.183) continue
    const web = ice ? 1.94 : copper ? 0.731 : 1.261
    for (const q of near - far > 13 ? [-1, 1] : [1]) {
      const z = (near + far) * 0.5 + q * (near - far) * 0.319
      const knee = x + (end - x) * 0.379
      const anchor = base + h * (copper ? 0.396 : 0.268)
      const sections: [number, number, number, number, number, number][] = [
        [x, 2.108, web * 1.23, 0, base, z],
        [knee, 1.786, web, 0, anchor, z],
        [end, 0.993, web * 0.816, 0, lo - 0.246, z],
      ]
      g.g.loft(copper ? p.flank : rock, s > 0 ? sections : sections.reverse())
      if (copper || ice)
        g.g.beam(
          copper ? accent : p.rib,
          [knee, anchor, z],
          [x + (end - x) * 0.437, lo + 0.073, z],
          web * 0.73,
          web * 1.692,
        )
      if (fine || copper) {
        const offset = z + q * web * 0.872
        g.g.beam(p.frame, [x, base, offset], [knee, anchor, offset], 0.594, 0.643)
        g.g.beam(p.frame, [knee, anchor, offset], [end, lo - 0.343, offset], 0.581, 0.591)
      }
    }
  }
}
