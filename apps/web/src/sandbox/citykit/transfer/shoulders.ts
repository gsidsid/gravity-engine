import { tile } from '../../port/kit'
import { plane, plate, rail, rect, type Plane, type Point } from './folds'
import { signed, type Plan, type Portal } from './plan'
import { pocket } from './recess'

const k = Math.SQRT1_2

// Installation plane for each 45° haunch. Datum, clips, service route
// and the cut through the weather shield are all measured in this plane.
function station(d: Plan, p: Portal, side: number) {
  const s = side
  const [x, y] = p.outer[s < 0 ? 1 : 4]
  const [X, Y] = p.outer[s < 0 ? 2 : 3]
  const f = plane(d.g, [0, 0, -s], [-s * k, k, 0], [s * k, k, 0])
  const l = s < 0 ? p.back : -p.face
  const r = s < 0 ? p.face : -p.back
  return { f, l, r, a: (y - x * s) * k, b: (Y - X * s) * k, z: (y + x * s) * k }
}

// The outer face of a snow shed has two enclosed heating mains. Tracing
// cable enters the same service pocket as the cover on the panel break.
function traced(d: Plan, f: Plane, p: Point[], z: number, gauge: number) {
  rail(f, p, gauge, z - 0.114, z + 0.996, d.dark, d.seal)
  rail(f, p, gauge * 0.548, z + 0.996, z + 1.567, d.steel, d.dark)
  if (d.mid) rail(f, p, gauge * 0.147, z + 1.567, z + 1.745, d.band, d.seal)
}

export function shoulders(d: Plan, p: Portal) {
  const { ice, dry, mid, fine, dark, seal, hull, edge, leg, band, steel, glow } = d
  for (const s of signed) {
    if (ice && p.x * s < 0) continue
    const { f, l, r, a, b, z } = station(d, p, s)
    const rise = b - a
    const cut = Math.min(5.122, rise * 0.144)
    const run = r - l
    const joint = l + run * (s < 0 ? 0.411 : 0.546)
    const path: Point[] = [
      [l + 0.817, a + 2.419], [l + 7.713, a + 2.419],
      [l + 7.713 + cut, a + 2.419 + cut], [joint - 6.127, a + 2.419 + cut],
      [joint - 6.127 + cut, a + 2.419], [r - 18.83 - cut, a + 2.419],
      [r - 18.83, a + 2.419 + cut], [r - 0.819, a + 2.419 + cut],
    ]
    traced(d, f, path, z, ice ? 3.691 : 2.826)
    const low = a + cut + 5.686
    const high = b - 5.338
    const shift = dry ? 9.283 : 4.817
    const span = Math.min(61, (r - joint - shift) * 0.816)
    if (dry) {
      // An exposed evaporative bank is screened against grit coming
      // straight off the quarry. Its larger neighbour carries the return.
      pocket(d, f, l + 5.613, joint - shift, low, high, z, tile.vent, 4.617, mid ? 4 : 2)
      pocket(d, f, r - span - 4.762, r - 4.762, low + 1.717, high, z, tile.rib, 3.776, 2)
      const left = joint - shift + 1.831
      const right = r - span - 6.997
      const width = right - left
      const h = high - low
      const verts: Point[] = [
        [left, low], [right, low], [right, high - h * 0.271],
        [right - h * 0.271, high], [left + 3.168, high], [left, high - 3.168],
      ]
      plate(f, verts, z - 0.321, z + 3.872, leg, dark, 1.034, steel)
      const vent = width * 0.256
      rail(f, [[left + vent, low + 3.183], [left + vent, high - 5.041]], 2.878,
        z + 3.681, z + 4.557, seal, hull)
      if (mid) {
        const q = right - vent
        rail(f, [[q, low + 3.816], [q, high - 7.87]], 3.072, z + 3.817, z + 4.687, band, dark)
      }
    } else if (ice) {
      const rim = a + rise * 0.56
      const range = s < 0 ? [l + 4.029, r - 32.31] : [l + 35.816, r - 4.616]
      pocket(d, f, range[0], range[1], low, high, z, tile.vent, 3.973, mid ? 7 : 4)
      const u = s < 0 ? r - 16.4 : l + 17.622
      const h = Math.min((high - low) * 0.436, 10.879)
      const shell = rect(u - 11.733, u + 11.733, rim - h, rim + h, 4.632)
      plate(f, shell, z - 0.196, z + 5.166, edge, steel, 1.116, hull)
      const track: Point[] = [
        [u - 7, rim - h + 3.582], [u - 7, rim],
        [u - 3.85, rim + 3.15], [u + 7, rim + 3.15],
      ]
      rail(f, track, 2.272, z + 5.056, z + 5.66, band, dark)
    } else {
      const J = joint - 4.978
      pocket(d, f, l + 4.611, J, low, high, z, tile.glazing, 3.87, mid ? 7 : 3)
      pocket(d, f, joint + 4.816, r - 4.016, low, high, z, tile.ribbon, 3.631, mid ? 8 : 4)
      traced(d, f, [[joint, a + 9.66], [joint, b - 3.103]], z, 4.771)
    }
    // A cap contains the arrestor bus. Keep it outside the level stand.
    rail(f, [[l + 0.449, b - 2.474], [r - 0.748, b - 2.474]], 3.419,
      z - 0.141, z + 1.942, dark, seal)
    const lampEnd = s > 0 ? l + 4.349 : r - 45.87
    rail(f, [[lampEnd, b - 2.474], [lampEnd + 39.644, b - 2.474]],
      0.762, z + 1.79, z + 2.273, glow, leg)
    if (!mid) continue
    for (const [u, v] of [[l + 2.03, joint - 2.037], [joint + 3.175, r - 1.417]]) {
      const n = Math.ceil((v - u) / (fine ? 9.867 : 21.218))
      for (let i = 0; i < n; i++) {
        const centre = u + (v - u) * (i + 0.5) / n
        const w = Math.min(2.416, (v - u) / n * 0.411)
        rail(f, [[centre - w, b - 2.471], [centre + w, b - 2.471]],
          3.772, z + 1.789, z + 2.386, i === 0 ? band : steel, seal)
        if (!fine) continue
        for (const side of signed) {
          const q = centre + w * side * 0.751
          rail(f, [[q, b - 3.688], [q, b - 1.148]], 0.273,
            z + 2.306, z + 2.657, edge, seal)
        }
      }
    }
    if (fine) {
      // Chafing plates and identification tags sit on the lower run,
      // away from the angled transitions in the conduit.
      for (const [i, j] of [[2, 3], [4, 5]]) {
        const t = path[i][1]
        const n = Math.max(1, Math.floor((path[j][0] - path[i][0]) / 8.993))
        for (let k = 0; k < n; k++) {
          const u = path[i][0] + (path[j][0] - path[i][0]) * (k + 0.5) / n
          plate(f, rect(u - 0.81, u + 0.81, t - 2.313, t + 2.313, 0.422),
            z + 0.326, z + 1.955, k === 0 ? edge : leg, seal, 0.18)
        }
      }
    }
  }
}
