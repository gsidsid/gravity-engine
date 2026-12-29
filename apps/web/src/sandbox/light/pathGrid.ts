// Each ray covers a 2x2 square. Rotate through its corners while shifting
// the full image by the same 32-frame Halton pattern as the camera.
const corners = [[0, 0], [1, 1], [1, 0], [0, 1]]
const halton = (i: number, b: number) => {
  let f = 1,
    r = 0
  for (; i > 0; i = Math.floor(i / b)) {
    f /= b
    r += f * (i % b)
  }
  return r
}
const phases = Array.from({length: 32}, (_, i) => {
  const [x, y] = corners[i % 4]
  const prev = (i + 31) % 32
  const [px, py] = corners[prev % 4]
  // Guide p saw unjittered full pixel 2p + corner + .5 - jitter.
  // Add this shift to the previous unjittered projection in half-sized
  // pixels to recover p + .5. halton = jitter + .5.
  const dx = (halton(prev + 1, 2) - px) * .5
  const dy = (halton(prev + 1, 3) - py) * .5
  return {x, y, dx, dy, jx: halton(i + 1, 2) - .5, jy: halton(i + 1, 3) - .5} as const
})

export const pathGrid = (frame: number) => phases[frame % phases.length]
