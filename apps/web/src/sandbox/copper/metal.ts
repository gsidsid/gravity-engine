import { type Works, tile, carbon, tau, coat } from '../port/kit'
import { type Pose, running, marker } from '../port/fabrication'
import type { V } from '../vessel/geometry'
import type { Envelope } from '../simulation/sites'

export const brass = 0x9c7044,
  porcelain = 0xbcb099,
  ochre = 0xa15d28,
  ember = 0xfb9b4e
export function here(angle: number, r: number, y: number): V {
  return [Math.cos(angle) * r, y, Math.sin(angle) * r]
}

export function collar(
  g: Works,
  at: number,
  r: number,
  height: number,
  shade: number,
  trim = tile.glazing,
) {
  const count = 40
  g.pipe(shade, [0, at, 0], [0, at + height, 0], r, count)
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      b = (tau * (i + 1)) / count,
      side = here((a + b) * 0.5, 1, 0)
    const outer = r + 0.49
    g.sheet(
      trim,
      i % 7 ? 0xefddca : 0x9aa8ac,
      [
        here(a, outer, at + height * 0.87),
        here(b, outer, at + height * 0.87),
        here(b, outer, at + height * 0.15),
        here(a, outer, at + height * 0.15),
      ],
      side,
    )
    if (i % 5 === 4) {
      // Align each lamp standard with the tangent of its own panel.
      // The inner return is recessed into the steel collar.
      g.g.box(coat(carbon), here(a, r + 0.42, at + height * 0.5 + 0.2), [height + 1.6, 1.9, 1.4], 0, [
        [0, 1, 0],
        here(a, 1, 0),
        here(a - tau / 4, 1, 0),
      ])
      g.lamp(
        here(a, r + 1.55, at + height + 0.3),
        i % 2 ? marker : running,
        i % 2 ? 5 : 3,
        i % 2 ? 1 : 0,
      )
    }
  }
}

export function scaled([x, z, w, d, h]: Envelope, u: number, v: number, y: number, turn = 0): Pose {
  return [x, 0, z, turn, w / u, h / y, d / v]
}
