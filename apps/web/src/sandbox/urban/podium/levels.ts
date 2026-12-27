import { facade } from '../../port/fabrication'
import { tile } from '../../port/kit'
import { type V, add, sub, mul, unit, cross, Y } from '../../vessel/geometry'
import { type Ward, type Quarter, lining, weather, stack, sides, quarter } from './profile'

// Cross streets pass through open slots between the four vaults. All deck
// edges are recessed behind the upper streets. No fourth wall closes the
// lower city, even where the founding plane is a hundred metres below it.
const belts = [-33, -68]
const upper = [tile.windows, tile.glazing, tile.offices, tile.shutter]
const lower = [tile.vent, tile.workshop, tile.glazing, tile.equipment]

function buttress(w: Ward, q: Quarter, detail: boolean) {
  const { g, theme, use, frame, trim, shell, rib, dark, glass, light, polar, dry } = w
  const { x, z, u, d, cut, s, t } = q
  const foot = u - (dry ? 4 : polar ? 9 : 12)
  const waist = u - w.gap,
    thin = d - (dry ? 12 : polar ? 5 : 9)
  const lean = s * w.rake
  const front = z + t * thin
  const center = x + lean
  const notch = polar ? 4 : dry ? 7 : 9
  const rise = use === 3 ? 9 : use === 2 ? 6.4 : 5.7
  const run = 2 * (waist - notch)
  const count = Math.ceil(run / (use === 3 ? 13 : 10))
  const bay = run / count
  const a = center - run * 0.5,
    b = center + run * 0.5
  const y0 = belts[0],
    y1 = belts[1]
  if (!detail) {
    // Flared toes, a live middle zone and a multi-sided transfer cap. The
    // two projecting floor plates double as load-spreading ring beams.
    stack(
      g,
      x,
      z,
      [
        [-100, foot, d - 5, cut, lining],
        [-91, foot, d - 5, cut, rib],
        [y1 - 4, waist + 4, thin + 1, notch, frame, lean],
        [y1 - 2, waist + 9, thin + 5, notch, shell, lean],
        [y1, waist + 9, thin + 5, notch, trim, lean],
        [y1 + 0.7, waist, thin, notch, dark, lean],
        [y0 - 5, waist, thin, notch, glass, lean],
        [y0 - 3, waist + 9, thin + 6, notch, dark, lean],
        [y0, waist + 9, thin + 6, notch, shell, lean],
        [y0 + 0.87, waist, thin, notch, frame, lean],
        [-18, waist, thin, notch, glass, lean],
        [-13, waist + 7, thin + 5, notch, trim, lean * 0.75],
        [-3, u, d, cut, frame],
        [0, u, d, cut, rib],
      ],
      false,
    )
    for (let i = 0; i < count; i++) {
      const x1 = a + (i + 0.5) * bay
      facade(g, upper[use], [x1, y0 + 2 + rise * 0.5, front + t * 0.092], bay - 0.35, rise, 'z', t)
      facade(g, lower[use], [x1, y1 + 2 + rise * 0.5, front + t * 0.092], bay - 0.35, rise, 'z', t)
      if (i % 3 === 0) g.lamp([x1, y0 + 2.84, front + 2 * t], light[0], 2.92, -1)
    }
    for (const k of sides) {
      const px = center + (waist + 0.086) * k
      g.face(tile.glazing, px, y0 + 2 + rise * 0.5, z, (thin - notch) * 2 - 0.36, rise, k)
      g.face(lower[use], px, y1 + 2 + rise * 0.5, z, (thin - notch) * 2 - 0.36, rise, k)
    }
    // A dry ward has angled blade shades, cold stacks have enclosed
    // vertical circulation, alpine quarters have diverging compression ribs.
    for (const k of sides) {
      const heel: V = [x + k * (foot - cut - 2), -92, z + t * (d - 7)]
      const knee: V = [center + k * (waist - notch), y1 - 1, front + t * 4]
      const top: V = [x + k * (u - cut - 3), -5.25, z + t * (d - 4)]
      const shoulder: V = [center + k * (waist - notch), y0 - 1, front + t * 4]
      g.g.beam(frame, heel, knee, dry ? 6 : 4, polar ? 8 : 5)
      g.g.beam(polar ? trim : frame, knee, shoulder, polar ? 6.8 : 3.65, polar ? 7.4 : 4.6)
      g.g.beam(polar ? shell : trim, shoulder, top, dry ? 8 : 5, 6.6)
    }
    return
  }

  // An inhabited mezzanine runs around each service shaft. At street
  // range the floor has a real reveal, glazed back, mullions and balcony.
  for (const y of belts) {
    const wide = y === y0 ? 6 : 5
    const face = front + t * (wide - 0.54)
    const lintel = y + rise + 2.23
    g.g.box(rib, [center, y + 0.27, front + 2 * t], [run + 1.2, 0.41, 4.4])
    g.g.box(frame, [center, lintel, front + t * 0.61], [run + 0.87, 0.74, 1.86], 0.1)
    g.g.box(light, [center, lintel - 0.39, front + 1.25 * t], [run - 0.6, 0.13, 0.36])
    if (dry)
      for (let k = 0; k < 2; k++) {
        const h = y + rise + 1.32 + k * 0.57
        g.g.beam(shell, [a, h, front + t * 0.21], [b, h, front + t * 0.21], 0.27, 2.46)
      }
    for (let i = 0; i <= count; i++) {
      const px = a + i * bay
      g.g.beam(
        weather,
        [px, y + 0.39, front + t * 0.19],
        [px, lintel + 0.18, front + t * 0.19],
        0.58,
        0.79,
      )
      if (i === count) continue
      if (i === 1 || i === count - 2) {
        const pos = px + bay * 0.5
        const at: V = [pos, y + rise + 3, front + t * 0.53]
        const half = bay * 0.5 - 0.38
        g.g.loft(
          trim,
          [
            [-half, 0.63, 0.555, 0.14],
            [half, 0.63, 0.555, 0.14],
          ],
          at,
        )
        facade(g, tile.service, add(at, [0, 0, t * 0.61]), bay - 1.11, 0.92, 'z', t)
      }
    }
    for (const h of [0.24, 0.68, 1.21])
      g.g.beam(
        h === 1.21 ? shell : frame,
        [a, y + h, face],
        [b, y + h, face],
        h === 0.24 ? 0.51 : 0.1,
        0.18,
      )
    const posts = Math.ceil(run / 3)
    for (let i = 0; i <= posts; i++) {
      const px = a + (i * run) / posts
      g.g.beam(frame, [px, y - 0.12, face], [px, y + 1.21, face], 0.12, 0.13)
    }
  }
  // Each special floor grows from the same weather frame but has a
  // different structural reason for its deeper section.
  if (theme === 'ice') {
    const px = center + s * (waist - notch)
    g.g.box(lining, [px, -50, front + t * 6.25], [6, 34, 3.6], 0.46)
    for (let i = 0; i < 5; i++)
      facade(g, tile.glazing, [px, -63.5 + 6.3 * i, front + t * 8.1], 4.28, 5.71, 'z', t)
  } else if (dry) {
    for (const k of sides) {
      const px = center + k * (waist - notch)
      for (let i = 0; i < 2; i++) {
        const r = front + t * (7 + i * 2.13)
        g.g.pipe(i ? weather : trim, [px, y1 - 1, r], [px, y0 + 1, r], 0.77, 10)
        if (i === 1)
          for (const y of [y1 + 1, y0 - 1, -51]) g.g.beam(frame, [px, y, front], [px, y, r], 1.27, 1.52)
      }
    }
  } else {
    for (const k of sides) {
      const low: V = [center + k * run * 0.24, y1 - 0.39, front + 3.86 * t]
      const high: V = [center + k * run * 0.45, y0 - 1.29, front + 4.85 * t]
      g.g.beam(shell, low, high, 2.4, 2.54, 0.41)
      g.g.beam(frame, add(low, [0, 0, 0.88 * t]), add(high, [0, 0, 0.88 * t]), 1.35, 1.5, 0.19)
    }
  }
}

// The inner streets are carried on the two floor plates of each tower.
// Bridge edges meet a pier, a through street or an enclosed landing.
function crossing(w: Ward, i: number, detail: boolean) {
  const { g, polar, dry, use, frame, trim, shell, light, dark } = w
  const y = belts[i]
  const depth = i === 0 ? 7.5 : 5.5
  for (const s of sides) {
    // An east-west passenger link upstairs, cross-cut service links below.
    const trans = i === 1
    const end = (k: number): V => {
      const q = trans ? quarter(w, s, k) : quarter(w, k, s)
      return [q.x, y, q.z]
    }
    const a = end(-1),
      b = end(1)
    const u = unit(sub(b, a)),
      v = cross(u, Y)
    const length = Math.hypot(...sub(b, a))
    const at = (x: number, h: number, z: number) => add(a, add(mul(u, x), add([0, h, 0], mul(v, z))))
    if (!detail) {
      // The walking plane is set below the adjoining rim so it can't fight
      // the lip when the grade changes under anisotropic terrain scale.
      g.g.box(frame, at(length * 0.5, -1.78, 0), [length, 3.38, depth * 2], 0, [u, Y, v])
      for (const k of sides) {
        const z = k * (depth - 0.68)
        g.g.beam(i === 1 ? trim : dark, at(0, 0.42, z), at(length, 0.42, z), 1.13, 0.84)
        if (polar && i === 0) {
          g.g.beam(shell, at(0, 6.21, z), at(length, 6.21, z), 1.14, 1.56)
          g.g.face(
            [at(0, 0.77, z), at(length, 0.77, z), at(length, 6, z), at(0, 6, z)],
            w.glass,
            mul(v, k),
          )
        }
      }
      if (polar && i === 0) g.g.beam(shell, at(0, 6.71, 0), at(length, 6.71, 0), 0.74, depth * 2)
      g.lamp(at(length * 0.5, 1.35, depth - 0.68), light[0], 2.84, -1)
      continue
    }
    const span = length - 2 * (trans ? 11 : 24)
    const count = Math.max(3, Math.round(span / 7.3))
    const left = (length - span) / 2
    for (const k of sides) {
      const z = k * (depth - 0.68)
      g.g.beam(light, at(left, 0.83, z + k * 0.44), at(length - left, 0.83, z + k * 0.44), 0.126, 0.11)
      g.g.beam(weather, at(left, 1.22, z), at(length - left, 1.22, z), 0.13, 0.12)
      for (let j = 0; j <= count; j++) {
        const x = left + (j * span) / count
        g.g.beam(frame, at(x, 0.65, z), at(x, polar && i === 0 ? 6.25 : 1.26, z), 0.39, 0.34)
      }
      if (dry || use === 3) {
        g.g.pipe(weather, at(left, -3.86, z - k * 0.97), at(length - left, -3.86, z - k * 0.97), 0.46, 9)
        for (let j = 0; j <= count; j++) {
          const x = left + (j * span) / count
          g.g.beam(trim, at(x, -2.65, z - k * 0.97), at(x, -4.21, z - k * 0.97), 0.49, 1.34)
        }
      }
    }
  }
}

export function below(w: Ward, detail: boolean) {
  for (const s of sides) for (const t of sides) buttress(w, quarter(w, s, t), detail)
  for (let i = 0; i < 2; i++) crossing(w, i, detail)
}

// At city scale the open cuts between supports matter more than their
// individual chamfers. Keep both transfers visible at the silhouette.
export function distantBelow(w: Ward) {
  const { g, frame, rib, dark, rake, gap } = w
  for (const s of sides)
    for (const t of sides) {
      const { x, z, u, d } = quarter(w, s, t)
      const ring = (y: number, a: number, b: number, k: number): V[] => [
        [x - a + k, y, z + b],
        [x + a + k, y, z + b],
        [x + a + k, y, z - b],
        [x - a + k, y, z - b],
      ]
      const base = ring(-100, u - 6, d - 6, 0),
        mid = ring(-44, u - gap + 5, d - 6, s * rake),
        top = ring(0, u, d, 0)
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4
        const n = sub(add(top[j], top[k]), [2 * x, 0, 2 * z])
        g.g.face([base[j], base[k], mid[k], mid[j]], dark, n)
        g.g.face([mid[j], mid[k], top[k], top[j]], frame, n)
      }
    }
  for (const s of sides) {
    const z = s * (54 + 6)
    g.g.face(
      [
        [-86, -32, z],
        [86, -32, z],
        [86, -37, z],
        [-86, -37, z],
      ],
      rib,
      [0, 0, s],
    )
    g.g.face(
      [
        [s * 86, -68, -58],
        [s * 86, -68, 58],
        [s * 86, -72, 58],
        [s * 86, -72, -58],
      ],
      rib,
      [s, 0, 0],
    )
  }
}
