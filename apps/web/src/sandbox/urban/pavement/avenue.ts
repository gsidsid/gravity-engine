import { leadIn } from '../../citykit/kerbs/approachWear'
import { walkWidth } from '../../citykit/access/frostWalks'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Prototype, Streets } from '../batches'
import type { Capital } from '../chart'
import { footprints, setback } from './survey'
import { across, way, stop, hands, palette, strip } from './surface'
import {
  apron,
  bank,
  border,
  corner,
  carriage,
  doors,
  forecourt,
  intersection,
  pocket,
  promenade,
  skyline,
} from './sections'

/** The road surface is a partition. Every part has its own survey
 * transform. The marked crossing is shared between all road layouts.
 * A through street omits both six-triangle terminal lift sections. */
export function avenues(streets: Streets, theme: PortTheme, city: Capital) {
  const p = palette(theme)
  const part = (id: string, make: (g: Works) => void) => streets.part('avenue ' + id, make)
  const district = [0, 1, 2, 3]
  const horizon = [...district, 4].map((use) =>
    part('quarter ' + use, (g) => skyline(g, p, use, use === 4)),
  )
  const crossing = part('crossing', (g) => intersection(g, p))
  const shortCrossing = part('short crossing', (g) => intersection(g, p, false))
  const lane = part('causeway', (g) => carriage(g, p))
  const lift = [0, 1].map((link) => part('doors ' + link, (g) => doors(g, p, link)))
  const mall = part('walk', (g) => promenade(g, p))
  const kit = hands.map((side) => ({
    side,
    clear: theme === 'ice' ? part('winter walk ' + side, (g) =>
      g.heatedFloor(() => strip(g, 0, 100, 0, 100 * side, p.paver, rgb => [rgb, .793, 78])),
    ) : undefined,
    cover: part('terrace ' + side, (g) => forecourt(g, p, side)),
    path: part('passage ' + side, (g) => apron(g, p, side)),
    rear: part('wall ' + side, (g) => border(g, p, side)),
    mitre: part('mitre ' + side, (g) => corner(g, p, side)),
    yard: district.map((use) => part('bank ' + side + '/' + use, (g) => bank(g, p, side, use))),
  }))
  const limits = new Float32Array(city.wards.length * 2)
  return function draw(i: number, mask: number, distance: number) {
    const w = city.wards[i]
    const [x, z, u, v, y, , c, s, , , code] = w
    const use = code === 12 ? 4 : code - 4
    if (use === 4 || distance > 2940) {
      streets.stand(horizon[use], x, y, z, c, s, u / 168, 1, v / 102)
      return
    }
    if (!limits[2 * i]) {
      const rule = setback(footprints(city, w))
      limits[2 * i] = Math.min(rule.street, v * 0.68)
      limits[2 * i + 1] = Math.min(rule.cross, u * 0.68)
    }
    const street = limits[2 * i],
      cross = limits[2 * i + 1]
    const cutX = u / 28,
      cutZ = v / 17
    const full = u - Math.max(pocket(mask & 3), pocket((mask >> 2) & 3)) > leadIn
    const start = full ? leadIn : stop
    streets.stand(full ? crossing : shortCrossing, x, y, z, c, s)
    for (const hand of hands) {
      const along = c * hand,
        out = s * hand
      const end = (mask >> (hand < 0 ? 2 : 0)) & 3
      const length = pocket(end)
      function put(piece: Prototype, a: number, b: number, width: number, depth: number) {
        streets.stand(
          piece,
          x + along * a + out * b,
          y,
          z - out * a + along * b,
          along,
          out,
          width * 0.01,
          1,
          depth * 0.01,
        )
      }
      put(lane, start, 0, u - start - length, 100)
      if (length) put(lift[end], u - length, 0, 100, 100)
      put(mall, 0, way, 100, v - way)
      for (const { side, clear, cover, path, yard, rear, mitre } of kit) {
        if (clear) {
          // Match the two surveyed walking widths while the courtyard is
          // in flight. Only this narrow strip is heated on the cheap model.
          const edge = Math.max(way + .13, street - walkWidth)
          const near = Math.max(across, cross - walkWidth)
          if (near > across) {
            put(path, across, side * way, near - across, edge - way)
            put(path, across, side * street, near - across, v - street)
            put(clear, across, side * edge, near - across, street - edge)
          }
          put(clear, near, side * way, cross - near, v - way)
          put(cover, cross, side * way, u - cross, edge - way)
          put(clear, cross, side * edge, u - cross, street - edge)
        } else {
          put(path, across, side * way, cross - across, v - way)
          put(cover, cross, side * way, u - cross, street - way)
        }
        put(yard[use], cross, side * street, u - cross, v - cutZ - street)
        put(rear, cross, side * (v - cutZ), u - cutX - cross, cutZ)
        put(mitre, u - cutX, side * (v - cutZ), cutX, cutZ)
      }
    }
  }
}
