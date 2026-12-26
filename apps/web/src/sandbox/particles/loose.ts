// A dry landing sweeps the apron clean sooner than a deep bed of sand.
// A fixed window of five-metre squares keeps the cost independent of flight
// duration. Coordinates distinguish untouched ground after each window wrap.
const patch = 5,
  span = 128
export class Loose {
  private readonly gone = new Float32Array(span * span)
  private readonly east = new Int32Array(span * span)
  private readonly south = new Int32Array(span * span)

  /** Share available before lifting one parcel. Snow and wet films have
   * their own supply, independent of how much dry dust was swept up here. */
  lift(east: number, south: number, stock: number | undefined, chance: number) {
    if (chance >= 1) return false
    if (stock === undefined) return true
    const x = Math.floor(east / patch),
      z = Math.floor(south / patch)
    const i = (x & (span - 1)) + span * (z & (span - 1))
    if (this.east[i] !== x || this.south[i] !== z) {
      this.east[i] = x
      this.south[i] = z
      this.gone[i] = 0
    }
    if (chance >= 1 - this.gone[i]) return false
    this.gone[i] = Math.min(1, this.gone[i] + 1 / (stock * patch * patch))
    return true
  }
  clear() {
    this.gone.fill(0)
  }
}
