import type { Prototype } from './batches'

type Strip = {
  part: Prototype
  bounds: Prototype['bounds']
  rows: Float32Array
  length: number
}

/** A single truss between consecutive route stations. Its three immutable
 * prototype streams stay in the same per-mesh order as the scalar drawing.
 * The envelope includes both the original visibility probes and the origins
 * tested by Streets.inFrame, after rounding the matrices to Float32. */
export class PanelRun {
  readonly strips: Strip[]
  private left = Infinity
  private right = -Infinity
  private low = Infinity
  private high = -Infinity
  private north = Infinity
  private south = -Infinity
  x = 0
  y = 0
  z = 0
  u = 0
  v = 0
  w = 0

  constructor(count: number, deck: Prototype, chord: Prototype, web: Prototype) {
    this.strips = [deck, chord, web].map(part => ({
      part, bounds: part.bounds, rows: new Float32Array(count * 16), length: 0,
    }))
  }

  // Exact segment coordinates, before matrix rounding. Distance tests use
  // the deck and the centre tests use a point sixteen metres below it.
  station(x: number, y: number, z: number) {
    this.include(x, y, z)
    this.include(x, y - 16, z)
  }

  private include(x: number, y: number, z: number) {
    this.left = Math.min(this.left, x)
    this.right = Math.max(this.right, x)
    this.low = Math.min(this.low, y)
    this.high = Math.max(this.high, y)
    this.north = Math.min(this.north, z)
    this.south = Math.max(this.south, z)
  }

  record(i: number, m: Float32Array) {
    const strip = this.strips[i]
    strip.rows.set(m, strip.length)
    strip.length += 16
    const box = strip.bounds
    if (box) {
      const { x, y, z } = box
      this.include(m[12] + m[0] * x + m[4] * y + m[8] * z,
        m[13] + m[1] * x + m[5] * y + m[9] * z,
        m[14] + m[2] * x + m[6] * y + m[10] * z)
    }
  }

  finish() {
    for (const strip of this.strips)
      if (strip.length < strip.rows.length) strip.rows = strip.rows.subarray(0, strip.length)
    this.x = (this.left + this.right) * .5
    this.y = (this.low + this.high) * .5
    this.z = (this.north + this.south) * .5
    // Outward slack covers rounding in the two coordinate systems.
    this.u = (this.right - this.left) * .5 + 1
    this.v = (this.high - this.low) * .5 + 1
    this.w = (this.south - this.north) * .5 + 1
    return this
  }
}
