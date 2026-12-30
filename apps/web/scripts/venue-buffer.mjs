// Build only. Weld only byte-identical corners, preserving hard edges, UV
// seams, distinct lighting and the exact order and winding of every face.
export const attributes = { pos: 3, norm: 3, color: 4, uv: 2, uv2: 2 }
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)

export function pack(parts) {
  const columns = Object.entries(attributes).map(([key, width]) => [bytes(parts[key]), width * 4])
  const unique = new Map(), keep = []
  // After assigning IDs by first use, most index steps are +1.
  // Uint32 wraps in both directions for edges returning to an earlier ID.
  let previous = 0
  const steps = Uint32Array.from(parts.idx, v => {
    const key = columns.map(([data, size]) => data.toString('latin1', v * size, (v + 1) * size)).join('')
    let id = unique.get(key)
    if (id === undefined) {
      id = keep.length
      keep.push(v)
      unique.set(key, id)
    }
    const delta = id - previous
    previous = id
    return delta
  })
  const body = columns.map(([data, size]) => {
    const out = Buffer.alloc(keep.length * size)
    keep.forEach((v, i) => data.copy(out, i * size, v * size, (v + 1) * size))
    return out
  })
  return Buffer.concat([bytes(new Uint32Array([keep.length, steps.length])), ...body, bytes(steps)])
}
