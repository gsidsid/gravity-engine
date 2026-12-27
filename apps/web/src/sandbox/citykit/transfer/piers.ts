import { tile } from '../../port/kit'
import { type Point, plate, rail, rect, skin } from './folds'
import { type Plan, signed, bearing } from './plan'
import { pocket } from './recess'

export function abutment(d: Plan, s: number) {
  const { front: f, back, width, portals, ice, dry, leg, hull, dark, steel, seal, glow, band, mid, fine } = d
  const inner = (s < 0 ? -portals[0].outer[0][0] : portals[portals.length - 1].outer[5][0]) - 1.347
  const rear = ice ? -123 : dry ? -128 : -131
  const nose = ice ? (s < 0 ? 58 : 44) : dry ? (s < 0 ? 55 : 31) : (s < 0 ? 37 : 51)
  const head = ice ? (s < 0 ? 84 : 79) : dry ? (s < 0 ? 72 : 78) : (s < 0 ? 68 : 75)
  const run = width - inner
  const cut = Math.min(16, run * 0.156)
  const l = s < 0 ? -width : inner, r = s < 0 ? -inner : width
  const x = (l + r) / 2
  const section: Point[] = [
    [l, bearing], [r, bearing], [r, head - cut],
    [r - cut, head], [l + cut, head], [l, head - cut],
  ]
  skin(f, section, rear, section, nose, hull, steel)
  f.flat(section, nose, leg)
  back.flat(section.map(([a, b]) => [-a, b]), -rear, dark)
  const edge = d.end(s)
  const top = head - cut
  // A passenger ribbon wraps the two clean concourses. The quarry side
  // of the desert transfer hall is reserved for the extraction machinery.
  const freight = dry && s > 0
  const a = l + 4.651, b = r - 4.651
  pocket(d, f, a, b, 42.312, top - 1.438, nose, freight ? tile.vent : tile.ribbon,
    4.741, Math.round(run / 26))
  const y = top + (cut - 1) * 0.432
  const len = (run - cut * 2) * 0.5
  const cap: Point[] = [[l + 2.36, top - 2], [l + cut + 2.36, head - 2],
    [r - cut - 2.36, head - 2], [r - 2.36, top - 2]]
  rail(f, cap, 2.722, nose - 0.172, nose + 2.767, steel, dark)
  rail(f, [[x - len + 2.37, y], [x + len - 2.37, y]], 1.834, nose - 0.034, nose + 2.079, seal, leg)
  rail(f, [[x - len + 3.23, y], [x + len - 3.23, y]], 0.697, nose + 1.988, nose + 2.28, glow, dark)
  const u = s < 0 ? rear : -nose, v = s < 0 ? nose : -rear
  pocket(d, edge, u + 5.611, v - 5.611, 42.66, top - 1.411, width,
    ice ? tile.ribbon : tile.vent, 3.483, mid ? 7 : 3)
  pocket(d, back, -r + 5.17, -l - 5.17, 42.75, top - 1.277, -rear,
    s < 0 ? tile.vent : tile.offices, 3.487, Math.round(run / (mid ? 16.73 : 36.142)))
  if (mid) {
    for (const k of signed) {
      const u = x + k * len * 0.8
      const y0 = head - 3.356
      plate(f, rect(u - 1.73, u + 1.73, top - 1.08, y0, 1.21), nose + 1.163,
        nose + 3.961, dark, seal, 0.497)
      rail(f, [[u, top + 0.284], [u, y0 - 1.231]], 1.066, nose + 3.631, nose + 4.394, band, steel)
    }
    const n = Math.max(2, Math.floor(run / 22.65))
    for (let i = 0; i < n; i++) {
      const q = a + (b - a) * (i + 0.5) / n
      const w = Math.min((b - a) / n * 0.414, 13.22)
      const t = 44.839
      plate(f, rect(q - w, q + w, t - 1.138, t + 1.069, 0.61), nose + 4.169,
        nose + 6.332, leg, dark, 0.328)
      if (!fine) continue
      for (const k of signed) {
        const X = q + k * (w - 1.799)
        plate(f, rect(X - 0.718, X + 0.718, 39.589, t - 0.77, 0.42),
          nose + 3.237, nose + 5.992, steel, dark, 0.233)
        rail(f, [[X, 40.129], [X, t - 1.442]], 0.574, nose + 5.839, nose + 6.216, glow, seal)
      }
      f.applique(tile.rib, 0x6e716b, q - w + 0.835, q + w - 0.835, t - 0.629, t + 0.791, nose + 6.348)
    }
  }
  return { s, x, l: l + cut, r: r - cut, head, rear, nose }
}
export type Abutment = ReturnType<typeof abutment>

// Outside the two doors the ice locks share one heated structural spine.
// The tower above is narrower than the junction, keeping both roof decks clear.
export function pressureSpine(d: Plan) {
  const { front: f, dark, steel, edge, seal, glow } = d
  const p: Point[] = [
    [-11.65, bearing], [11.65, bearing], [11.65, 96],
    [7.65, 100], [-7.65, 100], [-11.65, 96],
  ]
  plate(f, p, -117, 52, steel, dark, 0.986, edge, dark)
  pocket(d, f, -6.43, 6.43, 47.799, 94.311, 52, tile.offices, 5.871, 2)
  for (const s of signed) {
    const q = s * 8.414
    rail(f, [[q, 45], [q, 87]], 1.876, 51.624, 57.676, seal, dark)
    rail(f, [[q, 67], [q, 86]], 0.571, 57.556, 58.367, glow, steel)
  }
}
