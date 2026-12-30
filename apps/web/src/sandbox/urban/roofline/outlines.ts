import type { PortTheme } from '../../berths/reserve'
import { type Works, tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Y, Z } from '../../vessel/geometry'
import { localRoof } from '../../citykit/fitout/roofHomes'
import { dwelling } from '../../citykit/fitout/homestead'
import { limbs, skin } from '../../headhouses/section'
import stock from '../stock.json' with { type: 'json' }
import { cottage, cottageDeck, atrium, arcadeFloor, pitched } from './patterns'

// Record just the new collector bed and its covers, including the unbroken
// slab beneath. The root and its local stock views share one vertex buffer.
const replacement = new WeakMap<Works['g']['pos'], [number, number]>()

// The existing approach atlas stores the original solar collectors. Retain
// its real weather and shelter, but use the plate's own pigmentation here.
// Tier one occupies the same cell in the same texture and omits that decal.
export function matchCover(g: Works) {
  const range = replacement.get(g.g.pos)
  if (!range || !g.chartStock) return
  replacement.delete(g.g.pos)
  const [first, end] = range, chart = g.chartStock
  g.chartStock = (pos, stock) => {
    chart(pos, stock)
    for (let j = 4 * first; j < 4 * end; j += 4) {
      const height = stock[j + 1]
      if (height < -2 && height > -2.25 && stock[j + 2] >= 64)
        stock[j + 1] = height - 1
    }
  }
}

type Band = [center: number, width: number, rear: number, front: number, solar?: boolean]

// Approach stock uses a 60 by 50 metre sheet which addressModel fits
// back to the lease. Work in metres here and undo that conversion once
// per point. Otherwise the hip lines visibly jump as the LOD changes.
export function outline(g: Works, theme: PortTheme, family: number, k: number, alternate = false) {
  const {
    half: [u, v],
    heights,
  } = stock[family]
  const h = heights[k],
    ice = theme === 'ice',
    dry = theme === 'badlands'
  const home = family < 3 ? dwelling(theme, family, k, alternate) : undefined
  const { dark, white, accent } = home ?? skin[theme]
  const grey = home?.field ?? metal.grit(ice ? 0x627384 : dry ? 0x785c44 : 0x647376)
  const glass = metal.glass(ice ? 0x324d61 : dry ? 0x293e3a : 0x27424f)
  // A recessed day well exposes an open return to skylight. A solar
  // collector has two darker banks with a gasket back to the support.
  const wells = metal.glass(ice ? 0x546b76 : dry ? 0x495b55 : 0x3e5964)
  const collector = metal.glass(ice ? 0x394b57 : dry ? 0x354848 : 0x314756)
  const point = (x: number, y: number, z: number): V => [(30 * x) / u, (32 * y) / h, (25 * z) / v]
  const t = g.g
  // The same balcony volumes read from street height and on approach.
  // Terminate at the load-bearing wall without a hidden back surface.
  function gallery(x: number, w: number, b: number, edge: number, y: number, m: Coating) {
    const l = x - w * .5, r = x + w * .5
    const high = y + (ice ? .958 : dry ? .897 : .752)
    const low = y - (family === 2 ? .041 : .328)
    const l0 = point(l, low, edge), l1 = point(l, high, edge)
    const r0 = point(r, low, edge), r1 = point(r, high, edge)
    // At the stepped apartments the preceding roof already supplies
    // the whole floor and soffit. Keep just the parapet and its cap.
    if (family === 2) {
      t.face([l1, r1, r0, l0], m, Z)
      t.face([point(l, high, edge - .195), l1, r1, point(r, high, edge - .195)], home!.roof, Y)
      return
    }
    const a = point(l, low, b), c = point(r, low, b)
    const d = point(l, high, b), e = point(r, high, b)
    t.face([l1, r1, r0, l0], m, Z)
    t.face([a, l0, r0, c], dark, [0, -1, 0])
    t.face([d, l1, r1, e], home!.roof, Y)
    t.face([a, l0, l1, d], m, [-1, 0, 0])
    t.face([r0, c, e, r1], m, [1, 0, 0])
  }
  // Keep the arcade and reading-room supports on the same axes as
  // their street drawings. The floor and soffit close both ends.
  function pier(x: number, w: number, a: number, b: number, foot: number, head: number, m: Coating) {
    const l = x - w / 2, r = x + w / 2
    const ring = (y: number) => [point(l, y, b), point(r, y, b), point(r, y, a), point(l, y, a)]
    const base = ring(foot), cap = ring(head)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      t.face([cap[i], cap[j], base[j], base[i]], m, [base[i][2] - base[j][2], 0, base[j][0] - base[i][0]])
    }
  }
  // The lightwell partitions the roof. For a rack the same curb stands on
  // the solid roof, with both corners matching the street solar sheets.
  function shed(
    x: number,
    w: number,
    a: number,
    b: number,
    lo: number,
    rear: number,
    front: number,
    wall: Coating,
    cap: Coating,
    id = 0,
    inset?: Band,
    bottom = false,
  ) {
    const l = x - w / 2,
      r = x + w / 2
    const height = (z: number) => rear + ((front - rear) * (z - a)) / (b - a)
    const at = (x: number, z: number) => point(x, height(z), z)
    const roof = (p: number, q: number, e: number, f: number, m: Coating) =>
      t.face([at(p, e), at(q, e), at(q, f), at(p, f)], m, Y)
    if (inset) {
      const [cx, d, first, last, solar] = inset,
        p = cx - d * 0.5,
        q = cx + d * 0.5
      if (home && solar) {
        roof(l, r, a, b, cap)
        const n = Math.max(2, Math.round(d / 2.41))
        const split = p + .131 + (d - .262) * Math.floor(n / 2) / n
        const A = first + .129, B = last - .129
        const rise = family === 2 ? .937 / (last - first) : 0
        const face = (x: number, z: number) => point(x, height(z) + .249 + rise * (z - first), z)
        const bank = (x: number, end: number, coat: Coating) =>
          t.face([face(x, A), face(end, A), face(end, B), face(x, B)], coat, Y)
        bank(p, split - .074, collector)
        bank(split - .074, split + .074, home.zinc)
        bank(split + .074, q, glass)
        for (const s of limbs) {
          const u = s < 0 ? p : q, v = s < 0 ? A : B
          t.face([at(u, A), at(u, B), face(u, B), face(u, A)], home.roof, [s, 0, 0])
          t.face([at(p, v), at(q, v), face(q, v), face(p, v)], s < 0 ? dark : home.zinc, [0, 0, s])
        }
      } else {
        roof(l, r, a, first, cap)
        roof(l, r, last, b, cap)
        roof(l, p, first, last, cap)
        roof(q, r, first, last, cap)
        roof(p, q, first, last, home ? wells : glass)
      }
    } else if (!(home && id === tile.windows)) roof(l, r, a, b, cap)
    for (const s of limbs) {
      const x = s < 0 ? l : r
      t.face([at(x, a), at(x, b), point(x, lo, b), point(x, lo, a)], wall, [s, 0, 0])
    }
    if (home && id === tile.windows) {
      // Preserve rear occupancy on approach with one light return at the
      // stair side. The street drawings break it into separate reveals.
      const left = x > 0 || (family === 2 && k === 1)
      const edge = x + (left ? -1 : 1) * w * (ice ? .117 : dry ? .129 : .074)
      const back = (i: number, j: number) => [at(i, a), at(j, a), point(j, lo, a), point(i, lo, a)]
      t.face(left ? back(r, edge) : back(edge, l), wall, [0, 0, -1])
      g.sheet(tile.windows, 0xffffff, left ? back(edge, l) : back(r, edge), [0, 0, -1])
    } else t.face([at(l, a), at(r, a), point(r, lo, a), point(l, lo, a)], wall, [0, 0, -1])
    const face = [at(l, b), at(r, b), point(r, lo, b), point(l, lo, b)]
    if (id && (family < 3 || family === 7 || family === 8) && front - lo > 6.13 && w > 6.44) {
      const home = family < 3
      const n = Math.max(1, Math.min(3, Math.round(w / (home ? (ice ? 14.8 : dry ? 17.3 : 12.51) : 24.39))))
      const bay = w / n
      const width = bay * (home ? (ice ? 0.514 : dry ? 0.548 : 0.594) : (ice ? 0.684 : dry ? 0.702 : 0.766))
      const span = (a: number, c: number) =>
        [at(a, b), at(c, b), point(c, lo, b), point(a, lo, b)]
      let start = l
      for (let j = 0; j < n; j++) {
        const x = l + bay * (j + 0.5)
        t.face(span(start, x - width / 2), wall, Z)
        g.sheet(home ? tile.windows : id, 0xffffff, span(x - width / 2, x + width / 2), Z)
        start = x + width / 2
      }
      t.face(span(start, r), wall, Z)
    } else if (id) g.sheet(id, 0xffffff, face, Z)
    else t.face(face, wall, Z)
    if (bottom)
      t.face([point(l, lo, a), point(r, lo, a), point(r, lo, b), point(l, lo, b)], dark, [0, -1, 0])
  }
  if (family === 0) {
    shed(0, 6.05, 1.87 - v, v - 3.71, 0, h - 1.26, h - 1.26, dark, grey, tile.glazing)
    shed(0, 3.338, -3.548, -0.511, h - 1.26, h - 0.19, h - 0.19, grey, dark)
    for (const s of limbs) {
      const q = cottage(u, v, h, k, s, ice, dry)
      shed(q.x, q.w, q.a, q.b, 0, q.deck, q.deck, q.high ? white : grey, dark, tile.windows)
      const levels = Math.round((q.deck - 1.336) / 3.94)
      // At long range the highest projecting deck reads in silhouette.
      // Keep the same bracket seats and cutback as the near elevation.
      if (levels > 1) {
        const i = levels - 1
        const seat = cottageDeck(q.x, q.w, q.lip, k, s, i)
        gallery(seat.mid, seat.width, q.b, seat.edge, .9725 + i * (q.deck - 1.336) / levels,
          ice ? grey : dry ? accent : home!.fill)
      }
      const first = t.pos.length / 3
      shed(
        q.x,
        q.w + 1.771,
        q.back,
        q.lip,
        q.deck - 0.116,
        q.tail,
        q.upper,
        dark,
        q.high ? white : accent,
        0,
        alternate && !q.high ? undefined : [q.x, q.strip, q.first, q.last, !q.high],
        true,
      )
      if (alternate && !q.high) {
        const pitch = (q.upper - q.tail) / (q.lip - q.back)
        localRoof(g, 0, k, ice, dry, q.x, q.strip, q.first, q.last,
          q.tail + pitch * (q.first - q.back), q.tail + pitch * (q.last - q.back), 0, point)
        replacement.set(t.pos, [first, t.pos.length / 3])
      }
    }
    return
  }
  if (family === 1) {
    const { rear, face, eave, ridge } = atrium(u, v, h, k, 1, ice, dry)
    shed(0, 10.44, rear, face, 0, ridge, eave, dark, glass, tile.glazing)
    for (const s of limbs) {
      const q = atrium(u, v, h, k, s, ice, dry)
      shed(q.x, q.w, q.a, q.b, 0, q.r, q.r, q.full ? white : dark, grey, tile.windows)
      const levels = Math.round((q.r - 1.492) / 3.94)
      const i = q.full ? 2 : 1
      if (i < levels)
        gallery(q.x - s * 2.761, 5.917, q.b, q.b + (ice ? 1.573 : dry ? 2.146 : 1.826),
          .001 * q.r + .8285 + i * (q.r - 1.492) / levels, ice ? grey : dry ? accent : home!.fill)
      const first = t.pos.length / 3
      shed(
        q.x,
        q.w + 1.979,
        q.a - 0.976,
        q.edge,
        q.r - 0.129,
        q.top,
        q.top - (ice ? 0.454 : 0),
        dark,
        q.full ? accent : white,
        0,
        q.full ? [q.x, dry ? 5.459 : 8.339, 0.433, q.edge - 3.721]
          : alternate ? undefined : [q.x, q.w * 0.639, -7.282, 3.971, true],
        true,
      )
      if (alternate && !q.full) {
        const pitch = ice ? -0.454 / (q.edge - q.a + 0.976) : 0
        localRoof(g, 1, k, ice, dry, q.x, q.w * 0.639, -7.282, 3.971,
          q.top + pitch * (-7.282 - q.a + 0.976), q.top + pitch * (3.971 - q.a + 0.976), 0, point)
        replacement.set(t.pos, [first, t.pos.length / 3])
      }
      if (q.full) shed(q.x, 7.007, -5.71, -2.68, q.top - 0.219, h - 0.036, h - 0.036, grey, dark)
    }
    return
  }
  if (family === 2) {
    shed(0, 2 * u - 5.56, 1.96 - v, v - 6.54, 0, 5.113, 5.113, dark, grey, tile.glazing)
    shed(0, 2 * u - 0.513, 0.257 - v, v - 0.685, 4.958, 5.944, 5.944, dark, white, 0, undefined, true)
    for (const i of [-5, -3, -1, 1, 3, 5])
      pier(i * (u - 3.437) / 5, 1.053, v - 3.004, v - 1.837, 0, 4.958, Math.abs(i) === 1 ? accent : white)
    for (let i = 0; i < k + 2; i++) {
      const q = arcadeFloor(u, v, h, k, i, ice, dry)
      shed(q.x, q.w, q.a, q.b, q.y, q.soffit, q.soffit, grey, dark, tile.windows)
      gallery(q.x, q.w - (i === 0 ? 1.77 : 1.028), q.b, i === 0 ? v - 1.138 : q.lip + 2.236,
        i === 0 ? q.y + .076 : q.y, ice ? grey : dry ? accent : home!.fill)
      const last = i === k + 1
      const first = t.pos.length / 3
      shed(
        q.x,
        q.w + 3.127,
        q.a - 1.319,
        q.lip,
        q.soffit - 0.078,
        q.next,
        q.next,
        last ? accent : dark,
        last ? accent : white,
        0,
        last && !alternate ? [q.x - q.s * q.w * 0.237, q.w * 0.327, q.a + 4.552, q.b - 0.944, true] : undefined,
        true,
      )
      if (last) {
        if (alternate) {
          localRoof(g, 2, k, ice, dry, q.x - q.s * q.w * 0.237, q.w * 0.327, q.a + 4.552,
            q.b - 0.944, q.next, q.next, 0, point)
          replacement.set(t.pos, [first, t.pos.length / 3])
        }
        const z = (q.a + q.b) * 0.5
        shed(
          q.x + q.s * q.w * 0.21,
          8.386,
          z - 1.49,
          z + 1.54,
          q.next,
          h - 0.036,
          h - 0.036,
          grey,
          dark,
        )
      }
    }
    shed((k === 1 ? -1 : 1) * 8.731, 6.116, 1.389 - v, 6.237 - v, 0, h - 0.421, h - 2.477, dark, grey)
    return
  }
  if (family === 3) {
    const s = k === 1 ? -1 : 1,
      x = -s * 1.865,
      w = 2 * u - 7.077
    const back = 1.978 - v,
      front = v - 4.538,
      top = h - 2.618
    const base = top - (ice ? 4.062 : dry ? 2.185 : 3.428)
    shed(x, w, back, front, 0, base, base, dark, grey, tile.shutter)
    const dz = (front - back + 0.84) / (2 + k)
    for (let j = 0; j < 2 + k; j++) {
      const first = back - 0.42 + j * dz
      shed(
        x,
        w + 1.381,
        first,
        first + dz,
        base - 0.029,
        base + 0.052,
        top - ((j + k) % 2) * 0.417,
        grey,
        dry ? white : grey,
        tile.glazing,
      )
    }
    const line = Math.min(9.64, base - 2.112)
    shed(
      x,
      w + 1.253,
      front - 0.157,
      v - 0.551,
      line + 1.944,
      line + 2.914,
      line + 2.291,
      accent,
      white,
      0,
      undefined,
      true,
    )
    // Two level solids share the intake shelf with the street drawing.
    const shaft = s * (u - 3.392),
      slot = back + 6.22
    shed(shaft, 5.198, slot - 4.872, slot + 6.112, 0, 4.34, 4.34, accent, grey)
    shed(shaft, 5.164, slot - 2.253, slot + 2.253, 4.34, h - 2.72, h - 2.72, dark, grey)
    shed(shaft, 4.372, slot - 1.865, slot + 1.865, h - 2.836, h, h, dark, grey, tile.vent)
    return
  }
  if (family === 4) {
    const hand = k === 2 ? 1 : -1,
      y = 6.776 + k * 1.358
    const span = u + 1.142 + k * 2.015,
      x = hand * (u - span * 0.5 - 1.972)
    const start = 1.938 - v,
      b = v - 5.129,
      back = start + 1.614,
      front = b + (dry ? 0.562 : 1.328)
    const brim = v - (dry ? 0.191 : ice ? 1.031 : 0.626)
    shed(0, 2 * u - 3.528, start, b, 0, y, y, dark, grey, tile.shutter)
    shed(
      0,
      2 * u - 0.765,
      b - 0.931,
      brim,
      y - 0.362,
      y + 0.746,
      y + 0.391,
      dark,
      ice ? white : accent,
      0,
      undefined,
      true,
    )
    shed(x, span, back, front, y, h - 1.609, h - 1.609, white, grey, tile.ribbon)
    shed(
      x,
      span + 1.332,
      back - 0.724,
      front + 1.34,
      h - 1.646,
      h - 1.157,
      h - 0.68,
      grey,
      white,
      0,
      [x, span * 0.514, back + 3.378, front - 4.416],
      true,
    )
    shed(x, span * 0.707, back + 0.089, back + 2.87, h - 1.234, h, h, dark, grey)
    shed(-hand * 11.534, 7.4, -5.501, -2.47, y, y + 1.92, y + 1.92, grey, dark)
    return
  }
  // The raised transfer slab continues past the upper galleries. Its
  // splayed corners are part of the outline on both street drawings.
  const line = (y: number) => {
    const x = u - 0.16,
      z = v - 0.19,
      r = 3.27
    return [
      point(r - x, y, z),
      point(x - r, y, z),
      point(x, y, z - r),
      point(x, y, r - z),
      point(x - r, y, -z),
      point(r - x, y, -z),
      point(-x, y, r - z),
      point(-x, y, z - r),
    ]
  }
  const podium = family === 7 ? 5.76 : 4.91
  const top = line(podium),
    base = line(podium - 0.93)
  t.face(top, grey, Y)
  t.face(base, dark, [0, -1, 0])
  for (let j = 0; j < top.length; j++) {
    const k = (j + 1) % top.length
    t.face([top[j], top[k], base[k], base[j]], white, [top[j][2] - top[k][2], 0, top[k][0] - top[j][0]])
  }
  if (family === 7) {
    const s = k === 1 ? -1 : 1,
      roof = h - (ice ? 5.32 : 4.12),
      cant = -s * (u * 0.37),
      bay = u * 0.47
    const shade = dry ? 2.15 : ice ? 0.98 : 1.45
    const rear = -v * (dry ? 0.19 : 0.31) - 0.42,
      end = v * 0.55 + 0.69
    const desk = 5.76 + (roof - 5.76) * (k ? 0.49 : 0.13)
    shed(0, 2 * (u - 3), 2.5 - v, v - 4.12, 0, roof - 1.14, roof - 1.14, dark, grey, tile.windows)
    shed(
      0,
      2 * (u - 3 + shade),
      2.5 - v - shade,
      v - 4.12 + shade,
      roof - 1.16,
      roof,
      roof,
      white,
      grey,
      0,
      undefined,
      true,
    )
    shed(
      cant,
      2 * bay + 1.41,
      v - 7.19,
      v - 0.315,
      desk - 0.38,
      roof - 0.12,
      roof - 0.12,
      dark,
      white,
      tile.ribbon,
      undefined,
      true,
    )
    if (k) for (const side of limbs)
      pier(cant + side * bay, 1.1, v - 3.41, v - 1.43, podium, desk - 0.38, grey)
    shed(s * (u - 3.88), 6.3, 1.22 - v, v - 3.78, 0, roof + 1.27, roof + 1.27, white, accent)
    shed(cant, bay * 1.84, rear, end, roof - 0.12, h, roof + 1.31, dark, white, 0, [
      cant,
      dry ? 7.4 : ice ? 8.86 : 10.317,
      rear + 1.436,
      end - 1.973,
    ])
    shed(-s * 7.49, 9.293, -8.92, -5.89, roof, roof + 1.16, roof + 1.16, grey, dark)
    shed(s * 6.112, 8.276, -10.315, -4.868, roof, roof + 1.71, roof + 1.51, accent, dark)
    return
  }
  // Opposing daylight vaults. The actual sloping sill of each light is
  // part of the same roof surface, clipped out between the end trusses.
  const { depth, eave, valley } = pitched(u, v, h, k, 1, ice, dry)
  const span = v - 2.38,
    shade = dry ? 2.15 : ice ? 0.98 : 1.45
  shed(0, 2 * (u - 3.08), 3.02 - v, v - 3.02, 0, eave - 0.95, eave - 0.95, dark, grey, tile.glazing)
  shed(
    0,
    2 * (u - 3.08 + shade),
    3.02 - v - shade,
    v - 3.02 + shade,
    eave - 1.325,
    eave - 0.515,
    eave - 0.515,
    white,
    grey,
    0,
    undefined,
    true,
  )
  shed(valley, 1.12, -depth * 0.99, depth * 0.99, 4.06, eave - 0.013, eave - 0.013, accent, dark)
  for (const s of limbs) {
    const { left, right, peak, high } = pitched(u, v, h, k, s, ice, dry)
    for (const half of limbs) {
      const start = half < 0 ? left : right,
        outer = half === s
      const at = (t: number, z: number, fall = 0) =>
        point(start + t * (peak - start), eave + t * (high - eave) + fall, z)
      const fill = (l: number, r: number, a: number, b: number, m: Coating) =>
        t.face([at(l, a), at(r, a), at(r, b), at(l, b)], m, Y)
      const a = outer ? 0.107 : 0.153,
        c = outer ? 0.815 : 0.847
      const slit = depth * (outer ? (ice ? 0.592 : 0.799) : 0.668)
      fill(0, a, -depth, depth, white)
      fill(c, 1, -depth, depth, white)
      fill(a, c, -depth, -slit, white)
      fill(a, c, slit, depth, white)
      fill(a, c, -slit, slit, outer ? dark : glass)
      t.face(
        [at(0, -depth, -0.54), at(1, -depth, -0.54), at(1, depth, -0.54), at(0, depth, -0.54)],
        dark,
        [0, -1, 0],
      )
      for (const k of limbs) {
        const z = k * depth
        t.face([at(0, z), at(1, z), at(1, z, -0.54), at(0, z, -0.54)], accent, [0, 0, k])
      }
      if (outer)
        t.face([at(0, -depth), at(0, depth), at(0, depth, -0.54), at(0, -depth, -0.54)], dark, [
          s,
          0,
          0,
        ])
    }
    for (const k of limbs) {
      const z = span * k
      t.face(
        [point(left, eave - 0.792, z), point(peak, high - 0.434, z), point(right, eave - 0.792, z)],
        grey,
        [0, 0, k],
      )
    }
  }
}
