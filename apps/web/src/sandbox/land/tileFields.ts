// Worker packets are column-major. A single WebGPU vertex binding must
// contain all its attributes within one stride. Interleave the four-byte
// lanes verbatim, keeping signed normal bits and arbitrary packet offsets.
export function packedFields(columns: readonly (Uint8Array | Int8Array)[], count: number) {
  const length = 4 * count
  if (!columns.length || columns.some(column => column.byteLength !== length))
    throw new Error('Invalid terrain field length')
  const stride = columns.length
  const out = new Uint32Array(stride * count)
  for (let c = 0; c < stride; c++) {
    const column = columns[c]
    const source = column.byteOffset % 4 === 0 ? column : column.slice()
    const words = new Uint32Array(source.buffer, source.byteOffset, count)
    for (let i = 0, j = c; i < count; i++, j += stride) out[j] = words[i]
  }
  return new Uint8Array(out.buffer)
}
