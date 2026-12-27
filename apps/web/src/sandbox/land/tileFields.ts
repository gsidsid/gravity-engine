// The worker writes contiguous columns. Excavation, an early parent,
// provisional grids and older persistent packets can have independent
// arrays. Pack only those cases, without interpreting signed bytes.
export function packedFields(columns: readonly (Uint8Array | Int8Array)[], count: number) {
  const length = 4 * count
  const first = columns[0]
  if (!first || columns.some(column => column.byteLength !== length))
    throw new Error('Invalid terrain field length')
  if (columns.every((column,i) =>
    column.buffer === first.buffer && column.byteOffset === first.byteOffset + i * length))
    return new Uint8Array(first.buffer, first.byteOffset, columns.length * length)
  const out = new Uint8Array(columns.length * length)
  for (let i = 0; i < columns.length; i++) out.set(columns[i], length * i)
  return out
}
