import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Prototype } from './batches'

// Sixty-four instance matrices fit in 4 KiB. Batch scattered removals in
// pages so a turn never issues a buffer upload for each individual house.
const page = 64
type Source = Float32Array | ((out: Float32Array, offset: number, address: number) => void)

export function copyPlacement(data: Float32Array, j: number, rows: Float32Array, i: number) {
  for (let k = 0; k < 16; k += 4) {
    data[j+k] = rows[i+k]
    data[j+k+1] = rows[i+k+1]
    data[j+k+2] = rows[i+k+2]
    data[j+k+3] = rows[i+k+3]
  }
}

/** Zero means out of view. Release missing addresses, including entire
 * culled sectors, then install new arrivals and changes of level. */
export function residency(size: number) {
  const previous = new Uint8Array(size), seen = new Uint8Array(size)
  function finish(leave: (i: number, level: number) => void, enter: (i: number, level: number) => void) {
    // Remove before adding so a camera turn needs room for only one view.
    for (let i = 0; i < size; i++) if (previous[i] && !seen[i]) leave(i, previous[i])
    for (let i = 0; i < size; i++) if (seen[i] && seen[i] !== previous[i]) enter(i, seen[i])
    previous.set(seen)
    seen.fill(0)
  }
  return { previous, seen, finish }
}

/** The survey owns the transforms. Each address belongs to just one
 * silhouette design, so all designs share the address -> row table. Only the
 * visible prefix is drawn. Vacating a row moves the last occupant into it,
 * without moving any of the other streets or rewriting their GPU buffers. */
export class Placements {
  private readonly model: Prototype
  private readonly source: Source
  private readonly slots: Uint32Array
  private occupants = new Uint32Array(0)
  private pages = new Uint8Array(0)
  private changed = false

  constructor(model: Prototype, source: Source, slots: Uint32Array) {
    this.model = model
    this.source = source
    this.slots = slots
    model.placements = this
  }

  clear() {
    for (let i = 0; i < this.model.count / 16; i++) this.slots[this.occupants[i]] = 0
    this.model.count = 0
    this.pages.fill(0)
    this.changed = false
  }

  set(address: number, visible: boolean) {
    const row = this.slots[address] - 1
    if ((row >= 0) === visible) return
    const p = this.model
    let write = row
    if (visible) {
      write = p.count / 16
      if (write === this.occupants.length) {
        const capacity = Math.max(4, write * 2)
        const data = new Float32Array(capacity * 16)
        const occupants = new Uint32Array(capacity)
        data.set(p.data)
        occupants.set(this.occupants)
        p.data = data
        p.built = false
        this.occupants = occupants
        this.pages = new Uint8Array(Math.ceil(capacity / page))
        this.changed = false
      }
      this.occupants[write] = address
      this.slots[address] = write + 1
      if (typeof this.source === 'function') this.source(p.data, p.count, address)
      else copyPlacement(p.data, p.count, this.source, address * 16)
      p.count += 16
    } else {
      this.slots[address] = 0
      p.count -= 16
      if (row * 16 === p.count) return
      const moved = this.occupants[p.count / 16]
      this.slots[moved] = row + 1
      this.occupants[row] = moved
      copyPlacement(p.data, row * 16, p.data, p.count)
    }
    if (p.built) {
      this.pages[Math.floor(write / page)] = 1
      this.changed = true
    }
  }

  publish(mesh: Mesh) {
    if (!this.changed) return
    const count = this.model.count / 16
    for (let i = 0; i * page < count; i++) {
      if (!this.pages[i]) continue
      const start = i * page
      while (this.pages[i + 1]) i++
      const end = Math.min(count, (i + 1) * page)
      // The numeric overload takes a count and offset in matrices.
      mesh.thinInstancePartialBufferUpdate('matrix', end - start, start)
    }
    this.pages.fill(0)
    this.changed = false
  }
}
