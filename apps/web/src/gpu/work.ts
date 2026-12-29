/** A row of a destination is the smallest independently writable unit.
 * Advance only after the caller encoded each stripe. A new revision owns a
 * fresh sweep, so a superseded request never has to drain a command list. */
export class Sweep {
  readonly width: number
  readonly height: number
  private row = 0

  constructor(width: number, height: number) {
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0)
      throw RangeError('Expected a nonempty integer work rectangle')
    this.width = width
    this.height = height
  }

  get pending() { return this.width * (this.height - this.row) }
  get complete() { return this.row === this.height }

  advance(pixels: number, encode: (row: number, rows: number) => void) {
    const rows = Math.min(this.height - this.row, Math.floor(pixels / this.width))
    if (!(rows > 0)) return 0
    encode(this.row, rows)
    this.row += rows
    return rows * this.width
  }
}
