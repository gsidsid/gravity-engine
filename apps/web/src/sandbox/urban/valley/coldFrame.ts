import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z, cross, mul } from '../../vessel/geometry'
import { type Site, back, down, left } from './frame'
import { skylight } from './daylight'

export const graphite = metal.carbon(0x2b3336)
export const packing = metal.elastic(0x161c20)
export const aluminium = metal.satin(0xadb5b6)
export const oxide = metal.enamel(0x905339)
export const brass = metal.turned(0x907458)
export const basalt = metal.grit(0x525b5c)

// Load cores are plumb up to their coping. The short mitres protect the
// corners on the freight side without consuming an occupied storey.
const out: V[] = [Z, [1,0,1], X, [1,0,-1], back, [-1,0,-1], left, [-1,0,1]]
export function core(
  b: Site, stock: Coating, l: number, r: number, a: number, c: number,
  foot: number, head: number, cut: number, lightWell = false,
) {
  const { t, p, mid } = b
  const ring = (y: number, edge: number): V[] => [
    [l + cut, y, c - edge], [r - cut, y, c - edge], [r - edge, y, c - cut], [r - edge, y, a + cut],
    [r - cut, y, a + edge], [l + cut, y, a + edge], [l + edge, y, a + cut], [l + edge, y, c - cut],
  ]
  const lip = mid ? Math.min(cut * 0.31, 0.27) : 0
  const low = ring(foot, 0), high = ring(head - lip, 0), top = mid ? ring(head, lip) : high
  if (foot > 0) t.face(low, p.dark, down)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    t.face([low[i], low[j], high[j], high[i]], i % 2 ? p.frame : stock, out[i])
    if (mid) t.face([high[i], high[j], top[j], top[i]], b.zinc, Y)
  }
  if (!lightWell || !mid) {
    t.face(top, b.rail, Y)
    return
  }
  const u = cut + 0.43
  const well: [V,V,V,V] = [
    [l + u, head, a + u], [r - u, head, a + u], [r - u, head, c - u], [l + u, head, c - u],
  ]
  for (let k = 0; k < 4; k++) {
    const i = 2 * k, j = (3 + 4 - k) % 4, m = (j + 3) % 4
    t.face([top[i], top[i+1], well[m], well[j]], b.rail, Y)
    t.face([top[i+1], top[(i+2)%8], well[m]], p.rib, Y)
  }
  skylight(b, well, b.rail)
}

// A local plane for all four faces. Front, return and back panels share
// the mill dimensions of the same heater and hoist.
export function wall(b: Site, x: number, z: number, along: V = X) {
  const { t, g, p, mid, fine } = b
  const n = cross(along, Y)
  const at = (u: number, y: number, d: number): V =>
    [x + along[0] * u + n[0] * d, y, z + along[2] * u + n[2] * d]
  function plate(m: Coating, u: number, y: number, d: number, w: number, h: number, thick: number, cut = 0) {
    if (!cut || !mid) t.box(m, at(u,y,d), [w,h,thick], 0, [along,Y,n])
    else t.loft(m, [
      [-thick/2, w/2, h/2, cut], [thick/2, w/2, h/2, cut],
    ], at(u,y,d), [n,along,Y])
  }
  function pane(id: number, a: number, c: number, foot: number, head: number, d: number, tint = 0xb2baba) {
    const front = [at(a,head,d),at(c,head,d),at(c,foot,d),at(a,foot,d)]
    g.sheet(id, tint, front, n)
    const normals = [Y,along,down,mul(along,-1)]
    const reach = (q: V): V => [q[0]-n[0]*(d+0.027),q[1],q[2]-n[2]*(d+0.027)]
    for (let i=0; i<4; i++) {
      const j=(i+1)%4
      t.face([front[i],front[j],reach(front[j]),reach(front[i])], p.frame, normals[i])
    }
  }
  // The surround narrows through a 45-degree seat, then drops back to a
  // graphite liner. The face at the back meets all four returns.
  function seat(m: Coating, a: number, c: number, foot: number, head: number, inset: number, depth: number) {
    const rect = (q: number, d: number) =>
      [at(a+q,head-q,d), at(c-q,head-q,d), at(c-q,foot+q,d), at(a+q,foot+q,d)]
    const tip = Math.min(inset * 0.38, 0.173)
    const footRing = rect(0, -0.048), lip = rect(0, depth), bed = rect(inset, 0.083)
    const flat = rect(inset-tip, depth), cut = rect(inset, depth-tip)
    const normals = [Y,along,down,mul(along,-1)]
    for (let i=0; i<4; i++) {
      const j=(i+1)%4
      t.face([footRing[i],footRing[j],lip[j],lip[i]], graphite, normals[i])
      t.face([lip[i],lip[j],flat[j],flat[i]], m, n)
      t.face([flat[i],flat[j],cut[j],cut[i]], b.zinc, n)
      t.face([cut[i],cut[j],bed[j],bed[i]], i===2 ? b.rail : packing, mul(normals[i],-1))
    }
    t.face(bed, graphite, n)
  }

  // A ventilated upper gallery and the sealed storage below it. Heavy
  // shutters fill the end bays. Work lights are tucked under the lip.
  function gallery(l: number, r: number, low: number, high: number, count: number, glazed = false) {
    const pitch = (r - l) / count
    const corner = 0.78, wide = high-low > 22
    const height = Math.min(5.35, (high-low)*0.32)
    for (let j=0; j<count; j++) {
      const a = l + j * pitch + corner, c = l + (j+1) * pitch - corner
      const x = (a+c)/2, w = c-a
      const view = glazed && (count < 3 || (j !== 0 && j !== count-1))
      const top = high - 1.18, sill = top-height
      pane(view ? tile.ribbon : tile.vent, a, c, sill, top, 0.097, view ? 0xcbd1cf : 0x98a6a4)
      if (wide) pane(b.ice ? tile.armour : tile.cladding, a, c, low+1, sill-0.87, 0.088,
        b.ice ? 0xa1aeb2 : b.dry ? 0x957760 : 0x859894)
      if (!mid) continue
      plate(p.frame, x, top+0.194, 0.52, w+0.58, 0.421, 1.16)
      plate(b.rail, x, sill-0.298, 0.333, w+0.31, 0.546, 0.958)
      if (!fine) continue
      if (view) {
        plate(p.dark, x, (top+sill)/2, 0.177, 0.187, height+0.211, 0.412)
        plate(b.lamp, x, top+0.019, 0.833, w*0.34, 0.116, 0.173)
      } else {
        for (let i=1; i<=3; i++) plate(p.rib, x, sill+height*i/4, 0.171, w-0.184, 0.113, 0.492)
      }
      if (wide) {
        plate(p.frame, a-0.155, (low+sill)/2, 0.144, 0.274, sill-low-1.73, 0.48)
        plate(p.frame, c+0.146, (low+sill)/2, 0.144, 0.26, sill-low-1.73, 0.48)
        plate(b.zinc, x, low+1.211, 0.262, w+0.17, 0.23, 0.676)
      }
    }
    for (let k=1; k<count; k++) {
      const u = l+pitch*k
      plate(b.retaining, u, (low+high)/2, 0.386, 1.034, high-low, 1.22, 0.179)
      if (fine) plate(b.zinc, u, (low+high)/2, 1.032, 0.304, high-low-1.216, 0.125)
    }
  }
  return { at, plate, pane, seat, gallery, n }
}

export type Wall = ReturnType<typeof wall>
