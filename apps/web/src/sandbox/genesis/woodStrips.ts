import { levels, most, sides, type Far } from './far.ts'

type Write<T> = (pixels: T, x: number, y: number, width: number, height: number) => void

/** Combine adjacent writes only within the same far-worker callback. Keep
 * every logical slot, the order of replacements and the arrival clock. A
 * negative slot means that packet did not need this form. No old slot or
 * GPU contents are consulted, even on a chart handoff. */
export function woodStrips(batch: number, tile: { across: number; wide: number; high: number },
  bodies: Write<Uint8Array>, limbs: Write<Uint32Array>) {
  const body = new Int32Array(batch), limb = new Int32Array(batch)
  const pixels = new Uint8Array(batch * tile.wide * tile.high * 2)
  const pairs = new Uint16Array(pixels.buffer), words = new Uint32Array(batch * most * 4)
  return {
    body, limb,
    begin() {
      body.fill(-1)
      limb.fill(-1)
    },
    write(packets: readonly (Far | null)[]) {
      for (let i = 0; i < packets.length;) {
        const slot = body[i]
        if (slot < 0) { i++; continue }
        const column = slot % tile.across
        let end = i + 1
        while (end < packets.length && column + end - i < tile.across && body[end] === slot + end - i) end++
        const width = (end - i) * tile.wide
        // The bottom metadata row is shorter than a crown. Restore all
        // padding to zero when a previous strip had a different width.
        pixels.fill(0, levels * width * 2, tile.high * width * 2)
        for (let j = i; j < end; j++) {
          const source = packets[j]!.body, x = (j - i) * tile.wide
          const row = new Uint16Array(source.buffer, source.byteOffset, levels * sides)
          for (let l = 0; l < levels; l++) {
            const from = l * sides, to = l * width + x
            pairs[to] = row[from + sides - 1]
            for (let a = 0; a < sides; a++) pairs[to + 1 + a] = row[from + a]
            pairs[to + sides + 1] = row[from]
          }
          pixels.set(source.subarray(levels * sides * 2), (levels * width + x) * 2)
        }
        bodies(pixels.subarray(0, tile.high * width * 2), column * tile.wide,
          Math.floor(slot / tile.across) * tile.high, width, tile.high)
        i = end
      }
      for (let i = 0; i < packets.length;) {
        const slot = limb[i]
        if (slot < 0) { i++; continue }
        let end = i + 1, stride = packets[i]!.table.length, total = stride
        while (end < packets.length && limb[end] === slot + end - i) {
          const n = packets[end]!.table.length, widest = Math.max(n, stride)
          // The shader can only read the live prefix of each row. Keep
          // padding below 25% even when a tall tree follows a small one.
          if (widest * (end - i + 1) > 1.25 * (total + n)) break
          stride = widest
          total += n
          end++
        }
        if (end === i + 1) limbs(packets[i]!.table, 0, slot, stride / 4, 1)
        else {
          for (let j = i; j < end; j++) {
            const data = packets[j]!.table, at = (j - i) * stride
            words.set(data, at)
            if (data.length < stride) words.fill(0, at + data.length, at + stride)
          }
          limbs(words.subarray(0, stride * (end - i)), 0, slot, stride / 4, end - i)
        }
        i = end
      }
    },
  }
}
