import { occupied } from '../../citykit/stackskin/rooms'
import { facade, slab, zinc } from '../../port/fabrication'
import { steel, aluminium, tile } from '../../port/kit'
import { pitched } from '../roofline/patterns'
import { leaf, lecture } from '../roofline/civic'
import { type Building, finishes, curtain, fold } from './frame'

// A research hall carried between a heavy archive stair and the plumb
// legs of its reading room. Daylight enters through a single raised monitor
// facing away from the entrance. The rear terrace serves the air handlers.
export function institute(b: Building) {
  const { g, u, v, h, theme, variant, detail, podium } = b
  const { wall, frame, trim, shade, light } = finishes[theme]
  const s = variant === 1 ? -1 : 1
  const roof = h - (theme === 'ice' ? 5.32 : 4.12)
  const a = u - 3,
    r = v - 3.31
  const rise = roof - podium
  const spine = s * (u - 4.17)
  const cant = -s * (u * 0.37)
  const bay = 0.47 * u
  const end = v - 1.22
  const desk = podium + rise * (variant ? 0.49 : 0.13)
  const cap = roof - 1.14
  if (!detail) {
    curtain(occupied(g, theme, 1, 7 + variant, 'office'), 0, -0.81, a, r, podium, cap, 1.37, wall, tile.offices)
    slab(g, frame, [0, roof - 0.58, -0.81], [2 * (a + shade), 1.16, 2 * (r + shade)], 2.89)
    // The upper hall spans a recessed, shaded library. Both its flanking
    // walls return to meet the main building behind the projecting glass.
    g.box(trim, [cant, desk, end - 3.2], [bay * 2 + 0.52, 1.17, 7.61])
    facade(g, tile.ribbon, [cant, (desk + cap) * 0.5, end - 1.33], 2 * bay, cap - desk, 'z', 1)
    g.box(frame, [cant, cap + 0.39, end - 2.53], [2 * bay + 1.41, 1.26, 6.87])
    for (const side of [-1, 1]) {
      const x = cant + bay * side
      fold(
        g,
        wall,
        [
          [end - 5.38, desk - 0.31],
          [end + 0.43, desk - 0.31],
          [end + 0.43, cap + 0.7],
          [end - 5.38, cap + 0.7],
        ],
        x - 0.58,
        x + 0.58,
        true,
      )
      if (variant)
        fold(
          g,
          steel,
          [
            [x - 0.55, podium - 0.32],
            [x + 0.55, podium - 0.32],
            [x + 0.55, desk],
            [x - 0.55, desk],
          ],
          end - 2.19,
          end - 0.21,
        )
    }
    fold(
      g,
      wall,
      [
        [-v + 1.22, podium - 0.46],
        [v - 3.78, podium - 0.46],
        [v - 3.78, roof + 1.27],
        [-v + 1.22, roof + 1.27],
      ],
      Math.min(spine - s * 2.86, spine + s * 3.44),
      Math.max(spine - s * 2.86, spine + s * 3.44),
      true,
    )
    g.face(tile.vent, s * (u - 0.69), podium + rise * 0.36, -v * 0.36, v * 0.46, rise * 0.51, s)
    const head = roof - 0.54
    g.face(tile.ribbon, s * (u - 0.694), head, -v * 0.14, v, 1.26, s)
    g.box(trim, [spine + s * 0.39, roof + 1.15, -0.61], [5.12, 0.61, v * 1.22])
    // The service walk is shaded by its own cantilevered header.
    g.box(trim, [-s * (u - 2.79), roof - 0.68, -1.24], [1.87, 1.98, 1.62 * v])
    g.face(tile.rib, -s * (u - 1.823), roof - 1.21, -1.24, 1.51 * v, 0.64, -s)
    g.face(light, s * (u - 0.66), podium + rise * 0.62, v * 0.34, 0.28, rise * 0.6, s)
    facade(g, light, [cant, desk - 0.11, end + 0.63], bay * 1.4, 0.19, 'z', 1)
  } else {
    const width = bay * 1.81
    const steps = Math.max(1, Math.round((cap - desk) / 3.94))
    for (let i = 0; i < steps; i++) {
      const head = desk + ((i + 0.91) * (cap - desk)) / steps
      // Sun baffles sit on the front edge of the reading room.
      for (let k = 0; k < (theme === 'badlands' ? 4 : 2); k++)
        g.beam(
          aluminium,
          [cant - width * 0.5, head - k * 0.294, end + 0.27],
          [cant + width * 0.5, head - k * 0.294, end + 0.27],
          0.112,
          0.352,
        )
    }
    for (const side of [-1, 1]) {
      const x = cant + side * (bay - 0.91)
      g.box(steel, [x, (desk + cap) * 0.5, end + 0.175], [0.183, cap - desk + 0.34, 0.461])
      g.box(trim, [x + side * 0.98, desk + 0.32, end - 0.031], [0.853, 0.64, 0.37])
    }
    g.box(zinc, [spine + s * 3.47, podium + rise * 0.44, v * 0.11], [0.19, rise * 0.92, 0.49])
  }

  const ridge = roof + 1.08
  const deep = theme === 'badlands' ? v * 0.19 : v * 0.31
  const edge = v * 0.55
  const low = h - 0.61
  if (!detail) {
    fold(
      g,
      steel,
      [
        [-deep, roof - 0.32],
        [edge, roof - 0.32],
        [edge, ridge],
        [-deep, low],
      ],
      cant - bay * 0.75,
      cant + bay * 0.75,
      true,
    )
    facade(g, tile.glazing, [cant, (roof + low) * 0.5, -deep - 0.051], bay * 1.44, low - roof, 'z', -1)
  }
  lecture(b, s, cant, bay, roof, deep, edge)
}

// Two unequal daylight vaults drain into a common valley. In the dry
// climate the flat, long southern leaves shelter an open-air promenade.
export function gallery(b: Building) {
  const { g, u, v, h, theme, variant, detail, podium } = b
  const { wall, trim, shade, light } = finishes[theme]
  const a = u - 3.08,
    r = v - 3.02
  const station = (s: number) => pitched(u, v, h, variant, s, theme === 'ice', theme === 'badlands')
  const { depth, eave, valley } = station(1)
  if (!detail) {
    curtain(occupied(g, theme, 1, 8 + variant, 'office'), 0, 0, a, r, podium, eave - 0.95, 1.21, trim, tile.glazing)
    slab(g, wall, [0, eave - 0.92, 0], [2 * (a + shade), 0.81, 2 * (r + shade)], 1.96)
    g.box(trim, [valley, (podium + eave) * 0.5 - 0.43, 0], [1.12, eave - podium + 0.84, depth * 1.98])
    facade(
      g,
      light,
      [valley, (podium + eave) * 0.5, depth * 0.99 + 0.039],
      0.22,
      eave - podium - 0.73,
      'z',
      1,
    )
  } else {
    g.box(steel, [valley, eave - 0.067, 0], [0.62, 0.38, depth * 2 + 0.21])
    g.pipe(
      aluminium,
      [valley, podium - 0.18, depth + 0.14],
      [valley, eave - 0.16, depth + 0.14],
      0.136,
      8,
    )
    g.pipe(steel, [valley, eave - 0.16, depth + 0.14], [valley, eave - 0.16, depth - 0.54], 0.132, 8)
  }
  for (const s of [-1, 1]) {
    const { left, right, peak, high } = station(s)
    const beam = s * (u - 1.41)
    leaf(b, left, eave, peak, high, depth, s === -1 ? -1 : 0)
    leaf(b, peak, high, right, eave, depth, s === 1 ? 1 : 0)
    if (!detail) {
      // A sealed gable with a clerestory on the deep side of the fold.
      fold(
        g,
        s === 1 ? trim : wall,
        [
          [left + 0.28, eave - 0.53],
          [right - 0.28, eave - 0.53],
          [peak, high - 0.424],
        ],
        -r - 0.64,
        r + 0.64,
      )
      const span = (right - left) * 0.47
      const cx = peak * 0.57 + (left + right) * 0.215
      for (const dir of [-1, 1])
        facade(
          g,
          tile.ribbon,
          [cx, eave - 0.52 + (high - eave) * 0.213, dir * (r + 0.68)],
          span,
          (high - eave) * 0.36,
          'z',
          dir,
        )
      fold(
        g,
        wall,
        [
          [beam - s * 1.74, podium - 0.21],
          [beam + s * 0.52, podium - 0.21],
          [beam + s * 0.52, eave - 0.49],
          [beam - s * 1.74, eave - 0.49],
        ],
        -v * 0.57,
        v * 0.73,
      )
    } else {
      // End trusses are set behind the eave line on both façades.
      for (const dir of [-1, 1]) {
        const z = dir * (depth - 0.42)
        g.beam(zinc, [left + 0.08, eave - 0.54, z], [peak, high - 0.54, z], 0.24, 0.22)
        g.beam(zinc, [peak, high - 0.54, z], [right - 0.08, eave - 0.54, z], 0.24, 0.175)
        g.beam(steel, [peak, high - 0.65, z], [peak, eave - 1.08, z], 0.166, 0.178)
        g.box(steel, [(left + right) * 0.5, eave - 0.748, z], [right - left - 0.12, 0.36, 0.19])
      }
      const toe = beam - s * 1.34
      g.box(aluminium, [toe, podium + 0.16, 0], [1.81, 0.48, r * 1.87])
      for (const z of [-v * 0.52, v * 0.69]) {
        g.beam(trim, [toe, podium + 0.31, z], [beam + s * 0.43, eave - 0.64, z], 0.302, 0.283)
        g.box(steel, [toe, podium + 0.24, z], [1.43, 0.63, 0.49])
      }
    }
  }
}
