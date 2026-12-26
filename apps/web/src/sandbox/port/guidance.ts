import { masts } from './layout'
import { type Works, tau, steel, carbon, tile, concrete, safety } from './kit'

export function beacons(works: Works) {
  for (let j = 0; j < 32; j++) {
    const a = ((j + 0.5) * tau) / 32
    works.lamp(
      [43.721 * Math.cos(a), 0.097, 43.721 * Math.sin(a)],
      j % 4 === 0 ? 0xffedb3 : 0xff902d,
      2.546,
      2,
    )
  }
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      for (let j = 0; j < 34; j++) {
        const z = s * (77 + 20.69 * j)
        works.lamp([d * 38.879, 0.097, z], j % 4 === 0 ? 0xffad36 : 0xffe7ac, 2.658, 3 + j / 34)
        if (j % 2 === 0) works.lamp([d * (z * s < 248 ? 65.31 : 49.79), 0.093, z], 0x83bbff, 1.843)
      }
      for (let i = 1; i < 9; i++) works.lamp([d * (3.92 * i), 0.079, s * 766.6], 0x5fefa5, 2.964)
      for (let i = 0; i < 3; i++)
        works.lamp([d * 3.2, 0.079, s * (777 + 8.3 * i)], 0xff762f, 3.428, 3.92 + i * 0.03)
      for (let j = 0; j < 5; j++) works.lamp([s * (49 + j * 5.712), 0.096, d * 14.2], 0x96c4ff, 1.42)
    }
  // High mast floodlights flank each taxi lane. No pole crosses |x|=80.
  for (const [x, z, , , top] of masts) {
    const s = Math.sign(x),
      h = top - 1
    works.box(concrete, [x, 0.536, z], [2.088, 1.141, 2.019])
    works.pipe(steel, [x, 0, z], [x, h, z], 0.258, 9, 0.142)
    works.pipe(safety, [x, 0.868, z], [x, 3.512, z], 0.26, 8)
    works.box(carbon, [x, h, z], [1.016, 0.973, 3.334])
    works.face(tile.light, x - 0.524 * s, h, z, 2.967, 0.631, -s)
    works.lamp([x - 0.606 * s, h, z], 0xffd09a, 4.873)
  }
}
