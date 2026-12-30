import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

/** Bound all changes in height over one curved chart footprint. */
export function outside(
  planes: Plane[], x: number, y: number, z: number, radius: number, bend: number,
) {
  const across = x * x + z * z
  const height = y - bend * across
  const margin = radius + 8 + (bend ? bend * radius * (2 * Math.sqrt(across) + radius) : 0)
  for (let i = 0; i < planes.length; i++) {
    const plane = planes[i], n = plane.normal
    if (n.x * x + n.y * height + n.z * z + plane.d < -margin) return true
  }
  return false
}

export function stretch(m: Float32Array, i: number) {
  return Math.sqrt(Math.max(
    m[i] ** 2 + m[i + 1] ** 2 + m[i + 2] ** 2,
    m[i + 4] ** 2 + m[i + 5] ** 2 + m[i + 6] ** 2,
    m[i + 8] ** 2 + m[i + 9] ** 2 + m[i + 10] ** 2,
  ))
}

type Block = {
  x: number; z: number; low: number; high: number
  reach: number; guard: number; visible: boolean
}

// The yard groups by prototype, so consecutive placements can be
// kilometres apart. Share one broad-phase test across all static
// prototypes in each chart cell without reordering the source matrices.
const half = 256
export class Blocks {
  private cells = new Map<number, Block>()

  register(source: Float32Array, range: number, guard: number) {
    const cells: Block[] = []
    const scales = new Float64Array(source.length / 16)
    for (let i = 0; i < source.length; i += 16) {
      const x = Math.round(source[i + 12] / (2 * half))
      const z = Math.round(source[i + 14] / (2 * half))
      const y = source[i + 13]
      const key = x + z * 1048576
      let block = this.cells.get(key)
      if (!block) {
        block = { x: x * half * 2, z: z * half * 2, low: y, high: y, reach: 0, guard: 160, visible: true }
        this.cells.set(key, block)
      }
      block.low = Math.min(block.low, y)
      block.high = Math.max(block.high, y)
      block.guard = Math.max(block.guard, guard)
      const scale = stretch(source, i)
      block.reach = Math.max(block.reach, scale * range)
      scales[i / 16] = scale
      cells.push(block)
    }
    return { cells, scales }
  }

  select(m: ArrayLike<number>, eye: Vector3, planes: Plane[], scale: number, bend: number) {
    for (const block of this.cells.values()) {
      const { x, z, low, high, guard } = block
      const y = (low + high) * .5, halfY = (high - low) * .5
      const a = m[0] * x + m[4] * y + m[8] * z + m[12]
      const b = m[1] * x + m[5] * y + m[9] * z + m[13]
      const c = m[2] * x + m[6] * y + m[10] * z + m[14]
      // Transform the cell as a box, including skew and reflected roots.
      const dx = half * (Math.abs(m[0]) + Math.abs(m[8])) + halfY * Math.abs(m[4])
      const dy = half * (Math.abs(m[1]) + Math.abs(m[9])) + halfY * Math.abs(m[5])
      const dz = half * (Math.abs(m[2]) + Math.abs(m[10])) + halfY * Math.abs(m[6])
      const span = Math.sqrt(dx * dx + dy * dy + dz * dz)
      // Both the pilot's close models and the ship's local shadow and
      // reflection neighbourhoods bypass per-instance frustum rejection.
      block.visible = a * a + b * b + c * c <= (span + 160) ** 2 ||
        (a - eye.x) ** 2 + (b - eye.y) ** 2 + (c - eye.z) ** 2 <= (span + guard) ** 2 ||
        !outside(planes, a, b, c, span + block.reach * scale, bend)
    }
  }
}
