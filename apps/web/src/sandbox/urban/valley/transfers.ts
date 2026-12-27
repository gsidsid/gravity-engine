import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { both, serviceBay, type Site } from './frame'
import { crane, stage, lettering, lock, bridge } from './rigging'
import { intake } from './inlets'
import { shed, busway } from './plateyard'
import { bearing, coolingBed, extraction } from './plateyardMill'
import { inspection, monitor, portal, signal } from './plateyardRail'

// The pressing line runs west to east. The high room takes the overhead
// bridge cranes, then the roof drops one structural bay at each end.
// Neither the plant nor the charge doors depend on roof interpolation.
export function mill(b: Site) {
  const { p, t, mid, fine, dry, ice } = b
  shed(b, [-124, -105.6, -37, 9], 0, 1.77, [
    [7.64, b.retaining],
    [17.63, p.frame, tile.vent, 0, tile.grating],
    [24.91, b.brick],
    [27, p.rib],
  ], b.zinc, true)
  shed(b, [-106, -74.5, -57, 18], 0, 2.14, [
    [13.77, b.retaining],
    [29.85, p.flank],
    [37.72, p.frame, tile.ribbon, tile.vent, tile.grating],
    [43, p.rib],
  ], p.shell, true)
  shed(b, [-75, 39, -63.487, 19], 0, 2.764, [
    [12.63, b.retaining],
    [32.73, b.brick],
    [34.17, p.dark],
    [40.71, p.frame, tile.ribbon, tile.vent, tile.vent],
    [43.31, p.rib],
    [52.81, p.frame, 0, tile.grating],
    [56.89, b.retaining],
    [58.5, p.flank],
  ], p.frame, false, 13.426)
  shed(b, [38.718, 91, -45, 18.6], 0, 1.876, [
    [17.34, b.retaining],
    [25.773, p.frame],
    [32.61, p.flank, tile.vent, tile.ribbon, tile.grating],
    [36, p.rib],
  ], b.zinc, true)
  shed(b, [90.59, 124, -34, 18.971], 0, 1.21, [
    [8.34, p.frame],
    [15.88, b.brick, tile.grating, tile.vent, tile.vent],
    [24, b.retaining],
  ], p.flank, true)
  // The rear wall carries the crane maintenance supply above truck height.
  for (const x of [-69, -51, -33, -15, 3, 21, 34]) {
    t.box(p.frame, [x, 27.839, -63.39], [1.913, 55.678, 1.22])
    if (mid) t.box(p.rib, [x, 7.726, -63.232], [3.771, 15.411, 1.351])
  }
  extraction(b)

  // Two independent loading aprons. Despatch doors sit on the same
  // wall as the extraction hoods, facing the street over a covered dock.
  shed(b, [-111, -35, 8, 57], 0, 2.332, [
    [10.14, b.retaining],
    [13.27, p.dark],
    [21.22, ice ? p.rib : p.frame, 0, 0, tile.ribbon],
    [24, b.zinc],
  ], p.rib, true)
  shed(b, [-35.426, -7.41, 14.161, 47.93], 0, 1.939, [
    [10.82, p.frame],
    [17.54, p.rib, tile.windows],
    [25.73, p.flank],
    [27, b.brick],
  ], p.shell, true)
  shed(b, [-8.08, 99, 13.517, 47], 0, 1.132, [
    [12.74, b.retaining],
    [14.37, p.frame],
    [17.01, p.flank, 0, 0, tile.vent],
  ], b.zinc, true)
  t.box(p.frame, [-64, 11.974, 60.12], [59.74, 2.052, 7.76], mid ? 0.296 : 0)
  t.box(p.rib, [-64, 12.38, 63.783], [58.36, 0.953, 0.404])
  for (const x of [-84, -70, -56, -42]) {
    t.loft(p.frame, [[0, 1.171, 1.47, 0.21], [11.38, 1.171, 1.47, 0.21]], [x, 0, 61.323], [Y, X, Z])
    if (mid) t.box(b.retaining, [x, 1.402, 61.27], [3.28, 2.781, 3.77], fine ? 0.19 : 0)
    if (fine) t.box(b.zinc, [x, 6.367, 62.717], [0.62, 7.914, 0.237])
  }
  for (const x of [-2, 93]) bearing(b, x)
  if (mid) crane(b, -6, 97, 34, 53, 6.2, 58, 9)
  else {
    // Preserve the crane and suspended load over the full drawing range.
    t.box(p.trim, [45.5, 39.946, 53], [103, 1.556, 3.8])
    t.box(p.frame, [45.5, 34, 53], [103, 1.4, 4.42])
    for (let i = 0; i < 16; i++) {
      const at = (j: number): V => [-5.2 + 6.332 * j, 34 + (j % 2) * 5.946, 53]
      t.beam(b.brick, at(i), at(i + 1), 1.012, 1.42)
    }
    t.box(p.flank, [58, 32.38, 53], [8.2, 3.3, 5.6])
    for (const q of [55.3, 60.7]) t.box(p.dark, [q, 26.41, 53], [0.362, 9.624, 0.362])
    t.box(p.frame, [58, 21.94, 53], [8.8, 1.16, 3.92])
  }
  coolingBed(b)
  if (!mid) {
    for (const x of [-77, -63, -49, 18, 43, 68]) {
      const small = x < 0
      t.box(p.dark, [x, small ? 3.61 : 5.24, small ? 57 : 47], [small ? 9.417 : 16.04, small ? 7.21 : 10.47, 0.384])
    }
    return
  }
  busway(b, -71, 35, 42.057, 19)
  busway(b, 7, 82, 15.338, 47)
  t.box(p.dark, [-34, 48, 19.353], [67.872, 8.476, 1.084], fine ? 0.263 : 0)
  t.box(b.rail, [-34, 43.923, 19.876], [66.351, 0.353, 0.332])
  lettering(b, 'TANDEN STEEL', -34, 48, 19.895, 63, 7.3)
  // Telescopic supports under each weather hood are matched to the
  // aperture at the same station, including the front clearance on ice.
  for (const x of [-83, -64, -45]) intake(b, x, 14.5, 57, 13.47, 6.41)
  for (const x of [-77, -63, -49]) {
    lock(b, x, 57, 9.4, 6.2, 2.2)
    t.box(b.lamp, [x, 10.949, 62], [9.5, 0.21, 0.44])
  }
  for (const x of [18, 43, 68]) lock(b, x, 47, 16, 10.3, 3.4)
  if (!fine) return
  stage(b, 7, 82, 13.5, 47)
  for (const x of [9, 34, 59, 81]) {
    t.box(p.frame, [x, 6.83, 47.62], [0.74, 13.62, 1.87], 0.18)
    t.box(p.trim, [x, 1.42, 47.81], [1.32, 2.81, 2.27], 0.21)
    legend(t, label.warning, [x, 1.83, 48.96], 0.97, 0.25, 0.42)
  }
  for (const x of [-71.863, 35.613]) {
    t.box(p.frame, [x, 44.52, 19.213], [1.222, 27.247, 1.291])
    t.box(dry ? b.retaining : b.zinc, [x, 47.71, 19.771], [0.82, 20.316, 0.551])
    t.box(b.lamp, [x, 55.167, 20.052], [0.417, 1.372, 0.159])
  }
}

// Keep the exact rail gauge and two departure cuts. A solid bed is
// required here. A punched roof panel would extend below the street.
function track(b: Site, x: number) {
  const { t, p, fine } = b
  t.box(b.retaining, [x, 0.21, 0], [16, 0.42, 144])
  for (const s of both) {
    const q = x + s * 2.08
    t.box(p.frame, [q, 0.5475, 0], [0.81, 0.255, 144])
    if (fine) {
      t.box(b.rail, [q, 0.7325, 0], [0.42, 0.115, 144])
      t.box(p.trim, [x + s * 7.62, 0.455, 0], [0.19, 0.07, 144])
    }
  }
  if (fine) for (let i = -27; i <= 27; i++) t.box(b.zinc, [x, 0.45, i * 2.58], [6.73, 0.16, 0.41])
}

// Two parallel bores and an island. The customs station occupies the
// first level crossing. Two higher transfer galleries are separated by
// an open slot of sky, with the train dispatch room on the front one.
export function sluice(b: Site) {
  const { p, t, mid, fine, ice } = b
  const bearing = 31.2
  shed(b, [-82, -47, -72, 44], 0, 2.14, [
    [15.993, b.retaining],
    [18.712, p.frame],
    [26.497, p.rib, tile.offices, tile.vent],
    [bearing, p.frame],
  ], p.flank)
  shed(b, [-112, -81.1, -36, 15], 0, 2.29, [
    [10.67, p.flank],
    [18.74, p.frame, tile.vent, tile.vent, tile.grating],
    [21, b.retaining],
  ], b.zinc, true)
  shed(b, [-12, 10, -72, 64], 0, 1.693, [
    [13.85, b.brick],
    [21.75, p.frame, 0, tile.vent, tile.ribbon],
    [bearing, b.retaining],
  ], p.rib, false, 18)
  shed(b, [43, 79, -51, 64], 0, 1.728, [
    [15.53, b.retaining],
    [19.57, p.frame],
    [bearing, p.flank],
  ], b.zinc)
  shed(b, [78.452, 112, -23, 32], 0, 1.931, [
    [8.51, b.retaining],
    [14.732, p.frame, tile.ribbon, tile.vent, tile.vent],
    [17.5, p.rib],
  ], p.shell, true)
  // Three supports share a surveyed rail head. Do not cant the upper
  // tracking galleries to meet different heights on the two abutments.
  shed(b, [-78, 77, -48, -14], bearing, 1.817, [
    [33.12, p.dark],
    [37.46, b.retaining],
    [42.76, p.frame, tile.vent, tile.ribbon],
    [44.79, p.rib],
  ], b.zinc, true)
  shed(b, [-70, 68, -6, 42], bearing, 2.33, [
    [33.34, p.dark],
    [36.97, p.rib],
    [43.57, p.frame, tile.offices, tile.grating, tile.ribbon],
    [45.08, b.retaining],
    [46.5, ice ? p.shell : b.zinc],
  ], p.frame, false, 12.643)
  busway(b, -66, 64, 35.343, 42)
  monitor(b)
  shed(b, [-58.64, -51.33, 42.4, 62.7], 0, 0.981, [
    [16.727, b.retaining],
    [24.156, p.frame],
  ], p.rib)
  bridge(b, -53.15, -10.8, 15, 59, 4, 8.3)
  bridge(b, 8.8, 44.2, 15, 59, 4, 8.3)
  inspection(b)
  for (const x of [-29, 26]) {
    track(b, x)
    portal(b, x)
    const a = x < 0 ? -16.5 : 14
    t.box(b.retaining, [a, 0.16, -5], [x < 0 ? 9 : 8, 0.32, 100])
    if (mid) t.box(p.trim, [x < 0 ? -19 : 16, 0.31, -5], [0.28, 0.09, 97])
    for (const s of both) signal(b, x + s * 12, s)
  }
  t.box(p.frame, [61, 17.089, 67.337], [33.479, 2.338, 9.326], mid ? 0.323 : 0)
  t.box(p.rib, [61, 17.518, 71.747], [32.84, 0.618, 0.448])
  if (!mid) {
    for (const x of [53, 69, -68]) t.box(p.dark, [x, 6, x < 0 ? 44 : 64], [11.333, 12, 0.414])
    return
  }
  for (const x of [53, 69]) {
    intake(b, x, 22, 64, 11, 6.31)
    lock(b, x, 64, 11.28, 12.75, 4.78)
  }
  lock(b, -68, 44, 14.16, 12)
  // Wall equipment fits between the 12 m frame centres on both tracks.
  // Put the signal boxes at opposite ends for the two running directions.
  for (const s of both) {
    const x = s < 0 ? -47 : 43
    for (const z of [-25, -13, -1, 11, 23]) {
      const watch = z === 24 * s - 1 || z === -1
      serviceBay(b, watch ? 'signal' : 'relay', [x, 5, z - 5.34 * s], [x, 5, z + 5.34 * s], 7, 0.9)
    }
  }
  if (!fine) return
  lettering(b, 'FREIGHT', -1, 26, 64, 13.83, 2.41)
  for (const s of both) {
    const x = s < 0 ? -47 : 43
    for (const z of [-43, -31, -19, -7, 5, 17, 29, 41]) {
      const c = x - s * 1.7
      t.box(p.frame, [c, 8.56, z], [4.37, 17.1, 1.08], 0.18)
      t.beam(b.zinc, [c, 12, z], [c - s * 7.2, 23.6, z], 1.45, 0.83)
      t.box(b.lamp, [c - s * 2.1, 11, z], [0.44, 2, 0.54])
    }
    for (const z of [-33, -12, 9, 30]) {
      const x = s < 0 ? -11.8 : 9.8
      t.box(p.trim, [x, 6.01, z], [0.83, 12, 1.18], 0.11)
      t.box(b.lamp, [x + s * 0.4, 8.27, z], [0.22, 4.63, 0.58])
    }
  }
  for (const x of [-29, 26]) {
    const at = (y: number, z: number): V => [x, y, z]
    t.box(p.dark, at(18, 63.37), [13.8, 3.28, 1.6], 0.17)
    legend(t, label.transit, at(18, 64.2), 12.6, 3.06, 0.84)
  }
}
