import type { Eye } from '../metropolis/intercity'
import type { Ward } from '../urban/chart'
import type { bayCover } from './citySight'

// One envelope per sector. It encloses just the inputs of the existing
// ward test. Bridges, galleries and other passes keep their own lists.
export class WardEnvelope {
  private west = Infinity
  private east = -Infinity
  private north = Infinity
  private south = -Infinity
  private low = Infinity
  private high = -Infinity
  private projected = false

  add(ward: Ward, height: number, plaza: boolean) {
    // A projector is visited *before* testing its ward. Leave sectors
    // containing one on the original path, preserving submission order.
    this.projected ||= plaza
    if (this.projected) return
    const x = ward[0], z = ward[1], y = ward[4]
    const r = Math.sqrt(ward[2] ** 2 + ward[3] ** 2)
    this.west = Math.min(this.west, x - r)
    this.east = Math.max(this.east, x + r)
    this.north = Math.min(this.north, z - r)
    this.south = Math.max(this.south, z + r)
    this.low = Math.min(this.low, y - ward[5])
    this.high = Math.max(this.high, y + height)
  }

  hidden(eye: Eye, covered: NonNullable<ReturnType<typeof bayCover>>) {
    if (this.projected || !(this.low <= this.high)) return false
    const dx = (this.west + this.east) * .5 - eye.x
    const dz = (this.north + this.south) * .5 - eye.z
    // Pad outward for chart arithmetic. All children have at least the
    // parent's clearance from nearby lights and from its certifying panel.
    // Their lateral spans, heights and maximum curvature are no greater,
    // so each must pass the very same single-panel test.
    const radius = Math.max(this.east - this.west, this.south - this.north) * .5 + 1
    return covered(dx, dz, radius, this.low, this.high)
  }
}
