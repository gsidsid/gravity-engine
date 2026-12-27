import { type V, X, Y, Z } from '../../../vessel/geometry'
import { tile } from '../../../port/kit'
import { formedTube } from '../../../port/metalwork'
import { label, legend } from '../../../port/legends'
import { bench, parcel } from '../../../citykit/market/craft'
import { terminal } from '../../../citykit/market/signs'
import { cubby } from '../../../citykit/market/dispatch'
import { inscription } from '../front'
import {
  type District,
  type Room,
  sides,
  pane,
  level,
  down,
  indigo,
  seal,
  ivory,
  brass,
  warm,
  pewter,
  oxide,
  saffron,
  mist,
  pale,
  left,
  green,
} from '../returns'

// Draw the counter from the customer's side. Rear elevations face -Z.
// Rotate the completed drawing together with the lamp and glass surveys
// to keep type, instrument sockets and terminal graphics right-reading.
export function rearward(b: District, x: number, z: number, draw: () => void) {
  const { g, t } = b
  const start = t.pos.length,
    faces = g.faces.length,
    lamps = g.lamps.length,
    rings = t.rounds.length
  draw()
  const at = ([u, y, v]: V): V => [x - u, y, z - v]
  for (let j = start; j < t.pos.length; j += 3) {
    t.pos[j] = x - t.pos[j]
    t.pos[j + 2] = z - t.pos[j + 2]
    t.norm[j] *= -1
    t.norm[j + 2] *= -1
  }
  for (let j = faces; j < g.faces.length; j++) {
    const f = g.faces[j],
      n = f.normal
    f.p = f.p.map(at)
    f.normal = [-n[0], n[1], -n[2]]
  }
  for (let j = lamps; j < g.lamps.length; j++) g.lamps[j].at = at(g.lamps[j].at)
  for (let j = rings; j < t.rounds.length; j++) t.rounds[j].at = at(t.rounds[j].at)
}

// The cut and jambs belong to rear.ts. The outer 1.38 m behind each
// corner is solid masonry before the cross-street return starts. Keep
// both the drawer runners and the pump room instruments inside that wall.
export function wicket(
  b: District,
  plant: boolean,
  name: string,
  depth: number,
  w: number,
  top: number,
) {
  const { p, t, g, fine, box, flat, lens, ice, dry } = b
  const colour = plant ? (ice ? brass : green) : dry ? indigo : b.liner
  const light = plant ? mist : warm
  const kit = bench(g, b.theme, fine)
  const title = plant
    ? name === 'Lighterage'
      ? 'INTAKE'
      : name === 'Power unit'
        ? 'GRID'
        : 'CONTROL'
    : name === 'Bastion'
      ? 'CLAIM'
      : name === 'Courriers'
        ? 'POST'
        : 'PICK UP'
  const back = -depth
  const half = w * 0.5
  const header = top + 0.346
  const offset = plant ? 0.293 : -0.316
  box(p.frame, 0, header, 0.026, w + 0.392, 0.654, 0.233)
  flat(colour, 0, header, 0.149, w + 0.277, 0.571)
  inscription(g, title, [offset, header, 0.163], w - 1.361, 0.395, light, false, true)
  for (const q of [-1, 0, 1]) {
    const x = (plant ? -1 : 1) * (half - 0.313 + q * 0.133)
    t.face(
      [
        [x - 0.084, header - 0.159, 0.161],
        [x - 0.019, header - 0.159, 0.161],
        [x + 0.084, header + 0.159, 0.161],
        [x + 0.019, header + 0.159, 0.161],
      ],
      light,
      Z,
    )
  }
  // A raised shutter with a rolled lower edge leaves a clear view through
  // the slot. The warm task light sits inside the return, below its lip.
  const head = plant ? 3.043 : 2.658
  g.sheet(
    plant ? tile.vent : tile.shutter,
    plant ? 0x818f91 : 0xb28e65,
    pane(-half, half, head, top, -0.173),
    Z,
  )
  box(p.frame, 0, head, -0.142, w + 0.037, 0.209, 0.375)
  lens(light, 0, head - 0.044, 0.051, w - 0.443, 0.053)
  t.face(level(-half, half, head - 0.073, back, -0.179), p.flank, down)
  flat(b.deep, 0, (head + 0.036) * 0.5, back, w, head - 0.036)
  for (const s of sides) {
    box(pewter, s * (half - 0.069), head * 0.5, -0.088, 0.132, head - 0.037, 0.223)
    box(colour, s * (half - 0.071), 0.414, -0.062, 0.145, 0.634, 0.273)
  }
  if (plant) {
    // Insulated control room. A glazed personnel leaf and a smaller
    // remote manifold share the sealed return but use separate frames.
    const leaf = 0.666
    box(p.rib, leaf, 1.423, back + 0.088, 1.829, 2.791, 0.18)
    flat(p.glass, leaf, 1.834, back + 0.186, 1.469, 1.411)
    flat(p.frame, leaf, 0.377, back + 0.187, 1.521, 0.397)
    box(pewter, leaf - 0.61, 1.187, back + 0.232, 0.091, 0.534, 0.128)
    box(seal, -1.036, 1.51, back + 0.099, 1.323, 2.432, 0.228)
    t.face(pane(-1.549, -0.567, 1.873, 2.543, back + 0.223), indigo, Z)
    legend(t, label.regulator, [-1.059, 2.316, back + 0.232], 0.822, 0.215, 0.262)
    for (const s of sides) {
      const a = -1.047 + s * 0.266
      box(s < 0 ? brass : pewter, a, 1.114, back + 0.342, 0.164, 1.56, 0.215)
      flat(light, a, 2.008, back + 0.247, 0.277, 0.088)
      if (!fine) continue
      const centre: V = [a, 1.156, back + 0.474]
      t.pipe(p.frame, [a, 1.156, back + 0.184], centre, 0.157, 9)
      t.band(s < 0 ? oxide : b.liner, centre, 0.008, 0.082, 0.218, 0.161, 0.012, 14, [Z, X, Y])
      for (let k = 0; k < 3; k++) {
        const q = (2 * Math.PI * k) / 3
        t.beam(
          pewter,
          centre,
          [a + 0.199 * Math.cos(q), 1.156 + 0.199 * Math.sin(q), back + 0.51],
          0.037,
        )
      }
    }
    if (fine) {
      terminal(kit, [0.449, 1.43, back + 0.193], 0.384, 'OPEN')
      for (const x of [0.146, 1.189]) box(pewter, x, 1.827, back + 0.214, 0.053, 1.417, 0.069)
      box(indigo, leaf, 2.672, back + 0.192, 1.529, 0.147, 0.058)
    }
  } else {
    // The two service drawers open onto a protected desk. A parcel
    // actually rests on the counter, which has a separate customer lip.
    const desk = 0.989
    box(colour, 0.061, 0.472, back * 0.52, w - 0.348, 0.883, depth * 0.96)
    box(b.stone, 0.054, desk - 0.069, back * 0.411, w - 0.273, 0.138, depth * 0.972, 0.036)
    flat(p.rib, 0.061, 0.48, -0.018, w - 0.533, 0.51)
    flat(seal, 0.066, 0.512, -0.012, w - 0.794, 0.209)
    const receiver = 1.167
    box(p.frame, receiver, 1.83, back + 0.17, 0.933, 1.768, 0.384)
    if (fine) {
      for (const j of [0, 1])
        cubby(
          kit,
          [receiver, 1.315 + 0.507 * j, back + 0.628],
          0.791,
          0.493,
          '0' + (j + 1),
          j ? indigo : pewter,
        )
      terminal(kit, [receiver, 2.367, back + 0.365], 0.343, 'SCAN')
      parcel(kit, [-0.744, desk, back * 0.494], 0.639, 0.438, depth * 0.681)
      box(p.frame, -0.418, 2.041, back + 0.081, 2.181, 0.784, 0.166)
      inscription(g, 'RETURNS', [-0.416, 2.091, back + 0.178], 1.61, 0.213, ivory)
      for (const s of sides)
        box(pewter, s * 1.464, 0.446, back * 0.337, 0.081, 0.823, depth * 0.722)
    } else {
      for (const j of [0, 1])
        flat(j ? indigo : pewter, receiver, 1.315 + 0.507 * j, back + 0.373, 0.782, 0.468)
      flat(mist, receiver, 2.312, back + 0.378, 0.308, 0.174)
      box(brass, -0.744, desk + 0.219, back * 0.494, 0.639, 0.438, depth * 0.681)
      flat(ivory, -0.862, desk + 0.238, back * 0.149, 0.179, 0.111)
    }
  }
}

// At the actual dock, stow the shutter and let the queue see inside.
// The reserved cross-shop depth ends at 5.437 m from the outside wall.
// A 2.38 m sort room behind the 2.467 m return leaves 590 mm of solid
// corner between it and every rear lane. No part crosses the pavement.
export function sorter(b: Room, gate: number, head: number) {
  const { d, x, z, sill, band, words } = b
  const { p, t, g, box, fine, ice } = d
  const a = x - gate * 0.5,
    c = x + gate * 0.5,
    back = z - 2.38
  const low = head - (ice ? 0.883 : words === 'BASTION' ? 0.299 : 0.531)
  t.face(level(a, c, sill, back, z), d.floor, Y)
  t.face(level(a, c, head, back, z), d.deep, down)
  for (const u of [a, c]) {
    t.face(
      [
        [u, sill, z],
        [u, sill, back],
        [u, head, back],
        [u, head, z],
      ],
      p.flank,
      u === a ? X : left,
    )
  }
  // Sealed services behind the rack, dark solid backing to the inner
  // wicket. The shelf braces remain in front of the whole assembly.
  const split = x + gate * 0.064, portal = x + gate * 0.269
  const chase = ice ? tile.armour : d.dry ? tile.vent : tile.equipment
  g.sheet(chase, 0x94a4a4, pane(a, split, sill, head, back), Z)
  t.face(pane(split, c, sill, head, back), d.deep, Z)
  if (fine) {
    box(p.rib, split, (head + sill) / 2, back + 0.041, 0.128, head - sill, 0.103)
    box(p.frame, portal, 2.718, back + 0.046, gate * 0.355, 0.159, 0.112)
    d.flat(ice ? warm : mist, portal, 2.718, back + 0.115, gate * 0.229, 0.061)
  }
  g.sheet(tile.shutter, 0xe1d4c7, pane(a, c, low, head, z + 0.113), Z)
  box(seal, x, low, z + 0.177, gate + 0.064, 0.171, 0.266)
  box(band, x, low + 0.089, z + 0.189, gate - 0.053, 0.093, 0.25)
  const beam = head - 0.109
  box(p.frame, x, beam, back + 1.27, gate, 0.231, 0.398)
  t.face(level(a + 0.477, c - 0.477, beam - 0.121, back + 1.171, back + 1.381), pale, down)
  g.lamp([x, beam - 0.184, back + 1.266], pale[0], 1.986, -1)
  // One rack on the delivery side, leaving the other half as a clear
  // passage to the inside door. Its shelves carry standard work boxes.
  const reach = Math.min(gate * 0.486, 3.761)
  const first = a + 0.347,
    last = first + reach,
    m = (first + last) / 2
  const v = back + 0.782
  for (const u of [first, last]) {
    box(pewter, u, (low + sill) * 0.5, v + 0.423, 0.113, low - sill, 0.135)
    if (fine) box(p.frame, u, (low + sill) * 0.5, v - 0.419, 0.118, low - sill, 0.162)
  }
  const kit = bench(g, d.theme, fine)
  for (const j of [0, 1]) {
    const y = sill + 0.222 + j * 1.039
    box(p.frame, m, y - 0.073, v, reach + 0.117, 0.146, 0.977)
    d.flat(saffron, m, y - 0.038, v + 0.497, reach - 0.238, 0.042)
    const w = reach * (j ? 0.434 : 0.673)
    const q = first + 0.101 + w * 0.5
    if (fine) {
      parcel(kit, [q, y, v], w, j ? 0.717 : 0.521, 0.772, j ? indigo : brass)
      if (j && reach > 2.68) parcel(kit, [last - 0.603, y, v + 0.032], 0.871, 0.527, 0.79)
    } else {
      box(j ? indigo : brass, q, y + (j ? 0.357 : 0.258), v, w, j ? 0.717 : 0.521, 0.772)
      d.flat(ivory, q - w * 0.218, y + 0.327, v + 0.394, w * 0.319, 0.166)
    }
  }
  const width = Math.min(2.43, gate * 0.289)
  box(p.frame, portal, 1.231, back + 0.076, width + 0.158, 2.451, 0.174)
  d.flat(ice ? b.ink : p.flank, portal, 1.196, back + 0.173, width, 2.253)
  d.flat(p.glass, portal, 1.624, back + 0.187, width - 0.262, 0.731)
  if (!fine) return
  box(pewter, portal, 1.194, back + 0.219, 0.064, 2.261, 0.156)
  box(band, portal, 2.337, back + 0.187, width - 0.076, 0.104, 0.138)
  terminal(kit, [portal + width * 0.319, 0.931, back + 0.194], 0.384, 'IN')
  for (const q of [first, last]) {
    t.beam(pewter, [q, sill + 0.243, v - 0.399], [q, low - 0.08, v + 0.393], 0.078)
    box(seal, q, 0.144, v + 0.423, 0.248, 0.221, 0.25, 0.027)
  }
  for (const u of [a + 0.25, c - 0.25])
    t.face(level(u - 0.046, u + 0.046, sill + 0.005, back + 0.389, z + 1.878), ivory, Y)
}

// The receiving lane shares the depth of the rear hall. At the end
// opposite the control desk the smaller street opens onto its actual
// process: a cooling circuit or a load table with a raised security gate.
export function goods(d: District, plant: boolean, w: number, depth: number, roof: number) {
  const { t, p, g, box, flat, fine } = d
  const half = w * 0.5,
    h = roof - (d.ice ? 1.316 : 0.975)
  const wing = plant ? indigo : oxide
  const front = -0.493,
    back = -depth
  const n = Math.ceil(w / 6.371)
  const spacing = (w - 0.366) / n
  const top = roof - 0.126
  for (let i = 0; i <= n; i++) {
    const x = -half + 0.183 + ((w - 0.366) * i) / n
    const u = x + (i === n ? -0.143 : 0.143)
    t.beam(p.frame, [x, top, front], [x, top, back + 0.038], 0.274, 0.241)
    if (i === 0 || i === n) {
      box(wing, x, roof * 0.5, front, 0.299, roof - 0.068, 0.444)
      box(p.frame, u, 0.462, front + 0.172, 0.347, 0.833, 0.453)
    }
    if (!i || !fine) continue
    const c = x - (0.5 * (w - 0.366)) / n
    box(p.frame, c, top + 0.032, (back + front) / 2, spacing * 0.704, 0.208, depth - 0.902)
    t.face(
      level(c - spacing * 0.327, c + spacing * 0.327, top - 0.078, back + 0.25, front - 0.262),
      plant ? mist : warm,
      down,
    )
  }
  box(p.frame, 0, top, front, w, 0.262, 0.274)
  const reach = Math.min(half - 0.738, 6.271)
  if (plant) {
    const v = back + 0.639
    const angle = d.ice ? pewter : brass
    // An insulated return loop. The vertical legs pass into the floor,
    // with a split flange at each foot and a two-tone conduit rack.
    if (fine)
      formedTube(
        t,
        angle,
        [
          [-reach, 0.029, v],
          [-reach, h, v],
          [reach, h, v],
          [reach, 0.029, v],
        ],
        0.215,
        0.419,
        9,
      )
    else {
      for (const s of sides) t.beam(angle, [s * reach, 0.04, v], [s * reach, h + 0.102, v], 0.386)
      t.beam(angle, [-reach - 0.063, h, v], [reach + 0.063, h, v], 0.354)
    }
    for (const s of sides) {
      const a = reach * s
      box(p.frame, a, 0.218, v, 0.691, 0.372, 0.713)
      const u = a * 0.596
      box(d.liner, u, h * 0.419, back + 0.432, reach * 0.44, h * 0.733, 0.91)
      flat(p.dark, u, h * 0.514, back + 0.905, reach * 0.395, h * 0.417)
      flat(mist, u, h * 0.625, back + 0.917, reach * 0.263, 0.08)
      if (!fine) continue
      for (const y of [0.453, h * 0.752]) {
        t.pipe(seal, [a, y, v], [a, y + 0.193, v], 0.254, 10)
        t.beam(pewter, [a, y + 0.064, v], [a, y + 0.064, back], 0.161)
      }
      terminal(bench(g, d.theme, true), [u, h * 0.437, back + 0.922], 0.414, 'FLOW')
      t.pipe(pewter, [u, h * 0.737, v], [u, h, v], 0.131, 8)
    }
    const colour = d.ice ? warm : mist
    d.lens(colour, 0, top - 0.031, front + 0.148, reach, 0.088)
    const rail = -0.351
    t.beam(p.frame, [-half + 0.176, 1.015, rail], [half - 0.176, 1.015, rail], 0.093)
    for (const x of [-half + 0.405, 0, half - 0.405]) box(wing, x, 0.537, rail, 0.124, 1.02, 0.131)
    return
  }
  // The roller and its cassette fill the lane width. The standing
  // boxes sit on a pair of skids, against a rubber bumper at the back.
  g.sheet(tile.shutter, 0x968f89, pane(-half + 0.203, half - 0.203, h, top, front), Z)
  box(wing, 0, h, front + 0.094, w - 0.219, 0.228, 0.324)
  d.lens(warm, -reach * 0.476, h - 0.022, front + 0.261, reach * 0.813, 0.076)
  const width = Math.min(w * 0.516, 6.2)
  const m = -w * 0.154,
    v = back * 0.511
  const run = Math.min(1.951, depth - 0.672)
  const y = 0.478
  for (const s of sides) box(p.frame, m + s * width * 0.363, y * 0.417, v, 0.383, y * 0.636, run)
  box(pewter, m, y - 0.089, v, width, 0.178, run + 0.07, 0.035)
  box(seal, m, y + 0.053, v - run * 0.473, width - 0.024, 0.143, 0.099)
  for (const s of sides) {
    const q = m + width * 0.231 * s
    const h = s > 0 ? 1.805 : 1.172
    const a = width * 0.401,
      c = run * 0.72
    if (fine) parcel(bench(g, d.theme, true), [q, y, v], a, h, c, s > 0 ? indigo : brass)
    else {
      box(s > 0 ? indigo : brass, q, y + h * 0.5, v, a, h, c)
      flat(ivory, q - a * 0.216, y + 0.628, v + c * 0.5 + 0.01, 0.317, 0.219)
    }
    for (const k of sides)
      box(seal, q + k * a * 0.326, y + h * 0.5, v + c * 0.5, 0.051, h - 0.007, 0.042)
  }
  if (fine) {
    for (const s of sides) {
      const q = s * (half - 0.682)
      t.pipe(p.frame, [q, 0.051, front], [q, 1.234, front], 0.147, 9)
      t.pipe(saffron, [q, 0.93, front], [q, 1.151, front], 0.16, 9)
    }
  }
}
