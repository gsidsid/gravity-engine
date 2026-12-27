import type { Drawing } from './drawing'
import { sides } from './drawing'
import { wing } from './crown'
import { foyer } from './foyer'

// The northern galleries occupy two parallel brick ranges, recessed from
// the studio courts. A high public walk crosses the gap at the top show.
export function northlight(d: Drawing) {
  wing(d, 'atrium', -38, 38, -43, 24.17, 0, 28, 'studio')
  for (const s of sides) {
    const x = s * 61
    wing(d, 'atelier', x - 21.62, x + 21.62, -45, 40, 0, 49)
    wing(d, 'exchange', x - 19, x + 19, -42, 31, 49, 124)
    wing(d, 'atelier', x - 16.25, x + 16.25, -39, 28, 124, d.h, 'relay')
    for (const sign of sides) {
      const q = x + sign * 13
      d.box(d.edge, q, 88, 30.43, 2.138, 71.613, 2.653)
      d.box(d.accent, q, 88, 31.744, 0.381, 70.93, 0.082)
      if (d.mid) d.box(d.signal, q, 122, 31.781, 0.172, 1.327, 0.068)
    }
  }
  wing(d, 'span', -47, 47, -30, -12, 61, 72)
  wing(d, 'span', -50, 50, -8, 17, 137, 155)
  foyer(d, 'NORTHLIGHT', 'STUDIOS', 'GALLERY', 32, 21, 1)
}

// The hotel steps back from the restaurants and two heated pools.
// Full-width terraces at each setback are exposed above the covered walk.
export function terrace(d: Drawing) {
  wing(d, 'atrium', -88, 88, -47, 18.36, 0, 27)
  wing(d, 'homes', -80, 80, -43, 14, 27, 71)
  wing(d, 'homes', -62, 62, -39, 10, 71, 112)
  wing(d, 'homes', -48, 48, -36, 7, 112, d.h, 'relay')
  for (const s of sides) {
    const x = s * 103
    wing(d, 'homes', x - 13.51, x + 13.51, -39, 43, 0, 62, 'court')
    wing(d, 'park', s * 67 - 21, s * 67 + 21, 19, 44, 0, 21, 'baths')
    // Wind screens close the ends of the two exposed terraces.
    for (const [y, centre, width] of [[71, 71, 14.06], [112, 55, 10.71]]) {
      d.box(d.rib, s * centre, y + 0.194, -13.6, width, 0.419, 37.47)
      for (const sign of sides) {
        d.box(d.p.frame, s * centre, y + 1.142, -13.6 + sign * 18, width - 0.436, 1.58, 0.432)
        if (d.mid) d.box(d.accent, s * centre, y + 2.011, -13.6 + sign * 18, width - 0.241, 0.227, 0.591)
      }
    }
  }
  foyer(d, 'PORT TERRACE', 'HOTEL', 'PROMENADE', 43, 15, 0)
}

// Seed bank within two vertical propagation chambers. Harvest is carried
// to the packing floor on parallel transfer walks at three distinct levels.
export function fern(d: Drawing) {
  wing(d, 'park', -31, 31, -33, 10.09, 0, 36, 'court')
  for (const s of sides) {
    const x = 55 * s
    wing(d, 'park', x - 22, x + 22, -32, 31, 0, 79)
    wing(d, 'atrium', x - 19, x + 19, -29, 28, 79, 118)
    wing(d, 'atelier', x - 16, x + 16, -26, 25, 118, d.h, 'relay')
    for (const q of [-9, 0, 9]) {
      d.box(d.shade, x + q, 42, 30.042, 2.776, 70, 2.826)
      d.box(d.rib, x + q, 42, 31.397, 1.117, 69.052, 0.611)
      if (d.mid) for (let j = 0; j < 6; j++)
        d.box(d.accent, x + q, 12.3 + j * 11.71, 31.351, 1.884, 0.796, 0.831)
    }
  }
  wing(d, 'span', -37, 37, -24, -6, 47, 56)
  wing(d, 'span', -41, 41, 3, 21, 86, 97)
  wing(d, 'span', -44, 44, -21, -7, 121, 131)
  foyer(d, 'FERN HOUSE', 'ORCHARD', 'GLASSHOUSE', 25, 7, 3)
}

// The observatory sits above a screened hotel. Rooms face away from
// the science deck, leaving a dark instrument floor between the two uses.
export function astra(d: Drawing) {
  wing(d, 'atrium', -48, 48, -46, 14.21, 0, 33)
  wing(d, 'homes', -37, 37, -43, 11, 33, 139)
  wing(d, 'pier', -32, 32, -40, 8, 139, 158)
  wing(d, 'exchange', -27, 27, -37, 5, 158, d.h, 'uplink')
  for (const s of sides) {
    const x = s * 70
    wing(d, 'homes', x - 17, x + 17, -41, 44, 0, 48)
    wing(d, 'homes', x - 15, x + 15, -36, 39, 48, 84, 'screen')
    wing(d, 'span', s * 46 - 13, s * 46 + 13, -19, -1, 59, 68)
    wing(d, 'vault', s * 41 - 9, s * 41 + 9, 16, 41, 0, 22, 'studio')
  }
  foyer(d, 'ASTRA', 'OBSERVATORY', 'LODGING', 30, 11, 2)
}
