import { tile } from '../../port/kit'
import { type Point } from '../transfer/folds'
import { both, type Work, weather } from './millwork'

// Marlowe, Cumberland. A recessed public gallery under the clean floor,
// suspended from a line of pearlescent fins. The rising clean-air return
// continues on the next setback. Leave the original lift at x >= 15 clear.
export function marlowe(d: Work) {
  const { front, trim, base, edge, zinc, signal, dark, shadow, fin, clad, run, mark,
    channel, mid, near } = d
  const l = -36.23, r = 11.69
  const arch: Point[] = [
    [l, 48.127], [l, 77.263], [l + 3.047, 80.31], [r - 4.527, 80.31],
    [r, 75.783], [r, 46.27],
  ]
  channel(arch, 1.836, 13.412, 22.272, trim, base)
  channel(arch.slice(1, 5), 0.372, 22.214, 22.46, zinc, dark)
  for (let j = 0; j < 7; j++) {
    const x = l + 3.648 + j * 6.527
    const ledge = 49.316 + (j < 2 ? 0 : j === 2 ? 2.616 : 5.232)
    fin(x, j % 3 ? 0.893 : 1.171, ledge, 68.458, 13.822, 20.231, trim, 0.213)
    if (mid) {
      run(x, ledge + 0.973, 0.784, 20.324, 0.316, edge)
      channel([[x + 0.124, ledge + 2.231], [x + 0.124, 67.857]],
        0.123, 20.287, 20.418, zinc, base)
    }
  }
  const ledge: Point[] = [[-35.916, 48.881], [-24.13, 48.881], [-18.691, 54.32], [11.834, 54.32]]
  channel(ledge, 1.346, 13.92, 21.826, base, zinc)
  channel(ledge, 0.324, 21.739, 21.991, edge, shadow, 0.524)
  clad(-35.717, 11.388, 67.45, 79.706, 13.886, 20.554, 2.62, base, dark, 0.462)
  mark(-12.476, 73.407, 33.741, 7.829, 20.21, 21.469)
  weather(d, l + 3.181, r - 5.111, 80.81, 22.17, 4.21)
  // Longitudinal slots inside the clean-room spine, in millimetre
  // scale at the rolled lip and metre scale at the structural return.
  for (const s of both) {
    const x = s < 0 ? -10.412 : 9.391
    const rise: Point[] = [[x + 1.601 * s, 90.427], [x + 1.601 * s, 119.748], [x, 121.349], [x, 127.824]]
    channel(rise, 1.997, 10.498, 18.847, trim, base)
    if (mid) channel(rise, 0.442, 18.813, 19.004, edge, dark, 0.487)
  }
  clad(-10.261, 9.179, 118.246, 126.277, 10.815, 17.357, 1.176, dark, zinc, 0.212)
  if (!mid) return
  for (let j = 0; j < 3; j++) {
    const x = -6.124 + j * 5.699
    front.applique(tile.vent, 0x493f3f, x - 2.411, x + 2.411, 119.269, 125.156, 17.426)
    run(x, 125.63, 4.171, 17.393, 0.147, j === 0 ? signal : trim)
    if (near) for (let i = 0; i < 6; i++) {
      run(x, 119.72 + 0.913 * i, 4.553, 17.55, 0.337, i % 2 ? zinc : edge)
    }
  }
  for (const s of both) {
    const x = s < 0 ? -33.923 : 8.553
    channel([[x, 70.764], [x, 75.988]], 0.747, 20.432, 21.191, edge, zinc)
    if (near) for (const y of [71.46, 73.35, 75.24])
      run(x, y, 0.321, 21.219, 0.131, signal)
  }
}

// Linden, Trefoil. The illuminated right-of-way runs between the patient
// lifts. Double-skin screens face the street. The narrow white frame
// stays behind the west corner staircase for the whole height.
export function linden(d: Work) {
  const { front, mid, near, trim, signal, edge, zinc, base, dark, shadow, fin, mark, run, channel, clad } = d
  const x = -21.332
  for (const s of both) {
    const u = x + 6.711 * s
    fin(u, 1.61, 10.833, 89.088, 20.73, 25.029, trim, 0.299)
    const path: Point[] = [[u, 12.217], [u, 33.136], [u - s * 1.38, 34.516], [u - s * 1.38, 48.193]]
    channel(path, 0.442, 20.825, 25.417, edge, base)
    if (mid) {
      for (let i = 1; i < 10; i++) {
        run(u, 12.121 + i * 7.59, 1.491, 25.115, 0.143, dark)
      }
      channel(path.slice(1), 0.179, 25.378, 25.521, signal, dark, 0.168)
    }
  }
  clad(-27.596, -15.194, 46.637, 86.91, 20.73, 24.197, 1.964, base, dark, 0.291)
  mark(x, 66.795, 8.223, 32.109, 23.893, 24.732)
  const hood: Point[] = [[-27.724, 35.146], [-26.108, 36.762], [-16.144, 36.762], [-14.819, 35.437]]
  channel(hood, 1.821, 20.792, 25.972, trim, zinc)
  channel(hood, 0.424, 25.87, 26.1, edge, shadow, 0.631)
  weather(d, -27.124, -15.084, 86.051, 24.567, 2.243)
  if (!mid) return
  run(x, 37.151, 8.109, 26.013, 0.146, signal)
  for (const s of both) {
    const q = x + s * 4.076
    clad(q - 0.887, q + 0.887, 22.631, 34.694, 20.814, 24.331, 0.753, zinc, base, 0.146)
    front.applique(tile.rib, 0x879390, q - 0.604, q + 0.604, 23.512, 33.817, 24.391)
    if (near) for (let i = 0; i < 7; i++) run(q, 24.113 + 1.411 * i, 1.486, 24.431, 0.221, edge)
  }
}
