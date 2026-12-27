import type { Eye } from '../metropolis/intercity'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import type { Road } from '../simulation/sites'
import type { Streets } from './batches'
import type { Capital, Ward } from './chart'
import { building } from './vaults/station'
import { retaining } from './undercroft/retaining'
import { hanging } from './undercroft/hanging'
import { suspended } from './undercroft/survey'

/** One complete exchange. The section below a retaining wall is a second
 * register of the same street. Its four vertical cores stay aligned. */
export function undercroft(g: Works, theme: PortTheme, use: number, lod: number, second = false) {
  retaining(building(g, theme, use, lod), second)
}

/** A 96m wing attached to the clear outer edge of a suspended highway. */
export function pendant(g: Works, theme: PortTheme, use: number, lod: number) {
  hanging(building(g, theme, use, lod))
}

export function undercrofts(
  streets: Streets,
  theme: PortTheme,
  city: Capital,
  roads?: readonly Road[],
) {
  const infill = suspended(city, theme, roads)
  const retainingPart = (use: number, lod: number, side: number) =>
    streets.part('undercroft ' + use + '/' + lod + '/' + side, (g) =>
      undercroft(g, theme, use, lod, !!side),
    )
  const wing = (use: number, lod: number) =>
    streets.part('suspended lobby ' + use + '/' + lod, (g) => pendant(g, theme, use, lod))
  const far = [0, 1, 2, 3].map((use) => retainingPart(use, 0, 0))
  // Keep the setbacks, loading tiers and occupied wings visible at a
  // kilometre even while the closer fittings are still being prepared.
  const approach = [0, 1, 2, 3].map((use) =>
    [false, true].map((second) =>
      streets.part('bank ' + use + '/' + +second, (g) =>
        retaining(building(g, theme, use, 1), second, true),
      ),
    ),
  )
  const small = [0, 1, 2, 3].map((use) => wing(use, 0))
  const lobbies = infill.size ? [0, 1, 2, 3].map((use) => wing(use, 1)) : []

  // Return true if this address has taken the place of the old single
  // stretched foundation. Suspended streets never have a solid basement.
  return function under(index: number, w: Ward, distance: number, eye: Eye) {
    const [x, z, u, v, y, depth, c, s, , , code] = w
    const additions = infill.get(index)
    const top = y - 32
    if (additions) {
      if (distance > 2550) return false
      for (const [a, b, along, out, width, use] of additions) {
        const cx = a - 10.5 * out,
          cz = b - 10.5 * along
        if (!streets.visible(cx, top - 9.5, cz, Math.hypot(width * 0.5, 14.3))) continue
        const dx = eye.x - cx,
          dz = eye.z - cz
        const d = Math.hypot(
          Math.max(0, Math.abs(dx * along - dz * out) - width * 0.5),
          Math.max(0, Math.abs(dx * out + dz * along) - 10.5),
          Math.max(0, Math.abs(eye.y - top + 9.5) - 9.5),
        )
        let model = d < 602 ? lobbies[use] : small[use]
        if (d < 106) {
          const detail = wing(use, 2)
          if (streets.request(detail, d + 28)) model = detail
        }
        streets.stand(model, a, top, b, along, out, width / 96)
      }
      return false
    }
    const h = depth - 32
    if (code < 4 || h < 130) return false
    const use = code === 12 ? 1 : code - 4
    if (distance > 2440) {
      // One instance per canyon at range. LUMEN derives the individual
      // window bays from the installed width and height in world metres.
      streets.stand(far[use], x, top, z, c, s, u / 168, h * 0.01, v / 102)
      return true
    }
    const n = Math.max(1, Math.round(h / 116))
    const length = h / n
    const phase = u > v * 1.55 ? 1 : 0
    const lateral = Math.hypot(
      Math.max(0, Math.abs((eye.x - x) * c - (eye.z - z) * s) - u),
      Math.max(0, Math.abs((eye.x - x) * s + (eye.z - z) * c) - v),
    )
    for (let j = 0; j < n; j++) {
      const high = top - length * j
      if (n > 1 && !streets.visible(x, high - 0.5 * length, z, Math.hypot(u, v, length * 0.5))) continue
      const d = Math.hypot(lateral, Math.max(0, eye.y - high, high - length - eye.y))
      const side = (j + phase) & 1
      let block = d < 1810 ? approach[use][side] : far[use]
      if (d < 1030) {
        const close = d < 145 ? retainingPart(use, 2, side) : undefined
        if (close && streets.request(close, d + 20)) block = close
        else {
          const middle = retainingPart(use, 1, side)
          if (streets.request(middle, d + 56)) block = middle
        }
      }
      streets.stand(block, x, high, z, c, s, u / 168, length * 0.01, v / 102)
    }
    return true
  }
}
