import { core, web, windows } from '../../headhouses/section'
import { type V, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import {
  type District,
  sides,
  gasket,
  beam,
  steel,
  brass,
  zinc,
  amber,
  strip,
  code,
  pane,
  gallery,
  passage,
  beacons,
  intake,
  rail,
} from './shop'
import { lift, loggia, plant } from './plant'

// Raised reed beds collect water from the shade screens. A sealed climate
// cabinet occupies the same screw line when planting is impossible.
function bed(b: District, x: number, y: number, z: number, w: number) {
  const { g, t, cold, dry, close, mid } = b
  const soil = metal.grit(dry ? 0x8b6442 : 0x4a4534)
  const green = metal.grit(dry ? 0x637355 : 0x395642),
    light = metal.grit(dry ? 0x989261 : 0x698149)
  t.beam(b.line, [x - w, y + 0.49, z], [x + w, y + 0.49, z], 0.98, 3.76)
  t.beam(cold ? gasket : soil, [x - w + 0.34, y + 0.96, z], [x + w - 0.34, y + 0.96, z], 0.18, 3.26)
  if (cold) {
    t.beam(b.light, [x - w + 0.57, y + 1.094, z], [x + w - 0.57, y + 1.094, z], 0.14, 1.96)
    if (mid) {
      for (let a = x - w + 0.48; a < x + w - 0.34; a += 1.01)
        t.beam(steel, [a, y + 1.173, z - 1.63], [a, y + 1.173, z + 1.63], 0.23, 0.47)
    }
  } else {
    const n = Math.floor(w / 0.96)
    for (let i = 1; i < n; i++) {
      const a = x - w + (2 * w * i) / n,
        f = z + 0.57 * Math.sin(i * 2.86)
      const root: V = [a, y + 1.01, f]
      const height = (dry ? 1.54 : 2.71) * (0.77 + 0.246 * Math.cos(i * 1.35))
      for (let j = 0; j < (close ? 15 : mid ? 6 : 3); j++) {
        const b = j * 2.399 + i,
          dx = Math.cos(b),
          dz = Math.sin(b)
        const h = height * (0.67 + 0.41 * Math.cos(j * 2.51))
        const w = close ? 0.113 : mid ? 0.24 : 0.39
        const hinge: V = [a + 0.53 * dx, y + 1.01 + h * 0.673, f + 0.53 * dz]
        const tip: V = [a + dx * (0.69 + 0.41 * Math.sin(i + j)), y + 1.01 + h, f + dz]
        const edge: V = [hinge[0] - w * dz, hinge[1] - 0.19, hinge[2] + w * dx]
        t.face([root, hinge, edge], green, Y)
        t.face([hinge, edge, tip], j % 3 ? green : light, Y)
      }
    }
  }
  if (close) {
    for (const s of sides) {
      const x0 = x + s * w * 0.5
      core(g, x0, z + 2.27, [
        [y, 1.89, 0.36, 0.13, beam],
        [y + 0.42, 1.72, 0.36, 0.13, b.frame],
        [y + 0.57, 2, 0.44, 0.19, brass],
      ])
      t.beam(amber, [x0 - 1.67, y + 0.39, z + 2.65], [x0 + 1.67, y + 0.39, z + 2.65], 0.058, 0.073)
    }
  }
}

// Two terraces of different lengths tread back to a common service
// facade. Gardens are supported by the roof below. Lift stops line up
// with the occupied storeys rather than with the parapet above them.
function wing(b: District, s: number) {
  const { g, t, plinth: p, mid, close, dry, cold, line, shell, frame } = b
  const x = 121 * s
  const levels = [p, 86, 144, 201, 249]
  const fronts = [97, 71, 42, 4]
  const rear = -57
  for (let j = 0; j < 4; j++) {
    const f = fronts[j],
      y = levels[j],
      top = levels[j + 1],
      v = (f - rear) / 2
    const width = 52 - j * 3.65,
      center = (f + rear) * 0.5
    const r = cold ? .74 : dry ? 2.12 : 1.43
    core(g, x, center, [
      [y - 0.14, width, v, 8, beam],
      [y + 5, width, v, 8, frame],
      [y + 7, width - 1.46, v - 2.09, 8, shell],
      [top - 16, width - 1.46, v - 2.09, 8, b.rib],
      [top - 13, width - 1.46, v - 2.09, 8, b.frame],
      [top - 4, width - 1.46, v - 2.09, 8, windows(tile.glazing, tile.ribbon, tile.offices, b.frame)],
      [top - 2, width, v + r, 8, b.dark],
      [top, width, v + r, 8, j % 2 ? line : shell],
    ])
    strip(b, x, top - 1.29, f + r + 0.08, width * 1.59, 0.259, b.glow)
    if (top - y > 38)
      loggia(
        b,
        x,
        (y + top) * 0.5 - 4.31,
        f - 2.09,
        2 * width - 24,
        top - y - 29,
        1,
        j === 0 ? tile.transit : tile.windows,
      )
    else pane(b, x, y + 10, f - 2, 2 * width - 29, 4, tile.vent)
    pane(
      b,
      x + s * (width - 1.38),
      y + (top - y - 11) * 0.5,
      center,
      2 * v - 29,
      top - y - 29,
      tile.offices,
      s,
      true,
    )
    if (j !== 3) bed(b, x, top, f - 3.92, 15.36)
    if (mid) {
      for (let u = x - width + 11; u < x + width - 8; u += 9.76)
        t.beam(frame, [u, top - 13, f - 1.96], [u, top - 0.49, f - 1.96], 0.74, 0.62)
      rail(b, [x - width + 9, top, f + r - 0.86], [x + width - 9, top, f + r - 0.86])
      for (const k of sides)
        t.beam(
          line,
          [x + k * (width - 7), y + 3.71, f - 4.1],
          [x + k * (width - 7), top - 1, f - 4.1],
          6.41,
          4.79,
        )
    }
    if (close) {
      for (const k of sides) pane(b, x + k * (width - 14.7), y + 2.07, f + 0.13, 3.82, 4.09, tile.door)
    }
  }
  const top = levels.at(-1)!
  gallery(b, x, -24, 34, 24, top - 0.02, top + 14, line)
  plant(b, x, top + 14, -24, 3)
}

// The inhabited walls turn away from a daylight court. A lower ramp
// makes the civic platform independently accessible beneath the elevated
// footways. A winter roof seals this end of the square in the ice city.
export function courts(b: District) {
  const { g, t, plinth: p, mid, close, cold, dry, h, shell, rib, line, frame } = b
  core(g,0,-85,[
    [p-.11,159,34,9,steel],
    [199.8,159,34,9,frame],
    [201,146,32,9,rib],
    [271.8,146,32,9,shell],
    [273,129,29,8,steel],
    [314,129,29,8,rib],
    [321,129,29,8,line],
  ])
  gallery(b,0,-85,116,27,321,h-2,shell,tile.ribbon)
  beacons(b,0,h,-85,97)
  for (const s of sides) {
    wing(b, s)
    lift(b, s * 48, -51, p + 0.4, 165, s > 0 ? 0.35 : 0.87)
    loggia(b, s * 54 - 9, 94, -119, 93, 105, -1, tile.windows)
    loggia(b, s * 59, 224, -117, 83, 31, -1, tile.ribbon)
    loggia(b, s * 56, 294, -114, 77, 28, -1, tile.offices)
    loggia(b, s * 74, 224, -53, 92, 31)
    if (mid) {
      for (let i = 0; i < 8; i++) {
        const x = s * (9 + 13 * i)
        t.beam(line, [x, 194, -54], [x, 251, -54], 11, 1.12)
      }
    }
  }
  // The assembly hall fills the low south edge, leaving an interior
  // square between the two inhabited branches and a second garden above.
  core(g, 0, 62, [
    [p - .27,67,44,9,beam],
    [37,67,44,9,frame],
    [49,67,44,9,rib],
    [56,67,44,9,line],
    [58,65,42,8,b.dark],
    [69,65,42,8,windows(tile.glazing,tile.glazing,tile.transit,b.dark)],
    [73,65,42,8,shell],
    [76,62,39,9,zinc],
  ])
  code(b, 'IC', 0, 52.5, 106.063, 5.36)
  for (const s of sides) {
    intake(b, s * 39, 31, 106, 21, 7.3)
    bed(b, s * 31, 76, 67, 11.71)
    passage(b, [s * 42, 76, 39], [s * 94, 86, 39], 4.91, cold)
    const a = s * 56
    web(g, shell, a, 3.48, [
      [25, 98],
      [57, 98],
      [57, 107],
      [55, 109],
      [25, 109],
    ])
  }
  passage(b, [-93, 124, 1], [94, 119, 1], 6.64, true)
  passage(b, [-107, 174, -19], [112, 177, -19], 7.37, cold || dry)
  core(g, 0, -41, [
    [p - 0.19, 39, 18, 5, line],
    [55, 39, 18, 5, frame],
    [67, 39, 18, 5, rib],
    [84, 39, 18, 5, windows(tile.glazing, tile.glazing, tile.transit, b.dark)],
    [86, 42, 19, 7, line],
  ])
  lift(b, 0, -23, p + 0.3, 53, 0.33)
  passage(b, [0, 80, -26], [0, 76, 37], 5.6, cold)
  if (mid) {
    rail(b, [-47, 76, 98], [47, 76, 98])
    bed(b, -27, p, -9, 7.49)
    bed(b, 27, p, -9, 7.49)
    if (close) {
      for (const s of sides) {
        t.beam(b.frame, [37 * s, p, 23], [37 * s, p + 7.89, 23], 0.71, 0.81)
        t.beam(b.frame, [37 * s, p + 7.83, 23], [29 * s, p + 7.61, 23], 0.563, 0.721)
        t.beam(b.light, [36 * s, p + 7.52, 23], [29 * s, p + 7.29, 23], 0.116, 0.719)
      }
    }
  }
}
