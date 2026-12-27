import { metal } from '../../../port/metalwork'
import { add, cross, mul, unit, type Coating, type V } from '../../../vessel/geometry'
import { type Site } from './commons.ts'
import { tint } from './fabric.ts'

const soot = metal.grit(0x393530)
const rust = metal.grit(0x724733)
const scale = metal.grit(0x9f9a87)
const moss = metal.grit(0x4b5242)
const scrape = metal.satin(0x8b877a)

type Deposit = 'rust' | 'runoff' | 'chips' | 'mineral'

// Capillary streaks under steel brackets, chipped paint at exposed edges,
// and efflorescence at the water line. Each strip folds into its own
// substrate and has an irregular wet centre. Surface normals are explicit
// so the pattern can also follow inclined and tangential surfaces.
export function stain(
  s: Site,
  at: V,
  run: V,
  out: V,
  width: number,
  seed: number,
  kind: Deposit,
  stock?: Coating,
) {
  if (!s.fine) return
  const across = unit(cross(out, run))
  const chips = kind === 'chips'
  const paint =
    stock ??
    (chips
      ? scrape
      : kind === 'mineral'
        ? scale
        : kind === 'rust'
          ? rust
          : s.ice
            ? soot
            : s.dry
              ? rust
              : moss)
  const rand = (k: number) => 0.5 + 0.499 * Math.sin(k * 89.719 + seed * 92.53)
  const count = chips ? 9 : 6
  for (let i = 0; i < count; i++) {
    const u = chips ? 0.087 * i : 0.067 * rand(i + 42)
    const v = chips ? u + 0.034 + 0.111 * rand(i) : i === 2 ? 1 : 0.091 + 0.648 * rand(i)
    const lateral = ((i + 0.32 + rand(i + 63) * 0.61) / count - 0.5) * width
    const w = width * (chips ? 0.16 + 0.25 * rand(13 + i) : 0.047 + 0.043 * rand(11 + i))
    const color = tint(paint, 22 * (rand(27 + i) - 0.5))
    const offset = 0.00078 + i * 0.000035
    const p = (t: number, x: number, h: number) =>
      add(
        add(at, mul(run, u + (v - u) * t)),
        add(mul(out, h), mul(across, lateral + w * x + Math.sin(t * 8 + i * 6) * w * 0.18)),
      )
    let a = p(0, -0.43, -0.0004),
      b = p(0, 0.49, -0.0004)
    for (let k = 1; k <= 5; k++) {
      const r = k / 5
      const h = k === 5 ? -0.0004 : offset
      const c = p(r, (0.299 + 0.341 * rand(i + 38 * k)) * (1 - r * 0.64), h)
      const d = p(r, -(0.232 + 0.343 * rand(i + 25 * k)) * (1 - r * 0.64), h)
      s.g.face([a, b, c, d], color, out)
      a = d
      b = c
    }
  }
}
