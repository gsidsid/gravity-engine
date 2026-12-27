import { weir } from './weir.ts'
import { updraft } from './updraft.ts'
import { rime } from './rime.ts'
import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { Z } from '../../../vessel/geometry.ts'
import { fitting } from './hardware.ts'
import { formedTube } from '../../../port/metalwork.ts'
import { accessPlant, cladding, cylinder, stack } from './stack.ts'
import { canopy } from './cowl.ts'
import type { V } from '../../../vessel/geometry'
import {
  black,
  breaker,
  bright,
  caution,
  plant,
  rubber,
  sides,
  steel,
  up,
  type Plant,
} from './stock.ts'

const center: V = [0, 0, 0]

// The duct, roof boot and diffuser are swept as annuli. A 1.1 m clear
// diameter continues from the roof opening all the way through the lip.
function duct(p: Plant) {
  const { g, tread, panel, trim, frame, fine } = p
  const n = fine ? 48 : 12
  g.band(tread, center, 0, 0.119, 1.152, 0.718, 0, n, up)
  g.turn(
    frame,
    center,
    [
      [0.102, 0.733],
      [0.102, 1.098],
      // Roll the shoulder below the first step to allow a full boot behind the rung.
      [0.214, 1.098],
      [0.386, 0.868],
      [0.386, 0.733],
      [0.102, 0.733],
    ],
    n,
    up,
  )
  g.turn(
    panel,
    center,
    [
      [0.283, 0.727],
      [0.283, 0.866],
      [0.683, 0.824],
      [1.121, 0.721],
      [2.725, 0.659],
      [3.186, 0.738],
      [3.186, 0.628],
      [2.736, 0.584],
      [1.052, 0.615],
      [0.283, 0.727],
    ],
    n,
    up,
  )
  if (fine) stack(p)
  else
    g.turn(
      black,
      center,
      [
        [3.123, 0.651],
        [3.123, 0.763],
        [3.294, 0.784],
        [3.621, 0.994],
        [3.656, 0.947],
        [3.338, 0.711],
        [3.179, 0.63],
        [3.123, 0.651],
      ],
      n,
      up,
    )
  g.band(trim, center, 3.572, 3.684, 1.039, 0.936, fine ? 0.021 : 0, n, up)
  g.band(frame, center, 0.731, 0.865, 0.854, 0.738, 0, n, up)
  g.band(frame, center, 2.714, 2.961, 0.782, 0.646, 0, n, up)
  if (fine) cladding(p)
  {
    // Two return tubes keep meltwater from discharging on the service walk.
    for (const s of sides)
      formedTube(
        g,
        trim,
        [
          [0.274 * s, 3.599, -0.908],
          [0.274 * s, 3.11, -0.908],
          [0.274 * s, 2.723, -0.705],
          [0.274 * s, 0.88, -0.708],
          [0.274 * s, 0.49, -0.891],
          [0.274 * s, 0.124, -0.891],
        ],
        0.058,
        0.135,
        fine ? 8 : 6,
      )
  }
  if (!fine) return
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const x = Math.cos(a) * 0.99,
      z = Math.sin(a) * 0.99
    g.pipe(bright, [x, 0.217, z], [x, 0.319, z], 0.031, 6)
  }
  g.band(steel, center, 3.264, 3.31, 0.808, 0.772, 0.009, n, up)
  g.band(rubber, center, 0.329, 0.389, 0.967, 0.855, 0, n, up)
}

function lift(p: Plant, s: number) {
  const { g, frame, panel, trim, fine, n } = p
  const x = s * 1.196
  const lower: V = [x, 1.932, 0.026]
  const upper: V = [x, 4.197, 0.026]
  g.beam(frame, [s * 0.971, 0.152, 0.026], lower, 0.216, 0.242)
  g.beam(frame, [s * 0.678, 2.806, 0.026], [x, 2.229, 0.026], 0.162, 0.178)
  // The fixed pin is outboard of the duct. The bright piston nests
  // inside a wider barrel and carries one end of the folding cowl.
  g.pipe(trim, [x - 0.192, 1.932, 0.026], [x + 0.192, 1.932, 0.026], 0.168, n)
  g.pipe(panel, lower, [x, 3.198, 0.026], 0.127, n)
  g.pipe(bright, [x, 3.118, 0.026], upper, 0.079, n)
  g.band(black, [x, 0, 0.026], 3.124, 3.278, 0.147, 0, 0, n, up)
  g.pipe(frame, [x - 0.141, 4.186, 0.026], [x + 0.141, 4.186, 0.026], 0.115, n)
  if (!fine) return
  cylinder(p, s)
  g.pipe(caution, [x, 1.932, 0.026], [x + s * 0.219, 1.932, 0.026], 0.094, 8)
  g.band(rubber, [x, 0, 0.026], 3.237, 3.258, 0.151, 0.124, 0, n, up)
  g.band(trim, [x, 0, 0.026], 2.146, 2.303, 0.141, 0.106, 0, n, up)
  fitting(p, [x, 2.17, 0.198], Z, 0.022)
  fitting(p, [x, 1.592, 0.13], Z, 0.022)
  formedTube(
    g,
    rubber,
    [
      [x, 2.17, 0.121],
      [x, 2.17, 0.315],
      [x, 1.877, 0.372],
      [x, 1.592, 0.233],
      [x, 1.592, 0.074],
    ],
    0.022,
    0.089,
    10,
  )
}

function cowl(p: Plant) {
  const { g, frame } = p
  g.box(frame, [0, 4.214, 0.025], [2.973, 0.155, 0.347], 0.028)
  canopy(p)
}

function access(p: Plant) {
  const { g, fine, trim, frame } = p
  for (const s of sides) {
    const x = s * 0.272
    g.beam(trim, [x, 0.106, 1.081], [x, 3.321, 1.081], 0.058, 0.066)
    for (const y of [0.763, 2.831]) g.beam(frame, [x, y, 0.679], [x, y, 1.109], 0.091, 0.083)
    if (fine) g.pipe(black, [x, 3.17, 1.081], [x, 3.357, 1.081], 0.048, 8)
  }
  for (let i = 0; i < 11; i++)
    g.beam(
      i === 0 || i === 10 ? caution : steel,
      [-0.274, 0.293 + i * 0.275, 1.081],
      [0.274, 0.293 + i * 0.275, 1.081],
      0.038,
      0.04,
    )
  g.beam(frame, [0.613, 0.176, 0.486], [0.907, 1.185, 0.846], 0.137, 0.144)
  g.box(frame, [0.902, 1.153, 0.873], [0.424, 0.573, 0.205], fine ? 0.031 : 0)
  g.box(p.panel, [0.904, 1.147, 0.972], [0.389, 0.511, 0.049], fine ? 0.014 : 0)
  breaker(p, 0.902, 1.181, 1.011)
  if (!fine) return
  accessPlant(p)
  for (const s of sides) g.box(trim, [0.903 + s * 0.075, 1.002, 0.999], [0.097, 0.042, 0.029])
}

export function kite(w: Works, theme: PortTheme, fine: boolean) {
  const p = plant(w, theme, fine)
  if (theme === 'ice') return rime(p)
  if (theme === 'badlands') return updraft(p)
  duct(p)
  for (const s of sides) lift(p, s)
  cowl(p)
  access(p)
  weir(p)
}
