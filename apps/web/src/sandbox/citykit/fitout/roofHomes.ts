import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { dwelling } from './homestead'

// Plumb curb in plan fractions of the former collector bed, then heights
// above the underlying roof deck in metres. An extra station on a long run
// forms a proper folded ridge with a shorter lee pitch.
type Span = [left: number, right: number, rear: number, front: number,
  heel: number, toe: number, fold?: number, peak?: number]
const roofSets: [Span, Span][] = [
  // Shallow twin heat exchangers, a clerestory and return, or a drying room.
  [[0, .597, 0, .939, .148, .205], [.651, 1, .283, 1, .194, .137]],
  [[.048, .953, .113, .544, .491, 1.389], [.059, .487, .587, .991, .838, .371]],
  [[.015, .624, .049, .968, 2.108, 1.931, .378, 2.617], [.686, 1, .035, .574, 1.208, .986]],

  // Shared laundry heat recovery beside the atrium. Return air passes
  // between the high bank and the low one, clear of the winter garden.
  [[.012, .428, 0, .921, 1.057, 1.291, .694, 1.761], [.485, .982, .635, 1, .407, .924]],
  [[.127, .936, .479, .953, 1.844, .729], [0, .412, .051, .426, .636, 1.311]],
  [[.457, .994, .087, .997, 2.449, 2.238, .415, 3.486], [.021, .397, .049, .361, 1.241, 1.677]],

  // Top floor of the stepped flats. Shorter roof runs leave the walk to
  // the existing stair landing free and keep the highest point at the plant.
  [[.081, .987, .035, .278, .413, 1.39], [.573, .943, .314, .898, .911, .403]],
  [[.243, .696, .032, .734, .484, .709, .371, 1.316], [.014, .903, .778, .994, .473, .389]],
  [[.014, .302, .15, .972, 1.411, .762], [.359, .922, 0, .427, .291, .896]],
]

const drain = metal.carbon(0x292e2c)
const glazing = metal.glass(0x435556)
const inMetres = (x: number, y: number, z: number): V => [x, y, z]

// One set of load lines for all three distances. The aerial drawing supplies
// its drafting conversion. Level 2 draws only fittings over the level 1 curb.
export function localRoof(
  g: Works, family: number, variant: number, ice: boolean, dry: boolean,
  x: number, w: number, a: number, b: number, low: number, high: number,
  level: number, point: (x: number, y: number, z: number) => V = inMetres,
) {
  const t = g.g, index = family * 3 + variant
  const m = dwelling(ice ? 'ice' : dry ? 'badlands' : 'alpine', family, variant, true)
  const caps: Coating[] = dry ? [m.white, m.roof] : ice ? [m.roof, m.zinc] : [m.roof, m.accent]
  const base = (z: number) => low + (high - low) * (z - a) / (b - a)
  for (const [i, span] of roofSets[index].entries()) {
    const [l, r, f, e, heel, toe, fold, peak] = span
    const left = x + w * (l - .5), right = x + w * (r - .5)
    const rear = a + f * (b - a), front = a + e * (b - a)
    const mid = (left + right) / 2, width = right - left
    const wall = i ? m.return : dry ? m.accent : m.field
    const tall = toe > heel ? 1 : -1
    const z = tall === 1 ? front : rear
    const rise = Math.max(heel, toe)
    const seat = base(z)
    const glazed = !i && (index === 1 || index === 2 || index === 5)
    const ridge = fold === undefined ? undefined : rear + (front - rear) * fold
    const sheets: [number, number][] = [[rear, base(rear) + heel], [front, base(front) + toe]]
    if (ridge !== undefined && peak !== undefined)
      sheets.splice(1, 0, [ridge, base(ridge) + peak])
    if (level !== 2) {
      // The base disappears 32 mm into the supporting slab. Keep the four
      // sides continuous across both pitches to avoid a gap at the ridge.
      for (const s of [-1, 1]) {
        const u = s < 0 ? left : right
        t.face([point(u, base(rear) - .032, rear),
          ...sheets.map(([v, y]) => point(u, y, v)),
          point(u, base(front) - .032, front)], wall, [s, 0, 0])
        const v = s < 0 ? rear : front
        const h = base(v), top = h + (s < 0 ? heel : toe)
        const strip = (lo: number, hi: number, coat: Coating) =>
          t.face([point(left, lo, v), point(left, hi, v), point(right, hi, v), point(right, lo, v)],
            coat, [0, 0, s])
        if (s === tall && glazed && level) {
          strip(h - .032, top - .773, wall)
          strip(top - .773, top - .119, glazing)
          strip(top - .119, top, m.roof)
        } else strip(h - .032, top, s === tall && !glazed ? m.dark : wall)
      }
      for (let j = 1; j < sheets.length; j++) {
        const [r, h] = sheets[j - 1], [s, y] = sheets[j]
        t.face([point(left, h, r), point(right, h, r), point(right, y, s), point(left, y, s)],
          j === 2 && !dry ? m.zinc : caps[i], Y)
      }
    }
    if (level === 0) continue
    if (level === 1) {
      // Rolled barge, with a separate weather cap on a folded profile.
      t.box(m.zinc, [mid, seat + rise - .031, z + tall * .029], [width + .052, .092, .123])
      if (ridge !== undefined && peak !== undefined)
        t.box(m.zinc, [mid, base(ridge) + peak - .019, ridge], [width + .082, .139, .199])
      continue
    }
    // Longitudinal standing seams bed in both halves of the cover. The
    // raised centre fold covers the ends of the returned sheets.
    const n = Math.max(2, Math.round(width / (ice ? 1.117 : dry ? 1.948 : 1.371)))
    for (let j = 1; j < sheets.length; j++) {
      const [r, h] = sheets[j - 1], [s, y] = sheets[j]
      // Stop both folded legs beneath the 199 mm ridge cap. Carry the
      // sheet pitch to the cut rather than crossing the opposing upstand.
      const start = j > 1 ? .058 : 0, stop = j < sheets.length - 1 ? .058 : 0
      const pitch = (y - h) / (s - r)
      for (let p = 0; p <= n; p++) {
        const u = left + .063 + (width - .126) * p / n
        t.beam(p && p < n ? caps[i] : m.zinc, [u, h + .008 + start * pitch, r + start],
          [u, y + .008 - stop * pitch, s - stop], .059, .056)
      }
    }
    if (glazed) {
      t.box(m.zinc, [mid, seat + rise - .787, z + tall * .031], [width + .01, .089, .162])
      const bays = Math.ceil(width / 1.29)
      for (let j = 0; j <= bays; j++) {
        const u = left + .053 + (width - .106) * j / bays
        t.box(m.return, [u, seat + rise - .414, z + tall * .042], [.087, .719, .115])
      }
    } else if (rise > .36) {
      const intake = mid + (i ? -.164 : .129) * width, mouth = width * (i ? .492 : .597)
      const size = Math.min(.547, rise * .529)
      const y = seat + rise * .507
      t.box(drain, [intake, y, z + tall * .014], [mouth, size, .071])
      const blades = Math.max(2, Math.round(size / .129))
      for (let j = 0; j < blades; j++)
        t.box(i ? m.roof : m.zinc, [intake, y + ((j + .5) / blades - .5) * size, z + tall * .059],
          [mouth - .035, .037, .091])
    }
  }
}
