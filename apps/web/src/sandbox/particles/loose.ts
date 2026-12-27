// A moving 640 m window of five-metre patches. Address tags distinguish
// fresh ground from an exhausted bed after the window wraps. Interpolate
// the four corners so a plume never paints a square edge across the soil.
const patch = 5, span = 128
export class Loose {
  private readonly swept = new Float32Array(span * span)
  private readonly east = new Int32Array(span * span)
  private readonly south = new Int32Array(span * span)

  gone(east: number, south: number) {
    let sum = 0
    this.corners(east, south, (i, w, x, z) => {
      if (this.east[i] === x && this.south[i] === z) sum += w * this.swept[i]
    })
    return sum
  }
  take(east: number, south: number, stock: number) {
    if (!Number.isFinite(stock)) return
    const part = 1 / Math.max(1e-3, stock * patch * patch)
    this.corners(east, south, (i, w, x, z) => {
      if (this.east[i] !== x || this.south[i] !== z) {
        this.east[i] = x
        this.south[i] = z
        this.swept[i] = 0
      }
      this.swept[i] = Math.min(1, this.swept[i] + part * w)
    })
  }
  /** Wet and snow-covered ground get their supply from weather. */
  lift(east: number, south: number, stock: number | undefined, chance: number) {
    if (chance >= 1) return false
    if (stock === undefined) return true
    if (chance >= 1 - this.gone(east, south)) return false
    this.take(east, south, stock)
    return true
  }
  clear() {
    this.swept.fill(0)
  }
  private corners(east: number, south: number, each: (slot: number, weight: number, x: number, z: number) => void) {
    const u = east / patch, v = south / patch, x = Math.floor(u), z = Math.floor(v)
    for (let i = x; i <= x + 1; i++) for (let j = z; j <= z + 1; j++) {
      const weight = (1 - Math.abs(u - i)) * (1 - Math.abs(v - j))
      if (weight > 0) each((i & (span - 1)) + span * (j & (span - 1)), weight, i, j)
    }
  }
}
