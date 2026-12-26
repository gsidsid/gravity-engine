import { type Works, tile, up } from '../port/kit'
import { label, legend } from '../port/legends'
import { metal } from '../port/metalwork'
import { type V, X, Y } from '../vessel/geometry'
import { stud } from './fixtures'
import { Inlay, octagon, type Plan } from './inlay'
import { write } from './sign'
import { clad, finish, frame, plate, sides, stock, type Ring } from './stock'

// The arrival lane carries one standard tug and a 12 m cargo trailer.
// Shaft equipment is fully recessed under a closed load-rated table.
// The actual elevator travel is below deck, never across a landing pad.
export const table: Ring = [9.18, 5.72, 1.36, 0]
export const socket: Ring = [1.33, 0.774, 0.194, 0]
export function footprint([u, v, c]: Ring, [x, z]: Plan) {
  return octagon(x, z, u, v, c)
}

const north: V = [0, 0, -1]

function carrierSurface() {
  const d = new Inlay(octagon(0, 0, 8.376, 4.916, 0.889), 0x4a5153)
  d.cut(octagon(0, 0, 8.196, 4.736, 0.819), stock.alloy, finish.carrier)
  // Exposed cleat seats and yellow diagonal end stops leave the wheel
  // tracks and the transfer direction unobstructed.
  for (const s of sides) {
    d.stroke([-7.183, s * 2.441], [7.183, s * 2.441], 0.133, stock.quartz)
    d.stroke([-5.716, s * 3.623], [5.716, s * 3.623], 0.173, stock.safety)
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.773
      const x = s * 7.482
      d.stroke([x + 0.371 * s, z - 0.173], [x - 0.371 * s, z + 0.173], 0.316, stock.safety)
    }
    d.stroke([s * 1.31, 0], [s * 6.103, 0], 0.13, stock.safety)
    d.stroke([s * 5.213, -0.48], [s * 6.103, 0], 0.16, stock.safety)
    d.stroke([s * 5.213, 0.48], [s * 6.103, 0], 0.16, stock.safety)
  }
  write(d, 'LIFT', 0, 0, 1.064, stock.quartz)
  return d
}

// Cast side runners. The inside walls of the retaining clips engage
// a vertical locking dog, with the captive pins below the rub surface.
function runner(g: Works, x: number, z: number) {
  const p: V = [x, -0.021, z]
  const side = Math.sign(z)
  g.box(stock.ebonite, p, [1.812, 0.061, 0.311], 0.026)
  for (const s of sides) {
    g.box(stock.alloy, [x + 0.712 * s, -0.004, z], [0.323, 0.044, 0.224], 0.011)
    stud(g, x + 0.712 * s, 0.018, z, 1.29)
  }
  g.g.beam(metal.satin(), [x - 0.576, -0.016, z], [x + 0.576, -0.016, z], 0.068, 0.197, 0.011)
  for (const d of [-0.37, -0.187, 0.187, 0.37]) {
    g.box(stock.satin, [x + d, 0.006, z], [0.064, 0.036, 0.217], 0.009)
  }
  const a = side > 0 ? label.interlock : label.release
  legend(g.g, a, [x, 0.021, z], 0.296, 0.074, 0.086, X, north)
}

export function elevator(g: Works, fine: boolean) {
  // Walkable lid, isolation gap, rubbing seal and surrounding bevel. All
  // changes of finish are cut into the deck, including the hold punches.
  const outer: Ring = [8.946, 5.486, 1.222, -0.007]
  const cradle: Ring = [8.478, 5.018, 0.949, -0.011]
  const well: Ring = [8.452, 4.992, 0.934, -0.101]
  const lip: Ring = [8.399, 4.939, 0.903, -0.101]
  clad(g, finish.machined, () => {
    frame(g, stock.satin, 0, 0, table, outer)
    frame(g, stock.alloy, 0, 0, outer, cradle)
    frame(g, stock.satin, 0, 0, cradle, well)
    frame(g, stock.gap, 0, 0, well, lip)
    frame(g, stock.shell, 0, 0, lip, [8.376, 4.916, 0.889, 0])
  })
  carrierSurface().render(g)
  for (const s of sides) {
    for (const j of sides) {
      const x = s * 6.197,
        z = j * 5.24
      if (fine) runner(g, x, z)
      g.roof(tile.orange, x * 0.377, 0.014, z, 1.42, 0.083, 0xffbf6c)
      if (!fine) g.lamp([x * 0.377, 0.019, z], 0xffa34c, 0.246, 2)
    }
    if (!fine) continue
    g.box(stock.ebonite, [0, -0.004, s * 5.246], [1.085, 0.042, 0.321], 0.019)
    legend(g.g, label.warning, [0, 0.018, s * 5.246], 0.964, 0.241, 0.162, X, north)
    for (let i = -5; i <= 5; i++) stud(g, 8.715 * s, -0.008, i * 0.862, 1.21)
  }
}

function coupler(g: Works, x: number) {
  const p: V = [x, 0, 0]
  g.g.turn(
    metal.carbon(),
    p,
    [
      [-0.089, 0.34],
      [-0.061, 0.336],
      [-0.056, 0.322],
      [-0.056, 0.279],
    ],
    36,
    up,
  )
  g.g.turn(
    metal.elastic(),
    p,
    [
      [-0.062, 0.288],
      [-0.042, 0.288],
      [-0.032, 0.265],
      [-0.033, 0.229],
    ],
    36,
    up,
  )
  g.g.turn(
    metal.turned(),
    p,
    [
      [-0.056, 0.246],
      [-0.031, 0.246],
      [-0.026, 0.232],
      [-0.026, 0.196],
      [-0.039, 0.185],
    ],
    36,
    up,
  )
  g.g.turn(
    metal.satin(stock.bronze),
    p,
    [
      [-0.076, 0.197],
      [-0.026, 0.197],
      [-0.021, 0.186],
      [-0.021, 0.166],
      [-0.042, 0.142],
      [-0.042, 0],
    ],
    28,
    up,
  )
  for (let j = 0; j < 8; j++) {
    const a = (Math.PI * j) / 4
    stud(g, x + Math.cos(a) * 0.305, -0.056, Math.sin(a) * 0.305, 0.534)
  }
  g.g.turn(
    metal.satin(),
    p,
    [
      [-0.047, 0.128],
      [-0.031, 0.128],
      [-0.019, 0.12],
      [-0.019, 0.109],
    ],
    8,
    up,
    0,
    Math.PI * 2,
    true,
  )
  g.g.turn(
    metal.enamel(x > 0 ? stock.safety : stock.coolant),
    p,
    [
      [-0.041, 0.112],
      [-0.024, 0.112],
      [-0.024, 0],
    ],
    8,
    up,
    0,
    Math.PI * 2,
    true,
  )
  g.g.beam(metal.satin(), [x - 0.08, -0.023, 0], [x + 0.08, -0.023, 0], 0.022, 0.033, 0.004)
}

export function manifold(g: Works, fine: boolean) {
  const seal: Ring = [1.187, 0.631, 0.11, -0.004]
  const edge: Ring = [1.173, 0.617, 0.102, -0.011]
  const cap: Ring = [1.145, 0.589, 0.09, 0.001]
  const cavity: Ring = [1.106, 0.55, 0.067, -0.02]
  const bed: Ring = [1.106, 0.55, 0.067, -0.083]
  clad(g, finish.machined, () => {
    frame(g, stock.ceramic, 0, 0, socket, seal)
    frame(g, stock.ebonite, 0, 0, seal, edge)
    frame(g, stock.satin, 0, 0, edge, cap)
    frame(g, stock.bronze, 0, 0, cap, cavity)
    frame(g, stock.shell, 0, 0, cavity, bed)
  })
  g.g.face(
    footprint(bed, [0, 0]).map(([x, z]): V => [x, bed[3], z]),
    metal.carbon(),
    Y,
  )
  if (!fine) {
    for (const s of sides) plate(g, stock.alloy, -0.022, 0.556 * s, 0, 0.31, 0.31)
    return
  }
  for (const s of sides) {
    const x = s * 0.556
    coupler(g, x)
    for (const a of sides) {
      stud(g, s * 1.25, -0.002, a * 0.501, 0.87)
      g.box(stock.satin, [x, -0.053, a * 0.445], [0.447, 0.076, 0.124], 0.014)
      legend(
        g.g,
        a > 0 ? label.release : label.interlock,
        [x, -0.014, a * 0.445],
        0.411,
        0.103,
        0.168,
        X,
        north,
      )
    }
  }
  g.g.beam(metal.carbon(), [0, -0.068, -0.55], [0, -0.068, 0.55], 0.119, 0.143, 0.014)
  for (const s of sides) {
    g.g.pipe(metal.satin(), [s * 1.028, -0.025, -0.346], [s * 1.028, -0.025, 0.346], 0.025, 12)
    for (const t of sides)
      g.box(stock.alloy, [s * 1.028, -0.047, t * 0.346], [0.088, 0.081, 0.061], 0.012)
  }
}
