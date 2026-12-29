/** One immutable table for a family of procedural materials. Every draw
 * selects a row by offset. The shader, layout and bindings stay the same
 * across seeds, even when a submission contains many different recipes. */
export function patternTable<T>(
  device: GPUDevice, label: string, size: number, records: readonly T[],
  pack: (bytes: ArrayBuffer, offset: number, record: T, index: number) => void,
) {
  const alignment = device.limits.minUniformBufferOffsetAlignment
  const stride = Math.ceil(size / alignment) * alignment
  const buffer = device.createBuffer({
    label, size: stride * Math.max(1, records.length), usage: GPUBufferUsage.UNIFORM, mappedAtCreation: true,
  })
  try {
    const bytes = buffer.getMappedRange()
    records.forEach((record, i) => pack(bytes, i * stride, record, i))
    buffer.unmap()
    return { resource: { buffer, size }, stride }
  } catch (error) {
    buffer.destroy()
    throw error
  }
}
