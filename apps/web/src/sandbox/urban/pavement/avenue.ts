import { arcadeLinks } from '../../citykit/access/frostArches'
import { crewLinks } from '../../citykit/access/frostCrews'
import { leadIn } from '../../citykit/kerbs/approachWear'
import { accessLots } from '../../citykit/access/routes'
import { curbWalk, sweptWalks, walkWidth } from '../../citykit/access/frostWalks'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Prototype, Streets } from '../batches'
import type { Capital } from '../chart'
import { footprints, setback } from './survey'
import { across, way, stop, hands, palette, strip, streetStone } from './surface'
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
  winterApron,
} from './sections'

/** The road surface is a partition. Every part has its own survey
 * transform. The marked crossing is shared between all road layouts.
 * A through street omits both six-triangle terminal lift sections. */
export function avenues(streets: Streets, theme: PortTheme, city: Capital) {
  const p = palette(theme), stone = streetStone(p)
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
  const landing = theme === 'ice' ? part('winter landing', (g) =>
    g.heatedFloor(() => strip(g, 0, 48, -3.24, 3.24, p.paver, stone)),
  ) : undefined
  const kit = hands.map((side) => ({
    side,
    clear: theme === 'ice' ? part('winter walk ' + side, (g) =>
      g.heatedFloor(() => strip(g, 0, 100, 0, walkWidth * side, p.paver, stone)),
    ) : undefined,
    curb: theme === 'ice' ? part('winter curb ' + side, (g) => winterApron(g, p, side)) : undefined,
    cover: part('terrace ' + side, (g) => forecourt(g, p, side)),
    path: part('passage ' + side, (g) => apron(g, p, side)),
    rear: part('wall ' + side, (g) => border(g, p, side)),
    mitre: part('mitre ' + side, (g) => corner(g, p, side)),
    yard: district.map((use) => part('bank ' + side + '/' + use, (g) => bank(g, p, side, use))),
  }))
  // The interim model represents each serviced frontage as one
  // ploughed run. Keep snow beyond the last entrance. The on-demand
  // inlay later resolves the individual warm door and tyre paths.
  const close = new Map<number, [front: number, flank: number, liftStart: number, liftEnd: number, outer: number]>()
  const limits = new Float32Array(city.wards.length * 2)
  return function draw(i: number, mask: number, quarter: boolean, distance: number) {
    const w = city.wards[i]
    const [x, z, u, v, y, , c, s, , , code] = w
    const use = code === 12 ? 4 : code - 4
    if (use === 4 || quarter) {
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
      for (const { side, clear, curb, cover, path, yard, rear, mitre } of kit) {
        let back = street
        if (clear && curb) {
          // Partition the two warm strips and the snow catchment without
          // stacking faces. Rotate the lease walk for its return so the
          // measured joint pitch is never squeezed into a 1.83 m band.
          const lip = Math.min(curbWalk, street)
          const edge = Math.max(lip, street - walkWidth)
          const near = Math.max(across, cross - walkWidth)
          put(curb, across, side * way, u - across, 100 * (lip - way) / (curbWalk - way))
          if (landing && distance < 198) {
            const key = i * 4 + (hand > 0 ? 2 : 0) + (side > 0 ? 1 : 0)
            let end = close.get(key)
            if (!end) {
              // The raw lease routes are already cached for the worker.
              // Do not request furniture during first-frame streaming.
              end = [cross, street, u, street, 0]
              const lots = accessLots(city, w)
              for (const [l, r, b, f] of sweptWalks(lots, hand, hand * side, u, v, street, cross)) {
                if (l < u && b < edge && f > lip) end[0] = Math.max(end[0], Math.min(r, u))
                if (b < v && l < near && r > across) end[1] = Math.max(end[1], Math.min(f, v))
              }
              // The portal is a separate expressway drawing and has
              // no building lot. Serve only the signed terminal with
              // that installation. Stop the snow at this block's end.
              const lifts = crewLinks(city, i)
              const returns = arcadeLinks(city, w, street, lots)
              for (const pad of [...lifts, ...returns]) {
                const a = hand * pad.x, z = hand * side * pad.z
                if (a < cross || z < lip) continue
                const outer = 'crew' in pad ? u : Math.min(u, a + pad.u)
                end[4] = Math.max(end[4], outer)
                end[0] = u
                end[2] = Math.min(end[2], Math.max(cross, a - pad.u))
                end[3] = Math.max(end[3], Math.min(v - cutZ, z + pad.v))
              }
              if (close.size >= 64) close.delete(close.keys().next().value!)
              close.set(key, end)
            }
            const [front, flank, start, stop, outer] = end
            // Split the low edge of the yard once. The cold flank and
            // hot landing share one exact edge with the original bank.
            if (start < outer && stop > street) {
              if (start > cross) put(cover, cross, side * street, start - cross, stop - street)
              put(landing, start, side * (street + stop) * .5,
                100 * (outer - start) / 48, 100 * (stop - street) / 6.48)
              if (outer < u - .000001) put(cover, outer, side * street, u - outer, stop - street)
              back = stop
            }
            // The transverse run and its corner share a single plate.
            // Width is measured along the outward normal of each street.
            if (near > across) {
              if (flank > lip) {
                const a = (across + near) * .5
                streets.stand(
                  landing, x + along * a + out * side * lip, y, z - out * a + along * side * lip,
                  out * side, -along * side, (flank - lip) / 48, 1, (near - across) / 6.48,
                )
              }
              if (v > flank) put(path, across, side * flank, near - across, v - flank)
            }
            if (edge > lip) {
              if (front > cross)
                put(landing, cross, side * (lip + edge) * .5, 100 * (front - cross) / 48, 100 * (edge - lip) / 6.48)
              if (u > front) put(cover, front, side * lip, u - front, edge - lip)
            }
          } else {
            if (near > across) {
              if (edge > lip) put(path, across, side * lip, near - across, edge - lip)
              put(path, across, side * street, near - across, v - street)
              if (street > edge) put(clear, across, side * edge, near - across, 100 * (street - edge) / walkWidth)
            }
            if (edge > lip) put(cover, cross, side * lip, u - cross, edge - lip)
          }
          streets.stand(
            clear, x + along * cross + out * side * lip, y, z - out * cross + along * side * lip,
            out * side, -along * side, (v - lip) * .01, 1, (cross - near) / walkWidth,
          )
          if (street > edge) put(clear, cross, side * edge, u - cross, 100 * (street - edge) / walkWidth)
        } else {
          put(path, across, side * way, cross - across, v - way)
          put(cover, cross, side * way, u - cross, street - way)
        }
        put(yard[use], cross, side * back, u - cross, v - cutZ - back)
        put(rear, cross, side * (v - cutZ), u - cutX - cross, cutZ)
        put(mitre, u - cutX, side * (v - cutZ), cutX, cutZ)
      }
    }
  }
}
