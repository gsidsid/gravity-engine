import { type V, type Coating, Y } from '../../vessel/geometry'
import { type Car, down, sides, iron, seal, steel, alloy } from '../../urban/fleet/schedule'
import { surface } from '../../urban/terminal/profiles'

// The legal width includes the mirror and the swept tyre at the steering
// stop. It is far too wide for the wing at the spring line. Each side is
// folded out from the actual tread and meets the wider door die only at
// the foot of the A and C pillars. All stations use the same tyre centres.
export function drawing(b: Car) {
  const { id, half, track, halfTyre, nose, sill, r } = b
  const arch = r + [0.032, 0.043, 0.052, 0.044][id]
  const fold = [0.031, 0.041, 0.042, 0.034][id]
  const wing = track + halfTyre + [0.032, 0.036, 0.041, 0.037][id]
  const wingTop = [0.912, 0.986, 1.108, 1.057][id]
  const spring = sill + [0.031, 0.038, 0.043, 0.029][id]
  return {
    arch, fold, wing, wingTop, spring, well: arch + fold,
    door: half - 0.017, wall: track - halfTyre - r * 0.53,
    y0: sill + [0.079, 0.081, 0.083, 0.079][id],
    end: nose - 0.163, endX: [0.841, 0.936, 1.033, 0.981][id],
  }
}

type Station = [z: number, floor: number, width: number, top: number]

function side(b: Car, s: number) {
  const { t, axles, mid, fine, r, belt, ink, model } = b
  const { arch, fold, wing, wingTop, spring, well, door, wall, y0, end, endX } = drawing(b)
  const out: V = [s, 0, 0]
  const at = (x: number, y: number, z: number): V => [s * x, y, z]
  const top = belt - 0.026
  const joint = model === 0 || model === 4 ? steel : b.accent
  const quad = (paint: Coating, a: V, c: V, d: V, e: V, hint: V = out) =>
    surface(b.g, paint, a, c, d, e, hint)
  const cap = (z: number, x: number) => at(x, top, z)
  // A single shoulder line tracks the bonnet and rail. The window posts
  // land behind the bright rolled edge, never on the rubber wheel liner.
  function upper(a: V, c: V, x0: number, x1: number) {
    const z = a[2], w = c[2], p = cap(z, x0), q = cap(w, x1)
    const l = at(x0 - 0.026, belt, z), h = at(x1 - 0.026, belt, w)
    quad(ink, a, c, q, p)
    quad(joint, p, q, h, l)
    t.face([l, h, at(0, belt, w), at(0, belt, z)], ink, Y)
  }
  function plain(a: Station, c: Station) {
    const [z, f, x, u] = a, [w, h, k, v] = c
    const l = at(x, f, z), d = at(k, h, w)
    const p = at(x, r, z), q = at(k, r, w)
    t.face([l, d, at(wall, h, w), at(wall, f, z)], iron, down)
    const line = (width: number, floor: number, z: number) => at(width, floor + 0.035, z)
    const e = line(x, f, z), g = line(k, h, w)
    quad(seal, l, d, g, e)
    quad(model === 3 ? iron : ink, e, g, q, p)
    upper(p, q, u, v)
  }
  const heel = (z: number): Station => [z, spring, wing, wingTop]
  const bow = (k: number): Station => [k * end, y0, endX, endX]
  const chine = (k: number): Station =>
    [k * (end - 0.083), y0, endX + 0.083, endX + 0.083]
  const returnLip = (k: number): Station =>
    [k * (end - 0.164), spring, endX + 0.083, wingTop]
  plain(bow(-1), chine(-1))
  plain(chine(-1), returnLip(-1))
  plain(returnLip(-1), heel(axles[0] - well))

  for (let j = 0; j < axles.length; j++) {
    const z = axles[j]
    // The inward return, rubber seam, rolled zinc lip and outer pressing
    // share vertices. The whole arch is open down to the actual wheel.
    const hd = fine ? 32 : mid ? 16 : 10
    const section = (a: number, start: boolean): V[] => {
      const u = -Math.cos(a), v = Math.sin(a)
      const point = (x: number, lift: number): V => {
        const y = start ? spring : r + (arch + lift) * v
        // The outer stamping and its return are cut from one inclined
        // sheet rising to the belt. Keeping only the inner wall vertical
        // prevents the first chord over each heel twisting the panel.
        const gain = x === wall ? 0 : Math.max(0, y - r) / (top - r)
        return at(x + gain * (wingTop - wing), y, z + (arch + lift) * u)
      }
      const row = [point(wall, 0), point(wing - 0.014, 0)]
      if (fine) row.push(point(wing + 0.005, 0), point(wing + 0.011, 0.006))
      if (mid) row.push(point(wing + 0.011, fold * 0.66))
      row.push(point(wing, fold))
      return row
    }
    const finish = fine ? [seal, steel, iron, model === 4 ? steel : iron, ink] :
      mid ? [seal, iron, ink] : [seal, iron]
    const close = (row: V[]) => {
      const back = at(wall, spring, row.at(-1)![2])
      for (let i = 1; i < row.length; i++)
        t.face([back, row[i - 1], row[i]], iron, down)
    }
    let prev = section(0, true)
    close(prev)
    for (let i = 0; i <= hd + 1; i++) {
      const next = section(Math.PI * Math.min(hd, i) / hd, i > hd)
      const inward: V = [0, prev[0][2] - next[0][2], next[0][1] - prev[0][1]]
      for (let q = 0; q < finish.length; q++) {
        const hint: V = q === 0 || (fine && q === 1) ? inward : out
        quad(finish[q], prev[q], next[q], next[q + 1], prev[q + 1], hint)
      }
      if (i > 0 && i <= hd) upper(prev.at(-1)!, next.at(-1)!, wingTop, wingTop)
      prev = next
    }
    close(prev)
    // One stiffener closes each pair of tandem mudguards. Passenger
    // doors get a stamped jack rail and heel plates instead.
    if (!j) continue
    const left = axles[j - 1] + well, right = z - well
    if (right - left < 0.26) {
      plain(heel(left), heel(right))
      if (mid) t.box(iron, at(wing - 0.004, r + 0.061, (left + right) / 2),
        [0.041, 0.373, (right - left) * 0.66], 0.009)
      continue
    }
    const run = Math.min(door - wing, (right - left) * 0.16)
    const a: Station = [left + run, spring, door, door]
    const c: Station = [right - run, spring, door, door]
    plain(heel(left), a)
    plain(a, c)
    plain(c, heel(right))
    const width = c[0] - a[0], centre = (a[0] + c[0]) * 0.5
    if (model === 3) {
      // The powered step occupies the middle 1.68 metres.
      for (const k of sides) {
        const reach = width * 0.5 - 0.861
        t.box(iron, at(door - 0.04, spring + 0.014, k * (0.861 + reach / 2)),
          [0.101, 0.079, reach], mid ? 0.016 : 0)
      }
    } else {
      const h = spring + 0.007
      t.box(iron, at(door - 0.037, h, centre), [0.094, 0.082, width - 0.018], mid ? 0.015 : 0)
      if (mid) {
        const pad = (width - 0.47) * 0.5
        t.box(steel, at(door + 0.009, h + 0.009, centre), [0.009, 0.017, 2 * pad])
        for (const k of sides) {
          const u = centre + k * (pad + 0.113)
          t.box(b.accent, at(door - 0.006, h - 0.006, u), [0.042, 0.061, 0.168], 0.009)
          if (fine) for (const q of sides)
            t.pipe(alloy, at(door + 0.011, h - 0.007, u + q * 0.051),
              at(door + 0.017, h - 0.007, u + q * 0.051), 0.011, 6)
        }
      }
    }
  }
  plain(heel(axles.at(-1)! + well), returnLip(1))
  plain(returnLip(1), chine(1))
  plain(chine(1), bow(1))
}

// The side members run inside the wheel steering envelope. A narrowed
// belly pan, with two staggered battery stringers, replaces the full
// height brick that used to fill the entire lower body.
export function underframe(b: Car) {
  const { t, belt, sill, fine, mid, axles } = b
  const { wall, y0, end, endX } = drawing(b)
  const bottom = sill + 0.024
  t.box(iron, [0, (bottom + belt - 0.048) * 0.5, 0],
    [wall * 2, belt - bottom - 0.048, end * 2 - 0.287], mid ? 0.005 : 0)
  for (const s of sides) {
    side(b, s)
    const z = s * end
    t.face([
      [-endX, y0, z], [endX, y0, z], [endX, belt - 0.026, z],
      [endX - 0.026, belt, z], [-endX + 0.026, belt, z], [-endX, belt - 0.026, z],
    ], seal, [0, 0, s])
    // Boxed crash rails enter the end stamping and terminate behind
    // the replacement shoes. They never extend into the tyre opening.
    for (const q of sides) {
      t.box(iron, [q * wall * 0.6, y0 + 0.073, s * (end - 0.087)],
        [0.137, 0.134, 0.199], mid ? 0.018 : 0)
    }
    t.loft(b.theme === 'badlands' ? steel : iron, [
      [-0.196, wall - 0.018, 0.017, 0.008, 0, bottom + 0.008],
      [-0.094, wall - 0.018, 0.017, 0.008, 0, bottom + 0.008],
      [-0.037, wall - 0.053, 0.017, 0.008, 0, y0 + 0.009],
      [0.021, wall - 0.053, 0.017, 0.008, 0, y0 + 0.009],
    ], [0, 0, z], [[0, 0, s], [s, 0, 0], Y])
    if (!mid) continue
    t.box(steel, [s * (wall - 0.089), bottom + 0.001, 0],
      [0.089, 0.043, 2 * end - 0.64], fine ? 0.011 : 0)
    if (fine) for (const z of axles)
      t.box(iron, [s * (wall - 0.034), bottom + 0.035, z], [0.141, 0.126, 0.23], 0.019)
  }
}

// Both light chassis have a parallel-sided equipment bay between the
// diagonal nose returns. Every crest, drain and safety edge is carried
// through to the end plate, including when louvers resolve to one insert.
export function bonnet(b: Car) {
  const { t, fine, mid, ink, theme, belt } = b
  const estate = b.model === 4, ice = theme === 'ice', desert = theme === 'badlands'
  // z station, upper face, centre half span, outer half span
  const rows = estate ? [
    [1.491, 0.861, 0.31, 0.739], [1.714, 0.883, 0.354, 0.824],
    [1.781, 0.885, 0.405, 0.831], [2.172, 0.847, 0.405, 0.831],
    [2.248, 0.834, 0.352, 0.793], [2.346, 0.822, 0.352, 0.695],
  ] : [
    [1.023, 0.858, 0.366, 0.708], [1.374, 0.889, 0.39, 0.839],
    [1.668, 0.873, 0.42, 0.839], [2.145, 0.847, 0.42, 0.811],
    [2.283, 0.832, 0.341, 0.782], [2.363, 0.822, 0.341, 0.702],
  ]
  const base = belt - 0.022
  const lip = rows.at(-1)![0]
  t.box(seal, [0, base + 0.002, lip - 0.058], [1.379, 0.048, 0.112], mid ? 0.007 : 0)
  for (const s of sides) {
    let prior: V[] = []
    for (let i = 0; i < rows.length; i++) {
      const [z, y, a, w] = rows[i]
      const p = (x: number, h: number): V => [s * x, y + h, z]
      const ring = [p(0, 0.021), p(a - 0.049, 0.021), p(a - 0.029, 0.001),
        p(a - 0.017, 0.001), p(a, 0.018), p(w - 0.035, 0.018), p(w, -0.017)]
      for (let k = 1; k < ring.length; k++) {
        const l = ring[k - 1], r = ring[k]
        if (!i || i === rows.length - 1)
          t.face([l, r, [r[0], base, z], [l[0], base, z]], ink, [0, 0, i ? 1 : -1])
        if (i) surface(b.g, k === 3 ? seal : k === 4 && estate ? steel : ink,
          prior[k - 1], prior[k], r, l, Y)
      }
      if (i) {
        const a = prior[6], v = ring[6]
        t.face([a, v, [v[0], base, z], [a[0], base, a[2]]], ink, [s, 0, 0])
      }
      prior = ring
    }

    // The vents follow the actual top surface, so every stamped blade
    // meets its carrier even on the steeper station of the work wagon.
    const dz = rows[3][0] - rows[2][0], dy = rows[3][1] - rows[2][1]
    const length = Math.hypot(dz,dy), u = dy / length, v = dz / length
    const z = (rows[2][0] + rows[3][0]) / 2, y = (rows[2][1] + rows[3][1]) / 2 + 0.018
    const axes: [V,V,V] = [[0,u,v],[1,0,0],[0,v,-u]]
    const pt = (run: number, h: number, offset = 0): V =>
      [s * (0.594 + offset), y + run * u + v * h, z + run * v - u * h]
    const reach = length * 0.405
    const rise = desert ? 0.054 : ice ? 0.026 : 0.016
    t.box(iron, pt(0, rise / 2 - 0.007), [reach * 2, 0.251, rise + 0.014], mid ? 0.009 : 0, axes)
    if (!mid) continue
    if (ice) {
      // Frost shutters turn slush past a pair of heated return slots.
      for (const q of sides) {
        t.box(b.livery, pt(0, 0.029, q * 0.067), [reach * 1.78, 0.096, 0.016], 0.006, axes)
        t.box(steel, pt(0, 0.036, q * 0.039), [reach * 1.48, 0.009, 0.009], 0, axes)
      }
    } else if (desert) {
      // Two removable straps retain a raised dust separator. The vanes
      // run with the road rather than trapping stones across the bonnet.
      for (let j = -3; j <= 3; j++)
        t.box(steel, pt(0, 0.057, j * 0.029), [reach * 1.85, 0.011, 0.012], 0, axes)
      for (const k of sides)
        t.box(b.accent, pt(k * 0.624 * reach, 0.062), [0.029, 0.248, 0.025], 0.005, axes)
    } else {
      // An open comb drains snowmelt behind the first apron of steel.
      for (let j = -2; j <= 2; j++)
        t.box(j === -2 ? b.livery : steel, pt(j * reach * 0.339, 0.019),
          [0.033, 0.182, 0.018], fine ? 0.005 : 0, axes)
    }
    if (fine) for (const q of sides)
      t.pipe(alloy, pt(q * reach * 0.726, rise - 0.009, 0.104),
        pt(q * reach * 0.726, rise + (ice ? 0.015 : 0.007), 0.104), 0.008, 8)
  }
}
