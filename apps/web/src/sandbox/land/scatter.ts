import { finish } from '../view/slices.ts'
import { child, draw, root } from '../genesis/exact.ts'
import { grown, natives, spread } from '../genesis/natives.ts'
import { heightOf, rivals, seeded, settle } from '../genesis/settle.ts'
import { locate } from './detail.ts'
import {
  clearance,
  clamp,
  lattice,
  random,
  smooth,
  elevation,
  triangle,
  type LandData,
} from './field.ts'

export const coverExtent = 9100

// Partition the basin into contiguous patches. A tree has one permanent
// record, shared by the distant canopy and its close-range branch geometry.
export type Patch = {
  x: number
  z: number
  yMin: number
  yMax: number
  trees: number[]
}
export function scatter(data: LandData, climate: Float32Array) {
  return finish(scattering(data, climate))
}
/** The same, with a pause after each row of the survey. */
export function* scattering(data: LandData, climate: Float32Array) {
  const { axis, vertices, theme } = data,
    n = axis.length
  const rand = random(data.seed + 31),
    noise = lattice(data.seed + 61)
  const patches = new Map<number, Patch>()
  const { seat } = data
  const reach = seat ? (seat.step * (Math.sqrt(seat.heights.length) - 1)) / 2 : Infinity
  const size = 2048,
    shade = new Uint8Array(size * size * 2)
  const stamp = (x: number, z: number, r: number, channel: number) => {
    if (Math.abs(x) > coverExtent * 0.5 || Math.abs(z) > coverExtent * 0.5) return
    const q = (x / coverExtent + 0.5) * size - 0.5,
      p = (z / coverExtent + 0.5) * size - 0.5
    const radius = Math.max(0.77, (r * size) / coverExtent)
    // Subpixel footprints contribute proportionally. Without that weighting
    // a 20 cm pebble can leave an eight-metre dark spot on a snowy slope.
    const opacity = Math.min(1, ((r * size) / coverExtent / radius) ** 2)
    for (let b = Math.max(0, Math.ceil(p - radius)); b <= Math.min(size - 1, p + radius); b++)
      for (let a = Math.max(0, Math.ceil(q - radius)); a <= Math.min(size - 1, q + radius); a++) {
        const density = clamp(1 - ((a - q) * (a - q) + (b - p) * (b - p)) / (radius * radius))
        const k = (b * size + a) * 2 + channel
        shade[k] = Math.max(shade[k], density * opacity * 255)
      }
  }
  /** Rise over run, across a metre and a half to each side. */
  const steepness = (x: number, z: number) =>
    Math.hypot(
      elevation(data, x + 1.5, z) - elevation(data, x - 1.5, z),
      elevation(data, x, z + 1.5) - elevation(data, x, z - 1.5),
    ) / 3
  function emit(
    k: number,
    i: number,
    j: number,
    u: number,
    v: number,
    height: number,
    species: number,
    variation?: number,
    wading = false,
  ) {
    const x = axis[i] + (axis[i + 1] - axis[i]) * u,
      z = axis[j] + (axis[j + 1] - axis[j]) * v
    if (clearance(data, x, z) <= 0) return
    const h = elevation(data, x, z)
    if (theme === 'marsh' && h < 119.4) return
    const shape = variation ?? rand()
    // A sloping cell can span the entire flooded margin. Use the individual
    // root height for this test: sedges emerge through the surface, whereas
    // mature conifers need enough elevation to clear ordinary wave crests.
    if (theme === 'marsh' && species !== 7 && !wading) {
      const lowBank = species === 3 || species === 4
      if (h < (lowBank ? 120.25 : 120.84)) return
    }
    if (data.port && shape > smooth(clearance(data, x, z) / 48)) return
    // Soil slides off steep ground. Low wood holds on where trees no longer do.
    const low = species >= grown ? !natives[species].tree : species > 3
    if (seeded(data.seed ^ 0x51ab, x, z) < smooth((steepness(x, z) - (low ? 0.85 : 0.7)) / 0.65)) return
    const a = Math.floor(x / 384),
      b = Math.floor(z / 384)
    const key = a + b * 1000
    let patch = patches.get(key)
    if (!patch) {
      patch = { x: (a + 0.5) * 384, z: (b + 0.5) * 384, yMin: h, yMax: h, trees: [] }
      patches.set(key, patch)
    }
    patch.yMin = Math.min(patch.yMin, h)
    patch.yMax = Math.max(patch.yMax, h + height)
    patch.trees.push(x, h, z, height, (i + u + 0.5) / n, (j + v + 0.5) / n, shape, species)
    stamp(x, z, species === 7 ? 0.741 : natives[species]?.tree === false && species >= grown ? height * Math.max(0.4, spread[species]) : Math.max(1.73, height * 0.31), 1)
  }
  const spot = (i: number, j: number, u: number, v: number) => [axis[i] + (axis[i + 1] - axis[i]) * u, axis[j] + (axis[j + 1] - axis[j]) * v]
  /** What a root finds in one cell of the survey. */
  const site = (k: number, shade = 0) => {
    const i = k % n,
      j = Math.floor(k / n)
    const slope = Math.hypot((vertices[k * 4 + 4] - vertices[k * 4]) / (axis[i + 1] - axis[i]), (vertices[(k + n) * 4] - vertices[k * 4]) / (axis[j + 1] - axis[j]))
    return { kelvin: vertices[k * 4 + 3], moist: vertices[k * 4 + 1], rock: vertices[k * 4 + 2], slope, shade }
  }
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      if (!i) yield
      const k = j * n + i
      const x = (axis[i] + axis[i + 1]) * 0.5,
        z = (axis[j] + axis[j + 1]) * 0.5
      const d = Math.sqrt(x * x + z * z)
      if (d > 6700) continue
      // Beyond the seats only the coarse survey is known, and it lies tens of
      // metres off the drawn ground.
      if (Math.max(-axis[i], axis[i + 1], -axis[j], axis[j + 1]) > reach) continue
      const area = (axis[i + 1] - axis[i]) * (axis[j + 1] - axis[j])
      const dry = theme === 'dune' || theme === 'badlands',
        ice = theme === 'ice'
      const sparse = 1 - smooth((d - 1840) / 4150)
      if (ice) continue
      if (theme === 'marsh' && d < 3120) {
        // Emergent sedges follow the actual water contour. Reed beds continue
        // beyond the close-view window and let the ground-height solver define
        // where the flooded edge cuts across every individual triangle.
        const a = vertices[k * 4],
          b = vertices[k * 4 + 4],
          c = vertices[(k + n) * 4],
          e = vertices[(k + n + 1) * 4]
        let wet: ReturnType<typeof rivals> | undefined
        if (Math.min(a, b, c, e) < 122.1 && Math.max(a, b, c, e) > 119.4) {
          const frond = random(data.seed ^ Math.imul(k + 31, 0x283ac9))
          const density = smooth((noise(x * 0.031 + z * 0.041, z * 0.021) - 0.168) / 0.531)
          const count = Math.min(465, Math.floor(area * 1.627 * density))
          for (let r = 0; r < count; r++) {
            const u = frond(),
              v = frond(),
              h = elevation(
                data,
                axis[i] + u * (axis[i + 1] - axis[i]),
                axis[j] + v * (axis[j + 1] - axis[j]),
              )
            if (h < 119.41 || h > 122.1) continue
            const xx = axis[i] + u * (axis[i + 1] - axis[i]),
              zz = axis[j] + v * (axis[j + 1] - axis[j])
            const patch = 0.63 * noise(xx * 0.123, zz * 0.218) + 0.37 * noise(xx * 0.61, zz * 0.377)
            if (patch < 0.39 + 0.091 * Math.abs(h - 120.36)) continue
            const height = 0.81 + 0.92 * frond() + 0.52 * patch
            // Taller reeds and floating leaves stand in the beds of sedge.
            const own = h < 120.7 && seeded(data.seed, xx, zz) < 0.045 ? settle((wet ??= rivals(site(k), 'wet')), data.seed, xx, zz) : -1
            if (own < 0) emit(k, i, j, u, v, height, 7)
            else emit(k, i, j, u, v, heightOf(own, height / 2.3, data.seed, xx, zz), own, undefined, true)
          }
        }
      }
      const stand = triangle(climate, n, k, 0.5, 0.5, 3)
      const grove = noise((x - z * 0.33) / 192, (x + z * 0.74) / 291)
      const ridge =
        0.53 * noise(x * 0.017 + z * 0.011, z * 0.031) +
        0.29 * noise(x * 0.071, z * 0.048) +
        0.18 * noise((x - z) * 0.008, z * 0.009)
      const cohorts = smooth((ridge - 0.317) / 0.381)
      const bush = (1 - smooth((d - 980) / 2260)) * 2.3 * smooth((ridge - 0.471) / 0.226)
      const scrub =
        bush * (dry ? 0.042 : 0.132) * smooth((grove - 0.14) / 0.61) +
        (data.biomes ? bush * (0.18 * data.biomes[k * 8 + 4] + 0.154 * data.biomes[k * 8 + 2]) : 0)
      const density = stand * stand * (0.24 + 1.73 * cohorts) * (0.19 + 0.97 * sparse) * sparse + scrub
      const count = Math.min(256, Math.floor(rand() + (area * density) / 87))
      let tall: ReturnType<typeof rivals> | undefined, low: typeof tall
      for (let t = 0; t < count; t++) {
        const u = rand(),
          v = rand()
        if (rand() * density < scrub) {
          const height = 0.46 + rand() * 1.79,
            [east, south] = spot(i, j, u, v)
          const own = settle((low ??= rivals(site(k, stand), 'low')), data.seed, east, south)
          // Shrubs of the shared shapes stay where nothing else does better.
          if (own < 0 || (!dry && seeded(data.seed, east, south) < 0.3)) emit(k, i, j, u, v, height, dry ? 6 : 4)
          else emit(k, i, j, u, v, heightOf(own, height / 2.25, data.seed, east, south), own)
        } else {
          // Species shift together in windward groves. Isolated survivors
          // appear between the warmer broadleaf belts and dark conifer stands.
          const species =
            0.41 * grove + 0.59 * noise((x + u * 15) / 42, (z + v * 19) / 37) + 0.347 * (rand() - 0.5)
          const was = species < 0.238 ? 2 : species > 0.704 ? 3 : species > 0.43 ? 0 : 1
          const [east, south] = spot(i, j, u, v)
          const won = settle((tall ??= rivals(site(k), 'tall')), data.seed, east, south, was)
          const kind = won < 0 ? was : won
          const size = 3.2 + 11.8 * rand() + 3.8 * cohorts + 3.1 * stand
          const height = kind < 4 ? size * (kind === 3 ? 0.789 : 1) : heightOf(kind, size / 20, data.seed, east, south)
          emit(k, i, j, u, v, height, kind)
          if (height > 5 && d < 2600) {
            // Seeds lodge between roots, where nothing grazes or washes them
            // away. These draws belong to the place, so no other plant moves.
            const own = (c: number) => draw(child(child(child(root(data.seed), 101), Math.round(east * 8)), Math.round(south * 8)), c)
            const around = Math.floor(own(0) * own(0) * 4.4 * (1 - 0.55 * stand))
            for (let q = 0; q < around; q++) {
              const way = 6.283185 * own(4 * q + 1),
                off = 0.35 + 0.035 * height * (0.6 + 1.1 * own(4 * q + 2))
              const a = east + Math.cos(way) * off,
                b = south + Math.sin(way) * off
              if (a <= axis[0] || b <= axis[0] || a >= axis[n - 1] || b >= axis[n - 1]) continue
              const col = locate(axis, a),
                row = locate(axis, b)
              low ??= rivals(site(k, stand), 'low')
              const kind = settle(low.filter((r) => !natives[r.species].tree), data.seed, a, b)
              if (kind < 0) continue
              const size = heightOf(kind, 0.25 + 0.6 * own(4 * q + 3), data.seed, a, b)
              emit(row * n + col, col, row, (a - axis[col]) / (axis[col + 1] - axis[col]), (b - axis[row]) / (axis[row + 1] - axis[row]), size, kind, own(4 * q + 4))
            }
          }
          if ((theme === 'alpine' || theme === 'meadow') && height > 9 && stand > 0.22 && d < 4200) {
            // Seed a small cohort in the lee of established trees. Draw
            // from a separate stream to preserve every existing trunk.
            const seeds = random(data.seed ^ Math.imul(k + 1, 0x25dec75) ^ Math.imul(t + 47, 0xc306199))
            if (seeds() > (0.116 + 0.23 * cohorts) * sparse) continue
            const parentX = axis[i] + (axis[i + 1] - axis[i]) * u
            const parentZ = axis[j] + (axis[j + 1] - axis[j]) * v
            const azimuth = seeds() * Math.PI * 2
            const spread = 1.6 + 0.224 * height * seeds()
            const birth = seeds()
            const cohort = 1 + Math.floor(seeds() * 4.71)
            for (let q = 0; q < cohort; q++) {
              const bearing = azimuth + 1.33 * (seeds() - 0.5)
              const reach = spread * (0.58 + seeds() * 1.61)
              const east = parentX + Math.cos(bearing) * reach
              const south = parentZ + Math.sin(bearing) * reach
              if (
                east < axis[0] ||
                east >= axis[n - 1] ||
                south < axis[0] ||
                south >= axis[n - 1] ||
                clearance(data, east, south) < 3
              )
                continue
              const a = locate(axis, east),
                b = locate(axis, south)
              const fu = (east - axis[a]) / (axis[a + 1] - axis[a]),
                fv = (south - axis[b]) / (axis[b + 1] - axis[b])
              if (triangle(climate, n, b * n + a, fu, fv, 3) < 0.14) continue
              const young = seeds() < 0.32 + 0.36 * birth
              const specimen = young ? (seeds() < 0.22 ? 3 : kind) : 4
              const age = young ? 0.194 + 0.152 * birth + 0.166 * seeds() : 0.082 + 0.059 * seeds()
              emit(
                b * n + a,
                a,
                b,
                fu,
                fv,
                Math.min(age * height, young ? 8.4 : 2.2),
                specimen,
                seeds(),
              )
            }
          }
        }
      }
    }
  return {
    patches: [...patches.values()].map((p) => ({
      ...p,
      trees: new Float32Array(p.trees),
    })),
    shade,
    size,
  }
}

/** The same sample used by the survey tools, without a persistent window. */
export function understory(data: LandData, x: number, z: number, span: number) {
  const result: number[] = []
  for (const block of understoryWindow(data)(x, z, span)) for (const v of block) result.push(v)
  return result
}

// A pan replaces just a strip of the grass. Keep one window of immutable,
// independently seeded cells and rows. Preserve the order of the original
// single draw, including the circular cut through the short grass. Use
// doubles until upload, since a rounded position could cross that edge.
export function understoryWindow(data: LandData) {
  const { axis, vertices, theme, biomes } = data,
    n = axis.length
  const dry = theme === 'dune' || theme === 'badlands',
    floor = theme === 'alpine' || theme === 'meadow'
  const pitch = 1.48,
    width = 32
  const noise = lattice(data.seed + 539),
    field = floor ? lattice(data.seed ^ 0xa381) : undefined
  let cells = new Map<number, Float64Array>(),
    rows = new Map<number, Float64Array>()

  function colony(i: number, j: number, k: number) {
    const list: number[] = []
    const rand = random(data.seed ^ Math.imul(k + 11, 0xf3c0a5b))
    const dx = axis[i + 1] - axis[i],
      dz = axis[j + 1] - axis[j]
    const density = (1 - clamp(vertices[k * 4 + 2])) * (dry ? 0.021 : 0.098)
    const count = Math.min(100, Math.floor(rand() + dx * dz * density))
    for (let q = 0; q < count; q++) {
      const x0 = axis[i] + dx * rand(),
        z0 = axis[j] + dz * rand()
      const warp = noise(x0 * 0.031, z0 * 0.047) * 13
      const patch =
        0.48 * noise((x0 + warp) * 0.011, z0 * 0.022) +
        0.32 * noise(z0 * 0.103, (x0 + z0) * 0.071) +
        0.2 * rand()
      const belt = smooth((patch - 0.362) / 0.32)
      if (rand() > belt) continue
      const drySeason = dry || (theme !== 'marsh' && rand() < 0.128)
      const kind = drySeason ? 6 : rand() > 0.76 ? 7 : 5
      const reach = 0.628 + rand() * 2.17
      const population = 2 + Math.floor(rand() * ((floor ? 5 : 8) + (floor ? 9 : 14) * belt))
      const rotation = rand() * 6.2832,
        c = Math.cos(rotation),
        s = Math.sin(rotation)
      for (let p = 0; p < population; p++) {
        const angle = rand() * 6.2832,
          r = rand() * reach
        const east = Math.cos(angle) * r,
          south = Math.sin(angle) * r * 0.441
        const a = x0 + east * c + south * s,
          b = z0 + east * s - south * c
        if (
          clearance(data, a, b) <= 0 ||
          a < axis[0] ||
          b < axis[0] ||
          a >= axis[n - 1] ||
          b >= axis[n - 1]
        )
          continue
        const col = locate(axis, a),
          row = locate(axis, b)
        const u = (a - axis[col]) / (axis[col + 1] - axis[col]),
          v = (b - axis[row]) / (axis[row + 1] - axis[row])
        const h = elevation(data, a, b)
        if (h > 1720 || (theme === 'marsh' && h < 119.6)) continue
        list.push(
          a,
          h,
          b,
          (0.124 + 0.562 * rand()) * (0.73 + 0.355 * belt),
          (col + u + 0.5) / n,
          (row + v + 0.5) / n,
          rand(),
          kind,
        )
      }
    }

    return new Float64Array(list)
  }

  function bank(i0: number, j: number, field: ReturnType<typeof lattice>) {
    const list: number[] = []
    for (let i = i0; i < i0 + width; i++) {
      const seed = random(data.seed ^ Math.imul(i, 0xc01adc71) ^ Math.imul(j, 0xa038b9ef))
      const east = (i + seed()) * pitch,
        south = (j + seed()) * pitch
      if (
        east < axis[0] ||
        east >= axis[n - 1] ||
        south < axis[0] ||
        south >= axis[n - 1] ||
        clearance(data, east, south) < 2.1
      )
        continue
      const a = locate(axis, east),
        b = locate(axis, south),
        k = a + b * n
      const u = (east - axis[a]) / (axis[a + 1] - axis[a]),
        v = (south - axis[b]) / (axis[b + 1] - axis[b])
      const h = elevation(data, east, south)
      const rock = triangle(vertices, n, k, u, v, 2)
      const green = biomes
        ? triangle(biomes, n, k, u, v, 0, 8) +
          triangle(biomes, n, k, u, v, 1, 8) +
          0.72 * triangle(biomes, n, k, u, v, 2, 8)
        : 1
      const bend = field(east * 0.014, south * 0.021) * 6.83
      const streak =
        0.53 * field((east - south * 0.49) * 0.119, south * 0.061 + bend) +
        0.37 * field(south * 0.037, east * 0.024) +
        0.1 * seed()
      const density = smooth((streak - 0.284) * 2.68)
      const vitality = smooth(green * 2.47) * (1 - smooth((h - 1430) / 341)) * (1 - clamp(rock))
      if (seed() > vitality * (0.584 + 0.72 * density)) continue
      const height = (0.184 + 0.386 * density) * (0.72 + 0.588 * seed())
      list.push(
        east,
        h,
        south,
        height,
        (a + u + 0.5) / n,
        (b + v + 0.5) / n,
        seed(),
        seed() < 0.34 ? 9 : 8,
      )
    }
    return new Float64Array(list)
  }

  return (x: number, z: number, span: number) => {
    const parts: (Float64Array | number[])[] = []
    if (field) {
      const next = new Map<number, Float64Array>()
      const r = Math.min(231, span)
      for (let j = Math.floor((z - r) / pitch); j <= (z + r) / pitch; j++) {
        // Intersect each row's full extent with the circle, including
        // the jitter inside each cell. Most blocks need no per-stem cut.
        const dz = Math.max(0, j * pitch - z, z - (j + 1) * pitch)
        const reach = Math.sqrt(Math.max(0, r * r - dz * dz))
        for (
          let b = Math.floor((x - reach) / (pitch * width));
          b <= (x + reach) / (pitch * width);
          b++
        ) {
          const key = j * 65536 + b,
            start = b * width
          const block = rows.get(key) ?? bank(start, j, field)
          next.set(key, block)
          if (!block.length) continue
          const dx = Math.abs((start + 0.5 * width) * pitch - x) + 0.5 * width * pitch
          const far = Math.abs((j + 0.5) * pitch - z) + 0.5 * pitch
          if (dx * dx + far * far <= r * r) parts.push(block)
          else {
            const cut: number[] = []
            for (let k = 0; k < block.length; k += 8)
              if ((block[k] - x) ** 2 + (block[k + 2] - z) ** 2 <= r * r)
                for (let q = k; q < k + 8; q++) cut.push(block[q])
            if (cut.length) parts.push(cut)
          }
        }
      }
      rows = next
    }
    const next = new Map<number, Float64Array>()
    for (let j = 0; j < n - 1; j++) {
      if (axis[j + 1] < z - span || axis[j] > z + span) continue
      for (let i = 0; i < n - 1; i++) {
        if (axis[i + 1] < x - span || axis[i] > x + span) continue
        const k = j * n + i,
          block = cells.get(k) ?? colony(i, j, k)
        next.set(k, block)
        if (block.length) parts.push(block)
      }
    }
    cells = next
    return parts
  }
}

// Project the trees from their actual root positions. Rasterize a continuous,
// tapered footprint, so a low sun cannot quantize into a row of dark dots.
export function castCrowns(...input: Parameters<typeof castingCrowns>) {
  finish(castingCrowns(...input))
}
/** The same, with a pause after each patch. */
export function* castingCrowns(
  patches: readonly { trees: Float32Array }[],
  shade: Uint8Array,
  size: number,
  x: number,
  y: number,
  z: number,
) {
  const scale = size / coverExtent
  const dx = -x / Math.max(0.145, y),
    dz = -z / Math.max(0.145, y)
  for (let i = 0; i < shade.length; i += 2) shade[i] = 0
  if (y <= 0) return
  for (const { trees } of patches) {
    yield
    for (let k = 0; k < trees.length; k += 8) {
      const a = trees[k] * scale + 0.5 * (size - 1),
        b = trees[k + 2] * scale + 0.5 * (size - 1)
      const h = trees[k + 3] * scale
      const vx = dx * h,
        vz = dz * h
      const inv = 1 / (vx * vx + vz * vz + 0.00001)
      const shape = trees[k + 7]
      const r = 0.59 + h * (shape >= grown ? Math.min(1, 0.9 * spread[shape]) : shape === 3 ? 0.294 : shape === 4 ? 0.68 : 0.224)
      const opacity = Math.min(1, h / 0.98)
      const x0 = Math.max(0, Math.ceil(Math.min(a, a + vx) - r)),
        x1 = Math.min(size - 1, Math.floor(Math.max(a, a + vx) + r))
      const z0 = Math.max(0, Math.ceil(Math.min(b, b + vz) - r)),
        z1 = Math.min(size - 1, Math.floor(Math.max(b, b + vz) + r))
      for (let iy = z0; iy <= z1; iy++)
        for (let ix = x0; ix <= x1; ix++) {
          const u = ix - a,
            v = iy - b
          const t = clamp((u * vx + v * vz) * inv)
          const s = u - t * vx,
            q = v - t * vz
          const width = shape < 3 ? r * (1 - 0.69 * t) : r * (0.63 + 0.34 * t)
          const strength = clamp(1 - (s * s + q * q) / (width * width))
          const at = 2 * (iy * size + ix)
          shade[at] = Math.max(shade[at], strength * (0.81 - 0.31 * t) * opacity * 255)
        }
    }
  }
}
