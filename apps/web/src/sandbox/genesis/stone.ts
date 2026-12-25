import { add, bell, child, clamp, cross, dot, draw, fractal, heading, log2, mix, noise, rise, smooth, turn, unit, type Key, type P } from './exact.ts'
import type { Rock, Tone } from './world.ts'

// A stone is a piece of the bedrock it came from: a block between cracks,
// then broken, then worn. Its hull is one closed formula, so a landing leg on
// the host and a picture in the browser agree on where the stone is.

/** The rock below a place, shared by the terrain, cliffs and stones. */
export type Bedrock = { rock: Rock; bed: P; crackA: P; crackB: P; key: Key }
export type Stone = {
  key: Key
  rock: Rock
  /** Half-spaces: unit normal and distance, in metres. */
  planes: { n: P; h: number }[]
  /** 0 fresh and sharp, 1 rounded by a long way down a river. */
  worn: number
  /** Largest distance from the middle to a plane. */
  size: number
  bed: P
}

/** `span`: how large the block may be, `travel`: how far it was carried in
 * units of its own wear, `falls`: how often it broke on the way. */
export function stone(b: Bedrock, key: Key, span: number, travel: number, falls: number): Stone {
  const planes: Stone['planes'] = []
  // Beds are close together in thin-bedded rock, so shale gives plates.
  const flat = mix(0.85, 0.2, b.rock.bedded * (0.55 + 0.45 * draw(key, 0)))
  const long = 0.72 + 0.5 * draw(key, 1)
  const put = (n: P, h: number, i: number, loose: number) =>
    planes.push({ n: unit(add(n, heading(child(key, 700 + i), 0), loose)), h: h * span * 0.5 })
  const sets: [P, number][] = [
    [b.bed, flat],
    [b.crackA, long],
    [b.crackB, 1.05 - 0.35 * draw(key, 2)],
  ]
  sets.forEach(([n, h], i) => {
    // Opposite faces belong to two cracks, each a little off its family.
    put(n, h * (0.82 + 0.36 * draw(key, 10 + i)), i * 2, i ? 0.13 : 0.05)
    put([-n[0], -n[1], -n[2]], h * (0.82 + 0.36 * draw(key, 20 + i)), i * 2 + 1, i ? 0.13 : 0.05)
  })
  // Breaks take off what sticks out most, so they cut corners.
  const breaks = Math.floor(falls + draw(key, 3))
  for (let i = 0; i < breaks; i++) {
    let best: P = [0, 1, 0],
      far = 0
    for (let t = 0; t < 7; t++) {
      const d = heading(child(key, 100 + i), t * 2)
      const r = hull(planes, d, 0)
      if (r > far) {
        far = r
        best = d
      }
    }
    planes.push({ n: unit(add(best, heading(child(key, 100 + i), 20), 0.45)), h: far * (0.62 + 0.24 * draw(child(key, 100 + i), 30)) })
  }
  const worn = clamp(1 - 1 / (1 + travel * mix(0.6, 1.8, 1 - clamp(log2(b.rock.cohesion_pa / 5e4) / 6))))
  return { key, rock: b.rock, planes, worn, size: Math.max(...planes.map((p) => p.h)), bed: b.bed }
}
/** Distance from the middle to the surface. A sum of 32nd powers is a block
 * with barely broken edges, a sum of squares is a pebble. Both roots are plain
 * square roots, which every machine rounds the same way. */
export function hull(planes: Stone['planes'], d: P, worn: number) {
  let sharp = 0,
    round = 0
  for (const { n, h } of planes) {
    const q = dot(n, d) / h
    if (q <= 0) continue
    const q2 = q * q,
      q4 = q2 * q2,
      q8 = q4 * q4,
      q16 = q8 * q8
    round += q2
    sharp += q16 * q16
  }
  for (let i = 0; i < 5; i++) sharp = Math.sqrt(sharp)
  return 1 / mix(sharp, Math.sqrt(round), worn)
}
/** Fine form on the hull, for the eye only: at most 7% of the size. */
export function relief(s: Stone, d: P, r: number) {
  const { rock, key, size } = s
  const p: P = [d[0] * r, d[1] * r, d[2] * r]
  const q = 1 / size
  const fresh = 1 - s.worn
  // Hard beds stand out, soft ones wear back.
  const bed = dot(p, s.bed) * q
  const wavy = bed + 0.05 * noise(key, p[0] * q * 1.3, p[1] * q * 1.3, p[2] * q * 1.3)
  const beds = rock.bedded * (0.6 * noise(key, wavy * 7, 0.5, 0.5) + 0.55 * noise(key, wavy * 19, 3.5, 0.5))
  // Rough break: large shells in glass, grains in sand and crystals.
  const shells = Math.abs(noise(key, p[0] * q * 1.9 + 7, p[1] * q * 1.9, p[2] * q * 1.9))
  const grit = fractal(child(key, 5), p[0] * q * 4, p[1] * q * 4, p[2] * q * 4, 5, 0.55)
  let h = 0.05 * beds * (0.4 + 0.6 * fresh) + 0.045 * grit * (0.35 + 0.65 * fresh) - 0.05 * shells * (rock.grain === 'glass' ? 1 : 0.4) * fresh
  // Liquid that dissolves rock leaves round pits.
  if (rock.dissolves > 0.1) h -= 0.09 * rock.dissolves * smooth(noise(key, p[0] * q * 3.1, p[1] * q * 3.1 + 9, p[2] * q * 3.1) * 3 - 0.6)
  if (rock.grain === 'glass') h -= 0.02 * smooth(noise(key, p[0] * q * 15, p[1] * q * 15, p[2] * q * 15) * 5 - 1.2)
  return clamp(h, -0.07, 0.07) * size
}
export function shape(s: Stone, rings: number) {
  // A cube pushed out to a ball: even cells and no poles.
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = [],
    part: number[] = []
  const faces: [P, P, P][] = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  ]
  const at = (d: P): P => {
    const r = hull(s.planes, d, s.worn)
    const k = r + relief(s, d, r)
    return [d[0] * k, d[1] * k, d[2] * k]
  }
  for (const [n, u, v] of faces) {
    const first = positions.length / 3
    for (let j = 0; j <= rings; j++)
      for (let i = 0; i <= rings; i++) {
        const a = Math.fround(((i / rings) * 2 - 1) * 1),
          b = (j / rings) * 2 - 1
        const f = (x: number) => x * (1.27 - 0.27 * x * x)
        const d = unit(add(add(n, u, f(a)), v, f(b)))
        const p = at(d),
          e = 0.6 / rings
        const t = unit(cross(n, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]).every((x) => Math.abs(x) < 1e-6) ? u : cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
        const w = cross(d, t)
        const pa = at(unit(add(d, t, e))),
          pb = at(unit(add(d, w, e)))
        let m = unit(cross(add(pa, p, -1), add(pb, p, -1)))
        if (dot(m, d) < 0) m = [-m[0], -m[1], -m[2]]
        positions.push(...p)
        normals.push(...m)
        part.push(i / rings)
        if (i && j) {
          const k = first + j * (rings + 1) + i
          indices.push(k, k - 1, k - rings - 1, k - 1, k - rings - 2, k - rings - 1)
        }
      }
  }
  return { positions, normals, indices, part }
}
/** Colour at a point: minerals, beds, weathered skin, and lichen where there
 * is air, light and a little moisture. */
export function skinOf(s: Stone, p: P, n: P, place: { skin: number; moist: number; life: number }): Tone {
  const { rock, key, size } = s
  const q = 1 / size
  const bed = dot(p, s.bed) * q
  const band = rock.bedded * (0.5 * noise(key, bed * 7, 0.5, 0.5) + 0.5 * noise(key, bed * 19, 3.5, 0.5))
  const old = clamp(place.skin * (0.75 + 0.9 * fractal(child(key, 8), p[0] * q * 2, p[1] * q * 2, p[2] * q * 2, 4)) + 0.2 * s.worn)
  // Crystals: a few light and dark minerals, in their own proportions.
  const c = rock.grain === 'crystal' ? noise(child(key, 9), p[0] * 95, p[1] * 95, p[2] * 95) : 0.3 * noise(child(key, 9), p[0] * 60, p[1] * 60, p[2] * 60)
  const speck = 1 + 0.55 * c + 0.3 * band + 0.22 * bell(key, 60) * 0.5
  const vein = rise(0.035 - Math.abs(noise(child(key, 12), p[0] * q * 0.8, p[1] * q * 0.8, p[2] * q * 0.8)), 0, 0.02) * (draw(key, 61) < 0.22 ? 1 : 0)
  let out = [0, 1, 2].map((i) => mix(mix(rock.tone[i], rock.skin[i], old) * speck, 0.6, vein * 0.8))
  const l = fractal(child(key, 13), p[0] * 9, p[1] * 9, p[2] * 9, 4)
  const lichen = place.life * smooth((l + 0.16 * n[1] - 0.17 + 0.22 * draw(key, 62)) * 9)
  const kind = noise(child(key, 14), p[0] * 5, p[1] * 5, p[2] * 5)
  const tones: Tone = kind > 0.22 ? [0.5, 0.27, 0.03] : kind > -0.05 ? [0.36, 0.38, 0.31] : [0.2, 0.24, 0.11]
  out = out.map((v, i) => mix(v, tones[i], lichen * 0.8))
  const moss = place.life * place.moist * smooth((n[1] - 0.45 + 0.8 * l) * 2.4)
  out = out.map((v, i) => mix(v, [0.045, 0.075, 0.012][i] * (1 + l), moss))
  return out.map((v) => Math.max(0.004, v)) as unknown as Tone
}
/** Cracks of the bedrock at a place. They change slowly with distance. */
export function bedrock(key: Key, rock: Rock, dip: number, x: number, z: number): Bedrock {
  const k = child(key, 11)
  const a = 6.283185 * (0.3 + 0.35 * noise(k, x / 5000, 7.7, z / 5000)),
    bed = unit([dip * 0.8 + 0.1 * noise(k, x / 900, 1.2, z / 900), 1, dip * 0.6 + 0.1 * noise(k, x / 900, 8.2, z / 900)])
  const crackA = unit(turn(unit(cross(bed, [0, 0, 1])), bed, a))
  const crackB = unit(turn(crackA, bed, 1.35 + 0.35 * noise(k, x / 3000, 3.3, z / 3000)))
  return { rock, bed, crackA, crackB, key: k }
}
