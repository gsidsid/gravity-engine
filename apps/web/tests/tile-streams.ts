// Laboratory only. Keep the candidate out of the flight renderer until
// its CPU cost and WebGL transfer savings justify the extra machinery.
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Geometry } from '@babylonjs/core/Meshes/geometry'

type Column = Uint8Array | Int8Array
type Fields = Record<string, Column>
const originals: Record<string, string> = { farNormal: 'normal', farPasture: 'pasture', farArid: 'arid' }

// The worker writes contiguous columns. Excavation, an early parent,
// provisional grids and older persistent packets can have independent
// arrays. Pack only those cases, without interpreting signed bytes.
function packedFields(columns: readonly Column[], count: number, scratch?: Uint8Array) {
  const length = 4 * count
  const first = columns[0]
  if (!first || columns.some(column => column.byteLength !== length))
    throw new Error('Invalid terrain field length')
  if (columns.every((column,i) =>
    column.buffer === first.buffer && column.byteOffset === first.byteOffset + i * length))
    return new Uint8Array(first.buffer, first.byteOffset, columns.length * length)
  const size = columns.length * length
  const out = scratch && scratch.length >= size ? scratch.subarray(0, size) : new Uint8Array(size)
  for (let i = 0; i < columns.length; i++) out.set(columns[i], length * i)
  return out
}

// Permanent covers already belong to a worker packet kept for child
// transitions. Compact gapped columns only for upload, never retain a
// second packet per tile. Babylon may request the data on context restore.
class Compact extends Buffer {
  source?: Column[]
  override getData() {
    return this.source && !this.isDisposed ? packedFields(this.source, this.source[0].length / 4) : super.getData()
  }
  override _rebuild() {
    this._data = this.getData()
    try { super._rebuild() } finally { this._data = null }
  }
}

class Constant extends Buffer {
  users = 0
  word = 0
  pool!: Map<number, Constant>
  override _rebuild() {}
  restore() { super._rebuild() }
}
class Borrowed extends VertexBuffer {
  override dispose() {
    const field = this.getWrapperBuffer() as Constant
    if (!this.isDisposed && --field.users === 0) {
      field.pool.delete(field.word)
      field.dispose()
    }
    super.dispose()
  }
}

// The signedness belongs to each attribute. The shared bytes hold one
// repeated raw word, including every vertex of the skirt.
export function tileStreams(engine: AbstractEngine, corners: number) {
  const pool = new Map<number, Constant>()
  let scratch: Uint8Array | undefined
  function constant(v: Column) {
    if (v.byteOffset % 4) return
    const words = new Uint32Array(v.buffer, v.byteOffset, corners), word = words[0]
    if (words[corners - 1] !== word || words[corners >> 1] !== word) return
    let field = pool.get(word)
    if (!field && pool.size >= 4) return
    let i = 1
    for (; i + 7 < corners; i += 8) {
      if (words[i] !== word || words[i+1] !== word || words[i+2] !== word || words[i+3] !== word ||
          words[i+4] !== word || words[i+5] !== word || words[i+6] !== word || words[i+7] !== word) return
    }
    for (; i < corners; i++) if (words[i] !== word) return
    if (!field) {
      field = new Constant(engine, new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice(), false, 4, false, false, true)
      field.word = word
      field.pool = pool
      pool.set(word, field)
    }
    field.users++
    return field
  }
  function bind(shape: Geometry, columns: Fields, count: number, regular: boolean, own?: Fields) {
    const keys = Object.keys(columns), values = Object.values(columns)
    if (!values.length || values.some(v => v.byteLength !== count * 4))
      throw new Error('Invalid terrain field length')
    const share = regular && count === corners
    const active: Column[] = []
    const streams = values.map((v, i) => {
      if (share) {
        // A child arriving early uses its own three covers unchanged.
        // Only the fade views are replaced when its real parent arrives.
        const kind = originals[keys[i]]
        if (own && kind && v === own[kind]) {
          const alias = shape.getVertexBuffer(kind)
          if (alias) return alias
        }
        const fixed = constant(v)
        if (fixed) return fixed
      }
      active.push(v)
    })
    let stream: Buffer | undefined
    if (active.length) {
      if (share && !own && active.length !== values.length) scratch ??= new Uint8Array(corners * 4 * 8)
      const bytes = packedFields(active, count, share && !own ? scratch : undefined)
      const Wrapper = bytes.buffer === scratch?.buffer ? Compact : Buffer
      stream = new Wrapper(engine, bytes, false, 4, false, false, true)
    }
    let next = 0
    for (let i = 0; i < keys.length; i++) {
      const source = streams[i], alias = source instanceof VertexBuffer
      const buffer = alias ? source.getWrapperBuffer() : source ?? stream!
      const View = source instanceof Constant ? Borrowed : VertexBuffer
      const offset = alias ? source.byteOffset : source ? 0 : 4 * count * next++
      shape.setVerticesBuffer(new View(engine, buffer, keys[i], {
        size: 4, type: values[i] instanceof Int8Array ? VertexBuffer.BYTE : VertexBuffer.UNSIGNED_BYTE,
        normalized: true, useBytes: true, offset, stride: 4,
        takeBufferOwnership: !source && offset === 0,
      }), count)
    }
    if (stream instanceof Compact) {
      stream.source = active
      stream._data = null
    }
  }
  return { bind, restore() { for (const field of pool.values()) field.restore() } }
}
