import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, type Shell, Z, sub, cross, unit } from '../../vessel/geometry'
import { setLine, standardOf, type Standard } from './measure'

type Bed = (x: number, y: number, depth: number) => V
const returnMetal = metal.turned(0x999e99)

/** Each lid is a constrained triangulation. Only the exterior and inner
 * contours get returns. No coincident strokes, no seam through a junction.
 * Project through face() so folded, mirrored and articulated drawings use
 * their own basis and material chart in exactly the same way as the case. */
export function castText(
  t: Pick<Shell, 'face'>, standard: Standard, words: string, width: number, height: number,
  ink: Coating, normal: V, at: Bed, depth = 0, side = ink, bold = false, closeBack = false,
) {
  castLine(t, setLine(standard, words, width, height, bold), ink, normal, at, depth, side, closeBack)
}

/** Extrude a measured line. Manufacturers bring their own artwork and
 * spacing while sharing the same normal and counter handling as signage. */
export function castLine(
  t: Pick<Shell, 'face'>, { sorts, scale, baseline }: ReturnType<typeof setLine>,
  ink: Coating, normal: V, at: Bed, depth = 0, side = ink, closeBack = false,
) {
  if (!(scale > 0)) return
  // A large painted letter can span several floors. A planar lid is
  // one continuous finish. Explicit normals keep the wall mapper from
  // installing a separate panel seam around every cap triangle.
  const n = unit(normal)
  const cap = [n, n, n]
  const rear: V = [-n[0], -n[1], -n[2]]
  const under = closeBack ? [rear, rear, rear] : undefined
  for (const { x, form: [, xy, ends, lid] } of sorts) {
    const face: V[] = [], back: V[] = []
    for (let i = 0; i < xy.length; i += 2) {
      const u = (xy[i] + x) * scale, v = xy[i + 1] * scale + baseline
      face.push(at(u, v, 0))
      if (depth) back.push(at(u, v, -depth))
    }
    for (let i = 0; i < lid.length; i += 3)
      t.face([face[lid[i]], face[lid[i + 1]], face[lid[i + 2]]], ink, normal, cap)
    if (!depth) continue
    if (closeBack) {
      for (let i = 0; i < lid.length; i += 3)
        t.face([back[lid[i + 2]], back[lid[i + 1]], back[lid[i]]], side, rear, under)
    }
    let start = 0
    for (const end of ends) {
      for (let i = start; i < end; i++) {
        const j = i + 1 < end ? i + 1 : start
        const a = face[i], b = face[j]
        t.face([a, b, back[j], back[i]], side, cross(sub(b, a), normal))
      }
      start = end
    }
  }
}

/** Coordinates are the previous sign shop's sheet datum. Added relief
 * moves the raised cap only, leaving the lower edge keyed into its host. */
export function inscription(
  g: Works, words: string, [x, y, z]: V, width: number, height: number, ink: Coating,
  raised = false, bold = false, projection = 0, standard = standardOf(g),
) {
  const top = z + (raised ? projection : 0)
  castText(g.g, standard, words, width, height, ink, Z, (u, v, w) => [x + u, y + v, top + w],
    raised ? projection + .041 : 0, returnMetal, bold)
}

/** Regulated apron, aircraft, launch and stand identification is the
 * same at all ports. Access roads and public metro retain civic lettering. */
export function flightLabel(
  g: Works, words: string, p: V, width: number, height: number, ink: Coating,
  raised = false, bold = false, projection = 0,
) {
  inscription(g, words, p, width, height, ink, raised, bold, projection, 'flight')
}
