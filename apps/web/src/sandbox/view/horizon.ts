// Orthographic hemisphere shared by the chase indicator and cockpit gyro.
// Only the plane separating sky from ground moves. The rim, light falloff
// and cockpit hatch are fixed in instrument space.
export const diameter = 272
const axis = Float64Array.from({ length: diameter }, (_, i) => (i + .5 - diameter/2) / (diameter/2))

// Use the canvas byte order even on a big-endian host.
const ink = (r: number, g: number, b: number) =>
  new Uint32Array(Uint8Array.of(r, g, b, 255).buffer)[0]
const sky = ink(7, 16, 21), ground = ink(16, 31, 34), hatch = ink(53, 87, 91)

function hemisphere() {
  const depth = new Float32Array(diameter * diameter)
  const shade = new Float64Array(depth.length)
  const lower = new Uint32Array(depth.length)
  const start = new Uint16Array(diameter)
  for (let row = 0; row < diameter; row++) {
    const y = axis[row]
    let edge = diameter
    for (let col = 0; col < diameter; col++) {
      const x = axis[col], i = row * diameter + col
      const z2 = 1 - x*x - y*y
      if (z2 <= 0) continue
      edge = Math.min(edge, col)
      depth[i] = Math.sqrt(z2)
      shade[i] = .42 + .56*depth[i] - .16*y - .055*x
      lower[i] = (col + row) % 24 < 3 ? hatch : ground
    }
    start[row] = edge
  }
  return { depth, shade, lower, start }
}

let globe: ReturnType<typeof hemisphere> | undefined

/** Write the existing ImageData in place. One span per row avoids all
 * square-corner pixels. Reusing doubles keeps the horizon and rounding
 * of the chase colours identical to the direct spherical projection. */
export function horizon(data: Uint8ClampedArray, glass: boolean) {
  const { depth, shade, lower, start } = globe ??= hemisphere()
  const columns = new Float64Array(diameter)
  const words = new Uint32Array(data.buffer, data.byteOffset, depth.length)
  for (let i = 0; i < depth.length; i++) if (depth[i]) data[4*i + 3] = 255
  return (ux: number, uy: number, uz: number) => {
    for (let x = 0; x < diameter; x++) columns[x] = ux * axis[x]
    for (let row = 0; row < diameter; row++) {
      const y = uy * axis[row], end = diameter - start[row]
      let i = row * diameter + start[row]
      if (glass) {
        for (let x = start[row]; x < end; x++, i++)
          words[i] = columns[x] + y + uz * depth[i] < 0 ? lower[i] : sky
      } else {
        for (let x = start[row]; x < end; x++, i++) {
          const alt = columns[x] + y + uz * depth[i], lum = shade[i], o = i * 4
          if (alt >= 0) {
            data[o] = lum * (23 + 18*alt)
            data[o+1] = lum * (94 + 6*alt)
            data[o+2] = lum * (134 + 14*alt)
          } else {
            data[o] = lum * (131 + 33*alt)
            data[o+1] = lum * (68 + 17*alt)
            data[o+2] = lum * 39
          }
        }
      }
    }
  }
}
