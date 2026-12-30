import { commission } from '../../citykit/merchants/shops'
import { signature,impression } from '../../citykit/merchants/lettering'
import { finishes } from '../../citykit/merchants/paint'
import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { press, formedTube } from '../../port/metalwork'
import { inscription } from '../estates/front'
import { frontage, shade, threshold } from './threshold'
import {
  type Wall,
  signs,
  plane,
  level,
  Y,
  Z,
  left,
  X,
  down,
  zinc,
  bronze,
  seal,
  cool,
  warm,
  milk,
} from './district'

function doorway(e: Wall, z: number, y: number, l: number, r: number, sill: number) {
  const { d, b, hand } = e
  const { g, t, p, ice, box, fine, dry, flat } = d
  const h = Math.min(y - 0.921, 3.316)
  const v = z + 0.267
  const w = Math.min(2.118, (r - l) * 0.241)
  const x = (l + r) * 0.5
  const border = ice ? d.concrete : b.shop ? d.accent : d.trellis
  box(p.frame, x, h * 0.5, v, w * 2, h, 0.717)
  const offer = commission(ice?'ice':dry?'badlands':'alpine', b.name)
  // Saffron shares its equipment lease with independent local clinics,
  // but the hospital must have its actual name on the public approach.
  const maker = offer && (b.name==='CLINIC'?{...offer,name:'Saffron',cut:'optic' as const}:offer)
  const cut = maker?.device==='cross'||hand>0?'signature':'name'
  const width = Math.min((r - l) * 0.865, Math.max(5.16, maker ?
    impression(maker,9,.686,cut).width+.891 : b.name.length * 0.649 + 1.193))
  const front = -0.217
  box(p.frame, x, h + 0.371, (front + z) * 0.5, width + 0.583, 0.653, front - z + 0.162)
  const stock=maker&&finishes(maker)
  box(stock?.field ?? (b.shop ? d.accent : p.dark), x, h + 0.355, front + 0.043, width, 0.905, 0.233)
  // The same cut letters survive the approach. Only their raised edges
  // disappear at distance. Keep light behind the paired sliding leaves.
  if (maker && stock) {
    const span=impression(maker,width-.584,.683,cut).width
    const shift=(width-.484-span)*hand*.269
    signature(g,maker,[x+shift,h+.349,front+(fine?.196:.177)],width-.584,.683,
      fine?.042:.024,fine?2:0,cut)
    if(fine)for(const a of signs){
      if(maker.device==='cross')box(stock.bead,x+a*(width*.5-.083),h+.349,front+.151,.081,.724,.067)
      else box(stock.wall,x,h+.349+a*.404,front+.121,width+.194,.065,.121)
    }
  } else inscription(
    g,
    b.name,
    [x, h + 0.349, front + (fine ? 0.191 : 0.173)],
    width - 0.33,
    0.718,
    d.signal,
    fine,
    true,
  )
  const gate = v + 0.488
  const pane = gate + 0.084
  const transom = h * 0.841
  const lip = front - 0.234
  if (fine)
    press(
      t,
      border,
      [x, h * 0.505, v + 0.291],
      [
        [0, w * 1.977, h * 0.976, 0.246],
        [0.208, w * 1.94, h * 0.987, 0.232],
        [0.313, w * 1.861, h * 0.943, 0.159],
        [0.312, w * 1.742, h * 0.872, 0.122, p.rib],
        [0.158, w * 1.65, h * 0.84, 0.101, seal],
      ],
      2,
    )
  // Survey the glass as a single, double-leaf vestibule. Put the edge
  // channel and centre stile in front of its continuous interior.
  if (!fine) flat(border, x, h * 0.493, gate + 0.033, w * 1.965, h * 0.944)
  g.sheet(
    tile.glazing,
    ice ? 0xc7d8de : dry ? 0xded1b9 : 0xd4dbd0,
    plane(x - w * 0.787, x + w * 0.787, 0.471, transom, pane),
    Z,
  )
  flat(p.frame, x, (transom + 0.447) * 0.5, pane + 0.028, 0.127, transom - 0.42)
  flat(zinc, x, 0.307, pane + 0.012, 1.591 * w, 0.341)
  if (fine) {
    box(zinc, x, (sill + 0.034) * 0.5, gate, 2 * w + 0.071, sill + 0.034, 0.21)
    threshold(e, sill, x, w, gate, h)
    shade(e, x, width, h, z)
  }
  for (const s of signs) {
    const q = x + s * w * 0.422
    const a = x + s * 0.192
    flat(b.belt, q, h * 0.355, pane + 0.016, w * 0.675, 0.116)
    const u = x + s * (w + 0.425)
    if (!fine) {
      flat(zinc, a, 1.314, pane + 0.031, 0.063, 0.806)
      flat(p.frame, u, 1.589, z + 0.064, 0.501, 1.28)
      flat(d.signal, u, 2.082, z + 0.088, 0.313, 0.083)
      continue
    }
    box(p.frame, q, h * 0.463, gate - 0.077, w * 0.841, h * 0.882, 0.237)
    box(p.rib, x + s * w * 0.787, 1.628, pane, 0.061, 2.413, 0.099)
    box(border, q, 0.311, gate + 0.092, w * 0.667, 0.233, 0.089)
    formedTube(
      t,
      ice ? bronze : zinc,
      [
        [a, 0.916, pane - 0.035],
        [a, 0.916, gate + 0.296],
        [a, 1.712, gate + 0.296],
        [a, 1.712, gate + 0.04],
      ],
      0.034,
      0.071,
      6,
    )
    box(p.rib, u, h * 0.511, z + 0.266, 0.718, h + 0.061, 0.781)
    box(p.dark, u, 1.638, z + 0.656, 0.59, 1.541, 0.147)
    flat(d.signal, u, 2.13, z + 0.738, 0.337, 0.157)
    if (s === hand) {
      legend(t, ice ? label.pressure : label.door, [u, 1.746, z + 0.737], 0.453, 0.118, 0.161)
      t.pipe(b.belt, [u, 1.468, z + 0.713], [u, 1.468, z + 0.817], 0.093, 8)
    } else flat(d.iron, u, 1.628, z + 0.738, 0.39, 0.436)
    t.beam(d.trellis, [u, 2.751, z + 0.228], [u, h + 0.132, -0.359], 0.135, 0.159)
  }
  if (!fine) return
  box(p.dark, x, h + 0.033, lip, width - 0.314, 0.155, 0.318)
  t.face(
    level(x - width * 0.411, x + width * 0.411, h - 0.052, lip - 0.051, lip + 0.051),
    ice ? warm : cool,
    down,
  )
  g.lamp([x, h - 0.094, lip], d.signal[0], 2.18, -1)
  if (dry) box(milk, x, h + 0.729, front - 0.072, width + 0.371, 0.167, 0.294)
}

export function street(e: Wall) {
  const { b, d, w, a0, b0, shop } = e
  if (!d.mid || b.lo !== 0) return
  const { g, t, p, ice, dry, fine, box } = d
  const h = b.streetHead
  // A mitred corner is the concrete end of a bearing wall. Keep the
  // wet column here, never a sliver of storefront glazing.
  if (e.cos && e.sin) {
    t.face(plane(-w,w,0,h,0), d.concrete, Z)
    return
  }
  const service = !shop && (b.long || e.cos < -.99)
  const id = shop ? (b.shop ? tile.transit : tile.glazing) : service ? tile.vent : tile.offices
  const z = -Math.min(
    (w * 0.466) / Math.max(a0, b0, 0.5),
    shop ? (ice ? 2.189 : dry ? 3.465 : 2.924) : service ? 0.682 : 1.571,
  )
  const min = shop ? 1.593 : 0.728
  const a = -w + Math.max(min, -z * a0),
    c = w - Math.max(min, -z * b0)
  const sill = 0.032 + b.index * 0.004
  const y = h - 0.566
  const q = (a + c) * 0.5
  const width = c - a
  t.face(plane(-w, w, y, h, 0), b.main, Z)
  t.face(plane(-w, a, 0, y, 0), service ? p.frame : b.main, Z)
  t.face(plane(c, w, 0, y, 0), b.belt, Z)
  t.face(level(a, c, sill, z, 0), d.deck, Y)
  t.face(plane(a, c, 0, sill, 0), d.shadow, Z)
  t.face(level(a, c, y, z, 0), d.iron, down)
  for (const x of [a, c])
    t.face(
      [
        [x, 0, z],
        [x, y, z],
        [x, y, 0],
        [x, 0, 0],
      ],
      d.concrete,
      x === a ? X : left,
    )
  g.sheet(id, 0xdeddda, plane(a, c, sill, y, z), Z)
  if (width < 3.314) return
  const n = Math.max(2, Math.ceil(width / (service ? 7.03 : 4.141)))
  // Keep the widest jamb (421 mm) and its back plate inside each
  // reveal even on acute corners where the opposite wall is very close.
  const position = (i: number) => a + 0.228 + ((width - 0.456) * i) / n
  const door = (x: number) => shop && Math.abs(x - q) < 3.377
  if (shop) {
    doorway(e, z, y, a, c, sill)
    const posts: number[] = []
    for (let i = 0; i <= n; i++) if (!door(position(i))) posts.push(position(i))
    frontage(e, z, sill, width, q, posts)
  }
  if (!fine) {
    t.face(plane(a, c, 0.132, 0.861, z + 0.008), b.main, Z)
    return
  }
  for (let i = 0; i <= n; i++) {
    const x = position(i)
    if (door(x)) continue
    if (!shop && i % 3 !== 0) {
      d.flat(p.frame, x, y * 0.5, z + 0.009, 0.178, y - sill * 2)
      continue
    }
    const size = i % 3 === 0 ? 0.421 : 0.167
    const depth = Math.min(-z * 0.92, i % 3 === 0 ? 1.17 : 0.434)
    const returnDepth = depth * 0.867
    box(
      i % 2 ? p.frame : b.belt,
      x,
      (y + sill) * 0.5,
      z + returnDepth * 0.5 - 0.002,
      size,
      y - sill + 0.008,
      returnDepth + 0.004,
    )
    if (i % 3 !== 0 || !shop) continue
    box(d.iron, x, 1.982, z + depth * 0.84, 0.348, 1.474, 0.259)
    box(service ? warm : d.signal, x, 2.333, z + depth * 0.963, 0.196, 0.454, 0.059)
  }
  if (service) {
    const rows = Math.max(3, Math.round(h / 0.639))
    for (let i = 0; i < rows; i++)
      d.flat(
        i === 1 ? d.accent : p.rib,
        q,
        0.381 + ((y - 0.716) * i) / rows,
        z + 0.004,
        width - 0.274,
        0.112,
      )
    return
  }
  if (!shop) {
    const height = 0.679 + 0.013 * e.i + 0.0093 * b.index
    t.face(plane(a + 0.071, c - 0.071, sill, height, z + 0.008), p.rib, Z)
    t.face(level(a + 0.071, c - 0.071, height, z, z + 0.361), b.belt, Y)
    return
  }
  for (const s of signs) {
    const l = s < 0 ? a + 0.162 : q + 3.297,
      r = s < 0 ? q - 3.297 : c - 0.162
    if (r - l < 0.941) continue
    const x = (l + r) * 0.5
    const curb = 0.453 + 0.013 * e.i + 0.0017 * b.index
    box(p.rib, x, curb, z + 0.15, r - l, 0.872, 0.306)
    box(d.accent, x, curb + 0.446, z + 0.264, r - l - 0.073, 0.144, 0.534)
  }
}
