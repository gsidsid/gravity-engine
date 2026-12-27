// A stamp already carries normalized atlas coordinates. Their integer
// parts are free. Zero changes neither the lookup nor the steady-state draw.
// Quantize both sides of a shared edge in the same direction.
export function coverage(lo: number, hi: number) {
  const a = Math.round(lo * 256), b = Math.round(hi * 256)
  return b > a ? a * 512 + b : 0
}
export function stampCoverage(stamp: Float32Array, index: number, mask: number) {
  const at = index * 4
  stamp[at] += mask >> 9
  stamp[at + 1] += 256 - (mask & 511)
}
