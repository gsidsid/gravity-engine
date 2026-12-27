import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { deck, facade, flank, rear, type Point, offset } from './folds'

export const bearing = 39.47 // seated 150 mm into the common 39.62 m slab
export const signed = [-1, 1] as const

// Each portal is a pair of full-height legs with 45° knees and a level
// landing beam. The section remains unchanged all the way to the apron.
function portal(
  x: number, span: number, web: number, knee: number, top: number,
  back: number, wall: number, face: number,
) {
  const h = top - web
  const u = span - (h - knee)
  const line: Point[] = [
    [x - span, bearing], [x - span, knee], [x - u, h],
    [x + u, h], [x + span, knee], [x + span, bearing],
  ]
  const outer = offset(line, web)
  const inner = offset(line, -web)
  const roof = outer[3][0] - x
  return { x, span, web, knee, top, back, wall, face, line, outer, inner, roof }
}
export type Portal = ReturnType<typeof portal>

export function plan(g: Works, theme: PortTheme, lod: number, u: number) {
  const ice = theme === 'ice', dry = theme === 'badlands'
  const portals = ice
    ? [portal(-81, 62, 8, 87, 127, -119, 26, 72), portal(81, 62, 8, 83, 112, -107, 9, 59)]
    : dry
      ? [portal(-24, 120, 12, 74, 129, -114, 14, 73)]
      : [portal(-27, 84, 9, 78, 126, -121, 21, 69)]
  // Bulk material is heat-darkened alloy and weathered aggregate. Restrict
  // identification paint to sacrificial strips, shutters and signal housings.
  const hull = ice ? metal.grit(0x839197) : dry ? metal.grit(0x686053) : metal.grit(0x848b84)
  const edge = ice ? metal.ceramic(0xbfcacc) : dry ? metal.ceramic(0xb1a088) : metal.ceramic(0xc1beb0)
  const leg = ice ? metal.satin(0x4c616b) : dry ? metal.enamel(0x635144) : metal.enamel(0x526561)
  const steel = ice ? metal.satin(0x788d99) : dry ? metal.satin(0x827565) : metal.satin(0x74817c)
  const dark = metal.carbon(ice ? 0x283943 : dry ? 0x383734 : 0x2e3b3d)
  const seal = metal.elastic(0x141d21)
  const screen = metal.glass(ice ? 0x303e4a : dry ? 0x1c2e33 : 0x243739)
  const band = ice ? metal.amber(0xb06b34) : dry ? metal.enamel(0xa67b41) : metal.enamel(0x315c58)
  const glow = metal.optic(ice ? 0xf2bb77 : dry ? 0x94c2ca : 0xb9d8d2)
  const lamp = metal.optic(0xe9a267)
  return {
    g, t: g.g, theme, mid: lod > 0, fine: lod === 2, ice, dry, width: u - 55,
    portals, hull, edge, leg, steel, dark, seal, screen, band, glow, lamp,
    front: facade(g), top: deck(g), back: rear(g), end: (s: number) => flank(g, s),
  }
}
export type Plan = ReturnType<typeof plan>
