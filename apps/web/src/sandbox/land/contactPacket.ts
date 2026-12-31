import type { LandDetail } from './detail.ts'

type Source = Pick<LandDetail, 'east' | 'south' | 'vertices' | 'biomes' | 'soils'>
export type ContactPacket = Source & {
  material: Uint32Array<ArrayBuffer>
}

// Each of the original worker's 15 words keeps its address in this table.
// Word zero (height) is supplied separately by the CPU after rim blending.
// A constant plane points at its one exact word in the second table row.
const header = 32
const bands = [[0,4], [4,8], [12,3]] as const
const bits = (data: Float32Array | Uint8Array) => new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4)

/** The landscape worker owns a finished survey until it transfers both
 * buffers together. The original survey remains intact for sounding,
 * vegetation and water. No plane is inferred from an earlier window. */
export function prepareContact(detail: LandDetail) {
  if (detail.prepared) detail.prepared = undefined
  const { east, south, vertices, biomes, soils } = detail
  const n = east.length, count = n*n
  if (n !== 257 || south.length !== n || vertices.length !== 4*count ||
      biomes?.length !== 8*count || soils?.length !== 12*count || soils.byteOffset % 4) return
  const fields = [bits(vertices), bits(biomes), bits(soils)]
  const table = new Uint32Array(header)
  let size = header
  for (const [id, [base, stride]] of bands.entries()) {
    const src = fields[id]
    for (let i = base ? 0 : 1; i < stride; i++) {
      const first = src[i], slot = base + i
      let j = i + stride
      // 257² samples are one word followed by complete groups of four.
      // Test all bits, including signed zero and subnormal cover weights.
      while (j < src.length && ((src[j] ^ first) | (src[j+stride] ^ first) |
        (src[j+2*stride] ^ first) | (src[j+3*stride] ^ first)) === 0) j += 4*stride
      if (j >= src.length) {
        table[slot] = slot + 16
        table[slot + 16] = first
      } else {
        table[slot] = size
        size += count
        // Keep the temporary material plus its queue copy smaller than
        // one ordinary 15-word upload. Dense surveys take the direct path.
        if (2*size >= 15*count) return
      }
    }
  }

  const material = new Uint32Array(size)
  material.set(table)
  for (const [id, [base, stride]] of bands.entries()) {
    const src = fields[id]
    for (let i = base ? 0 : 1; i < stride; i++) {
      const at = table[base + i]
      if (at < header) continue
      material[at] = src[i]
      for (let j = i + stride, dst = at + 1; j < src.length; j += 4*stride) {
        material[dst++] = src[j]
        material[dst++] = src[j+stride]
        material[dst++] = src[j+2*stride]
        material[dst++] = src[j+3*stride]
      }
    }
  }
  detail.prepared = { east, south, vertices, biomes, soils, material }
  return material.buffer
}
