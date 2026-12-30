import { commission } from '../../citykit/merchants/shops'
import { signature,impression } from '../../citykit/merchants/lettering'
import { finishes } from '../../citykit/merchants/paint'
import { Y } from '../../vessel/geometry'
import { label, legend } from '../../port/legends'
import { inscription } from '../estates/front'
import { type Bay, down, signs, alloy, zinc, white, black, lamp, fabric } from './station'

// The lettering is cut on the flat and then folded into the same
// quarter-turn as the steelwork. Only its own new vertices are moved.
function lettering(r: Bay, x: number, y: number, z: number, w: number) {
  const { b, face, sign, hot } = r
  const { pos, norm } = b.t,
    start = pos.length
  const maker=commission(b.theme,sign)
  if(maker)signature(b.g,maker,[x,y,z+.018],w,.728,.032,2,
    maker.device==='cross'||r.market?'signature':'name')
  else inscription(b.g, sign, [x, y, z], w, 0.787, hot ? b.warm : b.cool)
  if (face.turn === 0) return
  for (let i = start; i < pos.length; i += 3) {
    for (const a of [pos, norm]) {
      const x = a[i],
        z = a[i + 2]
      a[i] = x * face.c + z * face.s
      a[i + 2] = z * face.c - x * face.s
    }
  }
}

function walk(r: Bay) {
  const { b, sill: y, face, depth, from, to, bevel } = r
  const { box, limit, side, at, normal } = face
  const { p, t, ice, fine } = b
  const back = depth(y) - 1.782
  const z = Math.min(limit - 0.371, depth(y) + (ice ? 2.31 : 3.163))
  const a = from(y) + bevel * 0.476,
    c = to(y) - bevel * 0.308
  const w = c - a,
    x = (a + c) * 0.5
  const glass = r.market || ice
  const s = (r.turn + b.style) % 2 === 0 ? 1 : -1
  const dx = from(y) - a
  const end = s > 0 ? Math.min(side - 0.373, to(y) + 1.624) : Math.max(0.372 - side, a + dx - 1.57)
  const inner = s > 0 ? c : a
  const length = Math.abs(end - inner)
  const root = Math.max(r.back + 0.463, depth(y) - 7.164)
  box(b.ash, x, y - 0.296, (z + back) * 0.5, w, 0.592, z - back)
  box(
    p.frame,
    (inner + end) * 0.5,
    y - 0.273,
    (root + z - 0.018) * 0.5,
    length,
    0.532,
    z - root - 0.018,
  )
  t.face(face.plate(x, y + 0.629, z - 0.167, w - 0.254, 1.272), glass ? p.glass : r.edge, normal)
  t.face(face.plate(x, y + 1.347, z - 0.167, w - 0.254, 0.164), p.rib, normal)
  // Two recessed wayfinding bands remain visible from the level below.
  const undersign = (a: number, c: number, rear: number, out: number) => [
    at(a, y - 0.599, rear),
    at(c, y - 0.599, rear),
    at(c, y - 0.599, out),
    at(a, y - 0.599, out),
  ]
  t.face(undersign(a + w * 0.18, a + w * 0.47, z - 0.617, z - 0.324), r.hot ? b.warm : b.cool, down)
  t.face(undersign(c - w * 0.37, c - w * 0.208, z - 0.58, z - 0.273), ice ? b.warm : b.blue, down)
  const l = back + 0.261,
    h = Math.max(r.lo + 0.276, y - 2.947)
  for (const q of [a + w * 0.146, c - w * 0.167]) {
    t.beam(p.flank, at(q, h, l), at(q, y - 0.469, z - 0.398), 0.366, 0.573)
  }
  if (fine) {
    box(b.iron, x, y - 0.393, z + 0.017, w - 0.622, 0.309, 0.103)
    box(b.warm, x, y - 0.378, z + 0.084, w - 0.897, 0.064, 0.039)
    const bars = Math.ceil(w / 2.89)
    for (let i = 0; i <= bars; i++) {
      const q = a + 0.154 + ((w - 0.308) * i) / bars
      t.face(face.plate(q, y + 0.666, z - 0.158, 0.143, 1.356), p.frame, normal)
    }
    const q = end - s * 0.136
    box(p.frame, q, y + 0.614, (root + z) * 0.5, 0.106, 1.273, z - root - 0.134)
    box(ice ? p.glass : r.edge, (inner + end) * 0.5, y + 0.617, z - 0.162, length - 0.043, 1.293, 0.121)
    const rail = [
      at(s > 0 ? a + 0.125 : c - 0.125, y + 1.441, z - 0.157),
      at(q, y + 1.441, z - 0.157),
      at(q, y + 1.441, root + 0.126),
      at(q, y + 0.046, root + 0.126),
    ]
    for (let i = 1; i < rail.length; i++) t.beam(alloy, rail[i - 1], rail[i], 0.152 - 0.008 * i)
    box(p.flank, q, y + 1.314, (root + z) * 0.5, 0.126, 0.274, 0.22)
    const upright = Math.ceil((z - root) / 2.646)
    for (let i = 0; i <= upright; i++) {
      const v = root + 0.187 + ((z - root - 0.529) * i) / upright
      t.beam(alloy, at(q, y - 0.031, v), at(q, y + 1.455, v), 0.084, 0.11)
    }
  }
  return { r, w, x, y, z, a, c }
}
type Walk = ReturnType<typeof walk>

function cabin(w: Walk) {
  const { r, x, y, z, w: width } = w
  const { b, hot, market, face } = r
  const { at, box, normal, plate, right } = face
  const { t, p, ice, dry, fine } = b
  const facade = r.depth(y + 2.224) + 0.379
  const door = x + (market ? 0.137 : hot ? -0.11 : 0.184) * width
  const span = Math.min(width * 0.517, market ? 16.776 : 11.663)
  const q = market ? door - 1.439 : door
  box(p.frame, door, y + 1.876, facade - 0.874, span, 3.766, 1.938)
  box(r.edge, door, y + 3.829, facade + 0.314, span + 0.403, 0.418, 1.477)
  if (!fine) {
    t.face(plate(door, y + 1.627, facade + 0.104, span - 0.584, 2.847), p.glass, normal)
    t.face(plate(door, y + 3.268, facade + 0.103, span - 0.731, 0.279), hot ? b.warm : b.cool, normal)
    return
  }
  // Light box, shutter returns and an insulated pair of doors.
  const sign = facade + 1.086
  const ink = hot ? b.red : market ? b.blue : p.flank
  const name = market ? door + 2.11 : door
  const maker=commission(b.theme,r.sign)
  const signWidth = Math.min(span * 0.662, maker?
    impression(maker,8,.728,maker.device==='cross'||market?'signature':'name').width+.45:8.629)
  box(ink, name, y + 3.432, sign - 0.104, signWidth + 0.533, 1.113, 0.353)
  box(maker?finishes(maker).field:black, name, y + 3.432, sign + 0.063, signWidth + 0.273, 0.963, 0.103)
  lettering(r, name, y + 3.432, sign + 0.122, signWidth)
  const panel = facade + 0.119
  for (const s of signs) {
    const u = q + s * 0.716
    box(p.flank, u, y + 1.396, panel, 1.429, 2.766, 0.174)
    box(p.glass, u, y + 1.662, panel + 0.094, 1.184, 1.938, 0.064)
    box(ice ? b.red : b.blue, u, y + 1.183, panel + 0.129, 1.297, 0.128, 0.051)
    box(alloy, u, y + 0.328, panel + 0.083, 1.192, 0.317, 0.066)
    const bar = q + s * 0.146
    box(zinc, bar, y + 1.24, panel + 0.304, 0.056, 0.874, 0.064)
    for (const v of [0.839, 1.642]) box(alloy, bar, y + v, panel + 0.168, 0.059, 0.082, 0.281)
  }
  box(alloy, q, y + 0.061, panel + 0.105, 3.387, 0.123, 0.426)
  const frame = q - 1.759
  box(p.rib, frame, y + 1.423, panel + 0.041, 0.424, 2.856, 0.336)
  box(black, frame, y + 1.57, panel + 0.217, 0.311, 0.681, 0.108)
  box(b.cool, frame, y + 1.721, panel + 0.273, 0.247, 0.117, 0.036)
  t.pipe(b.red, at(frame, y + 1.422, panel + 0.264), at(frame, y + 1.422, panel + 0.312), 0.072, 8)
  const board = q + 1.913
  box(p.rib, board, y + 1.414, panel + 0.039, 0.716, 2.832, 0.279)
  box(ink, board, y + 2.312, panel + 0.189, 0.647, 0.252, 0.067)
  legend(
    t,
    hot ? label.warning : label.transit,
    at(board, y + 2.312, panel + 0.231),
    0.58,
    0.155,
    0.182,
    right,
    Y,
  )
  for (const s of signs) {
    const end = door + s * span * 0.483
    const inner = s > 0 ? q + 2.393 : q - 2.083
    const u = (end + inner) * 0.5,
      w = Math.abs(inner - end)
    box(p.glass, u, y + 1.873, panel + 0.005, w, 1.764, 0.117)
    box(p.rib, u, y + 0.908, panel + 0.186, w + 0.061, 0.242, 0.471)
    if (hot || dry) {
      for (let i = 0; i < 4; i++) box(p.flank, u, y + 2.837 + i * 0.158, panel + 0.124, w, 0.084, 0.364)
    } else {
      box(fabric, u, y + 1.014, panel + 0.389, w - 0.096, 0.073, 0.327)
      box(b.warm, u, y + 2.546, panel + 0.096, w - 0.171, 0.039, 0.093)
    }
    for (const i of signs)
      box(p.frame, u + i * (w * 0.5 - 0.113), y + 1.883, panel + 0.088, 0.173, 2.031, 0.182)
  }
  box(p.frame, q, y + 2.759, facade + 0.58, 3.741, 0.213, 1.036)
  box(lamp, q, y + 2.65, facade + 0.934, 3.152, 0.084, 0.108)
  for (const s of signs) {
    const u = door + s * span * 0.468
    t.beam(p.rib, at(u, y + 3.281, panel - 0.079), at(u, y + 3.903, z - 0.629), 0.182, 0.208)
  }
}

export function gallery(r: Bay) {
  const row = walk(r)
  cabin(row)
  if (!r.b.fine) return
  const { b, face } = r
  const { x, w, y, z } = row
  const offset = r.hot ? 1 : -1
  const q = x + offset * w * 0.316
  const n = Math.max(2, Math.floor(w * 0.113))
  const v = Math.min(z - 0.891, r.depth(y) + 0.834)
  // Clear space is left beside each door. A knee-high service cabinet
  // carries the utility meters and the catches for the service doors.
  const top = r.hot ? 0.94 : 0.754
  face.box(b.p.frame, q, y + top * 0.499, v, n * 0.723, top, 0.774)
  for (let i = 0; i < n; i++) {
    const u = q + 0.72 * (i - 0.5 * (n - 1))
    face.box(i % 2 ? r.edge : b.p.rib, u, y + top * 0.523, v + 0.376, 0.658, 0.535, 0.106)
    b.t.face(face.plate(u, y + top * 0.609, v + 0.436, 0.31, 0.118), white, face.normal)
    face.box(b.p.frame, u, y + top * 0.402, v + 0.441, 0.339, 0.039, 0.068)
  }
}
