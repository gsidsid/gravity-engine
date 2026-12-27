import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Site, both, ribbon } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { rigging, shear } from './quays'
import { recovery, scrubber, shoe } from './toolroom'
import { keel } from './toolroomDock'

// One-sided ship lift. The box jib is built around two independent rails
// and the cable returns pass through a single shear head. The opposite
// end carries the winch house. The keel remains clear of the street.
export function slip(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  cast(
    b,
    [b.retaining, p.rib, panes(p.frame), b.brick],
    [
      [0, -137, -12, -67, 49, 5],
      [12, -137, -12, -67, 49, 5],
      [25, -133, -19, -59, 49, 4],
      [34, -133, -19, -59, 49, 4],
      [39, -118, -28, -53, 34, 4],
    ],
    p.frame,
    'dock',
  )
  // The anchored end is a winch room and counterweight, with separate
  // reeving heads over two straight rails. Open sky between the rails
  // leaves room to lift engine sections clear of the vessel.
  cast(
    b,
    [b.retaining, p.rib, b.brick, p.frame],
    [
      [37.54, -132, -68.14, -51, 25.17, 5.77],
      [51.76, -132, -68.14, -51, 25.17, 5.77],
      [57.12, -132, -68.14, -51, 25.17, 5.77],
      [69.23, -130.3, -69.88, -49.29, 23.41, 4.37],
      [73.84, -130.3, -69.88, -49.29, 23.41, 4.37],
    ],
    p.frame,
    'hoist',
  )
  scrubber(b, -100, 73.84, -10.5)
  for (const z of [-34, 13]) {
    cast(
      b,
      [b.retaining, p.frame, b.brick, p.rib],
      [
        [38.41, -63.74, -31.37, z - 11.81, z + 11.81, 3.84],
        [55.25, -61.68, -33.43, z - 10.7, z + 10.7, 3.19],
        [89.38, -59.22, -36.41, z - 8.42, z + 8.42, 2.36],
        [105.18, -56.26, -39.81, z - 5.93, z + 5.93, 1.86],
        [118, -56.26, -39.81, z - 5.93, z + 5.93, 1.86],
      ],
      b.zinc,
      'hoist',
    )
    const finish = dry ? p.trim : b.zinc
    t.pipe(finish, [-117, 71, z], [-48, 113, z], 0.81, fine ? 12 : 8)
    t.pipe(p.flank, [-48, 113, z], [104, 89, z], 0.86, fine ? 12 : 8)
    cast(
      b,
      [p.frame, dry ? b.brick : p.rib, p.trim],
      [
        [74.88, -92, 137, z - 8.38, z + 8.38, 2.64],
        [78.76, -92, 137, z - 8.38, z + 8.38, 2.64],
        [87.16, -91.39, 136.39, z - 7.77, z + 7.77, 2.28],
        [88.63, -91.39, 136.39, z - 7.77, z + 7.77, 2.28],
      ],
      b.rail,
      'hoist',
      true,
    )
    shoe(b, p.frame, -81, z, 71.56, 80.27, 19.42, 20.76, 2.86)
    shoe(b, b.brick, 104, z, 86.18, 91.34, 11.73, 11.68, 1.42)
    // The anchor is on the winch deck, clear of the two exhaust banks.
    shoe(b, p.dark, -117, z, 69.06, 76.37, 14.76, 9.28, 1.68)
    if (!mid) continue
    for (const s of both) {
      const x = -47.55 + s * 10.64
      shoe(b, p.rib, x, z + 10.64, 39.89, 74.59, 4.19, 5.37, 1.24)
      t.box(b.zinc, [x, 57.54, z + 13.36], [1.46, 29.37, 1.11], 0.27)
      t.box(b.signal, [x, 68.17, z + 13.87], [0.54, 5.63, 0.21])
    }
    t.box(p.frame, [-48, 94.31, z + 8.32], [15.63, 5.63, 2.91], 0.4)
    t.box(p.trim, [-48, 94.26, z + 9.81], [13.41, 1.08, 0.37])
  }
  for (const x of [-14, 127]) {
    t.box(p.rib, [x, 81.69, -10.5], [14.21, 10.32, 36.74], 1.58)
    if (mid) {
      girder(b, [x, 86.13, -32], [x, 86.13, 11], 4.33, 1.61, 6, b.zinc)
      t.box(p.frame, [x, 78.26, -10.5], [15.37, 2.11, 27.38])
    }
  }
  // The skids and the keel remain on blocks at every viewing distance.
  // Keep the longitudinal service trench between them open.
  for (const z of [-32, 17]) {
    cast(
      b,
      [b.retaining, p.frame, b.zinc],
      [
        [0, -22, 130, z - 12.68, z + 12.68, 2.64],
        [8.48, -22, 130, z - 12.68, z + 12.68, 2.64],
        [11.42, -21.28, 129.28, z - 11.96, z + 11.96, 2.18],
        [12.71, -21.28, 129.28, z - 11.96, z + 11.96, 2.18],
      ],
      p.frame,
      'dock',
    )
  }
  keel(b)
  receiving(b, 'DRYDOCK', -86, 49, 67, 27, 15, 1)
  if (mid) rigging(b)
  for (const z of [-34, 13]) {
    if (mid) girder(b, [-38, 68.65, z], [126, 68.65, z], 6.47, 1.41, 12, p.rib)
    const q = z + 3.47
    t.beam(p.trim, [-39, 69.18, q], [127, 69.18, q], 1.43, 2.42)
    for (const x of [-8, 23, 54, 94, 124])
      t.box(p.frame, [x, 72.64, q - 1.11], [3.41, 7.49, 6.16], mid ? 0.49 : 0)
    for (const x of [67, 83]) {
      t.pipe(p.dark, [x, 73, q], [x, 47, q], 0.47, fine ? 10 : 6)
      if (mid) t.pipe(b.rail, [x, 73, q + 1.32], [x, 47, q + 1.32], 0.22, fine ? 9 : 6)
    }
    t.box(b.brick, [75, 74, q], [28, 8.18, 7.76], fine ? 0.63 : 0)
    t.box(b.zinc, [75, 47, q], [25, 4.15, 6.16], fine ? 0.45 : 0)
    if (fine) {
      t.box(p.rib, [75, 71.73, q + 3.76], [20.27, 3.61, 1.33], 0.41)
      for (const x of [67, 83]) {
        t.pipe(b.rail, [x, 71.34, q + 4.26], [x, 71.34, q + 5.91], 1.44, 16)
        t.pipe(b.zinc, [x, 71.34, q + 5.83], [x, 71.34, q + 6.22], 0.62, 12)
      }
    }
  }
  t.box(p.frame, [75, 46, -6], [26, 4.22, 55], fine ? 0.78 : 0)
  for (const u of [67, 83]) {
    t.pipe(b.zinc, [u, 45, -6], [u, 34, -6], 0.68, 10)
    t.box(b.retaining, [u, 37, -6], [7, 3.67, 24], fine ? 0.49 : 0)
  }
  if (!mid) return
  ribbon(b, tile.vent, [-126, 59, 25.17], [-109, 59, 25.17], 8.53, 1.83)
  for (const x of [-115, -50, -34]) intake(b, x, 4, 49, 13.22, 8.33)
  lookout(b, -121, -33, 20, 49, 4.3)
  for (const x of [-102, -73, -44])
    feed(
      b,
      [
        [x, 28, -48],
        [x, 28, -61],
        [x, 65, -61],
        [x, 65, x === -44 ? -34 : -40],
      ],
      2.71,
      7.61,
    )
  // The three glazing runs have a common floor and service walk.
  for (const [l, r] of [[-5, 23], [25, 53], [55, 90]]) {
    ribbon(b, tile.offices, [l, 79.92, 21.38], [r, 79.92, 21.38], 5.45, 1.46)
    t.box(p.frame, [(l + r) / 2, 79.48, 21.67], [r - l + 0.67, 1.31, 3.19])
  }
  if (!fine) return
  stage(b, -121, -33, 18.51, 49)
  stage(b, -6, 91, 78.31, 22.64)
  for (const z of [-34, 13]) {
    const centre: V = [-48, 112, z]
    t.turn(
      p.dark,
      centre,
      [
        [-7, 0],
        [-7, 4.83],
        [7, 4.83],
        [7, 0],
      ],
      20,
      [Z, X, Y],
    )
    for (const s of both) {
      t.pipe(p.trim, [-48, 112, z + s * 6.73], [-48, 112, z + s * 7.48], 3.29, 16)
      t.pipe(b.rail, [-48, 112, z + s * 7.32], [-48, 112, z + s * 7.85], 1.19, 8)
    }
    for (const dy of [-2.14, 1.64]) {
      t.pipe(b.rail, [-119, 71 + dy, z + 2], [-48, 112 + dy, z + 2], 0.296, 8)
      t.pipe(b.rail, [-48, 112 + dy, z + 2], [107, 89 + dy, z + 2], 0.296, 8)
    }
  }
  t.box(ice ? p.trim : b.signal, [75, 46.31, 21.27], [16, 0.52, 0.872])
}

// The pressure line has a real stepped die and a through bore around a
// mandrel. Narrow ribbons of incandescent product run out over rollers.
export function rolls(b: Site) {
  const { t, p, dry, ice, mid, fine } = b
  cast(
    b,
    [b.retaining, b.brick, panes(p.rib, tile.ribbon), p.frame],
    [
      [0, -141, 8, -51, 39, 5],
      [9, -141, 8, -51, 39, 5],
      [22, -135, -9, -44, 39, 4],
      [28, -135, -9, -44, 39, 4],
      [34, -129, -16, -42, 33, 4],
    ],
    p.dark,
  )
  // Drive house and the high inspection floor share the axis of
  // the spindle. A roof exchanger, separate from its insulated chase,
  // takes the return feeds rising on the back wall.
  cast(
    b,
    [b.retaining, p.frame, p.flank, panes(p.rib, tile.offices), p.rib],
    [
      [32.39, -132, -81, -41.88, 30.64, 4.67],
      [43.83, -129, -83, -39, 28.43, 4.28],
      [67.39, -123, -87, -37.83, 25.83, 3.84],
      [71.23, -123, -87, -37.83, 25.83, 3.84],
      [77.14, -124, -86, -38.83, 26.83, 4.27],
      [78.39, -124, -86, -38.83, 26.83, 4.27],
    ],
    p.frame,
    'workshop',
  )
  shoe(b, b.zinc, -105, -6, 77.79, 80.46, 27.38, 52.63, 3.41)
  for (const z of [-20, 8]) {
    shoe(b, p.dark, -105, z, 79.93, 81.52, 22.27, 19.23, 1.88)
    for (const x of [-113, -97])
      shoe(b, ice ? b.zinc : b.brick, x, z, 80.91, 82, 3.46, 18.74, 1.17)
    if (mid)
      for (let i = -3; i <= 3; i++)
        t.box(b.rail, [-105, 81.57, z + 2.27 * i], [13.16, 0.58, 0.73], 0.12)
  }
  // Short machined lands replace a bell mouth. The return along the
  // inside of the die leaves a true bore around the emerging billet.
  const segments = fine ? 52 : mid ? 40 : 32
  t.turn(
    dry ? p.flank : b.zinc,
    [0, 49, -6],
    [
      [-88.43, 18.89],
      [-78.24, 18.89],
      [-78.24, 20.69],
      [-73.11, 20.69],
      [-73.11, 18.94],
      [-14.8, 18.94],
      [-14.8, 21.11],
      [-0.61, 21.11],
      [-0.61, 17.64],
      [4.73, 17.64],
      [5.64, 16.73],
      [5.64, 9.17],
      [-13.87, 9.17],
    ],
    segments,
  )
  t.turn(
    p.frame,
    [0, 49, -6],
    [[-1.33, 12.31], [6.63, 12.31], [7.23, 11.71], [7.23, 7.13], [-12.68, 7.13], [-12.68, 0]],
    segments,
  )
  for (const z of [-23, 11]) {
    cast(
      b,
      [b.retaining, p.flank, p.frame, b.zinc],
      [
        [0, -11, 139, z - 11.76, z + 11.76, 3.39],
        [12.89, -11, 139, z - 11.76, z + 11.76, 3.39],
        [21.73, -9.24, 137.24, z - 10.19, z + 10.19, 2.47],
        [26.64, -9.81, 137.81, z - 10.76, z + 10.76, 2.77],
        [28.13, -9.81, 137.81, z - 10.76, z + 10.76, 2.77],
      ],
      p.frame,
      'quench',
    )
  }
  recovery(b)
  // The transfer bed is level end to end. Two banks of removable heat
  // shields leave an uninterrupted view along the hot strip at eye level.
  shoe(b, p.rib, 73, -6, 43.08, 46.35, 136, 14.73, 1.47)
  t.box(b.fire, [63.41, 48.69, -6], [149.48, 5.23, 8.49], 0.83)
  for (const [l, r] of [[11, 39], [40, 68], [69, 97], [98, 126], [127, 140]]) {
    const x = (l + r) / 2, w = r - l
    shoe(b, p.frame, x, -6, 51.12, 54.52, w, 15.64, 1.62)
    shoe(b, dry ? b.zinc : b.brick, x, -6, 54.04, 55.26, w - 3.13, 11.81, 1.23)
    for (const s of both) {
      t.box(p.rib, [x - w / 2 + 2.5, 48.62, -6 + 6.8 * s], [3.37, 8.73, 3.18], 0.37)
      if (!mid) continue
      t.box(b.rail, [x, 50.91, -6 + 6.97 * s], [w - 1.74, 1.27, 2.43])
      t.box(p.dark, [x, 46.84, -6 + 6.28 * s], [w - 2.87, 1.32, 1.87])
      if (!fine) continue
      t.pipe(b.zinc, [x - w / 2 + 1.17, 53.42, -6 + 7.88 * s], [x + w / 2 - 1.17, 53.42, -6 + 7.88 * s], 0.32, 8)
      for (const c of both)
        t.box(p.rib, [x + c * w * 0.27, 55.28, -6 + 4.69 * s], [2.42, 0.79, 1.13], 0.16)
    }
  }
  // In the distance the bearings and the first roller form one silhouette.
  for (const x of [20, 76, 116])
    t.box(p.frame, [x, 35, -6], [5.3, 19, 44], 0.9)
  receiving(b, 'ALLOY', -58, 39, 51, 17.43, 11)
  if (!mid) return
  shear(b)
  for (const x of [-67, -26, -7.74]) {
    t.turn(
      ice ? p.trim : b.brick,
      [x, 49, -6],
      [
        [-3, 17],
        [-3, 24],
        [-2.2, 24.8],
        [2.2, 24.8],
        [3, 24],
        [3, 17],
      ],
      segments,
    )
    if (fine) {
      for (let i = 0; i < 20; i++) {
        const a = i * Math.PI / 10, y = 49 + Math.cos(a) * 22.79, z = -6 + Math.sin(a) * 22.79
        t.pipe(b.rail, [x + 2.71, y, z], [x + 3.72, y, z], 0.62, 8)
      }
    }
    for (const z of [-27, 15]) {
      t.box(p.frame, [x, 37, z], [11.18, 20.15, 10.82], fine ? 0.71 : 0)
      t.pipe(b.rail, [x, 44, z], [x, 53, z], 4.07, fine ? 18 : 9)
    }
  }
  for (const z of [-23, 11]) {
    girder(b, [18, 30, z], [119, 30, z], 8, 1.13, 10)
    for (let j = 0; j < 7; j++) t.box(p.trim, [18 + j * 16, 30, z], [3.09, 10.56, 5.16])
  }
  for (const x of [29, 46, 61, 88, 102]) {
    t.pipe(b.rail, [x, 39, -27], [x, 39, 15], 4.17, fine ? 18 : 9)
    t.pipe(b.brick, [x, 39, 14.74], [x, 39, 16.96], 2.64, fine ? 18 : 9)
    t.pipe(b.signal, [x, 39, 16.82], [x, 39, 17.2], 1.12, fine ? 12 : 7)
  }
  lookout(b, -122, -19, 16.46, 39, 4.74)
  for (const x of [-113, -91, -29]) intake(b, x, 3.14, 39, 12.37, 7.12)
  for (const x of [-104, -94]) {
    feed(
      b,
      [
        [x, 39, -26],
        [x, 39, -45],
        [x, 69, -45],
        [x, 69, -25],
      ],
      2.28,
      6.13,
    )
    t.box(b.brick, [x, 55, -41], [7.88, 7.41, 13.45])
  }
  if (!fine) return
  stage(b, -121, -21, 15.71, 39)
  for (const z of [-26, 14])
    for (const h of [42, 56]) {
      t.pipe(p.frame, [-83, h, z], [-11, h, z], 0.714, 11)
      for (const x of [-69, -34, -17]) t.pipe(b.zinc, [x, h, z], [x + 2, h, z], 1.19, 11)
    }
  for (let j = 0; j < 6; j++) {
    const x = 27 + j * 14
    t.beam(b.rail, [x, 43.11, -15], [x, 43.11, 3], 0.674, 0.93)
  }
}
