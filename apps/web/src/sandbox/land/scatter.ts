import { finish } from '../view/slices.ts'
import { grown, natives, spread } from '../genesis/natives.ts'
import { heightOf, rivals, seeded, settle } from '../genesis/settle.ts'
import { locate } from './detail.ts'
import { clearance, clamp, lattice, random, smooth, elevation, triangle, type LandData } from './field.ts'

export const coverExtent = 9100

// Partition the basin into contiguous patches. A tree has one permanent
// record, shared by the distant canopy and its close-range branch geometry.
export type Patch = {
  x: number
  z: number
  yMin: number
  yMax: number
  trees: number[]
  stones: number[]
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
    if (theme === 'marsh' && species >= 0 && species !== 7 && !wading) {
      const lowBank = species === 3 || species === 4
      if (h < (lowBank ? 120.25 : 120.84)) return
    }
    if (data.port && shape > smooth(clearance(data, x, z) / (species < 0 ? 35 : 48))) return
    if (species === -1) {
      const shoulder =
        0.43 * noise((x + 0.42 * z) / 98, z / 154) +
        0.39 * noise((z - 0.12 * x) / 43, x / 58) +
        0.18 * noise(x / 11, z / 19)
      const pocket = smooth((shoulder - 0.342) / 0.391)
      height *= 0.47 + 0.61 * pocket
      if (theme === 'ice') height *= 0.64
      if (theme === 'marsh' || theme === 'meadow') height *= 0.79
      if (shape > pocket * (theme === 'ice' ? 0.43 : 1)) return
    }
    const a = Math.floor(x / 384),
      b = Math.floor(z / 384)
    const key = a + b * 1000
    let patch = patches.get(key)
    if (!patch) {
      patch = { x: (a + 0.5) * 384, z: (b + 0.5) * 384, yMin: h, yMax: h, trees: [], stones: [] }
      patches.set(key, patch)
    }
    patch.yMin = Math.min(patch.yMin, h)
    patch.yMax = Math.max(patch.yMax, h + height)
    const list = species < 0 ? patch.stones : patch.trees
    list.push(x, h, z, height, (i + u + 0.5) / n, (j + v + 0.5) / n, shape, species)
    stamp(x, z, species < 0 ? height * 1.51 : species === 7 ? 0.741 : natives[species]?.tree === false && species >= grown ? height * Math.max(0.4, spread[species]) : Math.max(1.73, height * 0.31), 1)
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
      const area = (axis[i + 1] - axis[i]) * (axis[j + 1] - axis[j])
      const rock = vertices[k * 4 + 2]
      const dry = theme === 'dune' || theme === 'badlands',
        ice = theme === 'ice'
      const sparse = 1 - smooth((d - 1840) / 4150)
      const talus = clamp(0.018 + 0.94 * rock * rock + 0.281 * noise(x / 63, z / 93))
      const stones = Math.min(256, Math.floor(rand() + (area * talus * sparse) / 741))
      for (let c = 0; c < stones; c++) {
        const u = rand(),
          v = rand(),
          r = rand()
        emit(k, i, j, u, v, 0.4 + talus * (0.61 + 9.11 * r * r * r * r), -1)
      }
      // Layered rock shelves crop out on steep exposed slopes. Lay fractured
      // blocks along physical contours instead of sprinkling unrelated stones
      // uniformly over the hillsides. Every base is located on its own face.
      const sx = (vertices[k * 4 + 4] - vertices[k * 4]) / (axis[i + 1] - axis[i])
      const sz = (vertices[(k + n) * 4] - vertices[k * 4]) / (axis[j + 1] - axis[j])
      const grade = Math.hypot(sx, sz)
      const altitude = vertices[k * 4]
      const roughness = smooth((grade - 0.269) / 0.443) * smooth((altitude - 112) / 213)
      if (roughness > 0.02 && theme !== 'marsh') {
        const exposed = data.biomes ? data.biomes[8 * k + 7] : rock
        const path = 0.68 * noise((x + z * 0.413) / 372, z / 203) + 0.32 * noise((x - z) / 88, z / 127)
        const density = smooth((path - 0.314) / 0.323) * roughness * (0.51 + 0.59 * exposed)
        const r = random(data.seed ^ Math.imul(k + 5, 0x3a47b2e5))
        const groups = Math.min(8, Math.floor(r() + (area * density) / 5320))
        for (let g = 0; g < groups; g++) {
          const cx = axis[i] + (axis[i + 1] - axis[i]) * r(),
            cz = axis[j] + (axis[j + 1] - axis[j]) * r()
          const heading = Math.atan2(sx, -sz) + 0.351 * (r() - 0.5)
          const c = Math.cos(heading),
            s = Math.sin(heading)
          const width = (1.21 + r() * 4.79) * (0.64 + 0.54 * roughness)
          const length = 3 + Math.floor(8 * r())
          const curve = (r() - 0.5) * 0.095
          for (let q = 0; q < length; q++) {
            const t = q - length * 0.5
            const along = t * width * (0.901 + r() * 0.712),
              across = width * (t * t * curve + r() - 0.5)
            const a = cx + c * along - s * across,
              b = cz + s * along + c * across
            if (a < axis[0] || a >= axis[n - 1] || b < axis[0] || b >= axis[n - 1]) continue
            const col = locate(axis, a),
              row = locate(axis, b)
            const u = (a - axis[col]) / (axis[col + 1] - axis[col]),
              v = (b - axis[row]) / (axis[row + 1] - axis[row])
            const turn = (heading + t * curve + 0.417 * (r() - 0.5)) / (Math.PI * 2)
            const scale = width * (0.53 + 0.547 * r()) * (1 - Math.abs(t) / length)
            emit(row * n + col, col, row, u, v, scale, -3, turn - Math.floor(turn))
          }
        }
      }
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
      stones: new Float32Array(p.stones),
    })),
    shade,
    size,
  }
}

// Mid-distance clumps follow broad moisture streaks, with a short reach
// downwind. Sample every off-centre stem on its own triangle. A cluster can
// straddle a grid edge without the lattice outline showing through.
export function understory(data: LandData, x: number, z: number, span: number) {
  const { axis, theme, vertices } = data,
    n = axis.length
  const list: number[] = [],
    noise = lattice(data.seed + 539)
  const dry = theme === 'dune' || theme === 'badlands'
  const floor = theme === 'alpine' || theme === 'meadow'
  if (floor) banks(data, x, z, span, list)
  for (let j = 0; j < n - 1; j++) {
    if (axis[j + 1] < z - span || axis[j] > z + span) continue
    for (let i = 0; i < n - 1; i++) {
      if (axis[i + 1] < x - span || axis[i] > x + span) continue
      const k = j * n + i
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
    }
  }
  return list
}

// Project the trees from their actual root positions. Rasterize a continuous,
// tapered footprint, so a low sun cannot quantize into a row of dark dots.
export function castCrowns(...input: Parameters<typeof castingCrowns>) {
  finish(castingCrowns(...input))
}
/** The same, with a pause after each patch. */
export function* castingCrowns(
  patches: readonly { trees: Float32Array; stones: Float32Array }[],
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
  for (const patch of patches)
    for (const trees of [patch.trees, patch.stones]) {
      yield
      for (let k = 0; k < trees.length; k += 8) {
        if (trees[k + 7] < 0 && trees[k + 3] < 1.27) continue
        const a = trees[k] * scale + 0.5 * (size - 1),
          b = trees[k + 2] * scale + 0.5 * (size - 1)
        const h = trees[k + 3] * scale
        const vx = dx * h,
          vz = dz * h
        const inv = 1 / (vx * vx + vz * vz + 0.00001)
        const shape = trees[k + 7]
        const r =
          shape < 0
            ? h * (shape === -3 ? 1.26 : 0.91)
            : 0.59 + h * (shape >= grown ? Math.min(1, 0.9 * spread[shape]) : shape === 3 ? 0.294 : shape === 4 ? 0.68 : 0.224)
        const opacity = shape < 0 ? 0.74 : Math.min(1, h / 0.98)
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
            const width =
              shape < 0 ? r * (1 - 0.43 * t) : shape < 3 ? r * (1 - 0.69 * t) : r * (0.63 + 0.34 * t)
            const strength = clamp(1 - (s * s + q * q) / (width * width))
            const at = 2 * (iy * size + ix)
            shade[at] = Math.max(shade[at], strength * (0.81 - 0.31 * t) * opacity * 255)
          }
      }
    }
}

// Low grass between the taller colonies. Jittered, terrain-anchored clumps
// share one instanced draw with the understory. Each world cell owns its
// seed, separate from the survey grid and the camera's active window.
function banks(data: LandData, x: number, z: number, span: number, list: number[]) {
  const { axis, vertices, biomes } = data,
    n = axis.length
  const field = lattice(data.seed ^ 0xa381)
  const pitch = 1.48,
    limit = Math.min(231, span)
  for (let j = Math.floor((z - limit) / pitch); j <= (z + limit) / pitch; j++)
    for (let i = Math.floor((x - limit) / pitch); i <= (x + limit) / pitch; i++) {
      const seed = random(data.seed ^ Math.imul(i, 0xc01adc71) ^ Math.imul(j, 0xa038b9ef))
      const east = (i + seed()) * pitch,
        south = (j + seed()) * pitch
      if (
        (east - x) ** 2 + (south - z) ** 2 > limit * limit ||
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
}
