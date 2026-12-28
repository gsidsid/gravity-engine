import { commission } from '../../citykit/merchants/shops'
import { signature,impression } from '../../citykit/merchants/lettering'
import { finishes } from '../../citykit/merchants/paint'
import { slipWorks } from '../../citykit/cladding/broadcastSlip'
import { flank } from '../flanks'
import { concourseBays, freight, jambOffset } from '../promenade/openings'
import { rearLane } from '../estates/rear'
import { tile } from '../../port/kit'
import { type V, Y, Z } from '../../vessel/geometry'
import { milled, press, formedTube } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { inscription } from '../estates/front'
import { type District, type Pane, stainless, signs, seal, chalk, rear, down } from './station'
import { stationBay, stationHall } from '../../citykit/fitout/soffitStation.ts'

// Three independently weather-sealed entries sit behind a common lintel.
// The paired outer chambers can be closed while transit is still running.
function door(b: District, x: number, z: number) {
  const { t, p, ice, fine } = b
  const y = 1.953
  if (!fine) {
    t.box(p.frame, [x, y, z + 0.167], [6.654, 2 * y, 0.792])
    t.face(
      [
        [x - 2.74, 3.29, z + 0.572],
        [x + 2.74, 3.29, z + 0.572],
        [x + 2.74, 0.103, z + 0.572],
        [x - 2.74, 0.103, z + 0.572],
      ],
      b.screen,
      Z,
    )
    t.face(
      [
        [x - 2.63, 3.73, z + 0.573],
        [x + 2.63, 3.73, z + 0.573],
        [x + 2.63, 3.551, z + 0.573],
        [x - 2.63, 3.551, z + 0.573],
      ],
      b.glow,
      Z,
    )
    return
  }
  const center: V = [x, y, z]
  press(
    t,
    p.rib,
    center,
    [
      [-0.041, 6.712, 3.852, 0.408],
      [0.366, 6.734, 3.872, 0.422],
      [0.538, 6.493, 3.746, 0.266],
      [0.536, 6.011, 3.413, 0.183, p.flank],
      [0.298, 5.713, 3.186, 0.154, seal],
      [0.141, 5.496, 3.127, 0.122, p.frame],
    ],
    3,
  )
  t.box(stainless, [x, 0.061, z + 0.424], [5.863, 0.093, 1.041], 0.021)
  for (const s of signs) {
    const u = x + 1.427 * s
    t.box(p.frame, [u, 1.836, z + 0.047], [2.843, 3.623, 0.293])
    milled(t, b.screen, [u, 2.19, z + 0.193], 2.375, 2.392, 0.154, 0.186, 0.02, 2)
    t.box(b.band, [u, 1.216, z + 0.271], [2.412, 0.147, 0.057])
    t.box(p.rib, [u, 0.718, z + 0.193], [2.421, 0.337, 0.061])
    const q = x + s * 0.194
    formedTube(
      t,
      stainless,
      [
        [q, 1.204, z + 0.169],
        [q, 1.204, z + 0.422],
        [q, 1.917, z + 0.422],
        [q, 1.917, z + 0.165],
      ],
      0.037,
      0.094,
      6,
    )
    for (const y of [1.204, 1.917])
      t.pipe(ice ? b.accent : p.rib, [q, y, z + 0.156], [q, y, z + 0.312], 0.087, 7)
    const lamp = x + s * 3.136
    t.box(p.dark, [lamp, 2.061, z + 0.573], [0.171, 1.812, 0.148])
    t.box(b.glow, [lamp, 2.38, z + 0.653], [0.094, 1.027, 0.067])
  }
  t.box(p.frame, [x, 3.749, z + 0.534], [5.677, 0.264, 0.236])
  t.box(b.glow, [x, 3.747, z + 0.674], [5.051, 0.077, 0.088])
}

function transit(b: District, z: number, h: number) {
  const { g, t, p, v, name, ice, dry, fine } = b
  const lip = v - 0.486
  const title = stationHall(b, z, h) + 0.005
  inscription(g, name, [0, title, lip + (fine ? 0.152 : 0.121)], 26.602, 1.493, b.glow, fine)
  for (const x of [-9, 0, 9]) door(b, x, z)
  if (!fine) return
  for (const s of signs) {
    const reader = 4.493 * s
    t.box(p.rib, [reader, 2.452, z + 0.262], [1.329, 4.873, 0.752], 0.074)
    milled(t, p.frame, [reader, 1.482, z + 0.726], 0.774, 1.193, 0.294, 0.169, 0.028, 2)
    milled(t, p.glass, [reader, 1.679, z + 0.873], 0.592, 0.509, 0.092, 0.087, 0.021, 2)
    const card = ice ? label.pressure : s < 0 ? label.transit : label.wayOut
    legend(t, card, [reader, 1.742, z + 0.928], 0.506, 0.14, 0.278)
    t.box(b.glow, [reader, 1.559, z + 0.919], [0.442, 0.048, 0.022])
    t.pipe(p.flank, [reader, 1.174, z + 0.861], [reader, 1.174, z + 0.944], 0.137, 8)
    t.pipe(dry ? chalk : b.accent, [reader, 1.174, z + 0.937], [reader, 1.174, z + 0.975], 0.089, 8)
    t.box(p.frame, [reader, 3.621, z + 0.668], [0.793, 0.431, 0.129])
    t.box(b.glow, [reader, 3.637, z + 0.759], [0.639, 0.234, 0.064])
  }
}

function apron(b: District, s: number, start: number, w: number, k: number, z: number, h: number) {
  const { t, g, p, ice, dry, id, fine } = b
  const x = s * (start + w * 0.5)
  const service = freight(id, s, k)
  stationBay(b, s, k, start, w, z, h, service)
  const l = x - w * 0.5,
    r = x + w * 0.5
  const sheet: Pane = [
    [l, h, z],
    [r, h, z],
    [r, 0, z],
    [l, 0, z],
  ]
  g.sheet(service ? tile.shutter : tile.transit, 0xd0cfc9, sheet, Z)
  if (!fine) return
  const w0 = w - 5.261
  const center = x + s * jambOffset
  if (service) {
    for (const a of signs) {
      const q = center + a * w0 * 0.5
      t.box(p.frame, [q, 2.344, z + 0.145], [0.683, 4.688, 0.639])
      for (let i = 0; i < 3; i++)
        t.box(b.accent, [q, 0.553 + i * 0.628, z + 0.497], [0.529, 0.387, 0.157])
    }
    for (let j = 1; j <= 9; j++) t.box(p.flank, [center, j * 0.412, z + 0.084], [w0, 0.133, 0.24])
    t.box(p.dark, [center, 4.649, z + 1.882], [4.126, 0.983, 0.208])
    legend(t, label.cargo, [center, 4.649, z + 1.995], 3.663, 0.831, 0.157)
  } else {
    t.box(p.rib, [center, 0.488, z + 0.232], [w0, 0.976, 0.841])
    t.box(stainless, [center, 1.084, z + 0.464], [w0 + 0.107, 0.334, 0.981])
    const n = Math.max(4, Math.ceil(w0 / 3.421))
    for (let j = 0; j <= n; j++) {
      const q = center + w0 * (j / n - 0.5)
      t.beam(p.frame, [q, 0.918, z + 0.236], [q, 4.672, z + 0.237], 0.167, 0.344)
      if (dry && j % 2 === 0) t.beam(b.band, [q, 3.521, z + 0.17], [q, 4.372, z + 1.531], 0.138, 0.149)
    }
    const words = ice
      ? ['WINTER HALL', 'CLINIC', 'GALLERY', 'HOSTEL', 'CAFE']
      : dry
        ? ['MARKET', 'TICKETS', 'SUPPLY', 'PORT', 'FUEL']
        : ['GARDENS', 'HALL', 'DEPOT', 'HOTEL', 'ENTRY']
    const word = words[(k + (s > 0 ? 1 : 0)) % words.length]
    // The public hall and the gardens have their own entrance. Let
    // their frontage read through this glazing instead of repeating it.
    if(word==='GARDENS'||word==='HALL'||word==='ENTRY'||word==='GALLERY')return
    const maker=commission(b.theme,word)
    if(maker){
      const sign=finishes(maker)
      const mode=maker.device==='cross'?'signature':word==='DEPOT'?'seal':'name'
      const w=impression(maker,4.596,.609,mode).width+.462
      const u=center+s*(5.278-w)*.38
      t.box(sign.field,[u,2.863,z+.381],[w,.819,.147])
      t.box(sign.bead,[u,3.263,z+.377],[w+.18,.063,.193])
      signature(g,maker,[u,2.867,z+.481],w-.462,.609,.032,2,mode)
    }else{
      t.box(b.iron,[center,2.863,z+.381],[5.278,.893,.147])
      inscription(g,word,[center,2.868,z+.462],4.873,.678,chalk)
    }
  }
}

export function concourse(b: District) {
  const { p, t, g, u, v, plinth: y, mid, ice, dry } = b
  const x = u - 0.237,
    z0 = -v + 0.193,
    lip = v - 0.312
  const floor = (y: number, z: number, d: number): Pane => [
    [-x, y, z],
    [x, y, z],
    [x, y, d],
    [-x, y, d],
  ]
  t.face(floor(y, z0, lip), b.walk, Y)
  if (!mid) {
    t.face(
      [
        [-x, y, z0],
        [x, y, z0],
        [x, 0, z0],
        [-x, 0, z0],
      ],
      b.iron,
      rear,
    )
    for (const s of signs)
      t.face(
        [
          [s * x, y, z0],
          [s * x, y, lip],
          [s * x, 0, lip],
          [s * x, 0, z0],
        ],
        p.frame,
        [s, 0, 0],
      )
    g.sheet(
      tile.transit,
      0xe3ddd0,
      [
        [-x, y, lip],
        [x, y, lip],
        [x, 0, lip],
        [-x, 0, lip],
      ],
      Z,
    )
    return
  }
  const h = Math.min(9.774, y * 0.612)
  const z = v - 5.763
  const crown = y - 1.21
  const gallery = v - (ice ? 1.277 : dry ? 2.472 : 1.777)
  t.face(floor(h, z, lip), b.iron, down)
  t.face(floor(h + 0.696, gallery, lip), b.walk, Y)
  t.face(floor(crown, gallery, lip), p.frame, down)
  const wall = (l: number, r: number, y: number, h: number, z: number): Pane => [
    [l, h, z],
    [r, h, z],
    [r, y, z],
    [l, y, z],
  ]
  t.face(wall(-x, x, h, h + 0.696, lip), p.rib, Z)
  t.face(wall(-x, x, crown, y, lip), b.concrete, Z)
  g.sheet(tile.ribbon, 0xd0d8d7, wall(-x, x, h + 0.696, crown, gallery), Z)
  rearLane(g, b.theme, b.lod, b.name, x, z0, 5.693)
  const exchange = slipWorks(b, x, z0)
  if (!exchange) g.sheet(tile.rib, 0x91857b, wall(x, -x, 5.693, y, z0), rear)
  const { gate, bays, width } = concourseBays(x)
  g.sheet(tile.glazing, 0xffffff, wall(-gate, gate, 0, h, z), Z)
  for (const s of signs) {
    const side = (a: number, c: number, d: number): Pane => [
      [s * x, c, z0],
      [s * x, c, d],
      [s * x, a, d],
      [s * x, a, z0],
    ]
    const n: V = [s, 0, 0]
    flank(g, b.theme, b.lod, b.name, s, x, z0, z, h)
    t.face(side(h, h + 0.696, lip), p.rib, n)
    g.sheet(tile.vent, 0xd7d4c1, side(h + 0.696, crown, gallery), n)
    t.face(side(crown, y, lip), p.flank, n)
    for (let k = 0; k < bays; k++) {
      const step = gate + width * k
      apron(b, s, step, width, k, z, h)
      const a = s * (step + width * 0.57)
      t.box(p.rib, [a, (crown + h + 0.687) / 2, gallery + 0.119], [0.574, crown - h - 0.164, 0.914])
      if (!exchange) t.face(wall(a + 0.91, a - 0.91, 5.694, y * 0.827, z0 - 0.009), p.frame, rear)
    }
  }
  transit(b, z, h)
}
