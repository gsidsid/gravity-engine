import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V, X, Y, Z, tilt } from '../../../vessel/geometry'
import { jamb, screw, slab, weld } from '../../fabric/armour'
import { amber, brass, nickel, porcelain, quartz, shade, trace } from './plant'

// Both reels pay out towards the centre. The tail enters a parked breakaway
// coupling below the catwalk, on the tangent of the last layer of hose.
export function bunkering(d: Yard, x: number) {
  const { t, box, mid, fine } = d
  box(rib, x, -96.473, 12.15, 127.381, 11.077, 50.27, 1.998)
  slab(d, [x, -108.58, 27.61, 28.91, [4, 4, 2, 2]], 30.4, 67.16, d.spine, 1.18, weld)
  for (const s of sides) {
    const u = x + s * 36.86
    reel(d, u, -104.43, s)
    t.pipe(ink, [u, -118.24, 56.29], [x + s * 8.1, -118.24, 56.29], 1.629, fine ? 18 : 8)
    const a = x + s * 6.37
    const y = -115.54
    t.pipe(shade, [a, y, 63.95], [a, y, 72.49], 4.615, fine ? 32 : mid ? 16 : 8)
    if (!mid) continue
    // Rollers on each side of the rubbing shoe and an armoured hose clamp.
    for (const k of sides) {
      t.pipe(nickel, [x + 13.52*s, -118.24 + 2.43*k, 53.1],
        [x + 13.52*s, -118.24 + 2.43*k, 59.91], 1.228, fine ? 12 : 7)
      box(weld, x + 13.073*s, -118.24, 56.44 + 3.649*k, 4.941, 8.298, 2.066, .309)
    }
    t.pipe(amber, [x + s * 16.753, -118.24, 56.29], [x + s * 19.322, -118.24, 56.29], 2.042, 12)
    t.band(weld, [a, y, 0], 69.3, 73.692, 5.411, 3.281, .53, fine ? 40 : 24, [Z, X, Y])
    t.band(brass, [a, y, 0], 72.227, 74.029, 3.48, 2.683, .178, 24, [Z, X, Y])
    if (fine) for (let j = 0; j < 6; j++) {
      const angle = j * Math.PI / 3
      screw(d, a + 4.295*Math.cos(angle), y + 4.295*Math.sin(angle), 73.692, .481)
    }
    box(s < 0 ? trace : amber, a, -108.63, 67.397, 7.693, 1.861, .823, .146)
    box(quartz, a + s * 2.35, -108.63, 67.904, 1.57, .805, .446)
  }
  if (!mid) return
  slab(d, [x, -102.27, 24.9, 8.58, 1.417], 66.792, 69.61, rib, .527, nickel)
  jamb(d, [x, -102.27, 21.07, 6.11, 1.146], 69.26, 1.47, .662, d.lip)
  for (const s of sides) {
    box(ink, x + s*5.021, -102.27, 69.732, 8.537, 3.895, .76)
    box(d.light, x + s*6.311, -102.27, 70.168, 4.697, 1.32, .29)
    if (fine) for (const k of sides)
      box(nickel, x + s*2.398, -102.27 + k*.769, 70.173, 1.449, .687, .403)
  }
}

function reel(d: Yard, x: number, y: number, side: number) {
  const { t, mid, fine } = d
  const o: V = [x, y, 0]
  const n = fine ? 64 : mid ? 28 : 12
  // Fork casting and rotary union behind the inner cheek.
  slab(d, [x, y + 4.18, 42.254, 37.181, [9.45, 9.45, 3.4, 3.4]],
    12.42, 40.33, d.service, 2.17, nickel)
  t.pipe(rib, [x, y, 36.97], [x, y, 68.321], 6.27, n)
  t.pipe(weld, [x, y, 41.27], [x, y, 44.224], 18.379, n)
  // Separate the winding from the faceplate. Through the spoke openings
  // the successive hose turns read against the black drum in deep shadow.
  if (fine) {
    const winding: [number, number][] = [[43.7, 5.72], [43.7, 13.889]]
    for (let j = 0; j < 6; j++) {
      const a = 44.18 + j * 3.025
      winding.push([a + .547, 15.194], [a + 1.817, 15.573], [a + 2.581, 15.039], [a + 3.009, 14.229])
    }
    for (const r of [13.89, 10.953, 8.016])
      winding.push([63.11, r + .957], [63.627, r], [63.319, r - .945], [62.433, r - 1.484])
    winding.push([62.13, 5.72], [43.7, 5.72])
    t.turn(ink, o, winding, 48, [Z, X, Y])
  } else {
    t.pipe(ink, [x, y, 42.77], [x, y, 62.862], 15.44, n)
  }
  if (mid) {
    t.band(d.lip, o, 63.995, 67.089, 18.77, 15.31, .445, n, [Z, X, Y])
    t.band(rib, o, 64.697, 67.746, 17.481, 16.576, .113, n, [Z, X, Y])
    t.band(weld, o, 63.515, 68.721, 7.194, 4.317, .661, n, [Z, X, Y])
  } else {
    t.pipe(d.lip, [x, y, 62.21], [x, y, 66.04], 18.77, n)
  }
  t.pipe(shade, [x, y, 67.231], [x, y, 70.442], 5.317, n)
  if (!mid) return
  for (let j = 0; j < 8; j++) {
    const angle = j * Math.PI * .25
    const c = Math.cos(angle), s = Math.sin(angle)
    const at = (r: number, z: number): V => [x + c*r, y + s*r, z]
    const axes = tilt(angle)
    t.box(j % 2 ? weld : d.hull, at(11.46, 65.658), [10.186, 3.234, 2.558], .365, axes)
    if (!fine) continue
    t.box(shade, at(11.38, 66.921), [6.647, 1.404, .435], .192, axes)
    t.box(j === (side > 0 ? 6 : 4) ? amber : zinc, at(11.163, 67.164), [4.942, .558, .29], 0, axes)
    // Raised lugs land on the tyre, with a separate pattern of hex studs
    // securing the stationary oil gland to the central spindle.
    t.box(j % 4 === 2 ? amber : d.spine, at(17.073, 67.191), [2.587, 4.579, 1.682], .379, axes)
    for (const k of sides)
      screw(d, x + c*17.076 - s*k*1.085, y + s*17.076 + c*k*1.085, 68.032, .528)
    screw(d, x + c*5.958, y + s*5.958, 68.721, .471)
  }
  t.band(nickel, o, 69.93, 71.496, 4.895, 2.819, .371, n, [Z, X, Y])
  t.band(amber, o, 71.326, 71.936, 4.146, 3.553, .139, n, [Z, X, Y])
  t.pipe(weld, [x, y, 69.72], [x, y, 72.278], 2.363, 8)
  t.pipe(ink, [x, y, 72.157], [x, y, 72.754], 1.497, 8)
  if (fine) {
    d.box(brass, x, y, 72.834, 1.117, 2.146, .585, .124)
    d.box(porcelain, x, y + .612, 73.157, .793, .422, .201)
  }
}

// Fuel and vapour recovery have their own riser, deck penetration and
// cold-box seat. The 45-degree offset brings each line into the drive
// casting behind the spool. The header ends are blind flanges.
export function oxygenHeader(d: Yard, x: number, s: number) {
  const { box, mid, fine, t } = d
  const u = x + 31*s
  const n = fine ? 24 : mid ? 12 : 8
  t.pipe(trace, [u, 34.79, -369], [u, 34.79, 11], 5.631, n)
  t.pipe(nickel, [u, 34.79, 11], [u, 12.79, 33], 5.446, n)
  t.pipe(trace, [u, 12.79, 33], [u, -96.3, 33], 5.638, n)
  for (const [y, z] of [[34.79, 11], [12.79, 33]])
    box(d.spine, u, y, z, 13.12, 13.28, 13.941, 2.683)
  if (!mid) return
  t.pipe(weld, [u, 34.79, -372], [u, 34.79, -366.57], 7.039, n)
  for (const z of [-322, -258, -178, -98, -38, 1]) {
    t.pipe(weld, [u, 34.79, z-2.3], [u, 34.79, z+2.3], 6.934, n)
    t.pipe(porcelain, [u, 34.79, z-.77], [u, 34.79, z+.77], 7.073, n)
  }
  for (const y of [1.35, -37, -72.05]) {
    t.pipe(weld, [u, y-1.72, 33], [u, y+1.72, 33], 6.834, n)
    t.pipe(amber, [u, y-.559, 33], [u, y+.559, 33], 7.054, n)
  }
  // Non-return valve with a recessed access plate and differential stem.
  box(d.service, u, -21.09, 33, 17.481, 20.372, 15.716, 2.762)
  t.pipe(rib, [u, -21.09, 39.12], [u, -21.09, 44.03], 7.649, n)
  t.band(d.lip, [u, -21.09, 0], 43.39, 45.684, 7.314, 4.793, .34, fine ? 36 : 24, [Z, X, Y])
  t.pipe(weld, [u, -21.09, 43.59], [u, -21.09, 47.579], 2.948, 8)
  box(amber, u, -21.09 + s*2.066, 47.611, 2.655, 7.787, 1.702, .342)
  if (fine) for (let j = 0; j < 10; j++) {
    const r = j * Math.PI / 5
    screw(d, u + 6.103*Math.cos(r), -21.09 + 6.103*Math.sin(r), 45.684, .697)
  }
  // Insulated lower run. The saddle and split straps pick up the pipe
  // below the load plate, clear of the rotating drums and their axle.
  t.pipe(shade, [u, -101.31, -379.65], [u, -101.31, 20.716], 5.195, n)
  box(d.lip, u, -97.631, -371.735, 14.618, 19.273, 21.378, 2.418)
  for (const z of [-324, -242, -162, -82, -4]) {
    box(weld, u, -95.346, z, 8.447, 11.183, 13.911, .837)
    t.pipe(trace, [u, -101.31, z-4.064], [u, -101.31, z+4.064], 6.347, n)
    if (fine) for (const k of sides)
      t.pipe(zinc, [u, -101.31, z+2.91*k-.42], [u, -101.31, z+2.91*k+.42], 6.51, 16)
  }
}
