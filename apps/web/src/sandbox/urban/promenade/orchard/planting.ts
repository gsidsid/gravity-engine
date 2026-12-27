import { metal } from '../../../port/metalwork'
import { type V } from '../../../vessel/geometry'
import { noise } from '../../../citykit/civic/wear'
import { branchlet } from '../../roofline/setback/living/limbs'
import { leaf, mix, twig } from '../../roofline/setback/living/foliage'
import { type Site, at, soil } from './bank'
import { bud } from './pollards'

const blade = {
  alpine: [0x526b36, 0x657b45, 0x416345, 0x89904b],
  badlands: [0x77774c, 0x737955, 0x666946, 0x9a8c55],
  ice: [0x577068, 0x4e6564, 0x3f5754, 0x81918d],
}
const flower = {
  alpine: [0xcfbaa1, 0xc39272],
  badlands: [0xb96037, 0xdf9543],
  ice: [0xaeb7b4, 0x8c948c],
}
const wood = metal.grit(0x43352a),
  pollen = metal.grit(0x99704b)

// Draw the roots in measured drifts along the bed, leaving a clear
// margin at the heat line, light wells and the pollard root flares.
function root(s: Site, x: number, k: number): V {
  const { b, f } = at(s, x)
  return [x, soil - 0.009, Math.max(b + (s.ice ? 0.577 : 0.458), Math.min(f - 0.398, f + (b - f) * k))]
}

function bush(s: Site, p: V, key: number, open: boolean) {
  const { fine, dry, ice, theme, mid, w, d } = s
  const h = (open ? 0.59 : 0.824) * (0.887 + noise(27.93 * key) * 0.41) * (ice ? 0.563 : 1)
  const n = fine ? (ice ? 3 : 4) : mid ? 3 : 1
  for (let i = 0; i < n; i++) {
    const a = key + i * 2.4
    const stem = bud(
      p,
      a,
      (ice ? 0.694 : 1) * (0.131 + 0.141 * noise(a)),
      h * (0.343 + 0.217 * noise(17 * a)),
    )
    const ang = 0.521 * Math.cos(2.82 * a)
    const reach = dry ? 0.313 : ice ? 0.153 : 0.251
    if (!mid) {
      const tip = bud(p, a, reach, h)
      branchlet(w, theme, p, tip, 0.401, ang, 2, 0)
      continue
    }
    twig(d, wood, p, stem, 0.027)
    for (let j = 0; j < (fine ? 6 : 3); j++) {
      const b = a + j * 2.393
      const rise = h * (0.51 + noise(a) * 0.186 - j * 0.079)
      const tip = bud(stem, b, reach * (0.532 + 0.499 * noise(3 * b)), rise)
      const light = (open ? 2 : 1) + (j === 0 ? 2 : j % 2)
      branchlet(
        w,
        theme,
        stem,
        tip,
        fine ? 0.13 : 0.202,
        ang + 0.767 * Math.sin(8.48 * b),
        light,
        fine && j !== 3 ? 0.033 + 0.037 * noise(key + 3 * i) : 0,
      )
    }
  }
}

// Under the trees the sedges open into low fans. On hot stone the
// older blades unwind further than the short leaves at the crown.
function tuft(s: Site, p: V, seed: number, tall: boolean) {
  const { ice, dry, fine, theme, d } = s
  const hue = blade[theme]
  const h = (tall ? 0.433 : 0.327) * (0.772 + noise(seed) * 0.557) * (ice ? 0.556 : 1)
  const count = fine ? (ice ? 7 : 9) : 2
  for (let i = 0; i < count; i++) {
    const a = seed + i * 2.4
    const age = i / (count - 1)
    const run = (0.064 + 0.237 * age) * (ice ? 0.721 : 1)
    const up = h * (1 - 0.83 * age) * (0.81 + 0.316 * noise(2.71 * a))
    const stock = metal.grit(hue[(i + Math.floor(13 * noise(seed))) % 4])
    if (!fine)
      branchlet(s.w, theme, p, bud(p, a, 0.222, 0.81 * h), 0.142, 0.954 * Math.cos(a), 1 + i, 0)
    else
      leaf(
        d,
        p,
        a,
        run,
        up,
        ice ? 0.019 : dry ? 0.043 : 0.022,
        h * (dry ? 0.093 : ice ? 0.157 : 0.343),
        stock,
        i < 5 ? 1 : 0,
      )
  }
  if (!fine || !tall || ice) return
  // A few flowering stalks above the oat grass or the agave. The
  // flowers sit on short side pedicels at the end of the stem.
  const tip = bud(p, seed, 0.137, h * 1.573)
  const petal = metal.grit(flower[theme][noise(seed * 39) > 0.541 ? 1 : 0])
  twig(d, pollen, p, tip, 0.009)
  for (let i = 0; i < 4; i++) {
    const at = mix(p, tip, 0.624 + i * 0.119)
    const a = seed + i * 2.39
    const head = bud(at, a, 0.067 - 0.011 * i, 0.059)
    twig(d, pollen, at, head, 0.0053)
    for (let j = 0; j < 3; j++)
      leaf(d, head, a + 2.094 * j, 0.034, 0.031 + 0.014 * Math.sin(j + a), 0.015, 0.009, petal, 0)
  }
}

// Old crowns send out runners. Work across a drift of these fans first,
// then set a handful of taller specimens above them. Do not let the
// clump, even at its broadest, grow through the seats or light wells.
function runners(s: Site) {
  if (!s.mid) return
  const { w, theme, dry, ice, fine, p, rows } = s
  const lo = rows[0].x + 0.48,
    hi = rows[rows.length - 1].x - 0.48
  let id = 0
  for (let u = lo; u < hi; u += 0.16 + 0.193 * noise(7.357 * u)) {
    const x = u + 0.083 * Math.sin(u * 19.1)
    const hollow = at(s, x)
    const edge = Math.max(at(s, x - 0.31).b, at(s, x + 0.31).b, hollow.b) + (ice ? 0.58 : 0.291)
    const back = Math.min(at(s, x - 0.31).f, at(s, x + 0.31).f, hollow.f) - 0.339
    if (back < edge) continue
    // Place short, pale drifts on the windward edge. At the back of the
    // planter the rooted stems hold more moisture and gather into clumps.
    const cover = 0.5 + 0.28 * Math.sin(x * 2.423) + 0.2 * Math.sin(x * 4.19)
    const crowded = noise(x * 49.002) < cover
    const ranks = (crowded ? 2 : 1) + (back - edge > 1.29 ? 1 : 0)
    for (let j = 0; j < ranks; j++) {
      const key = 17.79 * id++ + x
      const offset = (j + 0.152 + 0.708 * noise(key)) / ranks
      const z = edge + (back - edge) * offset
      if (!fine && noise(key * 78) > 0.713) continue
      if (p.trees.some(([a, b]) => Math.hypot(x - a, z - b) < 0.377)) continue
      if (p.lamps.some((t) => Math.abs(t - x) < 0.245)) continue
      if (
        ice &&
        ((cover < 0.38 && !p.shelter.some(([lo, hi]) => x > lo && x < hi)) ||
          noise(17.71 * key) > 0.681)
      )
        continue
      const h =
        (ice ? 0.126 : dry ? 0.184 : 0.257) *
        (0.68 + 0.623 * noise(key * 3) + 0.348 * cover + 0.149 * (1 - offset))
      const base: V = [x, soil - 0.009, z]
      const fans = fine ? (crowded ? 4 : 3) : 2
      for (let i = 0; i < fans; i++) {
        const a = key + 2.399 * i
        const run = (ice ? 0.092 : dry ? 0.124 : 0.159) * (0.42 + noise(a * 5.12))
        const tip = bud(base, a, run, h * (0.75 + 0.38 * noise(a * 3.05)))
        const width = (ice ? 0.101 : dry ? 0.135 : 0.163) * (fine ? 1 : 1.29)
        const light = (i % 2) + (crowded ? 1 : 2) + (noise(a * 0.174) > 0.731 ? 1 : 0)
        branchlet(w, theme, base, tip, width, Math.sin(a) * 0.51, light, fine ? h * 0.124 : 0, true)
      }
    }
  }
}

export function planting(s: Site) {
  runners(s)
  const { p, mid, fine, ice } = s
  for (const [i, [x, k, len, spread]] of p.drifts.entries()) {
    const seed = x * 3.142 + 33.75 * i
    const base = root(s, x, k)
    const sheltered = p.shelter.some(([lo, hi]) => x > lo && x < hi)
    const open = k < 0.42
    if (!mid) {
      // Leave the long views open between the two outer crowns.
      if (p.id === 'glade' && i % 2 === 0) continue
      const n = p.id === 'glade' ? 1 : p.id === 'hedge' ? 6 : i % 2 === 0 ? 1 : 3
      for (let j = 0; j < n; j++)
        bush(s, root(s, x + len * ((j + 0.5) / n - 0.5), k), seed + j * 2.357, open)
      continue
    }
    if (!ice || sheltered || i % 3 === 1) bush(s, base, seed, open)
    const count = fine ? (p.id === 'hedge' ? 12 : p.id === 'grove' ? 11 : 7) : p.id === 'glade' ? 4 : 6
    for (let j = 0; j < count; j++) {
      const a = seed + 2.4 * j
      const u = x + len * ((j + 0.5 + 0.247 * Math.cos(a)) / count - 0.5)
      const { b, f } = at(s, u)
      const side = (j % 2 === 1 ? 1 : -1) * (spread + 0.18) * (0.53 + 0.662 * noise(2.69 * a))
      const atP = root(s, u, k + side / (f - b))
      if (p.trees.some(([x, z]) => Math.hypot(u - x, atP[2] - z) < 0.548)) continue
      tuft(s, atP, a, j === 2 || j === 6)
    }
  }
}
