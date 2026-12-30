// Build only. Weld only byte-identical corners, preserving hard edges, UV
// seams, distinct lighting and the exact order and winding of every face.
export const attributes = { pos: 3, norm: 3, color: 4, uv: 2, uv2: 2 }
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)

// Record addresses in the mesh that already ships as a procedural model.
// Keep signed deltas in separate streams so repeated faces compress together.
function deltas(sequence) {
  const out = []
  let last = 0
  for (const value of sequence) {
    const d = value - last
    let bits = ((d << 1) ^ (d >> 31)) >>> 0
    while (bits > 127) {
      out.push(128 | (bits & 127))
      bits >>>= 7
    }
    out.push(bits)
    last = value
  }
  return Buffer.from(out)
}

export function pack(parts, selection) {
  const columns = Object.entries(attributes).map(([key, width]) => [bytes(parts[key]), width * 4])
  const unique = new Map(), keep = []
  const indices = Uint32Array.from(parts.idx, v => {
    const key = columns.map(([data, size]) => data.toString('latin1', v * size, (v + 1) * size)).join('')
    let id = unique.get(key)
    if (id === undefined) {
      id = keep.length
      keep.push(v)
      unique.set(key, id)
    }
    return id
  })
  // The smallest silhouette arrives first. It must not wait for the full mesh.
  const refs = selection
    ? ['place', 'source', 'paint'].map(k => deltas(keep.map(v => selection[k][v])))
    : columns.map(([data, size]) => {
        const out = Buffer.alloc(keep.length * size)
        keep.forEach((v, i) => data.copy(out, i * size, v * size, (v + 1) * size))
        return out
      })
  const header = bytes(new Uint32Array([keep.length, indices.length]))
  return Buffer.concat([header, ...refs, deltas(indices)])
}
