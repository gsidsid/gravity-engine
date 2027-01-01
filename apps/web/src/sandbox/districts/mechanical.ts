import { grain, reach, stays } from '../view/detail'
import { coverage, stampCoverage } from './coverage'
import { wallStreams } from './distant'
import { markReturns } from './materials/index.ts'
import { panelOrder, rings } from './panelOrder.ts'
import { districtRows } from './instances'
// Close pass construction. A structural face contributes its real cut
// plane, outward normal and exposed interval at each floor. All pieces
// are made in metres and placed rigidly, including on inclined walls.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import {
  Shell,
  X,
  Y,
  Z,
  add,
  sub,
  mul,
  dot,
  cross,
  unit,
  type V,
  type Coating,
} from '../vessel/geometry'
import { uploadShell } from '../vessel/upload'
import { graphite, steel, white, brass, lantern, sides, type Region } from './engineering'
import type { Batch, Lot } from './survey'

const pane: Coating = [0x203039, 0.115, 20],
  trim: Coating = [0x899098, 0.38, 21],
  gasket: Coating = [0x162021, 0.68, 22],
  pale: Coating = [0xced1cd, 0.48, 21],
  soot: Coating = [0x404851, 0.43, 21],
  fastener: Coating = [0x9b9a94, 0.32, 21]
const front: V = [0, 0, -1]
const boltAxes: [V, V, V] = [Z, X, Y]
const width = 3.2,
  height = 3.6

function panel(g: Shell, m: Coating, x: number, y: number, z: number, w: number, h: number) {
  g.face(
    [
      [x - w * 0.5, y - h * 0.5, z],
      [x + w * 0.5, y - h * 0.5, z],
      [x + w * 0.5, y + h * 0.5, z],
      [x - w * 0.5, y + h * 0.5, z],
    ],
    m,
    front,
  )
}
function bolt(g: Shell, x: number, y: number, z: number) {
  g.turn(
    fastener,
    [x, y, z],
    [
      [-0.024, 0],
      [-0.024, 0.027],
      [-0.018, 0.038],
      [0, 0.039],
    ],
    6,
    boltAxes,
  )
}

// Strip faces avoid constructing a closed box in every wall and sill.
// The structural outer face, sill, soffit, glazing bead and glass are
// separate depths. The back plane is opaque to keep the interior dark.
function opening(g: Shell, region: Region) {
  const frame = region === 'ice' ? pale : region === 'badlands' ? brass : trim
  panel(g, gasket, 0, 0, -0.026, width, height)
  panel(g, pane, 0, 0.11, -0.044, 2.62, 2.39)
  for (const s of sides) {
    const left = s * 1.33
    panel(g, frame, s * 1.462, 0, -0.463, 0.265, 3.585)
    panel(g, soot, s * 1.537, 0, -0.469, 0.058, 3.582)
    panel(g, gasket, s * 1.304, 0.11, -0.106, 0.072, 2.38)
    g.face(
      [
        [left, -1.09, -0.062],
        [left, 1.32, -0.062],
        [left, 1.32, -0.463],
        [left, -1.09, -0.463],
      ],
      soot,
      [-s, 0, 0],
    )
    g.face(
      [
        [s * 1.596, -1.795, -0.463],
        [s * 1.596, 1.795, -0.463],
        [s * 1.596, 1.795, -0.016],
        [s * 1.596, -1.795, -0.016],
      ],
      frame,
      [s, 0, 0],
    )
  }
  // Sloped sill with a projecting drip. The head is deeper than the sill.
  g.face(
    [
      [-1.33, -1.04, -0.05],
      [1.33, -1.04, -0.05],
      [1.33, -1.17, -0.55],
      [-1.33, -1.17, -0.55],
    ],
    frame,
    Y,
  )
  panel(g, frame, 0, -1.196, -0.553, 2.66, 0.057)
  panel(g, soot, 0, -1.452, -0.443, 2.67, 0.69)
  panel(g, frame, 0, -1.68, -0.462, 2.66, 0.16)
  g.face(
    [
      [-1.33, 1.26, -0.055],
      [1.33, 1.26, -0.055],
      [1.33, 1.34, -0.61],
      [-1.33, 1.34, -0.61],
    ],
    soot,
    [0, -1, 0],
  )
  panel(g, frame, 0, 1.564, -0.459, 2.66, 0.463)
  g.box(frame, [0, 1.381, -0.532], [2.7, 0.113, 0.19])
  g.box(gasket, [0, 0.11, -0.113], [0.074, 2.35, 0.114])
  panel(g, trim, 0, 0.11, -0.176, 0.048, 2.35)
  panel(g, gasket, 0, -1.032, -0.091, 2.56, 0.048)
  panel(g, gasket, 0, 1.239, -0.091, 2.56, 0.063)
}

// Near eye level, the rain screen reveals cable covers, paired retaining
// screws, an air return, pressure clips and a lit blind motor.
function glazingDetails(g: Shell, region: Region) {
  const sill = region === 'badlands' ? brass : trim
  for (const s of sides) {
    for (const h of [-1.62, 1.61]) bolt(g, s * 1.429, h, -0.471)
    g.box(sill, [s * 1.257, 0.145, -0.094], [0.044, 2.2, 0.087])
    g.box(steel, [s * 1.447, 0.21, -0.48], [0.062, 2.13, 0.056])
    g.box(soot, [s * 1.437, 1.39, -0.49], [0.171, 0.14, 0.081])
    g.box(gasket, [s * 0.996, 1.632, -0.503], [0.418, 0.144, 0.13])
    for (let i = 0; i < 4; i++)
      g.box(trim, [s * (0.88 + 0.081 * i), 1.632, -0.578], [0.027, 0.13, 0.035])
  }
  g.box(sill, [0, 0.761, -0.127], [2.59, 0.057, 0.084])
  g.box(soot, [0, 1.278, -0.324], [2.31, 0.071, 0.163])
  g.box(lantern, [0, 1.238, -0.341], [1.77, 0.018, 0.049])
  g.box(gasket, [0, -1.399, -0.479], [2.26, 0.251, 0.079])
  for (let i = 0; i < 4; i++) g.box(trim, [0, -1.32 - 0.056 * i, -0.512], [2.17, 0.022, 0.052])
}

// One rainscreen attachment rail and the folded return of an insulated
// cassette. A full facade does not require doubled bars around every panel.
function rainScreen(g: Shell, region: Region) {
  const cap = region === 'ice' ? pale : region === 'badlands' ? brass : trim
  g.box(soot, [1.477, 0, -0.107], [0.168, 3.598, 0.183])
  panel(g, cap, 1.477, 0, -0.204, 0.104, 3.59)
  g.box(steel, [1.477, -0.113, -0.196], [0.228, 0.237, 0.093])
  panel(g, gasket, 0, -1.599, -0.077, 3.194, 0.121)
  g.box(cap, [0, -1.507, -0.138], [3.19, 0.092, 0.231])
}

function soffit(g: Shell, region: Region) {
  const liner = region === 'badlands' ? brass : steel
  // The flange, beam and return are oriented by the actual undercroft,
  // including the angled soffits of the glacial terminal.
  g.box(soot, [0, -1.489, -0.138], [3.194, 0.118, 0.272])
  g.box(liner, [0, -1.489, -0.284], [3.196, 0.227, 0.068])
  g.box(graphite, [1.497, 0, -0.072], [0.167, 3.591, 0.133])
  g.box(trim, [1.497, 0, -0.148], [0.061, 3.59, 0.036])
}

function tray(g: Shell, region: Region) {
  const armour = region === 'ice' ? pale : region === 'badlands' ? brass : trim
  // The cable tray runs between consecutive I beams and holds a shielded
  // maintenance light. Aluminium heat spreaders straddle the base rail.
  for (const s of sides) {
    g.box(gasket, [s * 0.294, 0, -0.161], [0.083, 3.6, 0.231])
    g.pipe(armour, [s * 0.111, -1.8, -0.143], [s * 0.111, 1.8, -0.143], 0.071, 7)
    g.box(steel, [0, s * 0.834, -0.273], [0.81, 0.094, 0.103])
    g.box(soot, [0, s * 0.853, -0.389], [0.48, 0.069, 0.193])
    for (const t of sides) bolt(g, s * 0.32, t * 0.834, -0.326)
  }
  g.box(soot, [0, 0, -0.456], [0.579, 1.819, 0.152], 0.018)
  g.box(gasket, [0, 0, -0.519], [0.438, 1.766, 0.074])
  g.box(lantern, [0, 0, -0.565], [0.297, 1.64, 0.034])
  for (let i = -2; i <= 2; i++) g.box(steel, [0, 0.327 * i, -0.586], [0.463, 0.027, 0.049])
}

// A distinct service strip follows the full height of a riser. Every
// coupling lands on a support rail at the same level as the next floor.
function riser(g: Shell, region: Region) {
  const insulated = region === 'ice' ? white : region === 'badlands' ? brass : steel
  g.box(soot, [0, 0, -0.059], [1.47, 3.599, 0.107])
  for (const s of sides) {
    const y = s * 1.12
    g.box(graphite, [0, y, -0.23], [1.47, 0.143, 0.291])
    for (const t of sides) {
      g.box(trim, [t * 0.663, y, -0.24], [0.141, 0.378, 0.141])
      bolt(g, t * 0.66, y, -0.32)
    }
  }
  for (const s of sides) {
    const x = s * 0.29
    g.pipe(insulated, [x, -1.8, -0.37], [x, 1.8, -0.37], 0.169, 10)
    for (const t of sides)
      g.band(trim, [x, 0, -0.37], t * 1.12 - 0.081, t * 1.12 + 0.081, 0.215, 0.167, 0, 10, [
        Y,
        X,
        [0, 0, -1],
      ])
    g.box(pale, [x, 0.27, -0.538], [0.133, 0.287, 0.028])
  }
}

type Surface = {
  lot: Lot
  kind: 'opening' | 'screen' | 'soffit'
  origin: V
  right: V
  up: V
  depth: V
  lower: number
  upper: number
  polygon: V[]
  span: number
  extent: V
}
type Block = { lot: Lot; faces: Surface[] }
type Sample = { face: Surface; p: V; x: number; y: number; mask: number }
type Offer = (face: Surface, p: V, x: number, y: number, distance: number, bucket: number) => void
type Position = [number, number, number]

// A Shell.face fan has one first index across all of its triangles.
// Reconstruct the complete polygon, so a clipped corner does not
// introduce a false diagonal through a whole run of window frames.
function surfaces(batch: Batch, mesh: Mesh, matrices: Float32Array, output: Block[]) {
  if (
    batch.stage !== 'mass' ||
    batch.family === 'equipment' ||
    (batch.family === 'apron' && !batch.alt)
  )
    return
  const pos = mesh.getVerticesData('position'),
    inds = mesh.getIndices(),
    normals = mesh.getVerticesData('normal'),
    coats = mesh.getVerticesData('uv2')
  if (!pos || !inds || !normals || !coats) return
  const faces: { id: number; size: number; glass: boolean }[] = []
  for (let k = 0; k < inds.length - 3;) {
    const id = inds[k],
      kind = Math.round(coats[2 * id + 1])
    let e = k + 3
    while (e < inds.length && inds[e] === id) e += 3
    const size = (e - k) / 3 + 2
    if (
      size >= 4 &&
      size <= 12 &&
      (id + size) * 3 <= pos.length &&
      normals[id * 3 + 1] < 0.56 &&
      (kind < 4 || kind > 8)
    )
      faces.push({ id, size, glass: kind === 1 || kind === 2 || kind === 13 })
    k = e
  }
  for (const [index, lot] of batch.lots.entries()) {
    if (!lot.embedded) continue
    const m = matrices.subarray(index * 16, index * 16 + 16)
    const linear = (x: number, y: number, z: number): V => [
      m[0] * x + m[8] * z,
      m[5] * y,
      m[2] * x + m[10] * z,
    ]
    const vertex = (id: number) =>
      add(linear(pos[id * 3], pos[id * 3 + 1], pos[id * 3 + 2]), [m[12], m[13], m[14]])
    const block: Block = { lot, faces: [] }
    for (const { id, size, glass } of faces) {
      const corners = Array.from({ length: size }, (_, k) => vertex(id + k))
      const [a, b, c] = corners
      const normal = unit(cross(sub(b, a), sub(c, a)))
      const n = 3 * id,
        hint = linear(normals[n], normals[n + 1], normals[n + 2])
      if (dot(hint, normal) < 0) for (let i = 0; i < 3; i++) normal[i] *= -1
      if (normal[1] > 0.32 || corners.some((p) => Math.abs(dot(normal, sub(p, a))) > 0.14)) continue
      const ceiling = normal[1] < -0.32
      const depth = mul(normal, -1),
        right = unit(cross(depth[1] > 0.998 ? Z : Y, depth)),
        up = cross(depth, right)
      const center = mul(corners.reduce(add), 1 / size)
      const [x, z] = lot.block
      if (ceiling ? center[1] < lot.base + 1.27 : dot(sub(center, [x, center[1], z]), normal) < -0.01)
        continue
      const origin = ceiling ? center : add(center, mul(up, (lot.base - 3 - center[1]) / up[1]))
      const polygon = corners.map((p): V => {
        const q = sub(p, origin)
        return [dot(q, right), dot(q, up), 0]
      })
      const lower = Math.min(...polygon.map((v) => v[1])),
        upper = Math.max(...polygon.map((v) => v[1]))
      const span = Math.max(...polygon.map((v) => Math.abs(v[0])))
      if (span * 2 < width || upper - lower < height) continue
      const kind = ceiling ? 'soffit' : glass ? 'opening' : 'screen'
      const extent = [0, 1, 2].map(
        (k) => Math.abs(right[k]) * 1.6 + Math.abs(up[k]) * height * 0.5 + Math.abs(depth[k]) * 0.65,
      ) as V
      block.faces.push({ lot, kind, origin, right, up, depth, polygon, lower, upper, span, extent })
    }
    if (block.faces.length) output.push(block)
  }
}

// Intersect the head and sill with the actual outline. Reuse scratch
// bounds while walking a face to avoid new vectors for every storey.
function interval(polygon: V[], at: number, out: [number, number]) {
  let lo = Infinity,
    hi = -Infinity
  for (let k = 0; k < polygon.length; k++) {
    const a = polygon[k],
      b = polygon[(k + 1) % polygon.length]
    if (a[1] === b[1] || at < Math.min(a[1], b[1]) || at > Math.max(a[1], b[1])) continue
    const u = a[0] + ((b[0] - a[0]) * (at - a[1])) / (b[1] - a[1])
    lo = Math.min(lo, u)
    hi = Math.max(hi, u)
  }
  out[0] = lo
  out[1] = hi
}

// Only the projecting metal disappears. The underlying facade shader
// still paints each window. Measure the reveal, lip or fixing, in metres.
const reveal = { opening: .76, soffit: .39, screen: .5, clip: .235 }
const depthOf = (s: Surface) => s.kind === 'opening' ? reveal.opening : s.kind === 'soffit' ? reveal.soffit : reveal.screen

function sampler(offer: Offer, edge: (s: Surface, maximum: number) => number) {
  const a: [number, number] = [0, 0],
    b: [number, number] = [0, 0]
  const point: V = [0, 0, 0], q: V = [0, 0, 0]
  return (s: Surface, eye: Position, far: number) => {
    // Intersect only the part of a wall that can still displace a slot.
    // The grid tests the whole sill and jamb against the circular chord,
    // so keep a full half-step outside the final eligible pane centre.
    const hz = s.kind === 'soffit' ? height : height / s.up[1]
    const range = Math.min(reach(depthOf(s)), edge(s, far) + Math.max(width, hz) * .5 + .001)
    q[0] = eye[0] - s.origin[0]
    q[1] = eye[1] - s.origin[1]
    q[2] = eye[2] - s.origin[2]
    const d = -dot(q, s.depth)
    if (d < -0.2 || d > range) return
    const ox = dot(q, s.right),
      oy = dot(q, s.up)
    if (Math.abs(ox) > s.span + range || oy < s.lower - range || oy > s.upper + range) return
    const [cx, cz, u, v, h] = s.lot.block,
      [hx, hy, hw] = s.extent
    const first = Math.ceil(Math.max(s.lower, oy - range) / hz),
      last = Math.floor(Math.min(s.upper, oy + range) / hz)
    const square = range * range - d * d
    for (let j = first; j < last; j++) {
      const y = (j + 0.5) * hz,
        sy = (y - oy) ** 2
      if (sy > square) continue
      const chord = Math.sqrt(square - sy)
      interval(s.polygon, y - height * 0.499, a)
      interval(s.polygon, y + height * 0.499, b)
      const left = Math.ceil(Math.max(a[0], b[0], ox - chord) / width),
        right = Math.floor(Math.min(a[1], b[1], ox + chord) / width)
      const bx = s.origin[0] + s.up[0] * y,
        by = s.origin[1] + s.up[1] * y,
        bz = s.origin[2] + s.up[2] * y
      if (by + hy > s.lot.base + h || by - hy < s.lot.base - 3.42) continue
      for (let i = left; i < right; i++) {
        const x = (i + 0.5) * width,
          px = bx + s.right[0] * x,
          pz = bz + s.right[2] * x
        if (Math.abs(px - cx) + hx > u || Math.abs(pz - cz) + hw > v) continue
        const distance = Math.sqrt(d * d + (x - ox) ** 2 + sy)
        const bucket = Math.min(rings - 1, Math.floor((rings - 1) * distance / far))
        point[0] = px
        point[1] = by + s.right[1] * x
        point[2] = pz
        offer(s, point, i, j, distance, bucket)
      }
    }
  }
}

function layer(
  root: TransformNode,
  mat: ShaderMaterial,
  name: string,
  region: Region,
  capacity: number,
  draw: (g: Shell, r: Region) => void,
) {
  const g = new Shell(true)
  draw(g, region)
  const mesh = uploadShell(g, 'District • ' + name, root, root.getScene(), mat)
  wallStreams(mesh)
  markReturns(mesh)
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.metadata = { skipRadiance: true }
  const transform = new Float32Array(capacity * 16),
    marks = new Float32Array(capacity * 4)
  mesh.thinInstanceSetBuffer('matrix', transform, 16, false)
  mesh.thinInstanceSetBuffer('stamp', marks, 4, false)
  const publish = districtRows(mesh, transform, marks)
  // A pane and its projecting hardware can have different visibility.
  // Select each in its own draw order before filling the instance rows.
  const order = panelOrder(capacity), slots: Sample[] = []
  const part = draw === riser ? -10 : draw === rainScreen ? -11 : draw === soffit ? -12 : draw === tray ? -13 : -4
  function offer(face: Surface, p: V, x: number, y: number, distance: number, bucket: number) {
    const size = draw === glazingDetails ? reveal.clip : depthOf(face)
    const mask = coverage(0, stays(size, distance))
    if (!mask) return
    const index = order.take(bucket)
    if (index < 0) return
    const row = slots[index]
    if (!row) {
      slots[index] = { face, p: [...p], x, y, mask }
      return
    }
    row.face = face
    row.p[0] = p[0]
    row.p[1] = p[1]
    row.p[2] = p[2]
    row.x = x
    row.y = y
    row.mask = mask
  }
  function writeVector(p: V, k: number) {
    transform[k] = p[0]
    transform[k + 1] = p[1]
    transform[k + 2] = p[2]
  }
  function stamp(index: number, at: number) {
    const { p, face, x, y, mask } = slots[index]
    marks[at * 4] = marks[at * 4 + 1] = 0
    stampCoverage(marks, at, mask)
    const k = at * 16
    writeVector(face.right, k)
    writeVector(face.up, k + 4)
    writeVector(face.depth, k + 8)
    writeVector(p, k + 12)
    transform[k + 15] = 1
    marks[at * 4 + 2] = (face.lot.tint + 0.071521 * (x + 151) + 0.6131 * (y + 151)) % 1
    marks[at * 4 + 3] = part
  }
  return {
    reset: order.reset,
    offer,
    edge(maximum: number) {
      return (order.limit() + 1) * maximum / (rings - 1)
    },
    reveal() {
      publish(order.visit(stamp), 0, 0)
    },
  }
}

export function mechanical(root: TransformNode, mat: ShaderMaterial, region: Region) {
  const walls: Block[] = []
  const window = layer(root, mat, 'Pressure glazing', region, 1480, opening)
  const clips = layer(root, mat, 'Glazing fasteners', region, 180, glazingDetails)
  const sheet = layer(root, mat, 'Rain screen', region, 690, rainScreen)
  const pipes = layer(root, mat, 'Service risers', region, 76, riser)
  const roof = layer(root, mat, 'Soffit channels', region, 420, soffit)
  const lamps = layer(root, mat, 'Suspended service lights', region, 24, tray)
  const layers = [window, clips, sheet, pipes, roof, lamps]
  let clipRange = 0
  const sample = sampler((face, p, x, y, d, bucket) => {
    if (face.kind === 'opening') {
      window.offer(face, p, x, y, d, bucket)
      if (d < clipRange) clips.offer(face, p, x, y, d, bucket)
    } else if (face.kind === 'soffit') {
      roof.offer(face, p, x, y, d, bucket)
      if ((x + 1) % 3 === 0 && y % 3 === 0) lamps.offer(face, p, x, y, d, bucket)
    } else {
      sheet.offer(face, p, x, y, d, bucket)
      if ((x + 2) % 11 === 0) pipes.offer(face, p, x, y, d, bucket)
    }
  }, (face, far) => {
    if (face.kind === 'opening') return Math.max(window.edge(far), Math.min(clipRange, clips.edge(far)))
    if (face.kind === 'soffit') return Math.max(roof.edge(far), lamps.edge(far))
    return Math.max(sheet.edge(far), pipes.edge(far))
  })
  let last: Position = [Infinity, Infinity, Infinity], lens = 0
  return {
    collect: (batch: Batch, mesh: Mesh, matrices: Float32Array) =>
      surfaces(batch, mesh, matrices, walls),
    update(eye: Position) {
      const range = reach(reveal.opening)
      const step = Math.min(1.5, range / 110)
      if (lens === grain() && (last[0] - eye[0]) ** 2 + (last[1] - eye[1]) ** 2 + (last[2] - eye[2]) ** 2 < step * step) return
      lens = grain()
      clipRange = reach(reveal.clip)
      last = [...eye]
      for (const group of layers) group.reset()
      for (const { lot, faces } of walls) {
        const [x, z, u, v, h] = lot.block
        if (
          Math.abs(x - eye[0]) > u + range ||
          Math.abs(z - eye[2]) > v + range ||
          eye[1] < lot.base - 3.42 - range ||
          eye[1] > lot.base + h + range
        )
          continue
        for (const face of faces) sample(face, eye, range)
      }
      for (const group of layers) group.reveal()
    },
  }
}
