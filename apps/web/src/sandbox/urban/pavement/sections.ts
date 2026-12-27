import { ladderProfile } from '../../citykit/kerbs/ladder'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { across, way, stop, hands, mix, type Paint, fill, strip, boundary } from './surface'

// For the touring altitude keep *widths* in metres, fit only the run.
// The crossing, both bridge sills and the end pockets stay fixed size.
export function intersection(g: Works, p: Paint) {
  g.heatedFloor(() => {
    ladderProfile(g, p)
    for (const d of hands) {
      strip(g, d * across, d * 11.69, -way, way, p.asphalt, metal.asphalt)
      strip(g, d * 11.69, d * stop, -way * d, 0, mix(p.asphalt, p.paint, 0.68), metal.stripe)
      strip(g, d * 11.69, d * stop, 0, way * d, p.asphalt, metal.asphalt)
    }
  })
}

export function carriage(g: Works, p: Paint) {
  g.heatedFloor(() => {
    strip(g, 0, 100, -0.185, 0.185, p.trim, metal.stripe)
    for (const k of hands) {
      fill(
        g,
        [
          [0, 0.185 * k],
          [100, 0.185 * k],
          [100, 5.61 * k],
          [0, 5.61 * k],
        ],
        (_, z) => (Math.abs(z) < 1 ? p.asphalt : p.track),
        metal.asphalt,
      )
      strip(g, 0, 100, k * 5.61, k * 5.82, p.paint, metal.stripe)
      if (k < 0) {
        strip(g, 0, 100, k * 5.82, k * way, p.seam, metal.grate)
        continue
      }
      const cut = 32.5
      strip(g, 0, cut, k * 5.82, k * way, p.seam, metal.grate)
      strip(g, cut, cut + 1.27, k * 5.82, k * way, p.lamp, metal.optic)
      strip(g, cut + 1.27, 100, k * 5.82, k * way, p.seam, metal.grate)
    }
  })
}

export const pocket = (link: number) => (link === 2 ? 0 : link === 1 ? 32 : 20)

export function doors(g: Works, p: Paint, link: number) {
  // On the pedestrian bridge the road terminates before its approach.
  // Loading stalls have a contrasting threshold and painted stop.
  const length = pocket(link)
  g.heatedFloor(() => {
    strip(g, 0, 0.74, -way, way, p.trim, metal.stripe)
    strip(g, 0.74, length - 1.48, -way, way, link ? p.paver : p.track)
    strip(g, length - 1.48, length, -way, way, p.seam, metal.carbon)
  })
}

export function promenade(g: Works, p: Paint) {
  g.heatedFloor(() => {
    strip(g, -3.98, 3.98, 0, 100, mix(p.walk, p.shade, 0.35), metal.footway)
    for (const s of hands) strip(g, 3.98 * s, across * s, 0, 100, p.dye[2], metal.footway)
  })
}

// Split the quarter into the two street frontages, the occupied island
// and the clipped parapet return. This lets us fit the *exact* building
// line and asymmetric clipped corners without a unique mesh per plot.
export function forecourt(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (_, z) => (z ? p.shade : p.walk),
    metal.footway,
  )
}
export function apron(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (x, z) => (x && z ? p.shade : p.paver),
    metal.footway,
  )
}
export function bank(g: Works, p: Paint, side: number, use: number) {
  const dye = mix(p.paver, p.dye[use], 0.67)
  const q = side > 0 ? 18 : 29
  // A covered walkway on the inner edge and a back lane gradually
  // exposed to daylight. Mute the last few metres under the safety wall.
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, q * side],
      [0, q * side],
    ],
    (x, z) => (x && z ? dye : p.shade),
  )
  fill(
    g,
    [
      [0, q * side],
      [100, q * side],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (x, z) => (Math.abs(z) === q ? (x ? dye : p.shade) : p.paver),
  )
}
export function border(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (_, z) => (z ? p.shade : p.paver),
  )
}
export function corner(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [0, 100 * side],
    ],
    (x, z) => (x || z ? p.shade : p.paver),
  )
}

// Altitude view beyond the range of individual street lamps. The small
// split in the still visible lane traces the boulevard through the city.
export function skyline(g: Works, p: Paint, use: number, plaza: boolean) {
  if (plaza) {
    fill(g, boundary(168, 102), (x, z) => (x * z > 0 ? p.paver : p.dye[1]))
    return
  }
  const dye = mix(p.paver, p.dye[use], 0.52)
  g.heatedFloor(() => {
    strip(g, -168, 168, -0.29, 0.29, p.trim, metal.stripe)
    for (const s of hands) {
      strip(g, -168, 168, 0.29 * s, 5.22 * s, p.asphalt, metal.asphalt)
      strip(g, -168, 168, 5.22 * s, 5.9 * s, p.track, metal.asphalt)
      strip(g, -4.41, 4.41, s * 5.9, s * 102, p.walk, metal.footway)
    }
  })
  for (const s of hands)
    for (const k of hands) {
      fill(
        g,
        [
          [4.41 * k, 5.9 * s],
          [168 * k, 5.9 * s],
          [168 * k, 14 * s],
          [4.41 * k, 14 * s],
        ],
        (_, z) => (Math.abs(z) < 10 ? p.walk : p.shade),
      )
      fill(
        g,
        [
          [4.41 * k, 14 * s],
          [168 * k, 14 * s],
          [168 * k, 96 * s],
          [162 * k, 102 * s],
          [4.41 * k, 102 * s],
        ],
        (x, z) => (Math.abs(z) < 20 ? p.shade : Math.abs(x) > 100 ? dye : p.paver),
      )
    }
}
