import { type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Wall } from '../../urban/stacks/frame'

export type Bay = [left: number, right: number, foot: number, head: number]
export const recess = metal.carbon(0x24292c)
export const zinc = metal.satin(0x858c8d)
export const graphite = metal.carbon(0x343b3e)
export const gasket = metal.elastic(0x191d20)

// Signed metres from the centre of the finished wall and its bearing.
// Depth runs into the mass. Both the finished arris and all fittings are
// inside the old wall line, independent of which street the wing faces.
export function workface(f: Wall) {
  const { right, normal, point, span, lo, head, site } = f
  const { g, lod } = site
  const t = g.g
  const extent: Bay = [-span / 2, span / 2, 0, head - lo]
  const at = (x: number, y: number, d: number) => point(x + span / 2, lo + y, d)
  const rect = ([l, r, y, h]: Bay, d: number) =>
    [at(l, h, d), at(r, h, d), at(r, y, d), at(l, y, d)]
  const face = (a: Bay, d: number, m: Coating) => t.face(rect(a, d), m, normal)
  const sheet = (a: Bay, d: number, id: number, tint: number) =>
    g.sheet(id, tint, rect(a, d), normal)

  // Clockwise from the left shoulder of the lintel. At a mitred corner
  // the two clipped lengths are equal, so each cut is exactly 45 degrees.
  function ring(a: Bay, d: number, k: number) {
    if (!k) return rect(a, d)
    const [l, r, y, h] = a
    return [
      at(l + k, h, d), at(r - k, h, d), at(r, h - k, d), at(r, y + k, d),
      at(r - k, y, d), at(l + k, y, d), at(l, y + k, d), at(l, h - k, d),
    ]
  }
  function webs(p: V[], q: V[], side: Coating, inner: boolean) {
    for (let i = 0; i < p.length; ++i) {
      const j = (i + 1) % p.length
      const u = (p[i][1] - p[j][1]) * (inner ? -1 : 1)
      const v = (p[j][0] - p[i][0]) * right[0] + (p[j][2] - p[i][2]) * right[2]
      t.face([p[i], p[j], q[j], q[i]], side, [right[0] * u, inner ? -v : v, right[2] * u])
    }
  }

  // Close a wall around one clear opening. No opaque backing runs behind
  // a pane. A bearing strip is continuous to the edge of the host block.
  function surround([a, b, low, top]: Bay, [l, r, y, h]: Bay, d: number, side: Coating, cap = side) {
    if (low < y) face([a, b, low, y], d, cap)
    if (h < top) face([a, b, h, top], d, cap)
    if (a < l) face([a, l, y, h], d, side)
    if (r < b) face([r, b, y, h], d, side)
  }

  // Cut through the face to the stated depth. In the near drawing the
  // folded edge runs across the diagonal too. Its offset is measured
  // normal to that diagonal, not along x. Keep the seat fixed at all LODs.
  function pocket(stock: Bay, clear: Bay, z: number, d: number, lip: number,
    k: number, cheek: Coating, trim: Coating, lining = recess) {
    const [l, r, y, h] = clear
    const b = lod ? lip : 0
    const mouth: Bay = [l - b, r + b, y - b, h + b]
    const outer = ring(mouth, z, k ? k + b * (2 - Math.SQRT2) : 0)
    surround(stock, mouth, z, cheek)
    if (k) {
      for (const [i, corner] of rect(mouth, z).entries())
        t.face([corner, outer[2 * i], outer[(2 * i + 7) % 8]], cheek, normal)
    }
    const neck = b ? ring(clear, z + b, k) : outer
    if (b) webs(outer, neck, trim, true)
    webs(neck, ring(clear, d, k), lining, true)
  }

  // A front extrusion returns all the way to the parent seat. Omit the
  // hidden back of the extrusion, including on small stainless fittings.
  function pad(a: Bay, z: number, d: number, m: Coating, k = 0, side = graphite) {
    if (!lod && k < .89) k = 0
    const p = ring(a, z, k)
    t.face(p, m, normal)
    webs(p, ring(a, d, k), side, false)
  }

  return { f, site, extent, face, sheet, surround, pocket, pad }
}
export type Workface = ReturnType<typeof workface>
