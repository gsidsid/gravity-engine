// Preserve every bit of roads::Section::pack, including signed zero.
// Roads are ordered runs. Most starts repeat the previous end, the next
// offset advances by one segment, and evenly sampled bends have nearly
// constant second differences. Use modular differences of the *bits*,
// never rounded coordinates. Gzip sees one byte plane at a time.
const stride = 9
const rowBytes = stride * Float64Array.BYTES_PER_ELEMENT
const starts = [0, 1, 4, 7],
  ends = [2, 3, 5, 8]

function offset(values: Float64Array, i: number) {
  const x = values[i + 2] - values[i],
    z = values[i + 3] - values[i + 1]
  return values[i + 6] + Math.sqrt(x * x + z * z)
}

export function packRoads(input: Float64Array) {
  if (input.length % stride) throw new Error('Unknown road layout')
  const values = input.slice()
  const bits = new BigUint64Array(values.buffer)
  const prediction = new Float64Array(1)
  const word = new BigUint64Array(prediction.buffer)
  for (let i = bits.length - stride; i >= stride; i -= stride) {
    const prev = i - stride
    for (let j = 0; j < starts.length; j++) bits[i + starts[j]] -= bits[prev + ends[j]]
    prediction[0] = offset(input, prev)
    bits[i + 6] -= word[0]
    bits[i + 8] -= bits[prev + 8]
  }
  for (let pass = 0; pass < 3; pass++)
    for (let i = bits.length - stride; i >= stride; i -= stride) {
      bits[i + 2] -= bits[i + 2 - stride]
      bits[i + 3] -= bits[i + 3 - stride]
    }
  const bytes = new Uint8Array(values.buffer),
    result = new Uint8Array(bytes.length)
  const rows = bytes.length / rowBytes
  for (let c = 0; c < rowBytes; c++)
    for (let r = 0; r < rows; r++) result[c * rows + r] = bytes[r * rowBytes + c]
  return result
}

export function unpackRoads(packed: Uint8Array) {
  if (packed.length % rowBytes) throw new Error('Incomplete road section')
  const rows = packed.length / rowBytes
  const bytes = new Uint8Array(packed.length)
  for (let c = 0; c < rowBytes; c++)
    for (let r = 0; r < rows; r++) bytes[r * rowBytes + c] = packed[c * rows + r]
  const values = new Float64Array(bytes.buffer)
  const bits = new BigUint64Array(bytes.buffer)
  for (let pass = 0; pass < 3; pass++)
    for (let i = stride; i < bits.length; i += stride) {
      bits[i + 2] += bits[i + 2 - stride]
      bits[i + 3] += bits[i + 3 - stride]
    }
  const prediction = new Float64Array(1)
  const word = new BigUint64Array(prediction.buffer)
  for (let i = stride; i < bits.length; i += stride) {
    const prev = i - stride
    for (let j = 0; j < starts.length; j++) bits[i + starts[j]] += bits[prev + ends[j]]
    prediction[0] = offset(values, prev)
    bits[i + 6] += word[0]
    bits[i + 8] += bits[prev + 8]
  }
  return values
}
