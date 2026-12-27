import { tile } from '../../port/kit'
import { type Point, offset, plate, rail, rect, skin } from './folds'
import { type Plan, type Portal, signed } from './plan'

// The stand is a flush bearing surface, including its painted edges. No
// projecting light bar, aerial or lettering inside the landing outline.
export function standLimits(p: Portal) {
  const w = p.roof - 4.65
  const length = Math.min(w * 1.124, (p.face - p.back) * 0.409)
  const centre = -(p.face + p.back) * 0.5
  const cut = Math.min(15.783, w * 0.302)
  return { x: p.x, centre, w, length, cut, y: p.top + 2 }
}

export function stand(d: Plan, p: Portal) {
  const { top: f, dark, steel, hull, seal, edge, band, mid, fine, glow, ice, dry, g } = d
  const { x, centre, w, length, cut, y } = standLimits(p)
  const a = x - w,
    b = x + w,
    v = centre - length,
    end = centre + length
  const apron = rect(a, b, v, end, cut)
  const skirt = offset(apron, -0.837, true)
  skin(f, skirt, p.top - 0.159, skirt, y - 0.837, dark)
  skin(f, skirt, y - 0.837, apron, y, steel)
  // The two colour bands occupy actual pieces of deck. Avoid parallel
  // paint planes at orbital range, including at the diagonal corners.
  const first = offset(apron, 1.694, true)
  const border = offset(first, 1.118, true)
  const guide = offset(border, 0.557, true)
  const field = offset(guide, 2.872, true)
  if (mid) {
    skin(f, apron, y, first, y, dark, glow)
    skin(f, first, y, border, y, edge, band)
    skin(f, border, y, guide, y, seal)
    skin(f, guide, y, field, y, steel, hull)
  } else {
    skin(f, apron, y, first, y, dark, glow)
    skin(f, first, y, field, y, steel, edge)
  }
  const [l, low] = field[0], [r] = field[1], high = field[5][1]
  f.flat([field[1], field[2], field[3], field[4]], y, hull)
  f.flat([field[5], field[6], field[7], field[0]], y, hull)
  // All sections share one landing height, including the inset centre
  // code, paired blast stripes and row of low-radiance guidance lenses.
  const body = Math.min(29.8, 0.439 * (r - l))
  const q = Math.min(body * 0.806, 0.285 * (high - low))
  const lo = centre - q,
    hi = centre + q
  const L = x - body, R = x + body
  f.sheet(tile.platform, ice ? 0xb4c1c1 : dry ? 0xb5a696 : 0xb0b8af, L, R, lo, hi, y)
  for (const s of signed) {
    const l0 = s < 0 ? l : R, r0 = s < 0 ? L : r
    f.sheet(tile.roof, dry ? 0x766a5b : 0x74818a, l0, r0, lo, hi, y)
    const t = s < 0 ? low : hi, T = s < 0 ? lo : high
    if (!mid) {
      f.sheet(tile.deck, 0x8a8981, l, x - body * 0.71, t, T, y)
      f.flat(rect(x - body * 0.71, x - 0.791, t, T), y, dark)
      f.flat(rect(x - 0.791, x + 0.791, t, T), y, edge)
      f.flat(rect(x + 0.791, x + body * 0.71, t, T), y, dark)
      f.sheet(tile.deck, 0x8a8981, x + body * 0.71, r, t, T, y)
      continue
    }
    const mark = Math.min(8.817, (T - t) * 0.634)
    const h = (t + T) * 0.5
    const v0 = x - body * 0.652, v1 = x + body * 0.652
    f.flat(rect(v0, v1, t, h - mark * 0.5), y, dark)
    f.flat(rect(v0, v1, h + mark * 0.5, T), y, dark)
    const k = [v0, v0 + 0.98, v0 + 1.62, x - 0.56, x + 0.56, v1 - 1.62, v1 - 0.98, v1]
    for (let i = 1; i < k.length; i++)
      f.flat(rect(k[i - 1], k[i], h - mark * 0.5, h + mark * 0.5), y,
        i === 4 ? edge : i === 2 || i === 6 ? band : dark)
    for (const [left, right] of [[l, v0], [v1, r]]) {
      const span = right - left
      const l = left + span * 0.337,
        r = left + span * 0.663
      f.flat(rect(left, l, t, T), y, dark)
      f.sheet(tile.deck, 0x8a8981, l, r, t, T, y)
      f.flat(rect(r, right, t, T), y, dark)
    }
  }
  // Directional lamps occupy the wide margins beyond the clipped field.
  // Their actual geometry is the same height in all three profiles.
  for (const s of signed) {
    const u = x + s * (w + 2.43)
    for (const k of signed) {
      const z = centre + k * (length - cut - 0.441)
      if (mid) {
        plate(f, rect(u - 1.257, u + 1.257, z - 2.314, z + 2.314, 0.631),
          p.top - 0.124, y - 0.248, dark, steel, 0.327)
        plate(f, rect(u - 0.434, u + 0.434, z - 1.683, z + 1.683, 0.201),
          y - 0.312, y - 0.025, glow, seal)
      } else {
        plate(f, rect(u - 0.912, u + 0.912, z - 2.161, z + 2.161),
          p.top - 0.111, y - 0.025, glow, dark)
      }
      g.lamp([u, y, -z], glow[0], 3.461, -1)
    }
    if (!mid) continue
    const t = v + cut + 3.09, T = end - cut - 3.09
    rail(f, [[u, t], [u, T]], 1.61, p.top - 0.12, p.top + 0.89, seal, steel)
    const n = Math.max(2, Math.round((T - t) / 8.789))
    for (let i = 0; i < n; i++) {
      const start = t + i * (T - t) / n, stop = t + (i + 1) * (T - t) / n
      f.applique(tile.grating, 0x858888, u - 0.707, u + 0.707, start + 0.092, stop - 0.092, p.top + 0.916)
      if (!fine) continue
      for (const q of signed) {
        const U = u + q * 0.786
        rail(f, [[U, start + 0.038], [U, stop - 0.038]], 0.149, p.top + 0.84, p.top + 1.154, steel, dark)
      }
      if (i % 3 !== 2)
        rail(f, [[u - 0.481, start + 0.414], [u + 0.481, start + 0.414]], 0.221,
          p.top + 0.856, p.top + 1.024, i % 3 === 1 ? band : edge, seal)
    }
  }
  for (const [low, high] of [[-p.face + 0.33, v - 1.243], [end + 1.271, -p.back - 0.36]]) {
    const start = x - p.roof + 0.333, stop = x + p.roof - 0.333
    if (!mid) {
      f.applique(tile.roof, dry ? 0x71685e : 0x697980, start, stop, low, high, p.top + 0.513, 0.61)
      continue
    }
    const path: Point[] = rect(start, stop, low, high, 1.594)
    plate(f, path, p.top - 0.112, p.top + 0.535, steel, dark, 0.256)
    const n = Math.max(2, Math.ceil((stop - start) / 8.39))
    for (let i = 0; i < n; i++) {
      const x0 = start + (stop - start) * (i + 0.195) / n
      const x1 = start + (stop - start) * (i + 0.805) / n
      const z = (low + high) * 0.5
      rail(f, [[x0, z], [x1, z]], Math.min(1.111, 0.32 * (high - low)),
        p.top + 0.478, p.top + 0.739, i % 5 === 1 ? band : dark, seal)
    }
  }
}
