import {
  type Works,
  steel,
  oxide,
  aluminium,
  cream,
  safety,
  night,
  carbon,
  tile,
  tau,
} from '../port/kit'
import {
  course,
  slab,
  truss,
  conduit,
  handrail,
  running,
  marker,
  arc,
  armour,
  zinc,
  shale,
  type Yard,
  type Pose,
} from '../port/fabrication'
import { random } from '../land/field'
import { entrances, type Entrance } from '../districts/entrances'
import type { V } from '../vessel/geometry'
import { brass, porcelain, ochre, ember } from './metal'
import { plates, apronLevel } from './plan'

// One coordinate system for paint, the transfer sheds and the regional
// haulers. Local +Z points out of the compound, towards the public road.
export const exchanges = plates.heliostat.flatMap(([x, z, w, d], field) => {
  const gate = entrances('badlands').find(([a, b]) => Math.abs(a - x) <= w && Math.abs(b - z) <= d)
  return gate ? [{ field, gate }] : []
})
export function bay([x, z, u, v]: Entrance, a: number, b: number) {
  return [(a - x) * v - (b - z) * u, (a - x) * u + (b - z) * v] as const
}

const pitchSteps = [0.115, 0.26, 0.405, 0.55, 0.695, 0.84, 0.985, 1.13, 1.275, 1.42]
const pad = 15
const sun = [-0.72, 0.225, -0.63]
const solarLength = Math.hypot(...sun)
const halfTurn = Math.PI / 2

/** Intersect each rectangular concession with circular tracking runs about
 * its own absorber. Clear a service alley between runs and both road lanes.
 * Closely spaced drives share a coarse pitch and keep independent yaw. */
export function solarField(seed = 15873) {
  const rng = random(seed)
  const beds: { field: number; kind: number; pose: Pose }[] = []
  for (const [field, [x, z, w, d]] of plates.heliostat.entries()) {
    const [u, v, , , h] = plates.receiver[[1, 0, 2, 2, 1][field]]
    const gate = exchanges.find((f) => f.field === field)?.gate
    const outer = Math.hypot(Math.abs(u - x) + w, Math.abs(v - z) + d)
    const inner = Math.hypot(Math.max(0, Math.abs(u - x) - w), Math.max(0, Math.abs(v - z) - d))
    const width = field === 4 ? 31.75 : 32.94
    let row = 0
    for (
      let radius = Math.max(37, inner + pad);
      radius <= outer;
      radius += width + (++row % 5 ? 0 : 11)
    ) {
      const count = Math.floor((tau * radius) / width)
      const start = ((rng() * 0.36 + 0.5 * (row % 2)) * tau) / count
      for (let i = 0; i < count; i++) {
        const a = start + (tau * i) / count
        const X = u + radius * Math.sin(a),
          Z = v + radius * Math.cos(a)
        if (Math.abs(X - x) > w - pad || Math.abs(Z - z) > d - pad) continue
        if (gate) {
          const [across, out] = bay(gate, X, Z)
          if (Math.abs(across) < pad + (out > -124 ? 78 : 13)) continue
        }
        // Service cuts break up long arcs and expose return conduits.
        if (Math.abs((Math.sin(a * 3 + field * 0.3) * radius) / 3) < 11 || rng() < 0.047) continue
        const lift = h * 0.876 - 12
        const distance = Math.hypot(radius, lift)
        const ax = sun[0] / solarLength + (u - X) / distance,
          az = sun[2] / solarLength + (v - Z) / distance
        const tilt = Math.atan2(Math.hypot(ax, az), sun[1] / solarLength + lift / distance)
        let kind = pitchSteps.reduce(
          (best, t, k) => (Math.abs(tilt - t) < Math.abs(tilt - pitchSteps[best]) ? k : best),
          0,
        )
        const turn = Math.atan2(ax, az) / halfTurn
        // A few stopped drives expose the service yoke and folded leaves.
        const damaged = rng() < 0.059
        if (damaged) kind = 10 + ((i + field) % 2)
        const sx = 0.9 + 0.09 * rng()
        beds.push({
          field,
          kind,
          pose: [X, 0, Z, damaged ? (row % 3) * 0.5 : turn, sx, 0.94 + 0.06 * rng(), sx],
        })
      }
    }
  }
  return beds
}

function leaf(id: number, s: number) {
  return s < 0 && id === 10 ? 0.368 : id >= 10 ? 1.298 : pitchSteps[id]
}
// Static dawn light for this site. Project the articulated leaves, instead
// of one blob per mast. The far shadow atlas drops hardware that changes
// LOD, so these shapes go into the grade at survey time.
export function receiverShadows(c: CanvasRenderingContext2D) {
  c.save()
  c.fillStyle = '#110f1285'
  c.strokeStyle = '#110f126a'
  c.lineWidth = 2.14
  for (const {
    kind,
    pose: [x, , z, turn = 0, sx = 1, sy = 1, sz = 1],
  } of solarField()) {
    const u = Math.cos(turn * halfTurn),
      v = Math.sin(turn * halfTurn)
    function project(a: number, b: number, h: number) {
      return [
        x + u * a * sx + v * b * sz - (sun[0] * sy * h) / sun[1],
        z + u * b * sz - v * a * sx - (sun[2] * sy * h) / sun[1],
      ] as const
    }
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(...project(0, 0, 11.6))
    c.stroke()
    for (const side of [-1, 1]) {
      const theta = leaf(kind, side),
        co = Math.cos(theta),
        si = Math.sin(theta)
      const p = (a: number, t: number) =>
        project(side * a, t * co + 1.19 * si, 11.6 - t * si + 1.19 * co)
      c.beginPath()
      c.moveTo(...p(0.82, -8.31))
      c.lineTo(...p(11.43, -8.31))
      c.lineTo(...p(11.43, 8.31))
      c.lineTo(...p(0.82, 8.31))
      c.closePath()
      c.fill()
    }
  }
  c.restore()
}

function heliostat(g: Works, id: number, details = false) {
  const service = id >= 10
  const finish = [0x96a4ac, 0xc1bab3, 0xa0ada8, 0x89979c][id % 4]
  const stem: V = [0, 11.6, 0]
  g.pipe(shale, [0, 0.03, 0], [0, 1.45, 0], 3.61, details ? 28 : 12, 2.5)
  g.pipe(steel, [0, 1.45, 0], stem, 1.87, 12, 0.98)
  g.pipe(ochre, [-5.1, 11.6, 0], [5.1, 11.6, 0], 1.52, details ? 24 : 10)
  for (const s of [-1, 1]) {
    const angle = leaf(id, s)
    const c = Math.cos(angle),
      n = Math.sin(angle)
    const place = (x: number, t: number, lift: number): V => [
      s * x,
      11.6 - t * n + lift * c,
      t * c + lift * n,
    ]
    g.beam(armour, place(3, 0, 0.04), place(10, 0, 0.04), 0.8, 0.91)
    for (let j = 0; j < 2; j++) {
      const x = 0.82 + j * 5.4
      // Each silvered rib has a separate frame, bus and a shadowed back.
      const p = (x: number, t: number) => place(x, t, 1.19)
      const corners = [p(x, -8.31), p(x + 5.21, -8.31), p(x + 5.21, 8.31), p(x, 8.31)]
      g.sheet(tile.grid, service ? 0x849093 : finish, corners, [0, c, n])
      g.sheet(tile.grating, 0x45433f, corners, [0, -c, -n])
      g.beam(aluminium, corners[0], corners[3], 0.217)
      g.beam(steel, place(x + 3, -8, 0.75), place(x + 3, 8, 0.75), 0.45, 0.5)
      if (details) {
        g.beam(aluminium, corners[1], corners[2], 0.16)
        for (const t of [-8.31, -4.17, 0, 4.17, 8.31]) {
          g.beam(steel, place(x, t, 1.14), place(x + 5.25, t, 1.14), 0.198, 0.12)
          g.beam(carbon, place(x, t, 0.93), place(x + 5.17, t, 0.93), 0.236, 0.29)
        }
        for (const k of [-1, 1]) {
          g.pipe(brass, place(4, k, 0.15), place(x + 3, 6.8 * k, 0.76), 0.197, 7)
          g.pipe(aluminium, place(x + 3, 0.4 * k, 0.3), place(x + 3, 6.8 * k, 0.76), 0.09, 7)
        }
      }
    }
  }
  if (!details) return
  for (const s of [-1, 1]) {
    const stick = (x: number): V => [s * x, 11.6, 0]
    g.pipe(night, stick(5.11), stick(5.31), 1.46, 25)
    g.pipe(armour, stick(5.28), stick(5.41), 1.26, 24)
    g.pipe(brass, stick(5.41), stick(5.45), 0.684, 22)
    for (let n = 0; n < 8; n++) {
      const ang = (n * tau) / 8,
        y = 11.6 + Math.cos(ang) * 0.989,
        z = Math.sin(ang) * 0.989
      g.pipe(steel, [s * 5.41, y, z], [s * 5.51, y, z], 0.081, 6)
    }
    for (let j = 0; j < 4; j++) {
      const a = 1.73,
        h = 1.49 + 0.437 * j
      g.pipe(steel, [s * a, h, -3.38], [s * a, h, -2.19], 0.14, 10)
    }
    conduit(
      g,
      [
        [s * 1.32, 8.23, -1.02],
        [s * 3.32, 9.52, -1.48],
        [s * 4.03, 10.73, -0.24],
      ],
      0.153,
      steel,
    )
  }
  g.pipe(armour, [0, 7.4, 0], [0, 8.63, 0], 1.89, 21)
  g.pipe(safety, [0, 8.14, 0], [0, 8.44, 0], 1.93, 20)
  g.box(shale, [0, 2.11, -2.75], [3.3, 3.65, 1.54], 0.26)
  g.face(tile.vent, 1.665, 2.3, -2.74, 1.34, 2.2, 1)
  for (let i = 0; i < 12; i++) {
    const theta = (tau * i) / 12
    g.pipe(
      brass,
      [2.36 * Math.sin(theta), 1.42, 2.36 * Math.cos(theta)],
      [2.36 * Math.sin(theta), 1.71, 2.36 * Math.cos(theta)],
      0.165,
      6,
    )
  }
  for (const s of [-1, 1]) {
    conduit(
      g,
      [
        [s * 1.32, 0.42, -4.4],
        [s * 1.32, 5.23, -1.98],
        [s * 1.52, 8.23, -1.02],
        [s * 3.21, 11.1, 0.6],
      ],
      0.147,
      brass,
    )
  }
}

// Staggered twin galleries carry the transfer cranes. The 32 m aperture
// and the first 23 m of depth belong entirely to the vehicle sweeps.
function shed(g: Works, k: number, close = false) {
  const paint = [ochre, 0x487176, 0x976543, 0x9b9890][k]
  const trim = k % 2 ? arc : running
  const lateral = k % 2 ? 1 : -1
  const stripe = k === 3 ? ember : trim
  for (const s of [-1, 1]) {
    const high = s === lateral
    const station = s * 28,
      end = high ? 79 : 46,
      top = high ? 22 : 15
    const center = 2 - end * 0.5
    slab(g, shale, [station, 1.05, center], [19, 2.04, end], 1.91)
    course(
      g,
      steel,
      [station, 0, center],
      [1.98, 8.18, end * 0.485, 1.9],
      [6.8, 7.6, end * 0.45, 1.5],
      [11, 7.6, end * 0.45, 1.5],
      [top - 2.2, 6.78, end * 0.41, 2.8],
    )
    slab(g, paint, [station, top - 1.5, center], [16, 1.91, end * 0.88], 3.23)
    g.face(high ? tile.glazing : tile.cladding, s * 20.43, 8.36, center, end * 0.68, 4.04, -s)
    g.face(tile.rib, s * 35.72, 8.36, center, end * 0.7, 4.04, s)
    g.roof(high ? tile.vent : tile.equipment, station, top - 0.53, center, 11, end * 0.59)
    for (const j of [-1, 1]) {
      g.beam(
        oxide,
        [station + j * 7, 2, center + end * 0.45],
        [station + j * 6, top - 1, center + end * 0.4],
        1.41,
      )
      g.lamp([station + j * 6, top, center + end * 0.42], marker, 1.84, 1)
    }
    // A sloped arrival sill with a covered pressure manifold and
    // service branch. The maintenance aisle sits beside the gate.
    const front = high ? -1.9 : 0.62
    const outlet = s * 27.6
    slab(g, shale, [outlet, 2.66, front + 2.46], [14.3, 1.1, 5.44], 1.26)
    slab(g, armour, [outlet, 6.32, front + 1.53], [11.9, 6.1, 4.74], 0.75)
    slab(g, paint, [outlet, 9.52, front + 1.77], [13.71, 0.98, 5.51], 0.88)
    const facet = (
      tileId: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      c = 0xffffff,
    ) =>
      g.sheet(
        tileId,
        c,
        [
          [x - w, y + h, z],
          [x + w, y + h, z],
          [x + w, y - h, z],
          [x - w, y - h, z],
        ],
        [0, 0, 1],
      )
    facet(high ? tile.vent : tile.offices, outlet, 6.48, front + 3.93, 5.25, 2.01)
    for (const i of [-1, 1]) {
      g.beam(
        oxide,
        [outlet + i * 6.5, 0.1, front + 4],
        [outlet + i * 6.5, 9.76, front + 2.83],
        0.56,
        0.72,
      )
      g.lamp([outlet + i * 5.01, 9.19, front + 4.55], trim, 1.74)
    }
    if (close) {
      handrail(g, [outlet - 6.76, 3.23, front + 5.08], [outlet + 6.76, 3.23, front + 5.08], 8)
      for (let i = -2; i <= 2; i++) {
        const x = outlet + i * 2.03
        g.box(i === 0 ? shale : paint, [x, 6.35, front + 4.07], [0.22, 5.72, 0.41])
        g.box(steel, [x, 9.21, front + 4.53], [1.56, 0.39, 0.65], 0.065)
        facet(k % 2 ? tile.ice : tile.orange, x, 9.1, front + 4.86, 0.57, 0.074)
        g.box(armour, [x, 1.17, front + 3.28], [1.34, 2.31, 1.72], 0.14)
        facet(tile.rib, x, 1.58, front + 4.16, 0.52, 0.42)
      }
      for (let n = 0; n < 2; n++) {
        const x = s * (31 + n * 1.05)
        conduit(
          g,
          [
            [x, 0.08, front + 6.3],
            [x, 7, front + 6.3],
            [x, 9.62, front + 5.31],
            [x, 10.64, front + 4.44],
            [x, 10.64, front - 4.88],
          ],
          0.367,
          n ? brass : oxide,
        )
        for (let i = 0; i < 4; i++) {
          const y = 0.6 + 1.86 * i
          g.pipe(shale, [x, y, front + 6.3], [x, y + 0.27, front + 6.3], 0.443, 13)
          g.pipe(steel, [x, y + 0.06, front + 6.3], [x, y + 0.16, front + 6.3], 0.468, 13)
        }
      }
    }
    if (high) {
      slab(g, night, [s * 25, 17.04, -2.3], [15.57, 6.72, 15.4], 2.6)
      g.sheet(
        tile.offices,
        0xdedddd,
        [
          [s * 19, 18.5, 5.47],
          [s * 30.1, 18.5, 5.47],
          [s * 30.1, 15.3, 5.47],
          [s * 19, 15.3, 5.47],
        ],
        [0, 0, 1],
      )
      g.face(tile.windows, s * 17.16, 16.94, -2.6, 8, 2.4, -s)
      slab(g, armour, [s * 25, 20.61, -2.3], [17.51, 0.77, 17.18], 3)
      g.pipe(steel, [s * 26, 20, -2], [s * 26, 26.52, -2], 0.25)
      g.lamp([s * 26, 26.52, -2], marker, 2.16, 1)
    }
    // Each side faces a different service. Hose lockers on the intake,
    // outgoing pressure vessels and insulated trunks on the return.
    for (let j = 0; j < 3 + k; j++) {
      const z = -10 - j * 16
      if ((j + Number(high) + k) % 3 === 1) {
        const h = 7 + 2 * j
        const x = s * 48.9
        g.pipe(armour, [x, 0.02, z], [x, h, z], 6.08, 16, 5.7)
        g.pipe(porcelain, [x, h, z], [x, h + 2.03, z], 5.77, 14, 3.67)
        g.pipe(paint, [x, h * 0.57, z], [x, h * 0.57 + 0.84, z], 6.05, 16)
        g.pipe(carbon, [x, h + 2, z], [x, h + 3.6, z], 1.84, 11)
        conduit(
          g,
          [
            [x, h + 2.84, z],
            [s * 40, h + 2.84, z],
            [s * 40, 3.1, z],
            [s * 30, 3.1, z],
          ],
          0.75,
          brass,
        )
      } else {
        const x = s * 54,
          w = high ? 25 : 31
        const h = 7.3 + ((j + 2 * k) % 3) * 1.98
        slab(g, armour, [x, h * 0.5 + 0.04, z], [w, h, 12.6], 1.17)
        g.face(
          j % 2 ? tile.shutter : tile.door,
          x + s * (w / 2 + 0.043),
          h * 0.44 + 0.68,
          z,
          9.04,
          h * 0.87,
          s,
        )
        g.roof(tile.platform, x, h + 0.074, z, w - 5, 9.2)
        g.lamp([x + s * (w / 2 + 0.14), h - 0.3, z - 3.6], trim, 2.19)
        if (close) {
          for (let i = -2; i <= 2; i++) {
            const u = x + i * w * 0.183
            g.box(j % 2 ? paint : shale, [u, h + 0.23, z], [1.08, 0.33, 11.14], 0.1)
            g.box(steel, [u, h * 0.5, z + 6.38], [0.57, h, 0.32])
          }
          handrail(g, [x - w * 0.4, h + 0.02, z - 5.7], [x + w * 0.4, h + 0.02, z - 5.7], 8)
        }
      }
    }
    const y = high ? 17.06 : 12.7
    truss(g, [s * 38, y, -5], [s * 38, y, -87], [0, 3.67, 0], 9, 1, paint)
    for (let i = 0; i < 4; i++) {
      const z = -5 - 27.31 * i
      g.beam(steel, [s * 38, y, z], [s * 38, 0.14, z], 1.31, 1.54)
      g.beam(carbon, [s * 38, y * 0.78, z], [s * 34, 0.14, z], 1.26)
    }
    for (const j of [-1, 1]) {
      g.pipe(
        j > 0 ? zinc : ochre,
        [s * 38 + j * 1.31, y + 1.71, -5],
        [s * 38 + j * 1.31, y + 1.71, -87],
        0.787,
        9,
      )
    }
    if (close) {
      g.box(steel, [s * 18.86, 0.33, -22.9], [2.9, 0.58, 52.3], 0.12)
      for (let i = 0; i < 11; i++) {
        const z = 2.26 - i * 4.78
        g.box(paint, [s * 18.46, 1.27, z], [0.8, 1.8, 0.64], 0.17)
        g.box(cream, [s * 18.46, 1.76, z], [0.86, 0.52, 0.7], 0.06)
        if (i % 2 === 0) g.lamp([s * 18.46, 2, z], arc, 1.06)
      }
      handrail(g, [s * 19.33, 0.64, -4], [s * 19.33, 0.64, -31.2], 10)
      for (const z of [-17, -28, -39]) {
        g.pipe(steel, [s * 20.4, 12, z], [s * 20.4, 7, z], 0.45, 12)
        g.pipe(activeColor(k), [s * 20.4, 10, z], [s * 20.4, 9.5, z], 0.56, 12)
        g.beam(armour, [s * 25, 12, z], [s * 17.31, 6.1, z], 0.5)
      }
    }
  }
  // Weighbridge and physical lane indicators. No road passes through the
  // back wall. Vehicles unload under the gantry and leave via the other lane.
  slab(g, steel, [0, 6.3, -38.8], [45, 12.5, 9.68], 1.25)
  for (const s of [-1, 1]) {
    const x = s * 8.68
    g.sheet(
      tile.shutter,
      0xb0ac9d,
      [
        [x - 7.95, 11.6, -33.9],
        [x + 7.95, 11.6, -33.9],
        [x + 7.95, 0.08, -33.9],
        [x - 7.95, 0.08, -33.9],
      ],
      [0, 0, 1],
    )
    g.lamp([s * 8.76, 11.94, -33.27], ember, 2.1)
    if (close) {
      for (let j = 0; j < 13; j++) {
        const y = 0.34 + j * 0.876
        g.box(j % 4 === 0 ? shale : steel, [x, y, -33.76], [15.8, 0.091, 0.23])
      }
      g.box(carbon, [x, 0.23, -33.64], [16.3, 0.37, 0.57])
      for (const side of [-1, 1]) {
        const edge = x + side * 7.38
        g.box(armour, [edge, 5.83, -33.53], [0.4, 11.64, 0.88])
        for (let j = 0; j < 8; j++) {
          const y = 0.58 + j * 1.13
          g.beam(
            j % 2 ? safety : steel,
            [edge - 0.191, y, -33.07],
            [edge + 0.191, y + 0.174, -33.07],
            0.35,
            0.09,
          )
        }
      }
      const light = s * 9
      g.box(shale, [light, 12, -33.18], [8.91, 0.94, 1.53], 0.158)
      g.sheet(
        tile.orange,
        0xf8b875,
        [
          [light - 3.52, 12.07, -32.38],
          [light + 3.52, 12.07, -32.38],
          [light + 3.52, 11.79, -32.38],
          [light - 3.52, 11.79, -32.38],
        ],
        [0, 0, 1],
      )
    }
  }
  for (let j = 0; j < (k % 2 === 0 ? 3 : 2); j++) {
    const z = -1 - j * (k % 2 === 0 ? 15 : 30)
    const y = 14.04 + j * 0.22
    truss(g, [-22, y, z], [22, y, z], [0, 3.77, 0], 10, 0.73, j ? armour : paint)
    for (const s of [-1, 1]) {
      g.beam(steel, [s * 18, 0.04, z], [s * 18, y + 0.2, z], 1.44, 1.99)
      g.beam(paint, [s * 19.4, 12.8, z], [s * 13.33, y + 0.12, z], 1.08, 1.12)
      g.pipe(steel, [s * 12.85, y - 0.06, z + 0.11], [s * 12.85, y - 0.06, -32], 0.33, 9)
      g.lamp([s * 7.85, y - 0.48, z + 0.16], stripe, 1.77)
      if (!j) g.lamp([s * 18.12, y + 3.63, z + 0.6], marker, 1.98, 1)
    }
  }
  const x = 6.7 * lateral,
    z = -7.94 - k * 4.7
  slab(g, night, [x, 16, z], [12, 3.7, 7.11], 0.998)
  g.beam(armour, [-14, 14.36, z], [14, 14.36, z], 1.86, 2.24)
  g.box(safety, [x, 13.45, z], [7.5, 1.49, 4.7], 0.36)
  g.box(armour, [0, 16, -0.53], [22.98, 3.91, 0.93], 0.09)
  g.sheet(
    tile.terminal,
    0xeee9ce,
    [
      [-11.04, 17.77, 0.063],
      [11.04, 17.77, 0.063],
      [11.04, 14.4, 0.063],
      [-11.04, 14.4, 0.063],
    ],
    [0, 0, 1],
  )
  for (const s of [-1, 1]) {
    const x = s * 14.38
    g.box(carbon, [x, 15.84, 0.064], [5.32, 3.87, 1.41], 0.185)
    const digit = (origin: number, bits: string) => {
      const draw = (a: number, b: number, w: number, h: number, on: boolean) => {
        const cx = origin + a,
          cy = 15.97 + b
        g.sheet(
          on ? (s < 0 ? tile.orange : tile.ice) : tile.rib,
          on ? 0xffdfab : 0x362e24,
          [
            [cx - w, cy + h, 0.803],
            [cx + w, cy + h, 0.803],
            [cx + w, cy - h, 0.803],
            [cx - w, cy - h, 0.803],
          ],
          [0, 0, 1],
        )
      }
      for (let i = 0; i <= 2; i++) draw(0, (1 - i) * 1.18, 0.62, 0.102, bits[i] === '1')
      for (let i = 0; i < 4; i++)
        draw(i % 2 === 0 ? -0.68 : 0.68, i > 1 ? -0.59 : 0.59, 0.091, 0.435, bits[3 + i] === '1')
    }
    digit(x - 1.07, '1011111')
    digit(x + 1.07, ['0000101', '1110110', '1110101', '0101101'][k])
  }
  if (close) {
    handrail(g, [-18.19, 18, -0.02], [18.19, 18, -0.02], 16)
    g.box(shale, [0, 17.84, 0.46], [38, 0.22, 2.55])
    for (let j = 0; j < 3; j++)
      g.pipe(j === 2 ? paint : brass, [-22, 18.52, -0.74 - j], [22, 18.52, -0.74 - j], 0.41, 10)
    for (const s of [-1, 1]) {
      g.box(oxide, [s * 8, 13.18, 0], [4.88, 0.82, 1.31], 0.095)
      g.box(night, [s * 8, 13.18, 0.69], [4.53, 0.65, 0.36], 0.071)
      for (let k = -1; k <= 1; k++)
        g.box(k === 0 ? trim : steel, [s * 8 + k * 0.92, 13.2, 0.93], [0.68, 0.31, 0.28])
    }
  }
}

function activeColor(k: number) {
  return [safety, cream, oxide, brass][k]
}

export function exchange(y: Yard) {
  for (const {
    gate: [x, z, u, v],
    field: k,
  } of exchanges) {
    const name = 'Copper • freight throat ' + k
    const yaw = Math.atan2(u, v) / halfTurn
    for (const s of [-1, 1]) {
      y.imprints.push([x + s * v * 28 - 29 * u, apronLevel, z - s * u * 28 - 29 * v, yaw, 19, 73, 0.66])
      y.imprints.push([x + s * v * 48 - 38 * u, apronLevel, z - s * u * 48 - 38 * v, yaw, 26, 76, 0.55])
    }
    y.imprints.push([x - 29 * u, apronLevel, z - 29 * v, yaw, 43, 39, 0.31])
    y.order(name, (g) => shed(g, k), [x, 0, z, yaw])
    y.detail(name, (g) => shed(g, k, true), 311)
  }
  const batches = new Map<number, Pose[]>()
  for (const { kind, pose } of solarField()) {
    if (!batches.has(kind)) batches.set(kind, [])
    batches.get(kind)!.push(pose)
    y.imprints.push([pose[0], apronLevel, pose[2], pose[3] ?? 0, 10.1, 8.4, 0.66])
  }
  for (const [i, poses] of batches) {
    const name = 'Copper • reflector ' + i
    y.order(name, (g) => heliostat(g, i), ...poses)
    y.detail(name, (g) => heliostat(g, i, true), 210)
  }
}
