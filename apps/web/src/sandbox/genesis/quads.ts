import { clamp, type P } from './exact.ts'

// The form in which a plant goes to the graphics card: quads of four vertices.
//
// Bytes of a vertex: position 3 x f32, in heights of the plant; what it shows,
// tone, across, along as u8; normal 3 x i8 and a spare; key, slot, organs
// along, width / length as u16.
export const stride = 28
/** What a quad shows. 0 is bark, and the shaders in `stock.wgsl.ts` know the rest.
 * A quarter of the age is added in steps of 32. */
export const shows = {
  bark: 0,
  frond: 1,
  fan: 2,
  strap: 3,
  flesh: 4,
  spines: 5,
  flower: 6,
  seed: 7,
  spray: 255,
} as const
export type Put = (
  p: P,
  n: P,
  show: number,
  tone: number,
  across: number,
  along: number,
  own: number,
  organs: number,
  wide: number,
) => void
export function sheet(room: number, height: number, slot: number) {
  const data = new ArrayBuffer(room * 4 * stride)
  const f = new Float32Array(data),
    u8 = new Uint8Array(data),
    i8 = new Int8Array(data),
    u16 = new Uint16Array(data)
  const H = 1 / height
  let v = 0
  const it = {
    data,
    reach: 0,
    quads: () => v >> 2,
    left: () => room - (v >> 2),
    put: ((p, n, show, tone, a, t, own, organs, wide) => {
      const w = v * 7,
        q = w * 4
      f[w] = p[0] * H
      f[w + 1] = p[1] * H
      f[w + 2] = p[2] * H
      u8[q + 12] = show
      u8[q + 13] = clamp(tone, 0, 1.6) * 159
      // Twelve bits each, the last four of them above the slot: a trunk has more
      // plates along it than a byte can tell apart.
      const across = clamp(a) * 4080,
        along = clamp(t) * 4080
      u8[q + 14] = across >> 4
      u8[q + 15] = along >> 4
      i8[q + 16] = n[0] * 127
      i8[q + 17] = n[1] * 127
      i8[q + 18] = n[2] * 127
      u16[w * 2 + 10] = own
      u16[w * 2 + 11] = slot | ((across & 15) << 8) | ((along & 15) << 12)
      u16[w * 2 + 12] = Math.min(65535, organs * 64)
      u16[w * 2 + 13] = Math.min(65535, wide * 8192)
      v++
      it.reach = Math.max(it.reach, Math.sqrt(p[0] * p[0] + p[2] * p[2]) * H)
    }) as Put,
  }
  return it
}
export type Sheet = ReturnType<typeof sheet>
