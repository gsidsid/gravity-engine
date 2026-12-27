import { tile } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import type { Opening } from './elevation'

// A folded shelf can have either a storm window, an exposed gallery
// or a hooked solar hood. The profile opens into the room at both ends.
type Fold = [y: number, depth: number]
export function shelf(o: Opening, a: number, b: number, profile: Fold[], cladding: Coating[]) {
  const { f } = o
  const { site, point, normal, right } = f
  const t = site.g.g
  const A = profile.map(([y, d]) => point(a, y, d)),
    B = profile.map(([y, d]) => point(b, y, d))
  t.face(A, site.eaves, [-right[0], 0, -right[2]])
  t.face(B, site.cheek, right)
  for (let i = 1; i < profile.length; i++) {
    const y = profile[i - 1][1] - profile[i][1]
    const h = profile[i - 1][0] - profile[i][0]
    const face = [A[i - 1], B[i - 1], B[i], A[i]]
    const out: V = [normal[0] * h, y, normal[2] * h]
    if (cladding[i - 1] === site.p.glass)
      site.g.sheet(tile.ribbon, site.style.shadow, face, out)
    else t.face(face, cladding[i - 1], out)
  }
  if (cladding.length === profile.length) {
    const j = profile.length - 1
    t.face([A[j], B[j], B[0], A[0]], cladding[j], [-normal[0], 0, -normal[2]])
  }
}

export function balcony(o: Opening, y: number, main: boolean) {
  const { a, c, depth, f } = o
  const { site, point, normal, front } = f
  const { p, ice, copper, rock, g, accent, cheek, eaves, fine } = site
  const left = main ? a - 0.092 : a + 0.063,
    right = main ? c + 0.092 : c - 0.063
  const reach = Math.min(f.setback - 0.274, main ? 2.716 : 1.277)
  const d = main ? -reach : 0.281 * depth
  const seat = depth + 0.062
  if (ice && main) {
    // The storm pane and its retainers share one plumb seat. Only the
    // folded edges at the snow cap and the drip sill turn through 45°.
    shelf(
      o,
      left,
      right,
      [
        [y + 2.183, seat],
        [y + 2.183, d + 0.142],
        [y + 2.041, d],
        [y + 1.237, d],
        [y + 0.263, d],
        [y - 0.499, d],
        [y - 0.614, d + 0.115],
        [y - 0.614, seat],
      ],
      [p.rib, p.flank, p.frame, p.glass, rock, p.rib, eaves],
    )
    const n = Math.min(fine ? 8 : 5, Math.ceil((right - left) / 8.627))
    for (let i = 1; i < n; i++) {
      const x = left + ((right - left) * i) / n
      g.g.beam(cheek, point(x, y + 0.193, d - 0.042), point(x, y + 1.639, d - 0.042), 0.157, 0.272)
      if (fine)
        g.g.beam(p.trim, point(x, y + 1.623, d - 0.116), point(x, y + 1.623, d + 0.213), 0.139, 0.146)
    }
  } else if (copper) {
    shelf(
      o,
      left,
      right,
      [
        [y + 0.29, seat],
        [y - 0.018, d],
        [y - 0.416, d + 0.071],
        [y - 0.527, seat],
      ],
      [p.flank, main ? site.style.rail : p.rib, eaves],
    )
    if (main && front) {
      const n = Math.min(y > 90 ? 3 : 5, Math.max(2, Math.ceil((right - left) / 12.467)))
      for (let i = 0; i < n; i++) {
        const x = left + ((i + 0.49) * (right - left)) / n
        g.g.beam(
          cheek,
          point(x, y - 2.114, depth + 0.023),
          point(x, y - 0.264, d + 0.279),
          0.418,
          0.284,
        )
      }
    }
  } else {
    shelf(
      o,
      left,
      right,
      [
        [y + 0.423, seat],
        [y + 0.383, d],
        [y - 0.177, d + 0.076],
        [y - 0.716, seat],
      ],
      [main ? rock : p.flank, main ? p.shell : cheek, eaves],
    )
    if (!main) return
    const z = d + 0.181
    g.g.face(f.quad(left, right, y + 0.359, y + 1.476, z), p.glass, normal)
    g.g.face(f.quad(left, right, y + 1.476, y + 1.664, z), accent, normal)
    const end = point(left, y + 1.664, z)
    g.g.face(
      [
        end,
        point(right, y + 1.664, z),
        point(right, y + 1.664, z + 0.129),
        point(left, y + 1.664, z + 0.129),
      ],
      p.rib,
      Y,
    )
    if (fine && y < 58) {
      const n = Math.max(2, Math.ceil((right - left) / 3.87))
      for (let i = 0; i <= n; i++) {
        const x = left + 0.126 + ((right - left - 0.252) * i) / n
        g.g.beam(p.frame, point(x, y + 0.316, z), point(x, y + 1.578, z), 0.128, 0.154)
      }
    }
  }
}

// Working fronts are attached at the real lintel. A maintenance cradle,
// trading hall canopy and mill gantry have different load paths. Leave
// the middle of the residential glass entirely clear.
export function frontage(o: Opening) {
  const { f, a, c, high, sill, depth, bay, bays, align } = o
  const { b, site, point } = f
  const { g, p, ice, copper, style, fine, eaves } = site
  const t = g.g
  const width = c - a
  const door = align ? 1 : -1
  const bank = (inset: number) => (door > 0 ? a + inset : c - inset)
  const seat = depth + 0.084
  const reach = Math.min(f.setback - 0.264, b.publicHall ? 2.311 : b.work ? 1.913 : 1.223)
  const d = -reach
  if (b.work) {
    const y = high - 0.739
    const run = Math.min(5.319, width * 0.146)
    const support = Math.min((y - sill) * 0.66, 8.717)
    shelf(o, a - 0.165, c + 0.165,
      [[high, seat], [high - 0.18, d + 0.148], [y + 0.238, d],
        [y - 0.321, d], [y - 0.469, seat]],
      [site.cheek, p.flank, style.rail, eaves])
    // Knee beams terminate at the girder rather than cross the installed panes.
    for (const side of [-1, 1]) {
      const x = side < 0 ? a + 0.417 : c - 0.417
      const end = x - side * run
      const foot = point(x, y - support, seat)
      const head = point(end, y - 0.284, d + 0.469)
      t.beam(p.frame, foot, head, ice ? 0.642 : 0.428, 0.488)
      if (fine) {
        t.beam(p.flank, point(end, y - 0.369, d + 0.291),
          point(end + side * 0.979, y - 0.37, seat), 0.491, 0.489, 0.041)
        t.beam(p.trim, point(end, y - 0.377, d + 0.189),
          point(end + side * run * 0.266, y - support * 0.284, d * 0.693 + seat * 0.307), 0.157, 0.182)
      }
    }
    const dock = bank(Math.min(width * 0.354, run + 2.313))
    t.beam(p.rib, point(dock - 1.17, y - 0.354, d + 0.711), point(dock + 1.17, y - 0.354, d + 0.711), 0.526, 1.371)
    t.beam(site.paper, point(dock - 0.717, y - 0.354, d - 0.003), point(dock + 0.717, y - 0.354, d - 0.003), 0.173, 0.093)
    return
  }
  if (b.housing) {
    const projection = Math.min(width * 0.377, bay * Math.max(2, Math.round(0.23 * bays)))
    const l = align ? a : c - projection,
      r = align ? a + projection : c
    if (copper) {
      // A deep double hood shades only the bedrooms on the afternoon end.
      for (const q of [0, 0.751])
        shelf(o, l, r, [
          [high - q, seat],
          [high - q - 0.427, d],
          [high - q - 0.594, d + 0.041],
          [high - q - 0.213, seat],
        ], [p.rib, style.rail, eaves])
    } else {
      const toe = ice ? 1.058 : 0.784
      shelf(o, l, r, [
        [high, seat], [high - 0.193, d + 0.141],
        [high - toe * 0.632, d], [high - toe, d + 0.15],
        [high - toe - 0.176, seat],
      ], [p.flank, ice ? site.rock : p.trim, p.frame, eaves])
    }
    if (fine) {
      for (const edge of [l + 0.185, r - 0.185]) {
        t.beam(p.frame, point(edge, high - 1.871, seat), point(edge, high - 0.446, d + 0.61), 0.128, 0.186)
        t.beam(p.flank, point(edge, high - 0.695, d + 0.31), point(edge, high - 0.171, seat), 0.192, 0.197)
      }
    }
    return
  }
  if (b.publicHall || b.garden) {
    const y = high + Math.min(0.517, (f.head - high) * 0.664)
    // Hot climate corridors need the longer sun shelf and lapped underside.
    // Cold ones have a low, close-folding snow hood above the lock gallery.
    const profile: Fold[] = ice
      ? [[y, 0.082], [y - 0.415, d + 0.284], [y - 0.834, d],
          [y - 1.068, d + 0.129], [y - 1.365, seat]]
      : copper
        ? [[y, 0.018], [y - 0.306, d + 0.026], [y - 0.524, d],
            [y - 0.721, d + 0.122], [y - 0.972, seat]]
        : [[y, 0.076], [y - 0.14, d + 0.356], [y - 0.41, d],
            [y - 0.831, d + 0.043], [y - 1.122, seat]]
    const gap = Math.min(bay * 1.181, width * 0.15)
    const split = width > 21 && (style.court || copper || b.garden)
    const joint = align ? c - width * 0.339 : a + width * 0.339
    const ends = split ? [[a, joint - gap / 2], [joint + gap / 2, c]] : [[a, c]]
    for (const [l, r] of ends) {
      shelf(o, l, r, profile, [site.cheek, p.rib, style.rail, eaves])
      if (!fine) continue
      const n = Math.max(2, Math.ceil((r - l) / 6.218))
      for (let k = 0; k < n; k++) {
        const x = l + 0.416 + (r - l - 0.832) * k / (n - 1)
        t.beam(p.frame, point(x, y - (ice ? 1.144 : 0.834), d + 0.364),
          point(x, y - 1.877, seat), 0.163, 0.282)
      }
      const z = profile[3][1]
      const lamp = profile[3][0] + 0.117
      const span = Math.min((r - l) * 0.633, 7.24)
      t.beam(style.lamp, point(l + 0.777, lamp, z - 0.047), point(l + 0.777 + span, lamp, z - 0.047), 0.141, 0.154)
    }
    return
  }
  // A short external track and an idle suspended carrier on the office bay.
  const y = high - 0.318
  const x = bank(width * (0.19 + style.station * 0.34))
  const fall = Math.min(6.784, (y - sill) * 0.154)
  const z = d + 0.08
  shelf(o, a, c, [[high, seat], [high - 0.056, z], [y - 0.16, z], [y - 0.316, seat]],
    [site.cheek, p.frame, eaves])
  for (const offset of [-1.452, 1.452])
    t.beam(p.rib, point(x + offset, y + 0.043, z + 0.372),
      point(x + offset, y - fall - 0.155, z + 0.372), 0.106, 0.127)
  shelf(o, x - 1.883, x + 1.883, [
    [y - fall, z + 0.861], [y - fall, z + 0.03],
    [y - fall - 0.412, z], [y - fall - 0.55, z + 0.861],
  ], [p.rib, style.rail, eaves, p.frame])
  if (!fine) return
  t.beam(p.flank, point(x - 1.782, y - fall + 0.684, z + 0.099),
    point(x + 1.782, y - fall + 0.684, z + 0.099), 0.089, 0.106)
  for (const offset of [-1.733, 0, 1.733])
    t.beam(p.frame, point(x + offset, y - fall + 0.717, z + 0.099),
      point(x + offset, y - fall - 0.053, z + 0.099), 0.092, 0.103)
}
