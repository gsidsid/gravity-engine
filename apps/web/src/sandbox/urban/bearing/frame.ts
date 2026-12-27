import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Basis, type Vault, down } from '../vaults/station'

type Course = [y: number, left: number, right: number, out: number, cut: number]

// The active elevation is a hole in the casting. A card drawn a few cm
// ahead of a solid face can still alias against it from a distant cockpit.
export function casing(b: Vault, f: Basis, back: number, levels: Course[], finish: Coating[]) {
  const { at, right, normal, opposite, reverse } = f
  const { t, fine } = b
  function ring([y, l, r, d, k]: Course): V[] {
    if (!fine) return [at(l, y, d), at(r, y, d), at(r, y, back), at(l, y, back)]
    return [
      at(l + k, y, d),
      at(r - k, y, d),
      at(r, y, d - k),
      at(r, y, back),
      at(l, y, back),
      at(l, y, d - k),
    ]
  }
  const out = fine
    ? [normal, right, right, reverse, opposite, opposite]
    : [normal, right, reverse, opposite]
  let a = ring(levels[0])
  // In the distance the thicker lift shaft already encloses the back
  // (4.11 m) and foot (7.43 m) of the exchange, including both returns.
  // The closer, recessed lift drawings need all of these faces.
  if (b.mid) t.face(a, b.iron, down)
  for (let j = 1; j < levels.length; j++) {
    const q = ring(levels[j])
    // The second course is the open, parallel-sided window reveal.
    for (let i = j === 2 ? 1 : 0; i < q.length; i++) {
      if (!b.mid && i === 2) continue
      const k = (i + 1) % q.length
      const trim = fine && (i === 1 || i === 5)
      t.face([a[i], a[k], q[k], q[i]], trim ? b.p.frame : finish[j - 1], out[i])
    }
    a = q
  }
  t.face(a, finish[finish.length - 1], Y)
}

// A steel cassette with its actual grille or illuminated directory as
// the front of the mesh, even when it is too far away for the outer lip.
export function louvre(
  b: Vault,
  f: Basis,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  id: number,
) {
  const { at, normal, right, opposite, plate } = f
  const l = x - w * 0.5,
    r = x + w * 0.5,
    low = y - h * 0.5,
    high = y + h * 0.5
  b.g.sheet(id, 0xd0d3d5, plate(x, y, z, w, h), normal)
  for (const [s, n] of [
    [l, opposite],
    [r, right],
  ] as const)
    b.t.face([at(s, low, z - d), at(s, low, z), at(s, high, z), at(s, high, z - d)], b.p.frame, n)
  for (const [q, n] of [
    [low, down],
    [high, Y],
  ] as const)
    b.t.face([at(l, q, z - d), at(l, q, z), at(r, q, z), at(r, q, z - d)], b.p.frame, n)
}
