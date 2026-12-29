import { workfloor } from './workfloor'
import { horizonNorth } from '../../citykit/fitout/horizonNorth'
import { bays as glazedBays } from '../../citykit/stackskin/rooms'
import { tile } from '../../port/kit'
import { add, dot, mul, sub, type Coating, type V, Y } from '../../vessel/geometry'
import { metre, mix, type Drawing, type Use, down, seal, light, zinc } from './drawing'

// A full-height reveal behind the stonework. The outside line follows the
// survey exactly. Sills, mullions and planter rails step back into the reveal.
export function elevation(
  d: Drawing,
  use: Use,
  a: V,
  b: V,
  c: V,
  e: V,
  inside: V,
  index: number,
  end = false,
) {
  const { p, t, g, mid, fine, ice, dry } = d
  const width = metre(a, b)
  const run = sub(b, a)
  const n: V = [-run[2] / width, 0, run[0] / width]
  if (dot(n, sub(inside, a)) > 0) {
    n[0] *= -1
    n[2] *= -1
  }
  const height = Math.min(e[1] - a[1], c[1] - b[1])
  if (use === 'atelier') return workfloor(d, a, b, n, height, index)
  const park = use === 'park',
    pier = use === 'pier',
    homes = use === 'homes'
  const spans = use === 'span' || use === 'vault'
  const clear = use === 'atrium' || use === 'exchange'
  const type = homes
    ? tile.windows
    : use === 'exchange'
      ? tile.offices
      : clear
        ? tile.glazing
        : spans
          ? tile.ribbon
          : park
            ? tile.transit
            : tile.vent
  const frame = pier ? d.shell : park ? d.edge : spans ? d.accent : homes ? p.rib : d.shell
  const shade = pier ? d.shade : park ? d.rib : spans ? p.frame : d.accent
  const skin = ice ? 0xffe3c3 : dry ? 0xcdd3d0 : 0xe8ece4
  const at = (s: number, h: number, r = 0) => add(mix(mix(a, e, h), mix(b, c, h), s), mul(n, r))
  const panel = (i: number, j: number, u: number, v: number, r: number): V[] => [
    at(i, v, r),
    at(j, v, r),
    at(j, u, r),
    at(i, u, r),
  ]
  const flat = (m: Coating, i: number, j: number, u: number, v: number, r = 0) =>
    t.face(panel(i, j, u, v, r), m, n)
  if (!mid) {
    if (pier || height < 4.1) {
      flat(frame, 0, 1, 0, 1)
      return
    }
    const lip = Math.min(2.31 / height, park ? 0.28 : homes ? 0.09 : spans ? 0.3 : 0.15)
    const face = panel(0, 1, 0, 1 - lip, 0)
    if (homes || clear) glazedBays(g, d.theme, d.lod, d.id, homes ? 'housing' : 'office', type, skin, face, n)
    else g.sheet(type, skin, face, n)
    flat(frame, 0, 1, 1 - lip, 1)
    return
  }

  // Keep the parapets and occupied window walls distinct in the skyline.
  const plinth =
    (park ? 1.05 : pier ? 1.41 : homes ? 1.27 : clear ? 0.936 : 1.12) + Math.min(0.153, width * 0.0015)
  const sill = Math.min(0.225, (a[1] === 0 ? plinth : 1.61) / height)
  const head = 1 - Math.min(0.223, (ice ? 2.11 : 1.584) / height)
  const verge = Math.min(0.167, Math.max(0.034, (pier ? 3.08 : ice ? 1.83 : 1.31) / width))
  const i = verge * (pier ? 1.59 : 1),
    j = 1 - verge
  const reach = Math.min(
    width * 0.046,
    height * 0.124,
    park ? 2.24 : pier ? 0.914 : ice ? 1.147 : dry ? 2.036 : 1.673,
  )
  const back = -reach
  flat(shade, 0, 1, 0, sill)
  flat(frame, 0, 1, head, 1)
  flat(frame, 0, i, sill, head)
  flat(end ? shade : frame, j, 1, sill, head)
  const shelf = (m: Coating, y: number, q: number, r: number, up: V) => {
    t.face([at(i, y, q), at(j, y, q), at(j, y, r), at(i, y, r)], m, up)
  }
  shelf(d.deck, sill, back, 0, Y)
  shelf(p.dark, head, 0, back, down)
  for (const k of [i, j]) {
    t.face(
      [at(k, sill), at(k, head), at(k, head, back), at(k, sill, back)],
      d.rib,
      mul(run, k === i ? 1 : -1),
    )
  }
  const span = j - i
  const glazing = height * (head - sill)
  const bands = Math.max(1, Math.min(fine ? 8 : 4, Math.round(glazing / (fine ? 16.6 : 22.5))))
  const divide = Math.max(1, Math.min(fine ? 7 : 4, Math.round((width * span) / (fine ? 16 : 23))))
  if (d.id === 1 || d.id === 3)
    horizonNorth(d, a, n, use, index, width, i * width, j * width, a[1] + height * sill, glazing, back)
  for (let k = 0; k < bands; k++) {
    const bottom = sill + ((head - sill) * k) / bands,
      top = sill + ((head - sill) * (k + 1)) / bands
    const gallery = (park || homes) && (k + index) % 2 === 0
    for (let h = 0; h < divide; h++) {
      const l = i + (h * span) / divide,
        r = i + ((h + 1) * span) / divide
      const warm = (k * 3 + h + index) % 5 === 1
      if (pier && h !== 0) {
        flat((h + index) % 2 ? d.edge : d.shade, l, r, bottom, top, back)
      } else if ((homes || clear || use === 'vault') && (r - l) * width > 5.16) {
        // Masonry returns share the same floor pitch as the panes. The
        // occupied face is removed under each pier, including far detail.
        const reserve = homes ? (ice ? 0.476 : dry ? 0.431 : 0.361) : clear ? 0.264 : 0.532
        const inset = (r - l) * reserve / 2
        const a = l + inset, b = r - inset
        const proud = back * (ice ? 0.739 : dry ? 0.416 : 0.611)
        const finish = (h + index) % 3 === 1 ? d.edge : homes ? d.shell : d.rib
        flat(finish, l, a, bottom, top, proud)
        flat(finish, b, r, bottom, top, proud)
        for (const q of [a, b]) t.face(
          [at(q, bottom, proud), at(q, top, proud), at(q, top, back), at(q, bottom, back)],
          q === a ? d.shade : p.frame, mul(run, q === a ? 1 : -1),
        )
        g.sheet(type, warm ? 0xffd8a2 : skin, panel(a, b, bottom, top, back), n)
      } else g.sheet(pier ? tile.ribbon : type, warm ? 0xffd8a2 : skin, panel(l, r, bottom, top, back), n)
    }
    if (!k) continue
    const y = bottom,
      thick = Math.min(0.132 / bands, 0.69 / height)
    const edge = back * (gallery ? 0.046 : 0.621)
    flat(gallery ? frame : p.frame, i, j, y - thick, y, edge)
    shelf(d.deck, y, back, edge, Y)
    shelf(seal, y - thick, edge, back, down)
    if (gallery && fine && glazing > 13) {
      const rise = Math.min(1.136 / height, (top - y) * 0.28)
      flat(d.p.glass, i, j, y, y + rise, edge - 0.044)
      flat(d.rib, i, j, y + rise * 0.88, y + rise, edge - 0.027)
      if (!ice)
        flat(d.leaf, i + span * 0.11, j - span * 0.2, y + rise * 0.32, y + rise * 0.58, edge - 0.016)
    }
    if (fine && clear && k % 2 === 1)
      flat(d.signal, i, j, y - 0.55 * thick, y - 0.4 * thick, edge + 0.018)
  }
  const fins = Math.min(13, fine ? Math.floor((width * span) / (dry ? 3.07 : 4.91)) : divide)
  const depth = back * (pier ? 0.33 : dry ? 0.17 : 0.51)
  for (let k = 1; k < fins; k++) {
    const x = i + (span * k) / fins,
      w = Math.min((0.16 * span) / fins, (ice ? 0.277 : dry ? 0.134 : 0.084) / width)
    if (pier && k % 2 === 0) continue
    const l = x - w,
      r = x + w
    flat(k % 3 === 1 ? d.rib : frame, l, r, sill, head, depth)
    for (const m of [l, r])
      t.face(
        [at(m, sill, depth), at(m, sill, back), at(m, head, back), at(m, head, depth)],
        d.shade,
        mul(run, m === l ? -1 : 1),
      )
  }
  // Paired hollow masts carry the atrium rails and snow lintels. These
  // sit clear of the room glass, with nothing crossing the sky openings.
  if (clear && height > 17 && width > 7) {
    const count = Math.min(4, Math.ceil(width / 24))
    for (let k = 0; k < count; k++) {
      const x = i + (span * (k + 0.5)) / count
      const inset = back * 0.173
      const A = at(x, sill, inset)
      const B = at(x, head, inset)
      t.beam(ice ? d.edge : d.rib, A, B, 0.422, ice ? 0.731 : 0.387)
      if (fine)
        t.pipe(
          zinc,
          add(mix(A, B, 0.006), mul(n, 0.247)),
          add(mix(A, B, 0.994), mul(n, 0.247)),
          0.083,
          5,
        )
    }
  }
  if (ice || fine) {
    const inset = Math.min(0.16 * verge, 0.21 / width)
    flat(ice ? p.trim : d.accent, verge * 0.42, verge * 0.42 + inset, 0.011, 0.967, 0.036)
    if ((index % 4 === 0 || spans) && width > 7)
      flat(clear ? light : d.signal, i, j, head + (1 - head) * 0.23, head + (1 - head) * 0.334, 0.031)
  }
  if (!fine || a[1] !== 0 || b[1] !== 0 || width < 6.75 || height < 9) return
  const ta = at(i, sill, back),
    tb = at(j, sill, back)
  const atDoor = (q: number, y: number, r: number): V => {
    const f = mix(ta, tb, q)
    f[1] = y
    return add(f, mul(n, r))
  }
  // Ventilated plinth and a continuous public handrail. Exposed ground
  // returns are finished like the sides looking onto the court.
  const heightA = ta[1],
    heightB = tb[1]
  const base = Math.min(heightA, heightB)
  const h = base + 0.88
  const len = width * span
  const bays = Math.max(2, Math.round(len / 3.7))
  for (let k = 0; k < bays; k++) {
    const l = (k + 0.082) / bays,
      r = (k + 0.918) / bays
    g.sheet(
      pier ? tile.vent : tile.cladding,
      ice ? 0x9dabb1 : 0x999383,
      [
        atDoor(l, 0.83 * base, reach + 0.018),
        atDoor(r, 0.83 * base, reach + 0.018),
        atDoor(r, 0.16, reach + 0.018),
        atDoor(l, 0.16, reach + 0.018),
      ],
      n,
    )
    if (heightA > h || heightB > h) continue
    const q = k / bays
    t.beam(p.frame, atDoor(q, base - 0.017, reach * 0.815), atDoor(q, h, reach * 0.815), 0.066, 0.074)
  }
  if (heightA <= h && heightB <= h) {
    t.beam(p.frame, atDoor(1, base - 0.017, reach * 0.815), atDoor(1, h, reach * 0.815), 0.066, 0.074)
    t.pipe(zinc, atDoor(0, h, reach * 0.815), atDoor(1, h, reach * 0.815), 0.049, 6)
  }
}
