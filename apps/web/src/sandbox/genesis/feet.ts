import { plates } from './bark.ts'
import { add, bell, child, clamp, cos, cross, dot, draw, rise, sin, unit, type Key, type P } from './exact.ts'
import type { Genome } from './genome.ts'
import { shows, type Sheet } from './quads.ts'
import { strand } from './vines.ts'

// Where a trunk meets the ground. Wood grows most where it is pulled hardest,
// so a trunk widens into a rib over each main root. The roots leave the ribs,
// wander, fork, and sink below the soil. Heights here are above the ground
// right under each point: the shader in `spray.ts` lays them on the slope.

type Ring = { p: P; n: P }[]
type Foot = {
  key: Key
  genome: Genome
  /** Middle and radius of the trunk at the ground. */
  at: P
  radius: number
  /** The lowest ring drawn of the trunk, its first point once more at the end. */
  ring: Ring
  own: number
  tone: number
  fine: boolean
  /** Height of the whole tree. */
  tall: number
  /** Bark plates around the trunk, and along it for each metre. */
  around: number
  rows: number
}

/** Heights of the rings below the trunk, in radii of it. */
const rings = { fine: [3.4, 2, 1.15, 0.6, 0.22, -0.4], coarse: [1.2, 0.3, -0.5] }

/** Fallen leaves lie this deep between roots, which stand out of them. */
const litter = 0.035

export function feet(out: Sheet, f: Foot) {
  const { key, radius: R, at, ring, own, tone, fine } = f
  const { put } = out
  const many = ring.length - 1,
    sides = many * 2
  const middle = ring.slice(0, many).reduce((s, v) => add(s, v.p, 1 / many), [0, 0, 0] as P)
  const top = middle[1] - at[1]
  if (top <= 0.2 * R) return
  // Roots under water get no air. The foot of a tree that stands in it swells.
  const swollen = 1 + 2.2 * rise(f.genome.wet, 0.86, 0.97) * (1 - f.genome.stilts)
  // Twice as many corners as the trunk has: every second one halves a side.
  const above: P[] = [],
    ways: P[] = []
  for (let k = 0; k < sides; k++) {
    const a = ring[k >> 1].p,
      b = ring[(k >> 1) + 1].p
    const p = k % 2 ? add(a, add(b, a, -1), 0.5) : a
    above.push(p)
    ways.push(unit([p[0] - middle[0], 0, p[2] - middle[2]]))
  }
  // Main roots, spread around with unequal gaps, each over a corner.
  const count = Math.min(many, 5 + Math.floor(4 * draw(key, 300)))
  const turn = draw(key, 301)
  const roots = Array.from({ length: count }, (_, j) => ({
    corner: Math.floor(((j + turn + 0.32 * bell(key, 310 + j)) / count) * sides + sides) % sides,
    strong: 0.4 + 0.75 * draw(key, 330 + j),
  }))
  const rib = (k: number) => {
    let most = 0
    for (const r of roots) {
      const d = Math.abs(((k - r.corner + sides * 1.5) % sides) - sides / 2) * (18 / sides)
      most = Math.max(most, r.strong * Math.exp(-0.55 * d * d))
    }
    return most
  }
  const heights = (fine ? rings.fine : rings.coarse).map((h) => h * R).filter((h) => h < 0.92 * top)
  const grid: P[][] = [above]
  for (const h of heights) {
    const t = clamp(h / top),
      low = Math.max(0, h) / R
    grid.push(
      above.map((p, k) => {
        const c = add(at, add(middle, at, -1), t),
          r = Math.hypot(p[0] - middle[0], p[2] - middle[2])
        const wide =
          r * (1 + 0.16 * (1 - t)) +
          R * (0.42 * swollen * Math.exp((-1.5 / swollen) * low) + 0.95 * rib(k) * Math.exp((-1.3 / swollen) * low)) * (1 - t * t)
        return [c[0] + ways[k][0] * wide, at[1] + h, c[2] + ways[k][2] * wide] as P
      }),
    )
  }
  const normal = (m: number, k: number): P => {
    if (!m) return k % 2 ? unit(add(ring[k >> 1].n, ring[(k >> 1) + 1].n)) : ring[k >> 1].n
    const row = grid[m],
      n = cross(
        add(grid[Math.min(grid.length - 1, m + 1)][k], grid[m - 1][k], -1),
        add(row[(k + 1) % sides], row[(k + sides - 1) % sides], -1),
      )
    return unit(dot(n, ways[k]) < 0 ? [-n[0], -n[1], -n[2]] : n)
  }
  const normals = grid.map((row, m) => row.map((_, k) => normal(m, k)))
  const long = top + 0.5 * R,
    marks = Math.max(1, f.rows * long)
  for (let m = 1; m < grid.length; m++)
    for (let k = 0; k < sides && out.left() > 0; k++) {
      const e = (k + 1) % sides
      const v = (q: number) => clamp((grid[q][k][1] - at[1] + 0.5 * R) / long)
      put(grid[m][k], normals[m][k], shows.bark, tone, k / sides, v(m), own, f.around, marks / 32)
      put(grid[m][e], normals[m][e], shows.bark, tone, (k + 1) / sides, v(m), own, f.around, marks / 32)
      put(
        grid[m - 1][e],
        normals[m - 1][e],
        shows.bark,
        tone,
        (k + 1) / sides,
        v(m - 1),
        own,
        f.around,
        marks / 32,
      )
      put(
        grid[m - 1][k],
        normals[m - 1][k],
        shows.bark,
        tone,
        k / sides,
        v(m - 1),
        own,
        f.around,
        marks / 32,
      )
    }
  roots.forEach((r, j) => {
    const own = child(key, 340 + j),
      way = ways[r.corner]
    const length = Math.min(3.2, R * (5 + 6 * draw(own, 0)) * (0.5 + 0.6 * r.strong))
    root(
      own,
      add(at, way, 0.8 * R),
      Math.atan2(way[2], way[0]),
      length,
      0.58 * R * r.strong,
      R * r.strong,
      true,
    )
  })
  // Or its roots leave the trunk above the water and arch down into the mud.
  const stilts = Math.round((fine ? 34 : 12) * f.genome.stilts)
  for (let j = 0; j < stilts; j++) {
    const own = child(key, 500 + j),
      high = f.tall * (0.03 + 0.17 * draw(own, 0)) * f.genome.stilts,
      way = 6.283185 * ((j + draw(own, 1)) / stilts),
      out_ = high * (0.7 + 0.8 * draw(own, 2)) + R,
      steps = fine ? 7 : 4
    strand(
      out,
      own,
      Array.from({ length: steps + 1 }, (_, i): P => {
        const s = i / steps,
          r = out_ * (1 - (1 - s) ** 2) * 0.96 + 0.04 * out_ * s
        return [at[0] + cos(way) * r, at[1] + high * (1 - s * s) - 0.5 * s ** 4, at[2] + sin(way) * r]
      }),
      (t) => R * (0.34 - 0.14 * t) * (0.7 + 0.6 * draw(own, 3)),
      tone,
    )
  }
  /** An arch over the ground that sinks into it. `high` is its height at the
   * trunk, `wide` half its width there. */
  function root(
    key: Key,
    from: P,
    heading: number,
    length: number,
    wide: number,
    high: number,
    forks: boolean,
  ) {
    const outward = heading
    const steps = fine ? (forks ? 10 : 6) : 3,
      across = fine ? 4 : 2
    const [around, rows] = plates(f.genome, Math.max(0.01, 1.3 * wide), 0.5 * length)
    const own = Math.floor(draw(key, 80) * 65535)
    let p = from,
      last: Ring | undefined
    const split = 2 + Math.floor(draw(key, 1) * 3)
    for (let i = 0; i <= steps; i++) {
      // Shorter steps by the trunk, where the root bends down.
      const s = (i / steps) ** 1.35,
        next = ((i + 1) / steps) ** 1.35
      const half = wide * (1.12 - s) ** 0.8 * (1 + 0.16 * bell(key, 20 + i))
      const crest =
        high * Math.exp(-6 * s) +
        wide * (0.62 * (1 - s) - 0.42 * s * s + (s > 0.15 ? 0.16 * bell(key, 40 + i) : 0)) +
        litter * (1 - s)
      const side: P = [-sin(heading), 0, cos(heading)],
        ahead: P = [cos(heading), 0, sin(heading)]
      const foot = -0.35 * wide - 0.01
      const now: Ring = []
      for (let k = 0; k <= across; k++) {
        const q = (2 * k) / across - 1
        const y = crest > foot ? foot + (crest - foot) * (1 - Math.abs(q) ** 2.4) : crest
        const skew = 0.22 * bell(key, 60 + i) * (1 - q * q)
        now.push({
          p: add([p[0], from[1] + y, p[2]], side, half * (q + skew)),
          n: unit([side[0] * q + ahead[0] * 0.12, 1.02 - Math.abs(q), side[2] * q + ahead[2] * 0.12]),
        })
      }
      if (last)
        for (let k = 0; k < across && out.left() > 0; k++) {
          const t0 = ((i - 1) / steps) ** 1.35
          put(last[k].p, last[k].n, shows.bark, tone, k / across, t0, own, around / 2, rows / 32)
          put(
            last[k + 1].p,
            last[k + 1].n,
            shows.bark,
            tone,
            (k + 1) / across,
            t0,
            own,
            around / 2,
            rows / 32,
          )
          put(
            now[k + 1].p,
            now[k + 1].n,
            shows.bark,
            tone,
            (k + 1) / across,
            s,
            own,
            around / 2,
            rows / 32,
          )
          put(now[k].p, now[k].n, shows.bark, tone, k / across, s, own, around / 2, rows / 32)
        }
      last = now
      if (forks && fine && i === split) {
        const turned = heading + (draw(key, 2) < 0.5 ? -1 : 1) * (0.4 + 0.35 * draw(key, 3))
        root(child(key, 4), p, turned, length * (1 - s) * 0.75, half * 0.72, 0, false)
      }
      p = add(p, ahead, length * (next - s))
      heading += 0.26 * bell(key, 80 + i) + 0.25 * (outward - heading)
    }
  }
}
