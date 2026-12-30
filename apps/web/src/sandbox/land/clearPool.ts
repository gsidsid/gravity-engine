import { grain } from '../simulation/survey.ts'

/** The joining worker only needs the map for deep pools in temperate
 * woods. These sparse seat samples schedule work, never classify a pixel.
 * A dry survey or a missed pond keeps the full material. */
export function floodedWoods(cover?: Uint8Array) {
  if (!cover) return false
  for (let i = 0; i + grain <= cover.length; i += grain * 113) {
    // 274 K, 18 cm water and the canopy weight used by field.wooded.
    if (cover[i + 2] >= 148 && cover[i + 3] >= 87 && cover[i + 5] + .12 * cover[i + 6] > 3) return true
  }
  return false
}

/** Chebyshev distance to the nearest block containing a possible crown
 * or trunk. Inspect the final stamps after the worker lanes have merged.
 * Only red and blue change as the sun moves. Never scan from the frame
 * thread. A 2048² survey produces one transferable 64 KiB field. */
export function crownGaps(shade: Uint8Array, size: number) {
  const n = size / 8
  const gaps = new Uint8Array(n * n).fill(255)
  const words = new Uint32Array(shade.buffer, shade.byteOffset, size * size)
  let block = 0
  for (let y = 0; y < size; y += 8)
    for (let x = 0; x < size; x += 8, block++) {
      // Skip eight fully empty pixels together, independent of byte order.
      rows: for (let i = y * size + x, end = i + 8 * size; i < end; i += size) {
        if (!(words[i] | words[i+1] | words[i+2] | words[i+3] |
            words[i+4] | words[i+5] | words[i+6] | words[i+7])) continue
        // The first nonzero weights in poolCanopy are above .049 green
        // and .001 alpha. A reed's stamp alone never exceeds 12 green.
        for (let k = i * 4; k < i * 4 + 32; k += 4)
          if (shade[k + 1] > 12 || shade[k + 3]) {
            gaps[block] = 0
            break rows
          }
      }
    }
  // Two scans propagate the minimum distance along all eight directions.
  for (let i = 0; i < gaps.length; i++) {
    const x = i % n
    const above = i < n ? 255 : Math.min(gaps[i-n], x ? gaps[i-n-1] : 255, x+1 < n ? gaps[i-n+1] : 255)
    gaps[i] = Math.min(gaps[i], 1 + Math.min(above, x ? gaps[i-1] : 255))
  }
  for (let i = gaps.length - 1; i >= 0; i--) {
    const x = i % n
    const below = i+n >= gaps.length ? 255 : Math.min(gaps[i+n], x ? gaps[i+n-1] : 255, x+1 < n ? gaps[i+n+1] : 255)
    gaps[i] = Math.min(gaps[i], 1 + Math.min(below, x+1 < n ? gaps[i+1] : 255))
  }
  return gaps
}
