/** Separate noisy channels from constant ones before HTTP compression.
 * Each byte is the difference from its left neighbour. Smooth cloud layers
 * additionally predict that difference from the preceding latitude. */
export function chartBytes(input: Uint8Array, width: number, channels: number, encode: boolean) {
  const count = width * width / 2
  if (input.length !== count * channels) throw new Error('Incomplete initial chart')
  const output = new Uint8Array(input.length)
  const pixels = encode ? input : output
  for (let c = 0; c < channels; c++) {
    const vertical = channels === 4 && c < 2
    let left = 0, diagonal = 0
    for (let i = 0, j = c, plane = count * c; i < count; i++, j += channels, plane++) {
      const above = vertical && i >= width ? pixels[j - width * channels] : 0
      const prediction = left + above - diagonal
      if (encode) output[plane] = pixels[j] - prediction
      else pixels[j] = input[plane] + prediction
      left = pixels[j]
      diagonal = above
    }
  }
  return output
}
