import { Y, Z, type V } from '../../vessel/geometry'
import { bead, bone, bronze, chalk, coal, deck, hazard, iron, prism, rail, rope, sides, zinc, type Yard } from './yard'
import type { Contract } from './survey'

// Coordinates are surveyed, not scaled crane meshes. Hinge, flight of the
// lower chord, trolley and hook all resolve in the same vertical plane.
// One level-jib hammerhead, one luffing fly jib and one core climber.
export const cranes = {
  110: { x: -58, z: 2, base: deck, bearing: 124, tail: 19.5, reach: 126, loadX: 36, loadY: 59 },
  103: { x: -62, z: 18.6, base: deck, bearing: 108, tail: 20, reach: 68, loadX: 12, loadY: 123 },
  105: { x: -42, z: -6, base: 163.8, bearing: 203.8, tail: 23, reach: 126, loadX: 40, loadY: 88 },
} as const satisfies Record<Contract, object>

/** Four continuous corner chords. The lattice works on both pairs of
 * faces. Joint frames and offset work platforms follow splice planes. */
function tower(q: Yard) {
  const { t, fleet, box, rod, slab, lod, fine, post, mix, ice } = q
  const { x, z, base, bearing } = cranes[q.f]
  const half = q.f === 105 ? 2.95 : 3.28
  slab(mix, x, z, base + 1.48, 15.6, 15.6, 1.48, 2.14)
  const a = base + 1.48, b = bearing - 2.5
  const count = Math.round((b - a) / (lod ? 6.7 : 9.4))
  for (const i of sides) for (const j of sides) {
    const u = x + i * half, v = z + j * half
    box(fleet, u, (a + b) / 2, v, .653, b - a, .649)
    if (lod) {
      box(iron, u, a + .45, v, 1.47, .959, 1.49, fine ? .13 : 0)
      rod(post, [u + 2.3 * i, a, v + 2.3 * j], [u, a + 5.25, v], .59)
      if (fine) box(zinc, u, a + .896, v, 1.56, .188, 1.566)
    }
  }
  for (let j = 0; j < count; ++j) {
    const y = a + (b - a) * j / count, end = a + (b - a) * (j + 1) / count
    const side = j % 2 ? -half : half
    const coat = (j + 3) % 6 === 0 ? bone : fleet
    for (const s of sides) {
      rod(coat, [x - side, y, z + half * s], [x + side, end, z + half * s], .344, j % 2 ? .292 : .268)
      rod(coat, [x + half * s, y, z + side], [x + half * s, end, z - side], .349, j % 2 ? .298 : .277)
      if (j && (lod || j % 3 === 0)) {
        box(coat, x, y, z + half * s, 2 * half, .338, .314)
        box(coat, x + half * s, y, z, .32, .324, 2 * half)
      }
    }
    if (j && j % 4 === 0) {
      slab(iron, x, z, y + .22, 8.65, 8.64, .44, .54)
      if (lod) rail(q, x, y + .22, z + 4.06, 7.04, false, bone)
    }
  }
  if (lod) {
    // The ice version encloses its ladder, with break landings for thaw.
    box(ice ? q.coat : post, x - 1.12, (a + b) / 2, z, ice ? 2.3 : .46, b - a, ice ? 1.86 : .37)
    if (fine) {
      box(zinc, x - .32, (a + b) / 2, z + 1.01, .16, b - a - (ice ? .26 : 0), .17)
      for (let y = a + 2; y < b - .8; y += 3.33)
        box(iron, x - .71, y, z + .568, 1.33, .113, 1.241)
    }
  }
  // A Y-shaped tie to the nearest completed transfer floor shortens
  // the free tower. The roof climber carries four lower knee braces.
  if (q.f === 105) {
    for (const i of sides) for (const j of sides)
      rod(post, [x + 6.782 * i, a, z + 6.31 * j], [x + i * half, a + 10.72, z + j * half], .78, .643)
  } else {
    const y = q.f === 103 ? 28.16 : 32.26
    const edge = q.f === 103 ? -49 : -48
    slab(post, x, z, y + .483, 8.67, 8.81, .966, .669)
    for (const s of sides) {
      const v = z + (q.f === 103 ? -4.78 : 0) + s * 7.84
      box(fleet, edge - .492, y, v, 1.144, 1.41, 2.13)
      rod(post, [x + 3.61, y, z + s * 2.748], [edge - .417, y, v], .533, .545)
    }
  }
  slab(fleet, x, z, b + .84, 9.26, 9.14, .84, 1.3)
  t.pipe(iron, [x, b + .84, z], [x, bearing - .63, z], 3.91, fine ? 28 : 12)
  if (lod) t.pipe(zinc, [x, b + 1.06, z], [x, b + 1.43, z], 4.06, fine ? 28 : 12)
  slab(post, x, z, bearing + .62, 12.2, 11.3, 1.25, 1.56)
}

/** Suspended operator cab with folded sun hood, heat jackets or side
 * screens. Counterweight slabs are tied off at the back of the winch. */
function counter(q: Yard) {
  const { t, box, rod, lod, fine, coat, fleet, joint, ice, dust } = q
  const { x, z, bearing: y, tail } = cranes[q.f]
  const rear = x - tail
  const luff = q.f === 103, flat = q.f === 105
  box(fleet, x - tail * .5, y + 1.05, z, tail + .4, 1.32, 6.49)
  const n = flat ? 5 : 4
  for (let i = 0; i < n; ++i)
    box(i === 0 ? fleet : joint, rear + .39 + i * .85, y + .19, z, .807, 5.78, 7.68, fine ? .14 : 0)
  for (const s of sides) {
    const a = z + 2.57 * s
    box(iron, rear + 2.15, y - 2.98, a, n * .85 + 2.7, .61, .7)
    rod(iron, [rear - .72, y - 2.92, a], [rear - .72, y + 3.7, a], .421)
    box(fleet, x - tail / 2 - .41, y + 3.48, a, tail + 1.46, .56, .53)
    for (let j = 0; j < 3; j++) {
      const step = (tail - 4.68) / 3, i = rear + 4.58 + j * step
      rod(fleet, [i, y + (j % 2 ? 1.45 : 3.43), a], [i + step, y + (j % 2 ? 3.43 : 1.45), a], .39, j % 2 ? .375 : .338)
    }
  }
  const hx = x - 9.34, hz = z + 4.209
  box(iron, hx, y + 3.32, z, 7.38, 3.29, 5.39, lod ? .56 : 0)
  if (lod) {
    q.kern(hx, y + 3.25, z + 2.86, 6.82, 2.37)
    box(q.post, hx, y + 5.04, z, 7.07, .32, 4.7)
    for (let j = 0; j < (fine ? 9 : 4); ++j)
      box(zinc, hx + 2.33 - j * (fine ? .576 : 1.32), y + 5.3, z, .235, .22, 3.7)
    // Service side exposes the brake hub. The drive enclosure and
    // sign stay on opposite sides, with separate clear lines of sight.
    t.pipe(q.post, [hx, y + 3.32, z - 2.45], [hx, y + 3.32, z - 3.373], 1.218, fine ? 16 : 8)
    t.pipe(fleet, [hx, y + 3.32, z - 3.33], [hx, y + 3.32, z - 3.723], .942, fine ? 16 : 8)
    t.pipe(iron, [hx, y + 3.32, z - 3.694], [hx, y + 3.32, z - 3.969], .437, fine ? 12 : 8)
    bead(q, rear + .39, y + 3.08, z)
    rail(q, hx, y + 1.71, z - 3.09, 7.04)
  }
  const px = x + 2.25, py = y + (luff ? .36 : .22)
  box(fleet, px, py - .41, hz, 6.61, .99, 3.745, lod ? .21 : 0)
  t.loft(prism, [[-1.49, 2.39, 2.78, .79], [1.49, 2.39, 2.78, .79]], [px, py + 2.28, hz], [Z, Y, [-1, 0, 0]])
  box(ice ? coat : bone, px + .19, py + 4.93, hz, dust ? 7.9 : 6.46, .78, dust ? 4.39 : 3.79, lod ? .265 : 0)
  box(coat, px - 2.73, py + 2.29, hz, 1.56, 4.62, 3.37, lod ? .22 : 0)
  if (!lod) return
  box(fleet, px - .15, py + .557, hz, 5.48, .78, 3.3, fine ? .13 : 0)
  box(zinc, px + .332, py + 2.6, hz + 1.49, .165, 4.085, .16)
  box(chalk, px + 3.081, py - .698, hz, .2, .51, 1.735)
  if (fine) {
    for (const s of sides)
      box(iron, px + 2.736, py + 2.6, hz + s * 1.418, .15, 3.474, .229)
    box(zinc, px - 2.7, py + 2.28, hz + 1.708, 1.078, 3.798, .16)
    if (ice) {
      for (let j = 0; j < 4; j++) box(zinc, px - 1.36 + j * .96, py + 5.44, hz, .247, .32, 2.89)
    } else {
      box(iron, px - .35, py + 5.47, hz, 1.91, .397, .79)
    }
  }
}
/** All three jibs carry the trolley on two lower rails. The mobile
 * counter-derrick has a twin peak and fixed hook at the fly sheave,
 * the core climber a deep tapered truss free of forestays. */
function jib(q: Yard) {
  const { t, lod, fine, box, rod, fleet, post } = q
  const { x, z, bearing: y, tail, reach, loadX } = cranes[q.f]
  const luff = q.f === 103, flat = q.f === 105
  const rise = luff ? reach : 0
  const start = luff ? x + 6 : x + 1.5
  const bottom = y + (luff ? 3 : 2)
  const depth = luff ? 3.04 : flat ? 7.7 : 4.4
  const top = luff ? 2.22 : flat ? 2.62 : depth
  const span = luff ? 1.88 : 1.67
  const stations = Math.ceil(Math.hypot(reach, rise) / (lod ? 5.9 : 9.3))
  const r: V = [start, bottom, z]
  const peak: V = [start - (luff ? depth : 0), bottom + depth, z]
  const tip: V = [start + reach, bottom + rise, z]
  const end: V = [tip[0] - (luff ? top : 0), tip[1] + top, z]
  const mark = (a: V, b: V, i: number, s = 0): V => {
    const k = i / stations
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z + s * span]
  }
  rod(fleet, peak, end, flat ? .81 : .52, flat ? .94 : .55)
  for (const s of sides) {
    const a = mark(r, tip, 0, s)
    rod(fleet, a, mark(r, tip, stations, s), .51, .47)
    rod(fleet, a, peak, .49, s > 0 ? .455 : .421)
    rod(fleet, a, [x + 1.83, y + .38, a[2]], .97, .78)
    for (let k = 0; k < stations; ++k) {
      const p = k % 2, low = mark(r, tip, k + p, s), high = mark(peak, end, k + 1 - p)
      rod(k > stations - 4 ? bone : fleet, low, high, .323, s > 0 ? .29 : .263)
      if (lod && k % 2 === 0 && k) {
        rod(fleet, low, mark(peak, end, k), .225, s > 0 ? .213 : .187)
        if (s === 1) rod(post, low, mark(r, tip, k, -1), .195, .202)
      }
    }
    // End plate picks up both levels of the run. A terminal diagonal
    // also exists if a splice coincides with the last station.
    rod(bone, mark(r, tip, stations, s), end, .39, s > 0 ? .42 : .397)
  }
  box(fleet, tip[0], tip[1], z, 1.59, 1.47, 4.83, lod ? .283 : 0)
  box(fleet, end[0], end[1], z, 1.39, .74, 1.66)
  bead(q, end[0], end[1] + .37, z)
  if (!flat) {
    const tx = x + (luff ? -8.2 : -.05), ty = y + (luff ? 25 : 29.8)
    for (const s of sides) {
      const p: V = [tx, ty, z + s * 1.73]
      rod(fleet, [x + 3, y + 1.26, z + s * 2.08], p, .778, .642)
      rod(fleet, [x - (luff ? 14.85 : 5.15), y + 1.63, z + s * 2.31], p, .713, .63)
      rod(post, [x - tail + 1.58, y + 3.5, z + s * 2.57], p, .35, .32)
      const at: V = luff ? end : mark(peak, end, stations - 3)
      rod(rope, p, at, .25, .231)
      if (!luff) rod(rope, p, mark(peak, end, Math.round(stations * .39)), .246, .233)
    }
    box(coal, tx, ty, z, 1.8, 1.61, 4.81, lod ? .24 : 0)
    bead(q, tx, ty + .805, z)
    if (fine) {
      for (const s of sides)
        t.pipe(zinc, [tx, ty, z + s * 2.34], [tx, ty, z + s * 2.68], .67, 12)
      box(chalk, tx, ty + .01, z + 2.721, .51, .53, .167)
    }
  } else {
    rod(fleet, peak, [x - 12.5, y + 4.1, z], .897, 1.3)
    rod(fleet, peak, [x - 3.42, y + 1.44, z], .655, .639)
    box(coal, peak[0], peak[1], z, 2.145, 1.41, 2.07)
    bead(q, peak[0], peak[1] + .705, z)
    if (lod) {
      box(fleet, start + 1.17, bottom + 3.61, z, 5.34, 6.41, 4.764, .51)
      q.kern(start + 1.12, bottom + 3.61, z + 2.54, 4.8, 3.96)
    }
  }
  const hook = bottom + rise
  box(iron, loadX, hook - .646, z, 3.844, 1.012, 4.553, lod ? .212 : 0)
  if (lod) {
    box(hazard, loadX, hook - .445, z, 2.32, 1.34, 2.146, .184)
    for (const s of sides) {
      const x1 = loadX + s * 1.337
      t.pipe(zinc, [x1, hook - .654, z - 2.43], [x1, hook - .654, z + 2.43], .327, fine ? 12 : 8)
    }
    if (fine && !luff) {
      for (const s of sides)
        box(zinc, start + reach * .5, bottom - .315, z + s * span, reach - 1.11, .145, .25)
      rod(rope, [x - 10, y + 3.67, z], [loadX, hook - .33, z], .113)
    }
  }
  return hook - 1.11
}

/** Four-leg hitch. Each load corresponds to the work underway below
 * it, down to the pitch of a bay or the clips on a facade cassette. */
function hoist(q: Yard, y: number) {
  const { box, rod, post, lod, fine, t } = q
  const { loadX: x, loadY: b, z } = cranes[q.f]
  const cage = q.f === 103, panel = q.f === 105
  const half = cage ? 9.1 : panel ? 5.1 : 7.6
  const d = cage ? 1.046 : panel ? .55 : 1.63
  const top = b + (cage ? 5.9 : panel ? 7.2 : 2.27), eye = top + 7.34
  for (const s of sides) {
    for (const j of sides) {
      const a = x + s * half * .76
      rod(rope, [x + s * .81, eye + .432, z + j * .64], [a, top, z + j * d * .79], .132, .125)
      if (j > 0 || lod) {
        const v = z + (lod ? j * .536 : 0), u = x + s * .65
        rod(post, [u, eye + 1.61, v], [u, y, v], lod ? .089 : .163)
      }
    }
  }
  box(hazard, x, eye + 1.633, z, 2.158, 1.991, 1.834, lod ? .37 : 0)
  box(iron, x, eye + .323, z, 2.37, .957, 1.983, lod ? .265 : 0)
  if (lod) {
    t.pipe(zinc, [x, eye + 1.71, z - 1.07], [x, eye + 1.71, z + 1.07], .591, fine ? 16 : 8)
    for (const s of sides)
      box(coal, x, eye + 1.71, z + s * 1.081, .563, .564, .13)
  }
  if (cage) {
    for (const s of sides) {
      const v = z + s * .833
      for (const h of [b + .22, top - .22])
        box(q.fleet, x, h, v, 2 * half, .44, .426)
      for (let j = -2; j < 2; ++j)
        rod(post, [x + j * 4.42, j % 2 ? b + .23 : top - .23, v], [x + (j + 1) * 4.42, j % 2 ? top - .23 : b + .23, v], .317, j % 2 ? .249 : .271)
      for (const j of sides)
        box(post, x + j * 8.82, (top + b) / 2, v, .386, 5.524, .389)
      box(iron, x + s * half * .76, top - .175, z, .388, .59, 2.266)
    }
  } else if (panel) {
    box(prism, x, b + 3.6, z, 2 * half, 7.2, .573)
    for (const s of sides) {
      box(post, x + s * half, b + 3.6, z, .37, 7.28, .78)
      box(zinc, x, b + (s < 0 ? .23 : 6.97), z, 10.17, .426, .93)
      box(hazard, x + s * half * .76, top - .14, z, .41, .95, 1.18)
    }
    box(iron, x, b + 3.6, z, .228, 7.184, .686)
  } else {
    box(bronze, x, (b + top) * .5, z, 2 * half, top - b, 2.88)
    for (const s of sides) {
      box(iron, x + s * half * .76, b + 1.135, z, .474, 2.546, 3.26)
      if (lod) for (let j = 0; j < 3; ++j)
        box(zinc, x, b + .36 + .73 * j, z + s * 1.43, 15.287, .248, .36)
    }
  }
}
export function crane(q: Yard) {
  tower(q)
  counter(q)
  hoist(q, jib(q))
}
