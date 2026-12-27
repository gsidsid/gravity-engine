// The wall plane and centreline are interface dimensions. The cutting
// process and the waste path determine everything aft of the kerf.
import { add, Z, type Axes, type V } from '../../vessel/geometry'
import { shade, sides, socketHead, tau } from '../foundry/form.ts'
import {
  ash,
  at,
  black,
  boot,
  bronze,
  ceramic,
  chrome,
  iron,
  nickel,
  nose,
  oxide,
  stripe,
  zinc,
  type Rig,
} from './fabrication.ts'

export const bore: V = [0, 1.115, 0]
export const radial = (a: number): Axes => {
  const c = Math.cos(a),
    s = Math.sin(a)
  return [Z, [c, s, 0], [-s, c, 0]]
}
export const rim = (a: number): Axes => {
  const [, r, t] = radial(a)
  return [r, t, Z]
}
export function crown(m: Rig) {
  if (m.theme === 'alpine') return segment(m)
  if (m.theme === 'ice') return lance(m)
  return button(m)
}

// Sintered wet diamond segments. A groove under each brazed shoe exits
// between neighbours so the coolant can return down the drum.
function segment(m: Rig) {
  const { g, fine } = m
  const n = fine ? 60 : 18
  g.band(shade(iron, 1.18), bore, 0.199, 1.969, 0.379, 0.344, 0.004, n, nose)
  g.band(iron, bore, 1.769, 1.979, 0.388, 0.359, 0.008, n, nose)
  g.band(oxide, bore, 1.871, 1.936, 0.397, 0.373, 0.005, n, nose)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12,
      f = radial(a)
    const c = at(bore, f, 0, 0.368, 0)
    g.loft(
      bronze,
      [
        [1.919, 0.037, 0.082, 0.006],
        [1.991, 0.053, 0.079, 0.008],
        [2.06, 0.057, 0.066, 0.008, 0.002, 0.009],
      ],
      c,
      f,
    )
    g.loft(
      j % 3 ? nickel : chrome,
      [
        [2.032, 0.061, 0.061, 0.007, 0.002, 0.007],
        [2.088, 0.058, 0.062, 0.005],
        [fine ? 2.094 : 2.1, 0.051, 0.057, 0.006],
      ],
      c,
      f,
    )
    if (!fine) continue
    const key = at(c, f, 2.069, 0.051, 0),
      out = rim(a)
    for (const s of sides) {
      const p = add(key, [0, 0, s * 0.011])
      g.box(j % 2 ? ash : iron, p, [0.023, 0.107, 0.008], 0.002, out)
    }
    const start = at(bore, radial(a + 0.189), 1.869, 0.391, 0)
    g.band(black, start, -0.021, 0.016, 0.018, 0, 0.004, 10, rim(a + 0.189))
    g.band(bronze, start, 0.009, 0.022, 0.013, 0, 0.003, 6, rim(a + 0.189))
    // Inside the cutting face a sacrificial wear strip runs back to the
    // machined land. It must leave the open core untouched.
    g.box(iron, at(c, f, 1.935, -0.026, 0.017), [0.139, 0.009, 0.044], 0.003, f)
    for (let k = 0; k < 5; k++) {
      const p = at(c, f, 2.093, 0.002, -0.042 + 0.021 * k)
      g.box(shade(chrome, 0.72 + 0.07 * k), p, [0.014, 0.091, 0.017], 0.002, f)
    }
  }
  if (!fine) return
  for (const z of [0.477, 0.53, 0.714, 1.059, 1.696]) {
    g.band(z < 1 ? nickel : bronze, bore, z - 0.017, z + 0.013, 0.384, 0.373, 0.002, n, nose)
  }
  for (let j = 0; j < 6; j++) {
    const a = ((j + 0.73) * tau) / 6
    const p = at(bore, radial(a), 1.812, 0.384, 0)
    g.band(black, p, -0.012, 0.009, 0.027, 0, 0.004, 12, rim(a))
    socketHead(g, at(p, rim(a), 0.009, 0, 0), rim(a)[0], 0.014)
  }
}

// A nickel-ceramic edge heated from a split annulus. The returning
// coolant runs in isolated copper channels behind the inner liner.
function lance(m: Rig) {
  const { g, fine } = m
  const n = fine ? 48 : 16
  g.band(iron, bore, 0.216, 1.983, 0.389, 0.352, 0.009, n, nose)
  g.band(ceramic, bore, 1.676, 1.992, 0.399, 0.378, 0.004, n, nose)
  g.band(bronze, bore, 1.942, 2.02, 0.411, 0.329, 0.008, n, nose)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12,
      f = radial(a),
      c = at(bore, f, 0, 0.368, 0)
    g.loft(
      j % 2 ? iron : zinc,
      [
        [1.97, 0.048, 0.061, 0.007, 0.006, -0.029],
        [2.028, 0.057, 0.071, 0.014, 0, -0.009],
        [2.083, 0.041, 0.061, 0.007, 0, 0.021],
      ],
      c,
      f,
    )
    g.loft(
      ceramic,
      [
        [2.061, 0.039, 0.048, 0.006],
        [2.088, 0.053, 0.051, 0.009],
        [2.1, 0.039, 0.036, 0.009],
      ],
      c,
      f,
    )
    if (!fine) continue
    const p = at(c, f, 2.041, 0.042, 0.002)
    g.band(black, p, -0.004, 0.016, 0.021, 0, 0.003, 12, rim(a))
    g.band(bronze, p, 0.009, 0.021, 0.016, 0, 0.002, 6, rim(a))
    const duct = at(bore, f, 1.479, -0.334, 0)
    g.box(j % 2 ? bronze : oxide, duct, [1.052, 0.043, 0.033], 0.006, f)
    g.box(black, at(c, f, 1.91, 0.029, 0.031), [0.106, 0.026, 0.047], 0.004, f)
    for (const t of sides) {
      g.box(stripe, at(c, f, 1.914, 0.043, 0.029 + t * 0.009), [0.064, 0.009, 0.008], 0.001, f)
    }
  }
  if (!fine) return
  for (let j = 0; j < 4; j++) {
    const z = 1.799 + j * 0.021
    g.band(j === 1 ? zinc : boot, bore, z, z + 0.012, 0.412, 0.394, 0.003, n, nose)
  }
}

// Inserted carbide buttons for abrasive dry stone. A cast carrier is
// held by radial clamps, with paired sidetracking tips in alternate rows.
function button(m: Rig) {
  const { g, fine } = m
  const n = fine ? 48 : 16
  g.band(oxide, bore, 0.149, 1.896, 0.363, 0.337, 0.007, n, nose)
  g.band(black, bore, 1.626, 1.994, 0.398, 0.341, 0.013, n, nose)
  g.band(iron, bore, 1.859, 1.959, 0.423, 0.388, 0.007, n, nose)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12,
      f = radial(a),
      c = at(bore, f, 0, 0.368, 0)
    const s = j % 2 ? 1 : -1
    g.loft(
      j % 3 ? iron : oxide,
      [
        [1.879, 0.041, 0.063, 0.014, 0.006],
        [1.949, 0.052, 0.072, 0.013, 0.003],
        [2.036, 0.058, 0.069, 0.009, 0.003, -0.011 * s],
        [2.068, 0.048, 0.062, 0.009, 0.007, -0.007 * s],
      ],
      c,
      f,
    )
    g.band(chrome, c, 2.046, 2.1, 0.036, 0, 0.009, m.n, nose)
    for (const t of sides) {
      const p = at(c, f, 0, 0.031 * t, 0.041 * t * s)
      g.band(nickel, p, 2.047, 2.091, 0.021, 0, 0.006, fine ? 10 : 6, nose)
    }
    if (!fine) continue
    const v = at(c, f, 1.995, 0.056, 0),
      out = rim(a)
    g.band(black, v, -0.027, 0.012, 0.037, 0, 0.004, 12, out)
    g.band(bronze, v, 0.007, 0.029, 0.024, 0, 0.004, 6, out)
    socketHead(g, at(v, out, 0.029, 0, 0), out[0], 0.011)
    const guide = at(c, f, 1.646, 0.006, 0)
    g.loft(
      ash,
      [
        [-0.214, 0.016, 0.019, 0.004, -0.009, 0.041],
        [0.008, 0.051, 0.024, 0.006, 0.024, 0.016],
        [0.166, 0.031, 0.023, 0.006, 0.019, -0.036],
      ],
      guide,
      f,
    )
  }
}
