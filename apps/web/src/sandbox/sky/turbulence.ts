// Pack a periodic fractal erosion field alongside the original R8 water
// content. One trilinear fetch now yields both the cloud and its detail.
// Ground shadows continue to read the original red channel.
export function turbulentClouds(density: Uint8Array, size: number) {
  if (!Number.isInteger(size) || size < 8 || size % 8 || density.length !== size ** 3) {
    throw new RangeError('Cloud volume needs a cubic grid with 8-voxel cells')
  }
  const packed = new Uint8Array(density.length * 2)
  let state = 52613
  for (let i = 0; i < density.length; i++) packed[2 * i] = density[i]
  function octave(step: number, amplitude: number) {
    const cells = size / step
    const noise = Uint8Array.from({ length: cells ** 3 }, () => {
      state = (state * 16807) % 2147483647
      return (state & 255) * amplitude
    })
    const weights = Float32Array.from({ length: step }, (_, i) => {
      const t = i / step
      return t * t * (3 - 2 * t)
    })
    let at = 1
    for (let z = 0; z < size; z++) {
      const low = Math.floor(z / step)
      const high = (low + 1) % cells
      const f = weights[z % step]
      for (let y = 0; y < size; y++) {
        const a = Math.floor(y / step)
        const b = (a + 1) % cells
        const g = weights[y % step]
        const row = (a + low * cells) * cells
        const next = (b + low * cells) * cells
        const top = (a + high * cells) * cells
        const last = (b + high * cells) * cells
        function sample(i: number) {
          const p = noise[row + i] * (1 - g) + noise[next + i] * g
          const q = noise[top + i] * (1 - g) + noise[last + i] * g
          return p * (1 - f) + q * f
        }
        let prev = sample(0)
        for (let x = 0; x < cells; x++) {
          const end = sample((x + 1) % cells)
          for (let i = 0; i < step; i++, at += 2) packed[at] += prev + (end - prev) * weights[i]
          prev = end
        }
      }
    }
  }
  octave(8, 0.51)
  octave(4, 0.31)
  octave(2, 0.18)
  return packed
}
