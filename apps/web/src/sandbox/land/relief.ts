import { clamp, lattice } from './field.ts'

/** Four tileable channels. The red channel holds folded rock relief, green
 * blends weathered crevices, blue breaks up gravels, alpha shapes meadows.
 * Use integer period ratios so the domain warp itself tiles. */
export function relief(seed: number, size: number) {
  const out = new Uint8Array(size * size * 4),
    noise = lattice(seed ^ 0x4fd1)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = i / size,
        z = j / size,
        at = 4 * (size * j + i)
      const u = x + 0.095 * noise(4 * x, 4 * z, 4) + 0.021 * noise(16 * z, 16 * x, 16)
      const v = z + 0.102 * noise(4 * z, 4 * x + 2, 4) + 0.017 * noise(16 * x - 4, 16 * z, 16)
      let stone = 0,
        meadow = 0,
        cracks = 0,
        weight = 0.49
      for (let octave = 4; octave <= 256; octave *= 2) {
        const a = noise((u + v) * octave, (v - 2 * u) * octave, octave)
        const b = noise(u * octave + 5, v * octave + 7, octave)
        const ridge = 1 - Math.abs(a * 2 - 1)
        stone += weight * (ridge * ridge + 0.36 * b)
        cracks += weight * (1 - Math.abs(2 * b - 1))
        meadow += weight * noise(x * octave + 1, z * octave, octave)
        weight *= 0.56
      }
      out[at] = 255 * clamp((stone - 0.49) * 1.14 + 0.425)
      out[at + 1] = 255 * clamp((cracks - 0.55) * 1.27 + 0.5)
      out[at + 2] =
        255 *
        (0.47 * noise(128 * u + 128 * v, 128 * v - 128 * u, 128) +
          0.53 * noise(256 * x, 256 * z, 256))
      out[at + 3] = 255 * clamp((meadow - 0.54) * 1.79 + 0.49)
    }
  return out
}

/** The same relief for one lookup: slope x and z, height, slow variation. */
export function skin(map: Uint8Array, size: number) {
  const slope = gradients(map, size),
    out = new Uint8Array(size * size * 4)
  for (let k = 0; k < out.length; k += 4) {
    out[k] = slope[k]
    out[k + 1] = slope[k + 1]
    out[k + 2] = 0.62 * map[k] + 0.38 * map[k + 1]
    out[k + 3] = map[k + 3]
  }
  return out
}

// Differentiate in texture space before mip generation. Screen-space height
// derivatives create 2x2 blocks at grazing angles on detailed receding slopes.
export function gradients(map: Uint8Array, size: number) {
  const out = new Uint8Array(size * size * 4)
  const surface = (x: number, z: number) => {
    const k = ((x & (size - 1)) + (z & (size - 1)) * size) * 4
    return map[k] * 0.56 + map[k + 1] * 0.34 + map[k + 2] * 0.1
  }
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const at = (z * size + x) * 4
      const a = surface(x - 1, z) - surface(x + 1, z)
      const b = surface(x, z - 1) - surface(x, z + 1)
      const w = 127 / Math.sqrt(1143 + a * a + b * b)
      out[at] = 128 + a * w
      out[at + 1] = 128 + b * w
      out[at + 2] = Math.max(0, Math.min(255, 128 + surface(x, z) - surface(x, z - 2)))
      out[at + 3] = 255
    }
  return out
}
