import type { District } from '../../simulation/sites'

export type Position = readonly [number, number, number]
export const reflectorLimit = 12

// The district cannot draw into the flight cube while reading from it.
// Trace its nearby chart envelopes in front of the landscape instead.
// A bounded pair of vec4 arrays is shared by every draw of the shader.
export function frontage(plan: District[]) {
  const lower = new Array<number>(4 * reflectorLimit).fill(0)
  const upper = new Array<number>(4 * reflectorLimit).fill(0)
  let ex = Infinity,
    ey = Infinity,
    ez = Infinity
  const distance = new Float64Array(reflectorLimit)
  let count = 0
  function update([east, y, south]: Position) {
    if ((east - ex) ** 2 + (y - ey) ** 2 + (south - ez) ** 2 < 8 ** 2) return false
    ex = east
    ey = y
    ez = south
    count = 0
    for (const d of plan) {
      if (Math.abs(east - d.x) > d.halfX + 370 || Math.abs(south - d.z) > d.halfZ + 370) continue
      for (let k = 0; k < d.blocks.length; k++) {
        const [x, z, w, h, height] = d.blocks[k]
        // Exclude antennae and small street details. Reduce the envelope
        // by the building setback so a ray starting at its wall can leave.
        const role = d.uses?.[k] ?? d.kind
        if (height < 6 || role === 'array') continue
        const side = 0.91 * w,
          depth = 0.91 * h
        const floor = d.base - (d.openGround ? 3 : 0),
          roof = d.base + 0.95 * height
        const dx = Math.max(0, Math.abs(east - x) - side),
          dz = Math.max(0, Math.abs(south - z) - depth)
        const dy = Math.max(0, floor - y, y - roof)
        const score = dx * dx + dy * dy + dz * dz
        if (score > 370 ** 2 || (count === reflectorLimit && score >= distance[count - 1])) continue
        let i = Math.min(count, reflectorLimit - 1)
        while (i > 0 && score < distance[i - 1]) {
          distance[i] = distance[i - 1]
          for (let j = i * 4; j < i * 4 + 4; j++) {
            lower[j] = lower[j - 4]
            upper[j] = upper[j - 4]
          }
          i--
        }
        distance[i] = score
        if (count < reflectorLimit) count++
        const a = i * 4
        lower[a] = x - side
        lower[a + 1] = floor
        lower[a + 2] = z - depth
        lower[a + 3] = role === 'habitat' ? 1 : 0
        upper[a] = x + side
        upper[a + 1] = roof
        upper[a + 2] = z + depth
        upper[a + 3] = (d.seed % 997) / 997
      }
    }
    return true
  }
  return {
    lower,
    upper,
    update,
    get count() {
      return count
    },
  }
}
