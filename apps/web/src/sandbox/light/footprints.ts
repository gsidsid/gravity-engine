import type { Silhouette } from './silhouettes.ts'

function measure(position: ArrayLike<number>) {
  let lx = Infinity, ly = Infinity, lz = Infinity, hx = -Infinity, hy = -Infinity, hz = -Infinity
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i], y = position[i + 1], z = position[i + 2]
    lx = Math.min(lx, x)
    ly = Math.min(ly, y)
    lz = Math.min(lz, z)
    hx = Math.max(hx, x)
    hy = Math.max(hy, y)
    hz = Math.max(hz, z)
  }
  return [lx, ly, lz, hx, hy, hz] as const
}

/** Conservative footprints on the rolling snow chart. A prototype can be
 * off-centre, mirrored or sheared. Project its box in each placement's
 * basis, including the slope of the vertical survey. Compute these only
 * if an eye reaches the snow, once for each static site revision. */
export function footprints({ position, matrices, limits }: Silhouette) {
  const [lx, ly, lz, hx, hy, hz] = limits ?? measure(position)
  const u = (hx - lx) / 2, v = (hy - ly) / 2, w = (hz - lz) / 2
  const x = lx + u, y = ly + v, z = lz + w
  const boxes = new Float32Array(matrices.length / 4)
  for (let i = 0, j = 0; i < matrices.length; i += 16, j += 4) {
    for (let k = 0; k < 2; k++) {
      const axis = i + 2 * k, tilt = k ? .0003 : .0002
      const a = matrices[axis] + tilt * matrices[i + 1]
      const b = matrices[axis + 4] + tilt * matrices[i + 5]
      const c = matrices[axis + 8] + tilt * matrices[i + 9]
      const origin = matrices[axis + 12] + tilt * (matrices[i + 13] - 900)
      const centre = origin + a * x + b * y + c * z
      // Include an apron for f32 cancellation in the vertex shader.
      const extent = Math.abs(a) * u + Math.abs(b) * v + Math.abs(c) * w + .125
      boxes[j + k] = centre - extent
      boxes[j + k + 2] = centre + extent
    }
  }
  return boxes
}

function touches(boxes: Float32Array, i: number, x: number, z: number, east: number, north: number) {
  return boxes[i] <= east && boxes[i + 2] >= x && boxes[i + 1] <= north && boxes[i + 3] >= z
}

/** Adjacent placements stay instanced. The first and last instance
 * numbers refer directly to the immutable, existing sunlight buffers. */
export function coverPiece(
  pass: Pick<GPURenderPassEncoder, 'drawIndexed'>,
  batch: { triangles: number; vertex: number; index: number; pose: number },
  boxes: Float32Array, x: number, z: number, span: number,
) {
  const east = x + span, north = z + span
  for (let i = 0; i < boxes.length; i += 4) {
    if (!touches(boxes, i, x, z, east, north)) continue
    const start = i
    // Stop on the first miss. The outer loop steps past it.
    do {
      i += 4
    } while (i < boxes.length && touches(boxes, i, x, z, east, north))
    pass.drawIndexed(3 * batch.triangles, (i - start) / 4, batch.index, batch.vertex, batch.pose + start / 4)
  }
}
