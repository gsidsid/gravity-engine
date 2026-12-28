import type { PortTheme } from '../berths/reserve'
import { exposure } from './exposure.ts'
import { specify } from './letterpress/measure.ts'
import type { Works } from '../port/kit'
import type { Coating, V } from '../vessel/geometry'

/**
 * The two port lighting paths use different attributes. StandardMaterial
 * consumes (roughness, stock) in portFace. The surface pipeline and its
 * indirect-light painter decode the equipment bands in UV1. Default Fabric
 * UVs are chosen from RGB for building-size surfaces, which can lay a 5.6 m
 * plate seam or facade fixings across a spoke, a cheek or a leaf.
 *
 * Keep the authored stock AND the established equipment UV convention
 * (motorpool/shop, light/port and port/kit). Never set smallEquipment on a
 * shared Works. An explicit sheet, marking or pre-authored UV passes through.
 */
function substance([rgb, , stock]: Coating) {
  if (stock === 65 || stock === 66) return 1 // satin and turned metal
  if (stock === 67 || stock === 73 || stock === 74) return 2 // compliant or matte
  if (stock === 71) return (rgb & 255) < (rgb >> 16) ? 8 : 3 // smoked or laminated
  if (stock === 70) {
    const r = rgb >> 16, g = (rgb >> 8) & 255, b = rgb & 255
    return r > 1.65 * g ? 6 : b > r || g > r ? 5 : 4 // stop, cool or warm light
  }
  return 0 // fired ceramic, enamel, composite or pigmented safety stock
}

function middle(value: number) {
  // Smooth surface coordinates for turned and swept parts. Stay inside the
  // panel at silhouette edges, so a tube never acquires a fictitious lap.
  return .5 + .457 * value / (.72 + Math.abs(value))
}

// Stamped equipment codes must still fit the clearance between the old
// studs, lenses and borders. These dimensions describe the punched panel,
// in cap heights. The type master handles all spacing within that field.
const fields: Record<string, number> = {
  A: .771, B: .745, C: .735, F: .635, I: .163, L: .623, R: .774, T: .71,
  0: .735, 1: .521, 2: .745, 3: .746,
}
export function codeField(text: string, height: number) {
  let width = 0
  for (const c of text) width += (width ? .153 : 0) + (fields[c] ?? .735)
  return width * height
}

export function finishedWorks(w: Works, theme: PortTheme, id: string): Works {
  const patina = exposure(theme, id)
  // A draw-scoped view inherits the caller's buffers and all production
  // geometry methods. Only the local vertex writer changes. Independent
  // Works can be assembled or nested without patching a prototype or caller.
  const source = w.g
  // Pressed labels can receive a Shell alone. Derived weather and articulated
  // views inherit this choice without affecting the owner's shared buffers.
  const shell: typeof source = specify(Object.create(source), theme)
  let corner = -1
  shell.face = function (points, paint, out, normals, decal) {
    // Only actual planar sheets receive four mapped edges. Do not put a
    // repeated bevel along a curved panel tessellated into quadrilaterals.
    let map = false
    if (points.length === 4 && !normals && decal === undefined &&
        paint[2] >= 64 && paint[2] < 74 && paint[2] !== 70 && paint[2] !== 67) {
      const [a,b,,d]=points
      const u=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
      const v=(a[0]-d[0])**2+(a[1]-d[1])**2+(a[2]-d[2])**2
      map = Math.min(u,v) > .027 && Math.max(u,v) > .09
    }
    const saved = corner
    corner = map ? 0 : -1
    source.face.call(this,points,paint,out,normals,decal)
    corner = saved
  }
  shell.vertex = function (p: V, n: V, paint: Coating, u = -1, v = -1) {
    if (u !== -1 || v !== -1 || paint[2] < 64 || paint[2] > 74)
      return source.vertex(p,n,paint,u,v)
    const surface = substance(paint)
    let s: number, t: number
    if (corner >= 0) {
      const k = corner++
      s = k === 1 || k === 2 ? 1 : 0
      t = k < 2 ? 0 : 1
    } else {
      s = middle(p[0] + .612*p[2])
      t = middle(p[1] - .371*p[2])
    }
    return source.vertex(p,n,patina(paint,p,n),.018+.192*s,-4-2*surface-t)
  }
  // Ranges are accumulated lazily. Keep them on the owner's mesh so the
  // very first heated surface survives a draw-scoped or nested finish.
  return specify(Object.create(w, {
    g: { value: shell },
    heatedFloor: { value: (create: () => void) => w.heatedFloor(create) },
  }),theme)
}
