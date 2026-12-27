import { vestibule } from './tenants/doors'
import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type V, Y, X } from '../../vessel/geometry'
import {
  district,
  type District,
  pane,
  level,
  down,
  left,
  sides,
  seal,
  pewter,
  warm,
  mist,
  saffron,
} from './returns'
import { tenants, type Business } from './tenants'

const rear: V = [0, 0, -1]
function plate(b: District, m: typeof pewter, x: number, y: number, z: number, w: number, h: number) {
  b.t.face(pane(x + w * 0.5, x - w * 0.5, y - h * 0.5, y + h * 0.5, z), m, rear)
}

// The service door returns occupy the solid quoins at the back of the
// cross-street shops. Their shallow recesses leave the full depth of the
// side passages clear, including where a staircase turns the corner.
function exit(b: District, s: number, role: Business, x: number, z: number, span: number) {
  const { t, g, p, box, h, stone, fine, dry, ice } = b
  const cargo = role === 'dock' || role === 'plant'
  const a = x - span * 0.5,
    c = x + span * 0.5
  const w = cargo ? 3.822 : 2.779
  const mid = x - s * (cargo ? 0.216 : 0.419)
  const l = mid - 0.5 * w,
    r = mid + 0.5 * w
  const back = z + (ice ? 0.614 : 0.836)
  const top = cargo ? 3.739 : 3.27
  const band = cargo ? saffron : b.liner
  const glow = ice || cargo ? warm : mist
  const frame = cargo ? p.frame : stone
  t.face(pane(l, a, 0, h, z), frame, rear)
  t.face(pane(c, r, 0, h, z), frame, rear)
  t.face(pane(r, l, top, h, z), b.cladding, rear)
  t.face(level(l, r, 0.036, z, back), b.floor, Y)
  t.face(level(l, r, top, z, back), b.deep, down)
  t.face(pane(r, l, 0, 0.036, z), p.frame, rear)
  for (const q of [l, r])
    t.face(
      [
        [q, 0, z],
        [q, top, z],
        [q, top, back],
        [q, 0, back],
      ],
      b.deep,
      q === l ? X : left,
    )
  const id = cargo ? label.cargo : role === 'steps' ? label.stairs : label.wayOut
  if (cargo) g.sheet(tile.shutter, 0xdee4da, pane(r, l, 0.036, top, back), rear)
  else
    vestibule(
      b,
      mid,
      0.036,
      back,
      back - z,
      w,
      top - 0.076,
      role === 'steps' ? pewter : b.p.rib,
      -1,
      id,
    )
  box(p.frame, mid, top + 0.326, z - 0.034, w + 0.394, 0.642, 0.214)
  plate(b, cargo ? band : b.deep, mid, top + 0.331, z - 0.152, w + 0.257, 0.486)
  legend(t, id, [mid, top + 0.346, z - 0.166], 1.321, 0.323, 0.244, left, Y)
  for (const q of sides) plate(b, glow, mid + 0.433 * w * q, top + 0.326, z - 0.171, 0.071, 0.278)
  if (!fine) {
    if (cargo) {
      plate(b, p.frame, mid, 1.937, back - 0.014, w - 0.218, 0.639)
      plate(b, p.glass, mid, 1.953, back - 0.038, w - 0.531, 0.418)
      plate(b, glow, mid, top - 0.208, z - 0.061, w - 0.47, 0.117)
    }
    return
  }
  box(p.frame, mid, top - 0.043, z + 0.182, w + 0.143, 0.253, 0.612)
  plate(b, glow, mid, top - 0.046, z - 0.131, w - 0.313, 0.092)
  for (const q of [l + 0.088, r - 0.088]) {
    box(p.rib, q, top * 0.499, z + 0.459, 0.174, top - 0.057, 0.789)
    box(band, q, 1.094, z + 0.062, 0.193, 0.593, 0.136)
  }
  if (cargo) {
    for (let j = 0; j < 7; j++) {
      const k = 0.253 + j * 0.483
      box(j === 2 ? band : pewter, mid, k, back - 0.041, w - 0.183, 0.138, 0.173)
    }
    plate(b, p.dark, mid, 1.981, back - 0.008, 1.967, 0.401)
    g.sheet(tile.checker, 0xbc925f, pane(mid + 0.833, mid - 0.833, 1.843, 2.112, back - 0.016), rear)
  }
  const panel = mid + s * (w * 0.5 + 0.451)
  box(b.deep, panel, 1.671, z - 0.041, 0.583, 1.421, 0.187)
  plate(b, p.rib, panel, 1.683, z - 0.142, 0.477, 1.197)
  plate(b, seal, panel, 1.885, z - 0.15, 0.371, 0.437)
  plate(b, glow, panel, 1.946, z - 0.159, 0.233, 0.073)
  box(dry ? saffron : p.trim, panel, 1.324, z - 0.126, 0.321, 0.133, 0.086)
  if (!cargo) {
    const duct = mid + s * (w * 0.5 + 1.152)
    box(p.frame, duct, 2.108, z - 0.057, 0.416, 3.698, 0.156)
    g.sheet(tile.vent, 0xb8c7cc, pane(duct + 0.153, duct - 0.153, 0.621, 3.566, z - 0.143), rear)
  }
}

// A shared recessed delivery lane between the exits. A thermal hall has
// a glazed dispatch office and tall louvres. Metalworking tenants get
// roller doors, protected side rails and heated clearances at the curb.
export function rearLane(
  g: Works,
  theme: PortTheme,
  lod: number,
  name: string,
  u: number,
  z: number,
  h: number,
) {
  const b = district(g, theme, lod, h, 1)
  const { p, t, fine, box, ice, dry } = b
  const [west, east] = tenants[name]
  const plant = west[0] === 'dock' || east[0] === 'dock' || west[0] === 'plant' || east[0] === 'plant'
  const end = 5.437,
    limit = u - end
  for (const s of sides) exit(b, s, (s < 0 ? west : east)[0], s * (u - end * 0.5), z, end)
  const n = 2 * Math.max(1, Math.round(limit / (plant ? 23.72 : 19.37))) + 1
  const w = (2 * limit) / n
  const wall = z + (ice ? 1.983 : plant ? 3.738 : 2.937)
  const roof = h - (ice ? 0.617 : 0.472)
  t.face(level(-limit, limit, roof, z, wall), b.deep, down)
  t.face(level(-limit, limit, 0.061, z, wall), b.floor, Y)
  t.face(pane(limit, -limit, 0, 0.061, z), p.frame, rear)
  t.face(pane(limit, -limit, roof, h, z), b.cladding, rear)
  for (const q of sides) {
    const x = q * limit
    t.face(
      [
        [x, 0, z],
        [x, h, z],
        [x, h, wall],
        [x, 0, wall],
      ],
      p.flank,
      q < 0 ? X : left,
    )
  }
  for (let k = 0; k < n; k++) {
    const a = w * k - limit,
      c = a + w,
      x = (a + c) * 0.5
    const side = k === 0 || k === n - 1
    const office = plant ? k === 1 : side || k % 3 === 1
    const sheet = office ? tile.offices : plant ? tile.shutter : tile.vent
    g.sheet(sheet, 0xd5d7cf, pane(c, a, 0.061, roof, wall), rear)
    if (k > 0 && fine) {
      const f = z + (k % 2 ? 0.271 : 0.412)
      t.face(pane(a + 0.37, a - 0.37, 0, roof, f), p.rib, rear)
      for (const q of sides) {
        const v = a + q * 0.37
        t.face(
          [
            [v, 0, f],
            [v, roof, f],
            [v, roof, wall],
            [v, 0, wall],
          ],
          p.frame,
          [q, 0, 0],
        )
      }
    }
    if (!fine) {
      if (k > 0) plate(b, p.rib, a, roof * 0.5, wall - 0.008, 0.873, roof)
      continue
    }
    const r = w - 0.826
    if (office) {
      box(b.stone, x, 0.551, wall - 0.289, r, 1.061, 0.731)
      box(p.frame, x, 1.123, wall - 0.419, r - 0.114, 0.213, 0.818)
      const mullions = Math.ceil(w / 3.741)
      for (let j = 1; j < mullions; j++) {
        const q = a + (w * j) / mullions
        plate(b, p.frame, q, (roof + 1.136) * 0.5, wall - 0.009, 0.197, roof - 1.136)
      }
    } else if (side || k === Math.floor(n / 2)) {
      for (let j = 1; j <= 4; j++)
        box(j === 2 ? p.trim : p.flank, x, j * 0.721, wall - 0.056, r, 0.168, 0.253)
      for (const s of sides) {
        const u = x + s * (r * 0.5 - 0.673)
        box(pewter, u, 0.627, z + 1.09, 0.358, 1.179, 0.44)
        box(saffron, u, 0.916, z + 1.104, 0.396, 0.236, 0.514)
      }
    }
    if (!side && k !== Math.floor(n / 2)) continue
    box(p.frame, x, roof - 0.163, z + 0.489, r - 0.516, 0.392, 0.975)
    plate(b, ice || dry ? warm : mist, x, roof - 0.171, z - 0.007, r - 0.717, 0.073)
    t.face(level(x - r * 0.339, x + r * 0.339, roof - 0.366, z + 0.311, z + 0.463), warm, down)
  }
}
