import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { X, Y, Z } from '../../vessel/geometry'
import { both, ribbon, serviceBay, type Site } from '../valley/frame'
import { plate } from '../valley/rigging'
import { cast, lookout, panes, stage } from './casting'
import { office } from './offices'
import { shoe } from './toolroom'
import { chiller, manifold } from './works'

// The rigging office faces the street at the head of the outboard
// skid. A clear service aisle runs from the chiller through the shops
// under a flat, replaceable canopy carried on its own bearing shoes.
export function rigging(b: Site) {
  const { t, p, ice, dry, fine } = b
  cast(
    b,
    [b.retaining, b.brick, panes(p.frame, tile.offices), ice ? b.zinc : p.rib],
    [
      [0, -26, 18, 24, 52, 2.61],
      [7.92, -26, 18, 24, 52, 2.61],
      [9.18, -24, 17, 26, 51, 1.92],
      [13.32, -24, 17, 26, 51, 1.92],
      [14.46, -25, 18, 25, 52.66, 2.11],
    ],
    p.frame,
  )
  office(b, 'RIGGING', -22, 7.7, 52)
  ribbon(b, tile.vent, [9.18, 1.43, 52], [14.7, 1.43, 52], 4.22, 0.61)
  t.box(p.frame, [11.87, 6.31, 52.43], [5.63, 1.22, 1.26])
  plate(b, label.interlock, [11.87, 6.31, 53.076], 4.48, 1.06, 0)
  t.box(b.lamp, [0.58, 13.53, 51.64], [25.43, 0.21, 1.67])
  // The shop fronts have a second access facing the service court.
  ribbon(b, tile.glazing, [18, 2.39, 47.66], [18, 2.39, 36.19], 3.44, 0.87)
  cast(
    b,
    [p.frame, b.brick, p.rib],
    [
      [0, 12, 126, 21, 39, 2.36],
      [9.31, 12, 126, 21, 39, 2.36],
      [10.69, 18.87, 99, 22.11, 38.14, 1.91],
      [11.63, 18.87, 99, 22.11, 38.14, 1.91],
    ],
    b.zinc,
    'dock',
    true,
  )
  chiller(b, 26.13, 39)
  manifold(b, 35, 93, 7.77, 39)
  // Fit between the four skid foundations and below the overhang lights.
  const bearings = [35.61, 45.16, 55.13, 65.38]
  for (let i = 1; i < bearings.length; i++) {
    const a = bearings[i - 1] + 0.594, c = bearings[i] - 0.594
    serviceBay(b, i === 2 ? 'rigging' : 'relay', [a, 1.07, 39], [c, 1.07, 39], 5.17, 1.25)
  }
  ribbon(b, tile.shutter, [69.69, 0.11, 39], [81.53, 0.11, 39], 6.09, 1.22)
  t.box(p.trim, [75.6, 6.42, 40.11], [13.71, 0.51, 3.42])
  t.box(b.signal, [75.6, 6.31, 41.79], [9.11, 0.12, 0.22])
  chiller(b, 91.08, 39)
  const offset = dry ? 4.67 : ice ? 2.68 : 3.22
  for (const x of bearings) {
    const z = 39 + offset * 0.91
    shoe(b, b.zinc, x, z, 0.36, 7.12, 0.74, 0.83, 0.12)
    t.box(b.retaining, [x, 0.555, z], [1.08, 1.11, 1.59], fine ? 0.16 : 0)
    if (fine) {
      t.box(p.rib, [x, 6.26, z - 0.38], [1.03, 0.88, 1.84], 0.12)
      t.box(p.trim, [x, 1.34, z + 0.44], [0.39, 0.48, 0.14])
    }
  }
  t.box(b.brick, [50.54, 6.87, 39 + offset * 0.42], [34.65, 0.64, offset * 1.27])
  if (!fine) return
  stage(b, -21, 14.64, 8.47, 51.72)
  for (const x of [-20, -12, 2, 14]) t.box(p.rib, [x, 11.25, 51.27], [0.4, 4.33, 0.95])
  for (const x of [40.46, 50.4, 60.46]) {
    t.box(p.dark, [x, 6.57, 39 + offset * 0.6], [6.93, 0.36, 1.11])
    t.box(b.lamp, [x, 6.39, 39 + offset * 0.6], [6.14, 0.14, 0.71])
  }
}

// The hot billet line feeds a second, shallow gallery on the street.
// Water jackets are directly under the heavy shoes of the rolls. The
// upright risers straddle the much darker cooling discharge.
export function shear(b: Site) {
  const { t, p, ice, dry, fine } = b
  office(b, 'SHEAR', -20.64, 0.72, 39, true)
  cast(
    b,
    [b.retaining, p.frame, b.brick],
    [
      [0, 2, 132, 14.23, 32, 2.71],
      [7.83, 2, 132, 14.23, 32, 2.71],
      [9.38, 15, 81, 15.17, 31.7, 2.27],
      [12.51, 15, 81, 15.17, 31.7, 2.27],
    ],
    ice ? b.zinc : p.rib,
    'quench',
  )
  ribbon(b, tile.vent, [18.76, 2.79, 32], [75.03, 2.79, 32], 5.24, 1.48, 12.97)
  manifold(b, 10.21, 109.78, 1.18, 32)
  // The two outside lengths of the jacket turn back into the shaft
  // through recessed end blocks. Vertical returns clear the hot exit.
  for (const x of [10.21, 109.78]) {
    shoe(b, p.rib, x, 30.23, 0, 6.47, 4.86, 5.78, 0.59)
    shoe(b, b.zinc, x, 30.36, 3.48, 4.16, 5.14, 6.33, 0.63)
  }
  for (const x of [20, 39, 58, 76, 97, 116]) {
    const foot = x > 80 ? 7.36 : 10.14
    shoe(b, p.frame, x, 32, 0, foot, 2.72, 1.94, 0.38)
    shoe(b, p.rib, x, 26.18, foot - 0.57, 22.92, 4.73, 5.49, 0.92)
    t.box(ice ? b.zinc : p.trim, [x, 22.67, 23.83], [5.86, 4.42, 11.84], 0.86)
    t.box(p.dark, [x, 22.48, 29.77], [3.28, 1.79, 0.38])
    t.box(b.fire, [x, foot * 0.55, 32.95], [0.59, 1.61, 0.16])
    if (fine) {
      t.box(p.dark, [x, 0.78, 32.31], [2.19, 0.73, 1.8], 0.13)
      t.box(b.zinc, [x, 1.16, 32.87], [2.63, 0.18, 1.21])
      for (const d of both)
        t.pipe(b.rail, [x + d * 1.32, foot + 1.18, 28.89], [x + d * 1.32, 21.39, 28.89], 0.38, 9)
    }
  }
  const lit = dry ? b.signal : ice ? b.fire : b.lamp
  t.box(p.frame, [48.21, 9.14, 32.61], [57.71, 1.43, 2.61])
  t.box(lit, [48.21, 8.68, 33.87], [53.08, 0.24, 0.26])
  for (const x of [25.83, 32.67, 45.19, 52.31, 64.67, 71.3])
    t.beam(b.rail, [x, 2.66, 33.28], [x, 8.71, 33.28], 0.54, 0.48)
  lookout(b, 82, 92.79, 2.26, 32, 4.78)
  if (!fine) return
  stage(b, 19.51, 74, 10.58, 32.67)
  for (const x of [29, 48, 67]) {
    t.box(p.frame, [x, 4.77, 33.04], [4.79, 1.26, 2.15])
    plate(b, label.interlock, [x, 4.77, 34.126], 4.34, 1.05, 0.25)
  }
}

// Landing table on the actual centre lines of the tandem hoists. The
// locking pins receive the suspended cradle, and the loaded bolster then
// rolls out through the sides. The dispatcher sees across this entire run.
export function transfer(b: Site) {
  const { p, t, fine, dry } = b
  cast(
    b,
    [b.retaining, p.rib],
    [
      [0, -81, 30, -33, 24, 3.17],
      [2.77, -80, 28, -32, 23.76, 2.88],
      [3.43, -80, 28, -32, 23.83, 2.91],
    ],
    b.zinc,
  )
  cast(
    b,
    [b.brick, p.frame, panes(b.zinc, tile.ribbon), p.rib],
    [
      [0, -73, -32, 11, 36, 1.84],
      [7.83, -73, -32, 11, 36, 1.84],
      [9.17, -73, -30, 10, 37, 1.95],
      [13.24, -73, -30, 10, 37, 1.95],
      [14.03, -74, -29, 9, 37.86, 2.26],
    ],
    b.zinc,
  )
  office(b, 'TRANSFER', -68.81, -36.29, 36)
  manifold(b, -120, -79, 20.92, 32)
  t.box(b.signal, [-40.41, 8.94, 36.76], [11.26, 0.27, 1.11])
  t.box(p.frame, [-19, 18.99, 15.76], [5.39, 1.26, 0.48])
  plate(b, label.cargo, [-19, 18.99, 16.016], 4.57, 1.11, 0.37)
  for (const s of both) {
    const x = -19 + 4 * s
    t.box(p.dark, [x, 3.82, -4], [2.54, 0.89, 48.19])
    t.box(b.rail, [x, 4.32, -4], [1.36, 0.31, 47.39])
    t.box(p.trim, [x, 4.81, -4], [2.31, 1.04, 38.77], fine ? 0.17 : 0)
    for (const z of [-19, 11]) {
      t.loft(
        b.brick,
        [
          [4.67, 3.33, 3.87, 0.61],
          [6.16, 3.27, 3.54, 0.42],
          [8.63, 1.76, 2.03, 0.26],
        ],
        [x, 0, z],
        [Y, X, Z],
      )
      t.pipe(p.frame, [x, 7.87, z], [x, 9.69, z], 1.67, fine ? 14 : 7)
      t.pipe(b.rail, [x, 9.48, z], [x, 11.29, z], 1.11, fine ? 14 : 7)
      t.box(b.lamp, [x, 6.32, z + 3.39], [3.47, 0.22, 0.64])
      if (fine) {
        for (const y of [8.87, 9.31]) t.pipe(p.rib, [x, y, z], [x, y + 0.194, z], 1.73, 12)
        t.pipe(b.zinc, [x, 11.23, z], [x, 11.57, z], 1.44, 16)
        t.box(b.signal, [x, 4.94, z + 3.83], [1.77, 0.24, 0.19])
      }
    }
  }
  t.box(b.zinc, [-19, 5.48, -4], [13.33, 1.21, 23.97], fine ? 0.36 : 0)
  for (const z of [-14.11, -0.79, 6.22])
    t.box(p.frame, [-19, 6.21, z], [13.71, 0.76, 2.43], fine ? 0.172 : 0)
  // Turnout power unit sits below the inspection level, clear of the
  // centre pickup. Service lines climb back into the landing table.
  chiller(b, 15.79, 23.78)
  ribbon(b, tile.service, [-27.32, 0.37, 23.78], [6.66, 0.37, 23.78], 2.11, 0.54, 8.76)
  for (const x of [-25.63, 4.43]) {
    t.box(p.frame, [x, 3.97, 22.94], [2.11, 2.37, 1.98])
    t.box(dry ? b.signal : b.fire, [x, 4.4, 23.9], [1.81, 0.54, 0.16])
    if (!fine) continue
    t.box(b.zinc, [x, 5.36, 22.94], [2.36, 0.41, 2.27], 0.16)
    for (const u of both) t.box(p.trim, [x + u * 0.71, 3.91, 23.91], [0.13, 1.17, 0.19])
  }
  if (!fine) return
  stage(b, -68, -33, 8.57, 36.99)
  for (const x of [-67, -54, -41, -34]) t.box(p.rib, [x, 11.24, 37.08], [0.43, 4.46, 0.62])
  for (const x of [-26, -12]) {
    t.box(p.dark, [x, 20.46, 15.04], [1.49, 3.53, 0.7], 0.29)
    t.box(p.trim, [x, 20.86, 15.42], [1.14, 1.51, 0.23], 0.08)
    t.box(b.lamp, [x, 20.34, 15.54], [0.73, 0.24, 0.08])
  }
  for (const z of [-15.67, -10.16, 5.23, 9.87]) {
    t.pipe(p.rib, [-27.69, 5.31, z], [-10.31, 5.31, z], 0.74, 11)
    for (const s of both) {
      const x = -19 + s * 8.6
      t.pipe(b.rail, [x - s * 0.43, 5.31, z], [x + s * 0.33, 5.31, z], 0.89, 10)
      t.pipe(p.trim, [x + s * 0.26, 5.31, z], [x + s * 0.61, 5.31, z], 0.43, 10)
    }
  }
}

// Freight crews reach the signal house over two flights parallel to
// the train. The steps and stringers spring from the same slope at
// each end and lead directly to a clear opening in the balustrade.
export function concourse(b: Site) {
  const { t, p, ice, dry, fine } = b
  const h = 3.61
  for (const s of both) {
    const start = 37 * s
    const end = 27 * s
    const n = fine ? 22 : 1
    const x = (i: number) => start + ((end - start) * i) / n
    const y = (i: number) => (h * i) / n
    const z = 38.7
    if (!fine) t.beam(b.retaining, [start, 0.27, z], [end, h - 0.22, z], 0.46, 3.97)
    else
      for (let i = 0; i < n; i++) {
        const height = y(i + 1)
        t.box(b.retaining, [(x(i) + x(i + 1)) * 0.5, height * 0.5, z], [10 / n, height, 3.96])
        t.box(b.zinc, [x(i) - s * 0.063, height - 0.041, z], [0.093, 0.094, 4.074])
      }
    for (const v of [z - 1.98, z + 1.98]) {
      t.beam(p.frame, [start, 0.24, v], [end, h - 0.13, v], 0.35, 0.24)
      t.beam(b.rail, [start, 1.16, v], [end, h + 1.13, v], 0.113, 0.11)
      for (let i = 0; i <= 4; i++) {
        const u = start + ((end - start) * i) / 4
        t.box(p.trim, [u, (h * i) / 4 + 0.644, v], [0.132, 1.237, 0.125])
      }
    }
    t.box(p.frame, [24 * s, h - 0.383, 37.12], [6.28, 0.82, 7.16])
    t.box(b.lamp, [24 * s, h - 0.47, 40.71], [5.61, 0.13, 0.17])
  }
  t.loft(
    p.frame,
    [
      [-0.28, 11.33, 2.82, 0.56],
      [4.58, 11.01, 2.74, 0.29],
      [5.46, 10.19, 2.46, 0.27],
    ],
    [1, 6.31, 19],
    [Z, X, Y],
  )
  ribbon(b, tile.offices, [-8.52, 4.38, 24.46], [3.67, 4.38, 24.46], 3.51, 1.13, 6.31)
  ribbon(b, tile.door, [5, 3.63, 24.46], [8.99, 3.63, 24.46], 3.76, 0.64)
  const z = dry ? 33.26 : ice ? 29.24 : 31.2
  // The canopy overhang changes with exposure. A solid perimeter
  // beam frames a recessed soffit and two plumb, load-bearing jambs.
  shoe(b, p.frame, 0, (18 + z) / 2, 8.19, 9.41, 32.52, z - 18, 2.24)
  shoe(b, b.brick, 0, (18 + z) / 2, 9.08, 10.74, 33.41, z - 18.31, 2.45)
  shoe(b, b.zinc, 0, (18 + z) / 2, 10.38, 11.13, 34, z - 17.24, 2.79)
  t.box(p.dark, [0.47, 9.74, z + 0.09], [11.71, 2.67, 0.89])
  plate(b, label.cargo, [0.47, 9.74, z + 0.56], 9.85, 2.38, 0.81)
  for (const s of both) {
    shoe(b, p.rib, s * 12, z - 6.1, 3.49, 9.16, 1.42, 1.68, 0.21)
    t.box(b.signal, [s * 10, 8.22, z - 4.13], [3.83, 0.46, 1.22])
    t.box(b.zinc, [s * 12, 3.96, z - 6.1], [2.18, 0.88, 2.36], fine ? 0.13 : 0)
  }
  // The public stair meets the front apron here. No guard past the
  // landing line, including on the datum model used in the approach.
  t.box(p.frame, [0, h - 0.39, 34.89], [41, 0.96, 1.7])
  t.box(b.signal, [0, h - 0.36, 35.71], [39.25, 0.19, 0.24])
  for (const x of [-20, -10, 0, 10, 20]) t.box(p.rib, [x, h + 0.81, 35.29], [0.23, 1.89, 0.24])
  t.box(b.zinc, [0, h + 1.71, 35.29], [40.22, 0.17, 0.21])
  if (!fine) return
  for (const y of [h + 0.49, h + 1.16]) t.pipe(b.rail, [-20, y, 35.29], [20, y, 35.29], 0.09, 7)
  for (const x of [-18, -12, -6, 6, 12, 18]) t.box(p.frame, [x, h + 0.71, 35.29], [0.13, 2.03, 0.149])
  for (const x of [-14, -8, 8, 14]) {
    t.box(b.rail, [x, 8.82, z - 2.14], [0.33, 2.27, 2.34], 0.071)
    t.box(b.lamp, [x, 7.76, z - 2.14], [0.19, 0.17, 1.77])
  }
}
