// Mirror the engine's byte-level uploads. Checking only the CPU arrays
// misses stale GPU rows, wrong offsets and a smaller allocation on rebuild.
export function instanceUploads(engine, record) {
  const live = new WeakMap()
  const create = engine.createDynamicVertexBuffer.bind(engine)
  engine.createDynamicVertexBuffer = (data, ...rest) => {
    const buffer = create(data, ...rest)
    const bytes = typeof data === 'number'
      ? new Uint8Array(data)
      : new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice()
    buffer.capacity = bytes.length
    live.set(buffer, bytes)
    return buffer
  }
  const update = engine.updateDynamicVertexBuffer.bind(engine)
  engine.updateDynamicVertexBuffer = (buffer, data, start = 0, length = data.byteLength) => {
    live.get(buffer).set(new Uint8Array(data.buffer, data.byteOffset, length), start)
    record(buffer, start, length)
    update(buffer, data, start, length)
  }
  return live
}
