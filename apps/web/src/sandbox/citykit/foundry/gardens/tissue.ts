import { add, cross, mul, sub, unit, type V, type Coating, type Shell } from '../../../vessel/geometry'

// An indexed surface can end in a single pole. Keep normals continuous over
// the growing tip and separate on either side of a sharp leaf margin.
type Patch = { p: V; n: V; m: Coating }
export function surface(g: Shell, reversed = false, closed = false) {
  const base = g.pos.length / 3
  const points: Patch[] = []
  let previous: number[] = []
  function tri(a: number, b: number, c: number) {
    if (reversed) [b, c] = [c, b]
    const p = points[a].p
    const n = cross(sub(points[c].p, p), sub(points[b].p, p))
    for (const i of [a, b, c]) points[i].n = add(points[i].n, n)
    g.idx.push(base + a, base + b, base + c)
  }
  function row(values: [V, Coating][]) {
    const next = values.map(([p, m]) => points.push({ p, m, n: [0, 0, 0] }) - 1)
    if (previous.length) {
      const count = Math.max(previous.length, next.length)
      for (let i = 0; i < (closed ? count : count - 1); i++) {
        const j = (i + 1) % count
        if (previous.length === 1) tri(previous[0], next[i], next[j])
        else if (next.length === 1) tri(previous[i], next[0], previous[j])
        else {
          tri(previous[i], next[i], next[j])
          tri(previous[i], next[j], previous[j])
        }
      }
    }
    previous = next
  }
  return {
    row,
    finish() {
      for (const { p, n, m } of points) g.vertex(p, unit(n), m)
    },
  }
}

// These are tints within the same physical stock. The waxy upper cuticle
// and the paler matte underside must keep distinct roughness.
export function pigment([rgb, rough, stock]: Coating, gain: number, gold = 0, wax = 0): Coating {
  const c = (v: number, k: number) => Math.min(255, Math.max(1, Math.round(v * gain + k * gold)))
  return [
    (c((rgb >> 16) & 255, 28) << 16) | (c((rgb >> 8) & 255, 12) << 8) | c(rgb & 255, -8),
    rough - wax,
    stock,
  ]
}

export function bladeSurface(
  g: Shell,
  base: V,
  bearing: number,
  reach: number,
  rise: number,
  arch: number,
  width: number,
  shoulder: number,
  top: Coating,
  underside: Coating,
  dry: boolean,
) {
  const phase = base[0] * 4.55 + base[1] * 8.966 + base[2] * 13.61 + bearing * 1.73
  const ca = Math.cos(bearing),
    sa = Math.sin(bearing)
  const along: V = [ca, 0, sa],
    transverse: V = [-sa, 0, ca]
  const gain = 0.987 + 0.139 * Math.sin(phase)
  const tip = add(base, [reach * ca, rise, reach * sa])
  const segments = width > 0.055 ? 8 : 6
  const variation = 0.22 * Math.sin(phase * 27.41)
  const rich = width > 0.032
  // A wide succulent can be broader than its minimum radius of curvature.
  // Transport a single frame along its chord, limiting the vertical component
  // so the margin remains monotone even on a recurved, pendant tip.
  const reverse = Math.max(0, 4 * Math.abs(arch) - Math.abs(rise))
  const lift = reverse
    ? Math.sign(rise) * Math.min(Math.abs(rise), (0.32 * reach * reach) / reverse)
    : rise
  const tangent = unit([ca * reach, lift, sa * reach])
  const normal = unit(cross(transverse, tangent))
  const stations = Array.from({ length: segments - 1 }, (_, i) => {
    const t = (i + 1) / segments
    const swell = Math.sin(Math.PI * t)
    const drift = width * (0.46 * Math.sin(phase) + 0.116 * Math.cos(8 * t))
    const p = add(add(add(base, mul(along, reach * t)), mul(transverse, swell * drift)), [
      0,
      rise * t + 4 * arch * t * (1 - t),
      0,
    ])
    const roll = 0.51 * Math.sin(phase * 1.188 + t * 2.4)
    const edge = add(mul(cross(tangent, normal), Math.cos(roll)), mul(normal, Math.sin(roll)))
    const up = cross(edge, tangent)
    const r = width * swell ** (dry ? 0.62 : 0.81) * (1 + 2 * (t - 0.5) * (shoulder - 0.5))
    const margin = 0.066 * Math.cos(phase + 11 * t)
    function at(u: number, lower: boolean): V {
      const distance =
        r * u * (1 + margin * u) * (Math.abs(u) === 1 && !dry ? 1 + (i & 1 ? 0.019 : -0.016) : 1)
      const ridge = lower ? -0.046 : u === 0 ? 0.117 + 0.062 * swell : 0.117
      // Side veins arch forward from the midrib to the leaf margin.
      const vein = i & 1 ? 0.047 : 0.009
      return add(
        add(
          add(p, mul(edge, distance)),
          mul(up, r * (Math.abs(u) === 1 ? -0.018 : ridge * (1 - u * u))),
        ),
        mul(tangent, Math.abs(u) * r * vein),
      )
    }
    return { at, t, shade: gain * (0.744 + 0.279 * t + 0.111 * swell), i }
  })
  for (const lower of [false, true]) {
    const s = surface(g, lower)
    const m = lower ? underside : top
    const rails = lower
      ? [-1, 0, 1]
      : rich
        ? [-1, -0.38, -0.044, 0, 0.044, 0.38, 1]
        : [-1, -0.105, 0, 0.105, 1]
    s.row([[base, pigment(m, 0.67 * gain, variation)]])
    for (const f of stations) {
      s.row(
        rails.map((u): [V, Coating] => {
          const margin = Math.abs(u) === 1
          const vein = u === 0
          const light = vein ? 1.238 : margin ? 1.045 : f.i & 1 ? 1.07 : 0.976
          const iridescence = variation + (vein ? 0.57 : margin ? 0.124 : 0.086)
          return [
            f.at(u, lower),
            pigment(m, f.shade * light, iridescence, lower ? 0 : dry ? 0.112 : 0.232),
          ]
        }),
      )
    }
    s.row([[tip, pigment(m, gain * 1.044, variation + 0.2)]])
    s.finish()
  }
}

// Growth rings track the changing tangent instead of rotating with world
// longitude. The ridged bark stays continuous around elbows and sweeps over
// branch collars. Each knot is sampled exactly for the joining limb.
export function wood(g: Shell, m: Coating, nodes: [V, number][], facets: number) {
  const substeps = facets >= 8 ? 6 : 4
  const count = facets >= 8 ? 39 : 17
  const sections: [V, number][] = []
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      b = nodes[i],
      l = nodes[Math.max(0, i - 2)],
      r = nodes[Math.min(nodes.length - 1, i + 1)]
    const from = mul(sub(b[0], l[0]), 0.418),
      to = mul(sub(r[0], a[0]), 0.418)
    for (let k = 0; k < substeps; k++) {
      const t = k / substeps
      const m1 = 1 - 3 * t * t + 2 * t * t * t
      const p = add(mul(a[0], m1), mul(b[0], 1 - m1))
      const q = add(p, add(mul(from, t * (1 - t) * (1 - t)), mul(to, t * t * (t - 1))))
      sections.push([q, (a[1] * (1 - t) + b[1] * t) * (1 - 0.092 * Math.sin(t * Math.PI))])
    }
  }
  sections.push(nodes[nodes.length - 1])
  const skin = surface(g, false, true)
  let ref: V = Math.abs(nodes[1][0][0] - nodes[0][0][0]) > 0.17 ? [0, 0, 1] : [1, 0, 0]
  const caps: { ring: V[]; toward: V }[] = []
  const cambium: V[][] = []
  for (let i = 0; i < sections.length; i++) {
    const [center, r] = sections[i]
    // The swept radius at an old knot exceeds the instantaneous bend
    // radius of the spline. Filter its frame over the entire internode.
    const reach = facets >= 8 ? 4 : 2
    const tangent = unit(
      sub(sections[Math.min(sections.length - 1, i + reach)][0], sections[Math.max(0, i - reach)][0]),
    )
    const vertical = unit(cross(tangent, ref))
    ref = cross(vertical, tangent)
    const ring: [V, Coating][] = []
    for (let j = 0; j < count; j++) {
      const a = (j * Math.PI * 2) / count
      const long = a * 7 + i * 0.074 + 0.21 * Math.sin(i * 0.32 + 7 * a)
      const stria =
        0.42 * Math.cos(long) +
        0.26 * Math.sin(3 * long - i * 0.16) +
        0.15 * Math.sin(12 * a + i * 0.072)
      const bevel = Math.sin(long + 1.8) * 0.13
      const direction = add(mul(ref, Math.cos(a)), mul(vertical, Math.sin(a)))
      const point = add(center, mul(direction, r * (1 + stria * 0.145)))
      ring.push([
        point,
        pigment(m, 0.972 + stria * 0.418 + bevel, 0.188 * Math.sin(i * 0.77 + j * 0.18)),
      ])
    }
    if (!i || i === sections.length - 1)
      caps.push({ ring: ring.map(([p]) => p), toward: mul(tangent, i ? 1 : -1) })
    if (facets >= 8) cambium.push(ring.map(([p]) => p))
    skin.row(ring)
  }
  skin.finish()
  if (cambium.length) cork(g, m, sections, cambium)
  for (const cap of caps) {
    // A fan around a central pole allows re-entrant bark furrows.
    const pole = cap.ring.reduce((a, p) => add(a, mul(p, 1 / count)), [0, 0, 0] as V)
    for (let j = 0; j < count; j++)
      g.face([pole, cap.ring[j], cap.ring[(j + 1) % count]], m, cap.toward)
  }
}

// Flakes follow the deformed bark. Use the parent cord at each sample
// rather than a nominal cylinder. Each broken edge rolls back through
// the cambium, even where a young trunk changes radius abruptly.
function cork(g: Shell, wood: Coating, sections: [V, number][], rings: V[][]) {
  const width = rings[0].length
  const rand = (i: number, j: number) => {
    const t = Math.sin(i * 31.227 + j * 11.021 + sections[1][0][0] * 0.742) * 6577.6
    return t - Math.floor(t)
  }
  const count = Math.floor(rings.length * 0.68)
  for (let k = 0; k < width; k++) {
    for (let start = 1 + Math.floor(rand(k, 9) * 4); start < count - 2;) {
      const n = Math.min(count - 1 - start, 2 + Math.floor(rand(k, start) * 7))
      const relief = 0.011 + 0.039 * rand(start, k + 89)
      const lane = 0.399 + 0.184 * rand(k, start + 3)
      const gain = 0.74 + 0.551 * rand(start, k)
      const edge = surface(g)
      for (let j = 0; j <= n; j++) {
        const i = start + j,
          [center, r] = sections[i]
        const thickness = relief * r * (0.665 + 0.42 * rand(78, j))
        const cut = j === 0 || j === n
        const swell =
          (cut ? 0.196 : 0.65 + 0.29 * Math.sin((j * Math.PI) / n)) * (0.68 + 0.217 * rand(k, i))
        const roll = lane + 0.076 * Math.sin(0.642 * i + k * 5.59)
        const a = rings[i][k],
          b = rings[i][(k + 1) % width]
        const row: [V, Coating][] = []
        for (const u of [-1, -0.782, -0.22, 0.643, 1]) {
          const s = roll + 0.345 * u * swell
          const p = add(mul(a, 1 - s), mul(b, s))
          const rise = cut || Math.abs(u) === 1 ? -0.28 : u === -0.22 ? 1.07 : 0.551 + 0.23 * rand(u, i)
          const pigmentGain =
            (Math.abs(u) === 1 ? 0.483 : u < -0.4 ? 0.718 : u < 0 ? 0.919 : 1.117) *
            gain *
            (0.88 + 0.26 * rand(k + u, i))
          row.push([
            add(p, mul(unit(sub(p, center)), rise * thickness)),
            pigment(wood, pigmentGain, rand(k + j, u) * 0.227),
          ])
        }
        edge.row(row)
      }
      edge.finish()
      start += n + 1
    }
  }
}
