import { metal } from '../../port/metalwork'
import { Y, type V } from '../../vessel/geometry'
import { type Patch, clinker, concrete, mortar, lime, felt, paper, sides } from './vergeKit.ts'

const dock = [0x535d39, 0x6b753a, 0x536332, 0x738352, 0x526137, 0x415337].map(c => metal.grit(c))
const agave = [0x897947, 0x76713b, 0x845d35, 0x8b8054, 0x514633, 0x65623d].map(c => metal.grit(c))

// Leaves grow from the root crown in a staggered spiral. A recessed midrib
// makes two rustling planes. Long dock leaves sag over the paver, short
// scrub leaves point up from the fissure and dry at the tips.
function crown(p: Patch, x: number, z: number, scale: number, seed: number) {
  const { t, dry, fine, random } = p
  const colors = dry ? agave : dock
  const height = (dry ? .297 : .351) * scale
  const runs = dry ? 12 : 8
  const index = seed * 289
  const centre: V = [x, 0, z]
  for (let i = 0; i < (fine ? runs + 6 : runs); i++) {
    const key = index + i * 8
    const a = i * 2.399963 + random(key) * .61 + seed
    const bend = (random(key + 1) - .5) * (dry ? .232 : .647)
    const length = height * (.73 + .46 * random(key + 2))
    const reach = height * (.3 + .51 * random(key + 3))
    const fall = length * (dry ? .23 + .49 * random(key + 4) : .42 + .64 * random(key + 4))
    const blade = scale * (dry ? .009 : .026) * (.5 + .79 * random(key + 5))
    const color = colors[Math.floor(random(key + 6) * colors.length)]
    const leaf = (u: number, hand: number): V => {
      if (u === 0) return centre
      const f = a + u * bend
      const taper = u === 1 ? 0 : Math.pow(Math.sin(u * Math.PI), dry ? .6 : .86)
      const w = blade * hand * taper * (hand < 0 ? 1.23 : .93)
      const s = Math.sin(f), c = Math.cos(f), r = u * reach
      return [x + c * r - s * w, .029 + u * (length - u * u * fall) + Math.abs(w) * .32,
        z + s * r + c * w]
    }
    // Even the outermost sweep must come back to the fissure, never
    // through the walk on its far side. Pin both ends of each rib.
    const n = fine ? (dry ? 4 : 6) : 3
    for (let j = 0; j < n; j++) {
      const u = j / n, v = (j + 1) / n
      const m = dry && j === n - 1 ? agave[2] : color
      const halves = fine ? sides : [1]
      for (const side of halves) {
        const a = leaf(u, fine ? 0 : -1), b = leaf(u, side)
        const c = leaf(v, side), d = leaf(v, fine ? 0 : -1)
        if (j && j < n - 1) paper(p, a, b, c, d, m, colors[5])
        else {
          const verts = j ? [a, b, c] : [a, c, d]
          t.face(verts, m, Y)
          t.face(verts, colors[5], [0, -1, 0])
        }
      }
    }
  }
  // A few seeded stems rise above the leaf blades. Adjacent crowns have
  // different habit and scale, without a cluster of identical tiny trees.
  const n = dry ? 3 : 2
  for (let i = 0; i < n; i++) {
    const u = seed + i * 2.399963, q = height * (1.23 + random(index + i + 180) * .57)
    const c = Math.cos(u) * height * .304, s = Math.sin(u) * height * .304
    const at = (f: number): V => [x + f * f * c, .003 + q * f, z + f * f * s]
    const parts = fine ? 3 : 1
    for (let j = 1; j <= parts; j++) t.pipe(colors[2], at((j - 1) / parts), at(j / parts), fine ? .0028 : .004, 4)
    if (!fine) continue
    for (let j = 0; j < 8; j++) {
      const f = .69 + j * .042
      const a = u + j * 2.399963, [b, h, d] = at(f)
      const o: V = [b + Math.sin(a) * .044 * scale, h + .034 * scale, d + Math.cos(a) * .044 * scale]
      t.pipe(colors[3], [b, h, d], o, .002, 3)
      t.pipe(dry ? lime : colors[1], o, [o[0] + .007, o[1] + .022 * scale, o[2] + .008], .0053 * scale, 5)
    }
  }
}

// A single crack graph defines both lips and the dark saturated cavity.
// The halves have different levels and individual corner losses. Paving
// follows the layout of the walk with no random cant on intact sections.
export function rootHeave(p: Patch) {
  const { t, fine, dry, edition, random, particle } = p
  const count = 9 + edition, start = -.863, run = 1.68
  const pattern = Array.from({ length: count + 1 }, (_, i) => {
    const u = i / count
    const x = start + run * u
    const z = (random(50 + i) - .5) * .121 + (u - .5) * (.125 + .29 * random(67))
    const gap = .004 + Math.sin(u * Math.PI) ** 2 * (.018 + .047 * random(81 + i))
    return { x, z, gap }
  })
  const soil = metal.grit(dry ? 0x493727 : 0x282820)
  for (const side of sides) {
    const material = dry ? (side === 1 ? clinker : metal.grit(0x836e5c)) : (side === 1 ? concrete : metal.grit(0x646662))
    const lip = pattern.map(({ x, z, gap }, i): V =>
      [x, .016 + random(383 + side * 73 + i) * .017 + .024 * gap / .065, z + side * gap])
    const sill = pattern.map(({ x }, i): V => [x, .008, side * (.289 + .016 * random(311 + i))])
    const floor = (a: V): V => [a[0], 0, a[2]]
    for (let j = 0; j < count; j++) {
      const a = lip[j], b = lip[j + 1], q = sill[j], r = sill[j + 1]
      const c: V = [0, 0, -side]
      t.face([a, b, q], material, Y)
      t.face([b, r, q], material, Y)
      t.face([floor(a), a, b, floor(b)], dry ? mortar : felt, c)
      t.face([floor(q), q, r, floor(r)], material, [0, 0, side])
      for (const k of [j === 0 ? 0 : -1, j === count - 1 ? count : -1]) if (k !== -1) {
        t.face([floor(lip[k]), lip[k], sill[k], floor(sill[k])], mortar, [k ? 1 : -1, 0, 0])
      }
      if (side === 1) {
        const at = (i: number, s: number): V => [pattern[i].x, .009, pattern[i].z + s * pattern[i].gap]
        t.face([at(j, -1), at(j, 1), at(j + 1, 1), at(j + 1, -1)], soil, Y)
      }
    }
  }
  // One mature clump with two much smaller neighbours, plus spalled
  // stone following the joint and a light scatter into the gutter.
  const clumps = [
    [[2, .48], [4, 1], [count - 1, .34]],
    [[3, .68], [4, .37], [6, .41], [8, .74]],
    [[2, .84], [3, .64], [4, .21]],
  ]
  for (const [i, scale] of clumps[edition]) {
    const a = pattern[i]
    crown(p, a.x, a.z, scale, i + 23 * edition)
  }
  const rock = [clinker, mortar, lime, concrete, soil]
  const n = fine ? 71 : 12
  for (let j = 0; j < n; j++) {
    const a = pattern[Math.floor(random(610 + j) * count)]
    const x = a.x + .13 * random(784 + j)
    const r = .009 + .033 * random(923 + j) ** 2
    const z = j % 3 ? a.z - .073 + .146 * random(1035 + j) : (j % 2 ? 1 : -1) * (.32 + .121 * random(1140 + j))
    particle(x, z, r, (j % 3 ? .024 : .011) + r * .92, j + 1274, rock[j % rock.length])
  }
}
