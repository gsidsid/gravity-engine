import { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, unit } from '../../vessel/geometry'
import { deckHalf, gauge, type Guide, type Sample } from './survey'

export const blue = 0x335264,
  silver = 0xb7b9ad,
  slate = 0x454e51,
  iron = 0x202628,
  oxide = 0xb76134,
  brass = 0xbd9153
export function across(p: Sample, z: number, y: number): V {
  return [p.x - z * p.s, p.y + y, p.z + z * p.c]
}
function metalFinish(color: number) {
  switch (color) {
    case silver:
      return metal.turned(color)
    case slate:
      return metal.grit(color)
    case brass:
      return metal.satin(color)
    case iron:
      return metal.carbon(color)
    default:
      return metal.enamel(color)
  }
}
type Corner = [lateral: number, height: number, color: number]

// A section is a closed clockwise loop seen from the positive track
// tangent. Adjacent stations share exactly the same edge coordinates.
function sweep(work: Works, spine: Sample[], section: Corner[]) {
  const g = work.g
  for (const [i, [u, h, color]] of section.entries()) {
    const [v, k] = section[(i + 1) % section.length]
    const m = metalFinish(color),
      a = v - u,
      b = k - h
    for (const [j, p] of spine.entries()) {
      const n = unit([p.s * b - a * p.c * p.grade, a, -p.c * b - a * p.s * p.grade])
      const id = g.vertex(across(p, u, h), n, m)
      g.vertex(across(p, v, k), n, m)
      if (j) g.idx.push(id - 2, id, id + 1, id - 2, id + 1, id - 1)
    }
  }
  for (const hand of [-1, 1]) {
    const p = spine[hand === -1 ? 0 : spine.length - 1]
    // Slice from top to bottom. A single triangle fan across an
    // I-section would cap the outside of the web, too.
    const ends = section.map(([u, h]) => across(p, u, h))
    const n = ends.length
    for (let i = 0; i < n / 2 - 1; i++)
      g.face(
        [ends[(n - i) % n], ends[1 + i], ends[2 + i], ends[n - i - 1]],
        metal.carbon(slate),
        [p.c * hand, 0, p.s * hand],
      )
  }
}

// Reject any shortcut deviating more than 15 mm from the path or
// crossing a vertical kink. All five rail and fascia surfaces share
// the selected cuts. A short circular arc remains a smooth band.
export function deckSections(guide: Guide) {
  const points = guide.nodes
  const spine = [points[0]]
  let i = 0
  while (i < points.length - 1) {
    const p = points[i]
    let j = Math.min(points.length - 1, i + 10)
    while (j > i + 1) {
      const q = points[j],
        l = q.d - p.d
      const k = (q.x - p.x) / l,
        h = (q.z - p.z) / l,
        g = (q.y - p.y) / l
      // Bound endpoint tangent error too, including an S-bend
      // centred exactly on a test station.
      if (
        Math.max(
          Math.abs(k - p.c),
          Math.abs(k - q.c),
          Math.abs(h - p.s),
          Math.abs(h - q.s),
          Math.abs(g - p.grade),
          Math.abs(g - q.grade),
        ) *
          l >
        0.06
      ) {
        j--
        continue
      }
      let error = 0
      for (let m = i + 1; m < j; m++) {
        const r = points[m],
          d = r.d - p.d
        error = Math.max(
          error,
          (r.x - p.x - k * d) ** 2 + (r.y - p.y - g * d) ** 2 + (r.z - p.z - h * d) ** 2,
        )
      }
      if (error <= 0.015 ** 2) break
      j--
    }
    spine.push(points[j])
    i = j
  }
  return spine
}

export function deck(guide: Guide, shoe = 1.859) {
  const work = new Works(),
    spine = deckSections(guide)
  const w = deckHalf
  sweep(work, spine, [
    [-w, -0.418, slate],
    [w, -0.418, silver],
    [w, -0.778, oxide],
    [w - 0.095, -0.987, blue],
    [w - 0.136, -1.291, iron],
    [w - 0.461, -1.462, slate],
    [3.169, -1.728, blue],
    [2.626, -2.18, iron],
    [-2.626, -2.18, blue],
    [-3.169, -1.728, slate],
    [-w + 0.461, -1.462, iron],
    [-w + 0.136, -1.291, blue],
    [-w + 0.095, -0.987, oxide],
    [-w, -0.778, silver],
  ])
  for (const side of [-1, 1])
    for (const hand of [-1, 1]) {
      const x = side * gauge + hand * shoe
      sweep(work, spine, [
        [x - 0.245, 0, silver],
        [x + 0.245, 0, slate],
        [x + 0.286, -0.055, blue],
        [x + 0.286, -0.136, iron],
        [x + 0.218, -0.167, iron],
        [x + 0.218, -0.336, blue],
        [x + 0.363, -0.43, iron],
        [x - 0.363, -0.43, blue],
        [x - 0.218, -0.336, iron],
        [x - 0.218, -0.167, iron],
        [x - 0.286, -0.136, blue],
        [x - 0.286, -0.055, slate],
      ])
    }
  // A walkable evacuation and cable spine between the train envelopes.
  sweep(work, spine, [
    [-0.928, -0.13, slate],
    [0.928, -0.13, brass],
    [0.957, -0.233, blue],
    [0.821, -0.418, iron],
    [-0.821, -0.418, blue],
    [-0.957, -0.233, brass],
  ])
  return work
}
