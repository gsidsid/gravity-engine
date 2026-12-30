import { clamp, lattice, random, smooth } from './field.ts'


// One square of forest litter, measured in metres. Raking light needs the
// shoulders of a stone, the rolled margin of a leaf and the ridge of a
// twig to agree with their albedo. Bake both maps from the same relief.
export const bedSize = 512
export const bedSpan = 3.14
export const depthMetres = 0.069
export function woodlandSoil(seed: number) {
  const n = bedSize,
    mask = n - 1
  const surface = new Uint8Array(n * n * 4)
  const slope = new Uint8Array(n * n * 4)
  const rnd = random(seed ^ 0x5c0c11),
    noise = lattice(seed ^ 0x12d57)
  const pixel = (x: number, z: number) => ((x & mask) + (z & mask) * n) * 4
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = pixel(i, j)
      const x = i / n,
        z = j / n
      const rise = noise(x * 8, z * 8, 8)
      const soil = noise(x * 32 + rise, z * 32, 32)
      const humus = noise(x * 128, z * 128, 128)
      const sand = rnd()
      const lichen = smooth((0.32 * soil + 0.56 * rise + 0.12 * humus - 0.354) * 3.69)
      const value = 0.43 + 0.32 * soil + 0.41 * humus + 0.4 * sand
      surface[k] = value * (61 - 20 * lichen)
      surface[k + 1] = value * (44 + 29 * lichen)
      surface[k + 2] = value * (30 + 3 * lichen)
      surface[k + 3] = 32 + 43 * rise + 29 * soil + 31 * humus + 19 * sand + lichen * (14 + 45 * humus)
    }

  // Lay down windfall, broken needles, red-brown curled leaves and angular
  // flakes. Wrapping individual stamps, including their ridges, hides seams.
  for (let i = 0; i < 4100; i++) {
    const wood = i < 47,
      needle = i >= 47 && i < 2080,
      stone = i >= 3200
    const x = n * rnd(),
      z = n * rnd(),
      angle = rnd() * Math.PI
    const length = wood
      ? 12 + 22 * rnd()
      : needle
        ? 2 + 5 * rnd()
        : stone
          ? 0.7 + 2.56 * rnd()
          : 2.6 + 6.4 * rnd()
    const radius = wood
      ? 1.4 + 1.8 * rnd()
      : needle
        ? 0.47 + 0.39 * rnd()
        : length * (0.17 + rnd() * 0.41)
    const cx = Math.cos(angle),
      sz = Math.sin(angle)
    const arc = (rnd() - 0.5) * radius * (wood ? 1.46 : 1.1)
    const dx = Math.abs(cx) * length + Math.abs(sz) * (radius + Math.abs(arc)) + 1
    const dz = Math.abs(sz) * length + Math.abs(cx) * (radius + Math.abs(arc)) + 1
    const pigment = rnd()
    const grey = 45 + 64 * rnd()
    const red = wood ? 66 + 33 * rnd() : stone ? grey : 96 + 58 * pigment
    const green = wood ? 49 + 29 * rnd() : stone ? grey * 0.981 : 46 + 41 * pigment + 16 * rnd()
    const blue = wood ? 31 + 18 * rnd() : stone ? grey * 0.91 : 17 + 22 * pigment
    for (let b = Math.floor(z - dz); b <= z + dz; b++)
      for (let a = Math.floor(x - dx); a <= x + dx; a++) {
        const t = ((a - x) * cx + (b - z) * sz) / length
        if (Math.abs(t) >= 1) continue
        const half = wood
          ? radius * (1 - 0.27 * t)
          : needle
            ? radius
            : radius * Math.sqrt(1 - t * t) * (0.89 - 0.15 * t)
        const side = ((b - z) * cx - (a - x) * sz - arc * t * t) / half
        if (Math.abs(side) > 1) continue
        const k = pixel(a, b),
          axis = 1 - Math.abs(side)
        const blend = clamp(axis * half * 1.32 + 0.087)
        const rib =
          stone || wood
            ? Math.sqrt(1 - side * side)
            : Math.abs(side) * 0.69 + Math.max(0, 1 - 6 * Math.abs(side))
        const bump = wood
          ? 62 * axis
          : needle
            ? 16 * axis
            : stone
              ? 59 * (1 - t * t) * rib
              : 14 + 19 * rib
        const a0 = 1 - blend
        const light = (0.75 + 0.29 * rnd() + 0.29 * rib - 0.11 * side) * blend
        surface[k] = a0 * surface[k] + light * red
        surface[k + 1] = a0 * surface[k + 1] + light * green
        surface[k + 2] = a0 * surface[k + 2] + light * blue
        surface[k + 3] = Math.min(247, surface[k + 3] + bump * blend)
      }
  }
  const scale = (depthMetres * n) / (510 * bedSpan)
  const height = (x: number, z: number) => surface[pixel(x, z) + 3]
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = pixel(i, j)
      const a = height(i - 1, j),
        b = height(i + 1, j),
        c = height(i, j - 1),
        d = height(i, j + 1)
      const tx = scale * (a - b),
        tz = scale * (c - d)
      const s = 127 / Math.sqrt(1 + tx * tx + tz * tz)
      slope[k] = 128 + tx * s
      slope[k + 1] = 128 + tz * s
      const cavity = clamp(0.84 + (surface[k + 3] - 0.25 * (a + b + c + d)) * 0.012)
      slope[k + 2] = 255 * cavity
      slope[k + 3] = 255 * clamp(0.52 + (0.48 * surface[k]) / 151 - (0.34 * surface[k + 3]) / 244)
    }
  return { surface, slope }
}
