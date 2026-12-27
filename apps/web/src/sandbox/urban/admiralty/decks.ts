import { upperPlate, eave } from '../../citykit/spine/upper'
import { arcade } from '../../citykit/fabric/transom'
import { type V, type Coating, unit, sub, cross, add, mul } from '../../vessel/geometry'
import {
  type Yard,
  type Bay,
  ink,
  up,
  down,
  shift,
  sides,
  distance,
  mix,
  panel,
  blade,
} from './works'

// x station, elevation of keel, back and front of the eaves, full depth.
// The public decks widen with height. Deep coamings shelter the glazing.
export type Station = [x: number, base: number, back: number, face: number, height: number]
export type Use = 'operations' | 'platform' | 'hangar' | 'public'
type Edge = [rise: number, returnDepth: number, m: Coating]

function section(d: Yard, use: Use): Edge[] {
  const { hull, alum, spine, p, lip, feature, service } = d
  const top = use === 'hangar' ? service : use === 'platform' ? spine : hull
  // A single lower chamfer, a deep shadow gallery and a stepped upper
  // chord. A change of depth has the same rise, measured in metres.
  return [
    [0, .139, spine],
    [.111, .028, top],
    [.177, .028, lip],
    [.199, .050, ink],
    [.261, .112, p.dark],
    [.663, .112, service],
    [.733, .042, spine],
    [.763, .042, lip],
    [.803, .002, top],
    [.867, .002, feature],
    [.875, .010, ink],
    [.897, .010, use === 'operations' ? alum : p.frame],
    [1, .113, lip],
  ]
}
function perimeter(a: Station, s: number, r: Edge): V {
  const [x, y, back, face, h] = a
  const gain = Math.min(h, (face - back)*2.97)
  return [x, y + r[0] * h, (s > 0 ? face : back) - s * r[1] * gain]
}

// Full close range and distant decks have identical outer contours.
export function deck(d: Yard, use: Use, rows: Station[], seed: number) {
  const { quad, mid, fine, lip, hull, spine, service, feature } = d
  const profile = section(d, use),
    last = profile.length - 1
  for (const s of sides) {
    const n: V = [s, 0, 0]
    const a = s > 0 ? rows[rows.length - 1] : rows[0]
    for (let k = 0; k < last; k++) {
      const r = profile[k],
        u = profile[k + 1]
      const p = perimeter(a, -1, r),
        q = perimeter(a, 1, r),
        b = perimeter(a, 1, u),
        c = perimeter(a, -1, u)
      if (k === last - 1) eave(d, use, seed, 0, s, p, q, b, c, true)
      else if (k !== 4) quad(r[2], p, q, b, c, n)
      if (k === 4) arcade(d, p, q, b, c, n, seed + s + 3, use)
    }
  }
  for (let j = 1; j < rows.length; j++) {
    const a = rows[j - 1],
      b = rows[j]
    for (const s of sides) {
      const n: V = [0, 0, s]
      const end = (k: number, u: number) => perimeter(u ? a : b, s, profile[k])
      for (let i = 0; i < last; i++) {
        const A = end(i, 1),
          B = end(i, 0),
          C = end(i + 1, 0),
          D = end(i + 1, 1)
        if (i === last - 1) eave(d, use, seed, j, s, A, B, C, D)
        else if (i !== 4) quad(profile[i][2], A, B, C, D, n)
        if (i === 4) {
          const out = unit([A[2] - B[2], 0, B[0] - A[0]])
          arcade(d, A, B, C, D, mul(out, s), seed + 3 * j + s, use)
        }
        if (i === 8) {
          const at: Bay = (k, v, b = 0) => shift(mix(mix(A, B, k), mix(D, C, k), v), n, b)
          const span = distance(A, B)
          const m = Math.max(1, Math.round(span / (use === 'hangar' ? 31 : 22)))
          for (let r = 0; r < m; r++) {
            const l = (r + .044) / m, u = (r + .956) / m
            const access = (seed + r + j) % 4 === 0
            panel(d, at, n, access ? service : spine, l, u, .11, .9, .167)
            if (!mid) continue
            // Short counterflashing, service lid and a local warning lens.
            // Avoid a continuous luminous line on an unoccupied parapet.
            panel(d,at,n,access ? d.p.frame : hull,l+.019/m,u-.017/m,.17,.813,.284)
            const joint=(r+.216)/m
            panel(d,at,n,access ? feature : lip,joint-.059/m,joint+.004/m,.12,.837,.387)
            if(access){
              panel(d,at,n,ink,l+.41/m,l+.824/m,.219,.538,.363)
              panel(d,at,n,d.dim,l+.694/m,l+.793/m,.247,.332,.407)
            }
            if(fine){
              const L=at(l,.817,-.021),R=at(u,.817,-.021)
              blade(d,lip,L,R,n,.156,.381)
            }
          }
        }
      }
      if (mid) {
        const A = end(3, 1),
          B = end(3, 0),
          D = end(6, 1)
        const x = distance(A, B)
        const count = Math.max(1, Math.round(x / (use === 'hangar' ? 32 : 49)))
        for (let i = 0; i < count; i++) {
          const u = (i + 0.12) / count
          const base = mix(A, B, u),
            tip = mix(D, end(6, 0), u)
          const left = shift(base, n, -1.56),
            right = shift(tip, n, -0.691)
          const axis = unit(cross(sub(base, B), sub(tip, base)))
          const face = axis[2] * s < 0 ? mul(axis, -1) : axis
          blade(
            d,
            use === 'operations' ? spine : hull,
            left,
            right,
            face,
            Math.min(2.77, x * 0.09),
            3.22,
          )
        }
      }
    }
    const floor = (k: number, n: V, m: Coating) => {
      const r = profile[k]
      const A = perimeter(a, -1, r),
        B = perimeter(b, -1, r),
        C = perimeter(b, 1, r),
        D = perimeter(a, 1, r)
      if (k === last) return upperPlate(d, use, seed, j, A, B, C, D)
      quad(m, A, B, C, D, n)
      if (!mid) return
      const at: Bay = (u, q, h = 0) => add(mix(mix(A, B, u), mix(D, C, u), q), mul(n, h))
      for (const q of [0.169, 0.774]) {
        panel(d, at, n, d.p.dark, 0.012, 0.988, q, q + 0.056, 0.114)
        panel(d, at, n, service, .037, .961, q+.011, q+.031, .196)
        for(const m of [.13,.63])panel(d,at,n,d.dim,m,m+.046,q+.013,q+.023,.212)
      }
    }
    floor(0, down, ink)
    floor(last, up, hull)
  }
}
