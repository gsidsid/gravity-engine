import type { Plane } from '@babylonjs/core/Maths/math.plane'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Preserve distant static draw lists through a short stretch of flight.
// Forecast only the side of the lens we are entering. A prediction can
// add work but can never authorize reuse without the actual plane tests.
const turn = .0015
export const travel = 72

export class Flyby {
  private time = NaN
  private x = 0
  private y = 0
  private z = 0
  current?: Passage

  update(seconds: number, m: ArrayLike<number>, eye: Vector3, planes: Plane[], focal: number, bend: number) {
    // Use world axes relative to the chart. The camera need not follow
    // the ship, the origin of planetary drop.
    const x = eye.x - m[12], y = eye.y - m[13], z = eye.z - m[14]
    const dx = x - this.x, dy = y - this.y, dz = z - this.z
    const motion = Math.sqrt(dx * dx + dy * dy + dz * dz), dt = seconds - this.time
    this.x = x
    this.y = y
    this.z = z
    this.time = seconds
    if (!(dt > 0 && dt < .2 && motion > dt * 150 && motion < travel)) {
      this.current = undefined
      return
    }
    if (this.current?.holds(seconds, m, eye, planes, focal, bend)) return this.current
    const scale = travel / motion
    const clips = planes.map(plane => {
      const p = plane.clone(), n = p.normal
      p.d += 1 + Math.max(0, -(n.x * dx + n.y * dy + n.z * dz) * scale)
      return p
    })
    const pose = Float64Array.from(m), observer = eye.clone()
    this.current = {
      clips, offset: observer.length(),
      holds(t, world, now, next, lens, curve) {
        if (t - seconds > .16 || focal !== lens || curve !== bend) return false
        for (let i = 0; i < 12; i++) if (pose[i] !== world[i]) return false
        const a = pose[12] - world[12], b = pose[13] - world[13], c = pose[14] - world[14]
        if (a * a + b * b + c * c > travel ** 2 ||
            (a + now.x - observer.x) ** 2 + (b + now.y - observer.y) ** 2 + (c + now.z - observer.z) ** 2 > travel ** 2)
          return false
        for (let i = 0; i < clips.length; i++) {
          const p = clips[i], u = p.normal, n = next[i].normal
          if ((n.x - u.x) ** 2 + (n.y - u.y) ** 2 + (n.z - u.z) ** 2 > turn ** 2) return false
          // Translate the new plane to the previous chart. Around the
          // old eye its shift must fit the exact allowance on that side.
          if (next[i].dotCoordinate(observer) - n.x * a - n.y * b - n.z * c > p.dotCoordinate(observer)) return false
        }
        return true
      },
    }
    return this.current
  }
}
type Passage = {
  clips: Plane[]
  offset: number
  holds(seconds: number, world: ArrayLike<number>, eye: Vector3, planes: Plane[], focal: number, bend: number): boolean
}

/** Bound all changes in height over one curved chart footprint. */
export function outside(
  planes: Plane[], x: number, y: number, z: number, radius: number, bend: number,
  pass?: Passage,
) {
  const across = x * x + z * z
  const height = y - bend * across
  // The clipping planes account for translation. Bound the remaining
  // change due to rotating around the eye and shifting the curved origin.
  const reach = radius + (pass ? travel : 0)
  const margin = radius + 8 + (bend ? bend * reach * (2 * Math.sqrt(across) + reach) : 0)
    + (pass ? turn * (Math.sqrt(across + height * height) + pass.offset) : 0)
  if (pass) planes = pass.clips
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

  select(m: ArrayLike<number>, eye: Vector3, planes: Plane[], scale: number, bend: number, pass?: Passage) {
    const lead = pass ? travel : 0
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
      block.visible = a * a + b * b + c * c <= (span + 160 + lead) ** 2 ||
        (a - eye.x) ** 2 + (b - eye.y) ** 2 + (c - eye.z) ** 2 <= (span + guard + lead) ** 2 ||
        !outside(planes, a, b, c, span + block.reach * scale, bend, pass)
    }
  }
}
