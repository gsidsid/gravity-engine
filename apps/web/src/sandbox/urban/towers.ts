import { occupied } from '../citykit/stackskin/rooms'
import { landmark } from './towers/landmarks'
import type { PortTheme } from '../berths/reserve'
import { facade, fan, marker, slab, zinc } from '../port/fabrication'
import { type Works, aluminium, steel, carbon, tile, coat } from '../port/kit'
import { type Building, finishes, curtain, fold, hall } from './towers/frame'
import { institute, gallery } from './towers/civic'

// A plumb lift overrun with a set-back fan deck. The two end posts
// hold the maintenance rail and mark a common horizontal datum at top.
function summit(
  b: Building, x: number, z: number, u: number, v: number,
  foot: number, top: number, s: number,
) {
  const { g, theme, detail } = b
  const { frame, trim } = finishes[theme]
  const mouth = z + v * 0.42, rear = z - v * 0.67
  const sill = foot + (top - foot) * (theme === 'ice' ? 0.51 : 0.68)
  const rise = top - foot
  if (!detail) {
    const corner = Math.min(0.83, 0.12 * u)
    slab(g, steel, [x, foot + rise * 0.5 - 0.35, (mouth + rear) * 0.5],
      [2 * u, rise - 0.3, mouth - rear], corner)
    slab(g, frame, [x, top - 0.27, (mouth + rear) * 0.5],
      [2 * u - 0.44, 0.54, mouth - rear - 0.31], corner)
    facade(g, tile.vent, [x, (foot + sill) * 0.5, mouth + 0.044], u * 1.39, sill - foot - 0.64, 'z', 1)
    for (const side of [-1, 1]) {
      const px = x + side * (u - 0.38)
      g.box(trim, [px, foot + rise * 0.5 - 0.48, z], [0.991, rise - 0.39, v * 0.278])
      g.lamp([px, top - 0.37, z + 0.23], marker, 3.9, 1)
    }
    return
  }
  const blades = theme === 'ice' ? 3 : theme === 'badlands' ? 7 : 5
  for (let i = 0; i < blades; i++) {
    const px = x + (i / (blades - 1) - 0.5) * u * 1.426
    g.box(zinc, [px, (foot + sill) * 0.5, mouth + 0.071], [0.136, sill - foot - 0.24, 0.277])
  }
  g.face(tile.equipment, x + s * (u + 0.049), (sill + foot) * 0.5,
    z - 0.347 * v, v * 0.238, sill - foot - 0.84, s)
  fan(g, x, foot - 0.02, z + v * 0.7, v * 0.18)
  for (const side of [-1, 1]) {
    const ax = x + side * u * 0.46
    g.box(carbon, [x + side * (u - 0.38), top - 0.48, z + 0.23], [0.41, 0.314, 0.412])
    g.pipe(zinc, [ax, foot + 0.14, z + v * 0.735], [ax, foot + 0.14, mouth - 0.23], 0.127, 8)
    g.pipe(aluminium, [ax, foot + 0.14, z + v * 0.71],
      [x + side * v * 0.186, foot + 0.14, z + v * 0.71], 0.111, 8)
  }
}

// The exchange steps evenly about the lift axis. All jambs and exposed
// service columns register to a single pair of bearings at every floor.
function exchange(b: Building) {
  const { g, u, v, h, variant, theme, detail, podium } = b
  const { wall, frame, trim, light } = finishes[theme]
  const shade = finishes[theme].shade * 0.35
  const s = (variant === 1 ? -1 : 1) * (u > v * 1.5 ? -1 : 1)
  const count = variant + 2
  const roof = h - (theme === 'ice' ? 10.7 : 7.8) - variant * 1.15
  const lift = s * (u - 3.76)
  const rear = -v + 3.22
  const pier = lift + s * 2.95
  if (!detail) {
    // One unbroken folded shear wall ties the wings to the ground.
    fold(
      g,
      wall,
      [
        [rear - 2.76, podium - 0.26],
        [rear + v * 0.79, podium - 0.26],
        [rear + v * 0.79, roof + 2.13],
        [rear - 2.76, roof + 2.13],
      ],
      Math.min(pier, lift - s * 2.29),
      Math.max(pier, lift - s * 2.29),
      true,
    )
    g.face(
      tile.rib,
      pier + s * 0.04,
      (roof + podium) * 0.5,
      rear + 1.41,
      v * 0.41,
      roof - podium - 0.58,
      s,
    )
    g.face(light, pier + s * 0.081, roof - 3.02, rear + 0.9, 0.26, 7.92, s)
  } else {
    g.box(
      trim,
      [pier + s * 0.065, (roof + podium) * 0.5, rear - 2.29],
      [0.28, roof - podium + 1.83, 0.68],
    )
    for (let i = 0; i < count; i++) {
      const y = podium + ((roof - podium) * (i + 0.38)) / count
      g.face(tile.vent, pier + s * 0.114, y, rear + 0.29, v * 0.28, 2.24, s)
    }
  }
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) ** (theme === 'ice' ? 0.76 : theme === 'badlands' ? 1.68 : 1.21)
    const x = 0, z = 0
    const a = (u - 3.02) * (1 - t * (0.157 + 0.037 * variant))
    const r = (v - 3.02) * (1 - t * (theme === 'badlands' ? 0.176 : 0.114))
    const foot = podium + ((roof - podium) * i) / count
    const top = podium + ((roof - podium) * (i + 1)) / count
    const cut = 1.43 - t * 0.47
    const front = z + r
    const blade = x - s * (a - cut - 1.31)
    const belt = 1.62 + 0.18 * i
    if (!detail) {
      curtain(occupied(g, theme, 1, variant, 'office'), x, z, a, r, foot, top - belt, cut, i === 0 ? wall : trim, tile.offices)
      slab(
        g,
        frame,
        [x, top - belt * 0.5, z],
        [2 * (a + shade), belt, 2 * (r + shade)],
        cut + shade * 0.55,
      )
      fold(
        g,
        i === count - 1 ? trim : wall,
        [
          [blade - 1.67, foot - 0.21],
          [blade + 1.67, foot - 0.21],
          [blade + 1.67, top - 0.33],
          [blade - 1.67, top - 0.33],
        ],
        front - 1.77,
        front + shade + 0.44,
      )
      // The end return covers the lift rails at each transfer floor.
      if (i === 0 || i === count - 1) {
        const edge = x - s * a
        const tip = edge - s * (shade + 0.129)
        fold(
          g,
          i ? frame : trim,
          [
            [z - r + cut, foot - 0.28],
            [z - r + cut + 2.22, foot - 0.28],
            [z - r + cut + 2.22, top - 0.71],
            [z - r + cut, top - 0.71],
          ],
          Math.min(edge + s * 0.49, tip),
          Math.max(edge + s * 0.49, tip),
          true,
        )
      }
      facade(g, light, [x + s * a * 0.32, top - 0.55, front + shade + 0.055], a * 0.56, 0.16, 'z', 1)
    } else {
      // A deep maintenance rail repeats at the transfer floors. It is
      // cantilevered on the end blade and stops short of the corner joints.
      const span = 2 * (a - cut)
      g.box(steel, [x, top - belt - 0.093, front + shade * 0.46], [span, 0.36, shade + 0.28])
      g.box(trim, [x, top - 0.29, front + shade + 0.025], [span - 0.27, 0.14, 0.24])
      const run = Math.round((top - foot - belt) / 3.94)
      for (let k = 1; k < run; k += theme === 'badlands' ? 1 : 2) {
        const y = foot + (k * (top - belt - foot)) / run
        g.box(zinc, [x, y, front + shade * 0.45], [span, 0.165, shade * 1.03])
      }
    }
    if (i === count - 1) summit(b, x, z, a * 0.81, r * 0.92, roof, h, s)
  }
}

// The concourse spans actual open air between two mirrored shafts. Each
// gallery is an enclosed truss with an occupied floor and an insulated lid.
function crossing(b: Building, half: number, y: number, z: number) {
  const { g, theme, detail } = b
  const { frame, trim } = finishes[theme]
  if (!detail) {
    // The building facades close the ends of the two box girders.
    const boxGirder = (colour: number, lo: number, hi: number, r: number) => {
      const paint = coat(colour),
        x = half + 0.31
      for (const s of [-1, 1]) {
        const front = z + s * r,
          level = s === 1 ? hi : lo
        g.g.face(
          [
            [-x, lo, front],
            [x, lo, front],
            [x, hi, front],
            [-x, hi, front],
          ],
          paint,
          [0, 0, s],
        )
        g.g.face(
          [
            [-x, level, z - r],
            [x, level, z - r],
            [x, level, z + r],
            [-x, level, z + r],
          ],
          paint,
          [0, s, 0],
        )
      }
    }
    boxGirder(steel, y - 0.715, y + 0.715, 4.12)
    boxGirder(frame, y + 4.48, y + 5.4, 4.09)
    for (const s of [-1, 1])
      facade(g, tile.ribbon, [0, y + 2.6, z + 3.31 * s], half * 2 + 0.31, 3.82, 'z', s)
  } else {
    for (const s of [-1, 1]) {
      for (const side of [-1, 1])
        g.beam(
          trim,
          [side * half, y + 0.48, z + s * 3.86],
          [side * 0.11, y + 4.56, z + s * 3.86],
          0.21,
          0.31,
        )
      g.box(aluminium, [0, y - 0.67, z + s * 3.35], [2 * half + 0.15, 0.34, 0.48])
    }
    g.roof(tile.roof, 0, y + 5.425, z, half * 1.97, 7.77)
  }
}

function splitTower(b: Building) {
  const { g, u, v, h, variant, podium, detail, theme } = b
  const { frame, wall, trim, light } = finishes[theme]
  const shade = finishes[theme].shade * 0.35
  const gap = u * (variant === 2 ? 0.214 : 0.165)
  const a = (u - gap - 3.14) * 0.5
  const r = v - 5.3
  const lower = h * (theme === 'badlands' ? 0.73 : 0.81)
  for (const s of [-1, 1]) {
    const x = s * (gap + a),
      z = 0
    const top = h
    const roof = top - 8.7 - variant * 1.62
    const divide = podium + (roof - podium) * 0.52
    const outside = s * (u - 1.14)
    const blade = x + s * (a - 2.23)
    const end = z + s * r
    if (!detail) {
      curtain(occupied(g, theme, 1, variant, 'office'), x, z, a, r, podium, divide - 2.34, 1.37, wall, tile.offices)
      g.box(trim, [x, divide - 1.17, z], [2 * (a + shade), 2.34, 2 * (r + shade)])
      curtain(occupied(g, theme, 1, variant, 'housing'), x, z, a - 0.64, r - 1.29, divide, roof - 1.54, 1.18, frame, tile.windows)
      slab(g, frame, [x, roof - 0.77, z], [2 * (a - 0.29), 1.54, 2 * (r - 0.934)], 1.41)
      // End walls pass the upper mechanical floor to screen its fans.
      fold(
        g,
        frame,
        [
          [z - r * 0.81, podium - 0.42],
          [z + r * 0.74, podium - 0.42],
          [z + r * 0.74, roof + 2.73],
          [z - r * 0.81, roof + 2.73],
        ],
        Math.min(blade, outside),
        Math.max(blade, outside),
        true,
      )
      // The top service dry riser sits directly on the transfer level.
      const inner = z - s * (r - 1.29)
      const apron = inner - s * (shade + 0.27)
      fold(
        g,
        theme === 'ice' ? frame : trim,
        [
          [x - s * (a - 3.4), divide - 0.31],
          [x - s * (a - 5.1), divide - 0.31],
          [x - s * (a - 5.1), roof - 0.4],
          [x - s * (a - 3.4), roof - 0.4],
        ],
        Math.min(inner + s * 0.21, apron),
        Math.max(inner + s * 0.21, apron),
      )
      g.face(tile.rib, outside + s * 0.05, (roof + podium) * 0.5, z, r * 0.56, roof - podium - 7.26, s)
      g.face(light, outside + s * 0.084, roof - 8.83, z - r * 0.32, 0.28, 14.65, s)
      fold(
        g,
        wall,
        [
          [blade - s * 2.86, podium - 0.22],
          [blade + s * 1.89, podium - 0.22],
          [blade + s * 1.89, divide - 0.43],
          [blade - s * 2.86, divide - 0.43],
        ],
        Math.min(end - s * 2.74, end + s * 2.25),
        Math.max(end - s * 2.74, end + s * 2.25),
      )
    } else {
      g.box(
        trim,
        [outside + s * 0.118, (roof + podium) * 0.5, z - r * 0.297],
        [0.36, roof - podium - 2.41, 0.41],
      )
      for (let j = 0; j < 2; j++) {
        const bottom = j ? divide : podium,
          ceiling = j ? roof : divide
        const front = z + r - (j ? 1.29 : 0)
        g.box(steel, [x, ceiling - (j ? 1.52 : 2.36), front + 0.56], [2 * a - 5, 0.36, 1.37])
        const steps = Math.round((ceiling - bottom - 2) / 3.94)
        for (let k = 2; k < steps; k += theme === 'badlands' ? 2 : 4) {
          const y = bottom + (k * (ceiling - bottom - (j ? 1.54 : 2.34))) / steps
          g.box(zinc, [x, y, front + 0.67], [2 * a - 4.93, 0.22, 1.51])
        }
      }
    }
    summit(b, x, z, a * 0.82, r * 0.79, roof, top, s)
  }
  crossing(b, gap, (lower - podium) * 0.41 + podium, 1.16)
  if (variant) crossing(b, gap + 0.64, lower - 19.1, -1.55)
}

// A promoted lot keeps the frontage and depth of its original low-rise.
// Its stock dimensions are only defaults. All coordinates are lot-local.
// The close pass adds to the base and deliberately contributes no lamps.
export function tower(
  g: Works,
  family: number,
  variant: number,
  u: number,
  v: number,
  h: number,
  theme: PortTheme,
  detail: boolean,
  lod = 1,
) {
  const podium = family <= 6 ? 7.45 + (variant === 2 ? 3.61 : 0) : family === 7 ? 5.76 : 4.91
  const building = { g, u, v, h, family, variant, theme, detail, podium }
  if (h >= 270 && (family === 5 || family === 6)) return landmark(building, lod)
  hall(building)
  if (family === 5) exchange(building)
  else if (family === 6) splitTower(building)
  else if (family === 7) institute(building)
  else gallery(building)
}
