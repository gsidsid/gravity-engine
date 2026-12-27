import { metal } from '../../../port/metalwork'
import { type V, type Shell, type Coating } from '../../../vessel/geometry'
import { seal, stainless } from './deck'

type At = (x: number, y: number, z: number) => V
const task = metal.optic(0xc6efff)
const amber = metal.optic(0xffcf93)

// y is the underside of a real beam. A recessed lens is the sole
// emissive face so the surveyed lamp throws down, never through the roof.
export function batten(
  t: Shell,
  P: At,
  x: number,
  y: number,
  z: number,
  width: number,
  cool: boolean,
  fine: boolean,
) {
  const at = (u: number, h: number, v: number) => P(x + u, y - h, z + v)
  const w = width * 0.5
  t.beam(seal, at(-w, 0.044, 0), at(w, 0.044, 0), 0.114, 0.201)
  t.face(
    [
      at(0.074 - w, 0.106, -0.052),
      at(w - 0.074, 0.106, -0.052),
      at(w - 0.074, 0.106, 0.052),
      at(0.074 - w, 0.106, 0.052),
    ],
    cool ? task : amber,
    [0, -1, 0],
  )
  if (!fine) return
  for (const j of [-1, 1])
    t.beam(
      stainless,
      at(-w - 0.021, 0.073, j * 0.082),
      at(w + 0.021, 0.073, j * 0.082),
      0.106,
      0.047,
    )
}

// The standing seam is a narrow return with two vertical cheeks. Each
// segment follows the fall of the substrate in local x/z metres.
export function seam(
  t: Shell,
  P: At,
  m: Coating,
  x: number,
  z: number,
  h: number,
  end: number,
  k: number,
  half = 0.045,
) {
  const verge = (u: number, y: number, v: number) => P(x + u, y, v)
  const a = verge(-half, h, z),
    b = verge(half, h, z),
    c = verge(half, k, end),
    d = verge(-half, k, end)
  const lift = ([x, y, z]: V): V => [x, y + 0.055, z]
  const top = [a, b, c, d].map(lift)
  t.face(top, m, [0, 1, 0])
  const right: V = [b[0] - a[0], 0, b[2] - a[2]]
  t.face([b, c, top[2], top[1]], m, right)
  t.face([d, a, top[0], top[3]], m, [-right[0], 0, -right[2]])
}
