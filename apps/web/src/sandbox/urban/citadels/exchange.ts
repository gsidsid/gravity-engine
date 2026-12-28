import { distribution } from '../../citykit/crowns/quayside'
import { exchangeRoof } from '../../citykit/crowns/exchange'
import { core, windows } from '../../headhouses/section'
import { tile } from '../../port/kit'
import {
  type District,
  sides,
  beam,
  steel,
  edge,
  gasket,
  code,
  strip,
  pane,
  passage,
  gallery,
  beacons,
  intake,
  rail,
} from './shop'
import { lift, lattice, loggia } from './plant'

// Air traffic exchange, 444 m across. Two interchange levels cross the
// same banks of lifts. The transverse halls bear on the two unbroken
// lift banks, with a narrower storm shelter and central service spine above.
export function exchange(b: District) {
  const { t, g, shell, frame, line, plinth: p, h, rib, dry, mid, close } = b
  core(g, -29, -63, [
    [p - 0.17, 128, 62, 19, beam],
    [147.9, 128, 62, 19, frame],
    [149, 119, 57, 14, rib],
    [369.8, 119, 57, 14, frame],
    [371, 109, 52, 11, line],
    [506.9, 109, 52, 11, shell],
    [508, 106, 51, 12, frame],
    [578.9, 106, 51, 12, rib],
    [580, 83, 44, 12, shell, -2],
    [h - 2, 83, 44, 12, frame, -2],
  ])
  beacons(b, -31, h, -63, 64)
  for (const s of sides) {
    const x = s * 144
    // Outer pressure columns rise through the transit hall. Two forward
    // stringers leave the intake and exposed personnel lift unobstructed.
    core(g, x, 29, [
      [p - .31, 66, 89, 14, beam],
      [86, 66, 89, 14, frame],
      [87, 63, 86, 13, rib],
      [177.9, 63, 86, 13, shell],
      [179, 61, 84, 13, steel],
      [244, 61, 84, 13, line],
      [245.2, 56, 81, 12, b.dark],
      [301, 56, 81, 12, frame],
      [396, 56, 81, 12, rib],
    ])
    for (const k of sides) {
      const a=x+k*38
      core(g,a,112,[
        [p-.19,11,11,3.44,steel],
        [153,11,11,3.44,frame],
        [213,11,11,3.44,line],
        [326,11,11,3.44,shell],
        [408,11,11,3.44,frame],
      ])
      t.beam(b.dark,[a,46,123.47],[a,399,123.47],3.61,12.08)
      t.beam(line,[a+k*4.3,46.4,125.31],[a+k*4.3,398.6,125.31],1.43,2.93)
      strip(b,a-k*4.6,285,125.35,.732,176,b.glow)
      strip(b,a-k*4.6,119,125.35,.732,87,b.glow)
      if(mid)for(let i=0;i<10;i++) {
        const y=64+34.27*i
        t.beam(steel,[a-8.94,y,123.25],[a+8.94,y,123.25],2.61,6.21)
        if(close)t.beam(edge,[a-8.76,y+1.12,126.41],[a+8.76,y+1.12,126.41],.25,.191)
      }
    }
    lift(b, x, 115, 116, 155, s === 1 ? 0.21 : 0.6)
    loggia(b, x, 72, 118, 48, 23, 1, tile.transit)
    loggia(b, x, 269, 110, 49, 34, 1, tile.offices)
    loggia(b, x, 363, 110, 49, 48, 1, tile.glazing)
    t.box(beam, [x, 311, 113.06], [37, 37, 8.54])
    intake(b, x, 311, 117.34, 33, 32)
    pane(b, x+s*56.093, 319, 19, 79, 83, tile.vent, s, true)
    pane(b, x+s*63.095, 133, 28, 104, 71, tile.offices, s, true)
    if(mid) {
      for (const z of [-3, 12, 27, 42]) {
        t.beam(rib, [x+s*56, 276, z], [x+s*56, 370, z], 1.81, 2.44)
      }
      if(close)rail(b,[x-26,243,111],[x+26,243,111])
    }
  }
  // Lower ticket concourse, one suspended walkway and a switching room
  // opposite the stacks. The 350 m diagonal truss runs behind the canopy.
  gallery(b, 0, 49, 103, 47, p - 0.16, 77, frame, tile.transit)
  if (mid) distribution(b)
  core(g, 0, 22, [
    [181, 201, 95, 17, beam],
    [195, 201, 95, 17, steel],
    [204, 201, 95, 17, frame],
    [209, 201, 95, 17, line],
    [210.3, 199, 93, 15, gasket],
    [229, 199, 93, 15, windows(tile.offices, tile.transit, tile.glazing, b.dark)],
    [231, 201, 95, 16, shell],
    [241, 201, 95, 16, shell],
    [243, 198, 93, 16, steel],
  ])
  lattice(b, [-176, 192, 115], [176, 192, 115], 12, 22, 1.69, line)
  strip(b, 0, 233, 117.06, 303, 0.52, b.glow)
  passage(b, [-101, 123, 36], [101, 135, 36], 9.11)
  passage(b, [-111, 326, 32], [111, 310, 32], 6.96)
  for (const x of [-58, 47]) {
    lift(b, x, -6, 156, 345, x < 0 ? 0.57 : 0.36)
    intake(b, x, 174, -120, 56, 34, -1)
  }
  loggia(b, -13, 264, -120, 186, 126, -1, tile.windows)
  loggia(b, -21, 424, -115, 157, 83, -1, tile.offices)
  loggia(b, -18, 531, -114, 161, 33, -1, tile.ribbon)
  // The storm shelter is a building in section, with a projecting
  // operations gallery nested inside its ceramic pressure shell.
  core(g, 0, 12, [
    [389, 198, 107, 20, b.dark],
    [408, 198, 107, 20, frame],
    [416, 198, 107, 19, line],
    [423, 198, 107, 19, rib],
    [425, 195, 105, 19, gasket],
    [452, 195, 105, 19, windows(tile.ribbon, tile.glazing, tile.offices, b.dark)],
    [454, 197, 107, 19, steel],
    [469, 197, 107, 19, shell],
    [471, 193, 104, 18, rib],
    [474, 193, 104, 18, frame],
  ])
  const distance = dry ? 112 : 109
  gallery(b, -38, 64, 116, distance - 64, 474, 504, line)
  code(b, 'CA', 125, 464, 119.08, 8.21)
  strip(b, -53, 461, 119.07, 204, 0.67, b.glow)
  exchangeRoof(b)
  loggia(b, -18, 533, -12, 147, 37, 1, tile.glazing)
  code(b, 'CA', -34, 583, -18.946, 13.33, b.light)
  if (mid) {
    for (const s of sides) {
      for (let i = 0; i < 11; i++) {
        const a = s * (11 + i * 16.31)
        t.beam(b.trim, [a, 420, 117.18], [a, 456, 117.18], 8.13, 1.76)
        t.beam(frame, [a, 389.21, 118.2], [a, 415, 118.2], 3.62, 2.192)
        t.beam(steel, [a, 183, 117], [a, 193, 117], 2.89, 1.73)
        if (close) {
          t.beam(edge, [a, 415, 119.52], [a, 424, 119.52], 0.658, 0.71)
          t.pipe(steel, [a, 421, 118.91], [a, 452, 118.91], 0.236, 8)
        }
      }
      const edgeX = s > 0 ? 185 : -167
      rail(b, [edgeX, 474, 98], [edgeX, 474, -62])
      intake(b, s * 173, 249, -52, 13, 7, -1)
    }
    lattice(b, [-76, 349, 8], [58, 349, 8], 18, 9, 1.76, steel)
    t.beam(frame, [-76, 351, -15], [-76, 351, 8], 4.78, 11.19)
    t.beam(frame, [58, 351, -15], [58, 351, 8], 4.78, 11.19)
  }
}
