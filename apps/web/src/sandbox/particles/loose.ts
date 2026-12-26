// How much loose matter the ground still holds. Exhaust carries it off, patch by
// patch, so a landing sweeps paving clean and then raises less and less.

/** Side of a patch in metres. */
export const patch = 5
const key = (i: number, j: number) => (i + 32768) * 65536 + j + 32768

export class Loose {
  /** Share gone, 0 to 1, at the corners of a grid on the site chart. */
  private readonly swept = new Map<number, number>()
  /** Counts changes, for readers that keep a copy. */
  version = 0

  /** Whether anything has been carried off at all. */
  get some() {
    return this.swept.size > 0
  }
  /** Share that is gone at a place on the site. */
  gone(east: number, south: number) {
    if (!this.swept.size) return 0
    let sum = 0
    this.corners(east, south, (k, w) => (sum += w * (this.swept.get(k) ?? 0)))
    return sum
  }
  /** Lift one body of dust here. `stock` is how many the ground holds per square metre. */
  take(east: number, south: number, stock: number) {
    if (!Number.isFinite(stock)) return
    const part = 1 / Math.max(1e-3, stock * patch * patch)
    this.corners(east, south, (k, w) => this.swept.set(k, Math.min(1, (this.swept.get(k) ?? 0) + part * w)))
    this.version++
  }
  clear() {
    if (this.swept.size) this.version++
    this.swept.clear()
  }
  private corners(east: number, south: number, each: (key: number, weight: number) => void) {
    const x = east / patch, z = south / patch, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j
    each(key(i, j), (1 - u) * (1 - v))
    each(key(i + 1, j), u * (1 - v))
    each(key(i, j + 1), (1 - u) * v)
    each(key(i + 1, j + 1), u * v)
  }
}
