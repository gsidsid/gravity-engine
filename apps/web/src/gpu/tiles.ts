/**
 * Stable lists of overlapping shapes per tile, ready for a storage buffer.
 * Workgroups own disjoint pixels. A list is always traversed in input
 * order, even when one large shape touches many tiles. No GPU sorting,
 * atomics or fixed limit on the number of shapes overlapping one tile.
 */
export class TileIndex {
  private readonly across: number
  private readonly step: number
  private readonly cursor: Uint32Array
  private bounds = new Uint16Array(4 * 256)
  private list = new Uint32Array(0)
  private count = 0

  constructor(width: number, height: number, step: number) {
    this.step = step
    this.across = Math.ceil(width / step)
    this.cursor = new Uint32Array(this.across * Math.ceil(height / step))
  }

  /** Bounds are inclusive, clipped integer pixel coordinates. */
  add(left: number, top: number, right: number, bottom: number) {
    const x0 = Math.floor(left / this.step), x1 = Math.floor(right / this.step)
    const y0 = Math.floor(top / this.step), y1 = Math.floor(bottom / this.step)
    const index = this.count++
    if (index * 4 === this.bounds.length) {
      const larger = new Uint16Array(this.bounds.length * 2)
      larger.set(this.bounds)
      this.bounds = larger
    }
    const { across, bounds, cursor } = this
    bounds[index * 4] = x0
    bounds[index * 4 + 1] = y0
    bounds[index * 4 + 2] = x1
    bounds[index * 4 + 3] = y1
    for (let y = y0; y <= y1; y++)
      for (let i = y * across + x0, end = y * across + x1; i <= end; i++) cursor[i]++
    return index
  }

  /** Absolute offsets followed by packed record indices. Valid until the
   * next finish, so callers can queue the upload without keeping a copy. */
  finish() {
    const { cursor, bounds, across } = this
    let size = cursor.length + 1
    for (let i = 0; i < cursor.length; i++) {
      const count = cursor[i]
      cursor[i] = size
      size += count
    }
    if (this.list.length < size) this.list = new Uint32Array(Math.max(size, this.list.length * 2))
    const { list } = this
    list.set(cursor)
    list[cursor.length] = size
    for (let k = 0; k < this.count; k++) {
      const x0 = bounds[4 * k], x1 = bounds[4 * k + 2], y1 = bounds[4 * k + 3]
      for (let y = bounds[4 * k + 1]; y <= y1; y++)
        for (let i = y * across + x0, end = y * across + x1; i <= end; i++) list[cursor[i]++] = k
    }
    this.count = 0
    cursor.fill(0)
    return list.subarray(0, size)
  }
}
