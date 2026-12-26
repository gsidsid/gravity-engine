import { type Works, tile, tau } from './kit'
import { alloy as c, sides, pane } from './arcticSkin'

export function markFrost(g: Works) {
  for (let j = 0; j < 48; j++) {
    const θ = (j * tau) / 48
    g.lamp([45.47 * Math.cos(θ), 0.082, 45.47 * Math.sin(θ)], j % 6 ? 0xff9445 : 0xffe6b0, 3.5, 2)
  }
  for (const s of sides) {
    for (let j = -9; j <= 9; j++) {
      const z = j * 158,
        x = 85 * s,
        h = 22.91
      g.pipe(c.armour, [x, -0.2, z], [x, 4, z], 1.12, 12, 0.761)
      g.pipe(c.zinc, [x, 3.86, z], [x, h, z], 0.47, 12, 0.26)
      g.pipe(c.red, [x, 5, z], [x, 8, z], 0.493)
      g.box(c.armour, [x, h, z], [2.62, 1.89, 5.46], 0.28)
      g.face(tile.light, 83.61 * s, h, z, 4.77, 1.13, -s)
      g.lamp([83.37 * s, h, z], c.lamp, 6.278)
      if (!j) {
        pane(g, [x - 2.6, 4, z - 1], [x + 2.6, 4, z - 1], 2.9, [0, 0, -1], tile.number)
        g.lamp([x, h + 1.1, z], 0xf33c1c, 3.7, 1)
      }
    }
    for (const d of sides) {
      for (let j = 3; j <= 64; j++) {
        g.lamp(
          [s * 40.69, 0.113, d * j * 23],
          j % 4 === 0 ? 0xffab57 : 0xffe5b7,
          3.217,
          3 + (0.5 * j) / 64,
        )
        if (j % 2 === 1) g.lamp([s * 63.91, 0.094, d * j * 23], c.remote, 2.473)
      }
      for (let i = 1; i <= 9; i++) g.lamp([i * 4.16 * s, 0.097, d * 1481.3], 0x61e9b0, 3.285)
      for (let i = 0; i <= 4; i++) g.lamp([18.16 * s, 0.107, d * (1494 + i * 10)], 0xff5935, 4.188)
    }
  }
}
