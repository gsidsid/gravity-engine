import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Prototype } from './batches'

// Sixty-four instance matrices fit in 4 KiB. Batch scattered removals in
// pages so a turn never issues a buffer upload for each individual house.
const page = 64
export type Source = Float32Array | ((out: Float32Array, offset: number, address: number) => void)

export function place(out:Float32Array,k:number,x:number,y:number,z:number,c:number,s:number,sx=1,sy=1,sz=1,grade=0){
  const inv=1/Math.sqrt(1+grade*grade)
  out[k]=c*sx;out[k+1]=0;out[k+2]=-s*sx;out[k+3]=0
  out[k+4]=-s*grade*inv*sy;out[k+5]=inv*sy;out[k+6]=-c*grade*inv*sy;out[k+7]=0
  out[k+8]=s*inv*sz;out[k+9]=grade*inv*sz;out[k+10]=c*inv*sz;out[k+11]=0
  out[k+12]=x;out[k+13]=y;out[k+14]=z;out[k+15]=1
}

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
  // Most streets keep their old state. Compare four at a time and
  // revisit just the changed groups, still in original survey order.
  const words = Math.ceil(size / 4)
  const before = new Uint32Array(words), after = new Uint32Array(words)
  const previous = new Uint8Array(before.buffer, 0, size), seen = new Uint8Array(after.buffer, 0, size)
  const changed = new Uint32Array(words)
  function finish(leave: (i: number, level: number) => void, enter: (i: number, level: number) => void) {
    // Remove before adding so a camera turn needs room for only one view.
    let count = 0
    for (let j = 0; j < words; j++) {
      if (before[j] === after[j]) continue
      changed[count++] = j
      const end = Math.min(size, j * 4 + 4)
      for (let i = j * 4; i < end; i++) if (previous[i] && !seen[i]) leave(i, previous[i])
    }
    for (let k = 0; k < count; k++) {
      const j = changed[k], end = Math.min(size, j * 4 + 4)
      for (let i = j * 4; i < end; i++) if (seen[i] && seen[i] !== previous[i]) enter(i, seen[i])
    }
    before.set(after)
    after.fill(0)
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
  private readonly forms?: { at: (address: number) => number, rows: Float32Array }

  constructor(model: Prototype, source: Source, slots: Uint32Array, drawing?: (address: number) => number) {
    this.model = model
    this.source = source
    this.slots = slots
    if (drawing) this.forms = { at: drawing, rows: new Float32Array(0) }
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
        if (this.forms) {
          const rows = new Float32Array(capacity)
          rows.set(this.forms.rows)
          this.forms.rows = rows
        }
        this.pages = new Uint8Array(Math.ceil(capacity / page))
        this.changed = false
      }
      this.occupants[write] = address
      if (this.forms) this.forms.rows[write] = this.forms.at(address)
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
      if (this.forms) this.forms.rows[row] = this.forms.rows[p.count / 16]
      copyPlacement(p.data, row * 16, p.data, p.count)
    }
    if (p.built) {
      this.pages[Math.floor(write / page)] = 1
      this.changed = true
    }
  }

  install(mesh: Mesh) {
    if (this.forms) mesh.thinInstanceSetBuffer('cityDrawing', this.forms.rows, 1, false)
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
      if (this.forms) mesh.thinInstancePartialBufferUpdate('cityDrawing', end - start, start)
    }
    this.pages.fill(0)
    this.changed = false
  }
}
