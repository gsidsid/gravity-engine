import { type Point, plate, rail, rect } from './folds'
import type { Plan } from './plan'

// Each bay spans between folded posts. Cross-sections look down the
// length of the bed, so +u is towards the terminal and +v is up.
export function shelter(d: Plan, l: number, r: number, z: number, soil: number, seed: number) {
  const { mid, fine, top, front, ice, dry, edge, leg, steel, dark, seal, glow, band, screen } = d
  const f = d.end(1)
  const span = r - l
  const reach = (ice ? 0.93 : dry ? 0.728 : 0.516) - 0.056 * (seed % 3)
  const L = seed & 1 ? l : r - span * reach
  const R = seed & 1 ? l + span * reach : r
  const n = Math.max(2, Math.round((R - L) / (ice ? 13.417 : 14.647)))
  const stride = (R - L) / n
  const a = -z + 4.271
  const ankle = soil - 0.183
  const h = soil + (ice ? 8.091 : dry ? 6.358 : 5.477) + (seed % 3) * 0.418
  const bend = ice ? 3.611 : dry ? 2.219 : 1.467
  const eave = a - (ice ? 5.049 : dry ? 6.189 : 2.884)
  const path: Point[] = [[a, ankle], [a, h - bend], [a - bend, h], [eave, h]]
  const left = L - 0.287, right = R + 0.287
  if (!mid) {
    // The through section carries the full width of the hood. Outer
    // returns close both ends where the discrete posts merge into it.
    rail(f, path, 0.583, left, right, dark, ice ? screen : leg, steel)
    rail(front, [[L, h], [R, h]], 0.812, -eave - 0.117, -eave + 0.32, edge, dark)
    return
  }
  if (ice) {
    // Solar heat trap with a continuous laminated back and open south face.
    rail(f, [[a, soil - 0.076], [a, h - bend], [a - bend, h], [eave + 0.213, h]],
      0.294, L, R, screen, screen, screen)
    rail(f, [[a + 0.195, soil + 0.243], [a + 0.195, h - bend - 0.279]],
      0.407, L + 0.136, R - 0.136, leg, leg, leg)
    if (mid) {
      for (const y of [soil + 1.114, h - bend - 0.217])
        rail(front, [[L + 0.097, y], [R - 0.097, y]], 0.379, -a - 0.254, -a + 0.314, steel, dark, seal)
    }
  } else if (dry) {
    // Separated vanes shed grit into a trough. The upstream bank of
    // baffles is vertical, the downstream bank shades the rooting bed.
    const n = mid ? 5 : 3
    const pitch = (a - bend - eave - 0.334) / n
    for (let j = 0; j < n; j++) {
      const u = eave + 0.167 + (j + 0.5) * pitch
      const w = pitch * 0.335
      rail(f, [[u - w, h - w], [u + w, h + w]], 0.152,
        L - 0.111, R + 0.111, leg, j % 3 === 1 ? steel : dark, dark)
    }
    const base = soil + 1.186
    const brace: Point[] = [[L, base], [R, base]]
    rail(front, brace, 2.169, -a - 0.191, -a + 0.322, leg, steel, dark)
    if (mid)
      for (let i = 0; i < 3; i++) {
        const y = base + 1.382 + i * 0.538
        rail(front, [[L, y], [R, y]], 0.274, -a - 0.286, -a + 0.117, dark, steel, seal)
      }
  } else {
    // Offset scuppers feed both sides of a long stormwater trough.
    plate(top, rect(L - 0.107, R + 0.107, eave - 0.237, a - bend + 0.68, 0.578),
      h - 0.397, h + 0.322, dark, leg, 0.193, steel, seal)
    rail(front, [[L, h - 0.472], [R, h - 0.472]], 0.812, -a + 1.254, -eave - 0.177, leg, seal, dark)
    if (mid) {
      for (const v of [a - bend + 0.41, eave + 0.151])
        rail(top, [[L, v], [R, v]], 0.196, h + 0.207, h + 0.561, steel, leg)
    }
  }
  // Edge return and recessed task lighting over the service ledge.
  rail(front, [[left, h], [right, h]], 0.763, -eave - 0.281, -eave + 0.366, steel, leg, dark)
  rail(front, [[L + 0.475, h - 0.162], [R - 0.475, h - 0.162]],
    0.197, -eave + 0.294, -eave + 0.454, glow, seal)
  for (let i = 0; i <= n; i++) {
    const x = L + stride * i
    rail(f, path, 0.804, x - 0.353, x + 0.353, i === n ? edge : steel, leg, dark)
    if (!mid) continue
    const spine: Point[] = [[a, soil + 0.269], [a, h - bend], [a - bend, h], [eave + 0.436, h]]
    rail(f, spine, 0.357, x + 0.31, x + 0.544, i === 0 ? band : dark, seal)
    if (fine) {
      const y = h - bend - 0.787
      plate(front, rect(x - 0.54, x + 0.54, y - 0.441, y + 0.441, 0.228),
        -a + 0.288, -a + 0.746, edge, dark, 0.156, steel)
      rail(front, [[x - 0.19, y], [x + 0.19, y]], 0.12, -a + 0.716, -a + 0.781, seal, dark)
    }
  }
}
