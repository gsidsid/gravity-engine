import { buildingClearance, local, type Grade, type Neighbourhood } from './survey'

type Point = {
  x: number
  z: number
  grade: number
  road: number
  plot: number
  free: number
  crossing: number
}
type Plane = 'road' | 'plot' | 'free'

function blend(a: Point, b: Point, t: number): Point {
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    grade: a.grade + (b.grade - a.grade) * t,
    road: a.road + (b.road - a.road) * t,
    plot: a.plot + (b.plot - a.plot) * t,
    free: a.free + (b.free - a.free) * t,
    crossing: a.crossing + (b.crossing - a.crossing) * t,
  }
}

// Clip the road side, land side and occupied side independently. Between a
// curbside stop and its lane the entire strip can be narrower than a sample.
function clip(points: Point[], plane: Plane) {
  let n = 0
  for (const p of points) if (p[plane] >= 0) n++
  if (n === points.length) return points
  const q: Point[] = []
  if (!n) return q
  let a = points[points.length - 1]
  for (const b of points) {
    if (a[plane] < 0 !== b[plane] < 0) q.push(blend(a, b, a[plane] / (a[plane] - b[plane])))
    if (b[plane] >= 0) q.push(b)
    a = b
  }
  return q
}

function contactHeight(p: Point) {
  const ramp = Math.max(0, Math.min(1, p.crossing))
  // 171 mm matches the existing pressure-lock tread. 2.1 m of run
  // brings a chair or trolley down flush with the adjacent asphalt.
  return p.grade + 0.171 - 0.159 * ramp * Math.max(0, 1 - p.road / 2.1)
}
const keyPitch = 65536
const tile = 7
const band = 2.353

// A swept footway runs beside the actual local roads, joining doors, garden
// approaches and connecting paths into the same surface. Mesh only occupied
// cells. No opaque district base and no intersecting slabs at T junctions.
export function* lay(d: Neighbourhood, terrain: Grade) {
  const { site, streets, doors, trails, features } = d
  const cells = new Set<number>()
  const cover = (x: number, z: number, w: number, l = w) => {
    const a = Math.floor((x - w) / tile),
      b = Math.floor((x + w) / tile)
    const c = Math.floor((z - l) / tile),
      e = Math.floor((z + l) / tile)
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) cells.add(i + keyPitch * j)
  }
  for (const { a, b, half } of streets) {
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / tile))
    for (let i = 0; i <= k; i++)
      cover(a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k, half + band + tile * 0.55)
  }
  for (const { a } of trails) cover(...a, 4.267)
  for (const door of doors) cover(...local(door, 0, -5.81), 13.96)
  for (const f of features) cover(f.x, f.z, f.half[0] + 1.7)
  const ribbons = streets.concat(trails)
  const coords = ribbons.map((o, i) => {
    const dx = o.b[0] - o.a[0],
      dz = o.b[1] - o.a[1]
    return {
      x: o.a[0],
      z: o.a[1],
      dx,
      dz,
      inv: 1 / (dx * dx + dz * dz),
      reach: o.half + (i < streets.length ? band : 0),
    }
  })
  function sample(x: number, z: number): Point {
    let margin = -1000,
      crossing = -3
    for (const line of coords) {
      const s = x - line.x,
        t = z - line.z
      const f = Math.max(0, Math.min(1, (s * line.dx + t * line.dz) * line.inv))
      const dx = s - f * line.dx,
        dz = t - f * line.dz
      margin = Math.max(margin, line.reach - Math.sqrt(dx * dx + dz * dz))
    }
    for (const door of doors) {
      const dx = x - door.x,
        dz = z - door.z
      const u = door.c * dx - door.s * dz,
        v = door.s * dx + door.c * dz
      const extension = u > 0 ? door.right : door.left
      const edge = extension - Math.abs(u),
        depth = 7.921 + v
      const width = Math.min(edge, depth, -4.108 - v, 0.707 * (depth + edge - 0.75))
      margin = Math.max(margin, width)
      // Drop only the part of the kerb actually meeting a pedestrian
      // approach, leaving a full-height planted edge elsewhere.
      const side = Math.min(edge + 1, 2.211 - Math.abs(v + 6.283))
      crossing = Math.max(crossing, side)
    }
    for (const f of features) {
      const dx = x - f.x,
        dz = z - f.z
      const u = f.c * dx - f.s * dz,
        v = f.s * dx + f.c * dz
      const a = f.half[0] - Math.abs(u),
        b = f.half[1] - Math.abs(v)
      const bevel = v > 0 ? 1.963 : f.use === 'garden' ? 3.384 : 1.617
      margin = Math.max(margin, Math.min(a, b, (a + b - bevel) * 0.7071))
    }
    return {
      x,
      z,
      grade: terrain.height(x, z) - site.base + 3,
      road: terrain.edge(x, z) - 0.094,
      plot: margin,
      free: buildingClearance(site, x, z) - 0.014,
      crossing,
    }
  }
  const cache = new Map<number, Point>()
  function lookup(x: number, z: number) {
    const key = x + keyPitch * z
    let point = cache.get(key)
    if (!point) {
      point = sample(x, z)
      cache.set(key, point)
    }
    return point
  }
  const positions: number[] = [],
    attributes: number[] = [],
    normals: number[] = [],
    indices: number[] = []
  const top = new Map<Point, number>()
  function vertex(p: Point, y: number, nx: number, ny: number, nz: number) {
    const id = positions.length / 3
    positions.push(p.x - site.x, y, p.z - site.z)
    attributes.push(p.road, p.plot, p.crossing, Math.min(p.free, 12))
    normals.push(nx, ny, nz)
    return id
  }
  function share(p: Point) {
    let id = top.get(p)
    if (id === undefined) {
      id = vertex(p, contactHeight(p), 0, 1, 0)
      top.set(p, id)
    }
    return id
  }
  function surface(a: Point, b: Point, c: Point) {
    if (
      (a.plot < 0 && b.plot < 0 && c.plot < 0) ||
      (a.road < 0 && b.road < 0 && c.road < 0) ||
      (a.free < 0 && b.free < 0 && c.free < 0)
    )
      return
    const p = clip(clip(clip([a, b, c], 'road'), 'free'), 'plot')
    if (p.length < 3) return
    const base = share(p[0])
    let last = share(p[1])
    for (let i = 2; i < p.length; i++) {
      const row = share(p[i])
      indices.push(base, last, row)
      last = row
    }
    let v = p[p.length - 1]
    for (const w of p) {
      const bound =
        (v.road < 0.0001 && w.road < 0.0001) ||
        (v.free < 0.0001 && w.free < 0.0001) ||
        (v.plot < 0.0001 && w.plot < 0.0001)
      if (bound) {
        const dx = w.x - v.x,
          dz = w.z - v.z,
          length = Math.hypot(dx, dz)
        if (length > 0.0001) {
          const x = dz / length,
            z = -dx / length
          const j = vertex(v, contactHeight(v), x, 0, z)
          vertex(v, v.grade - 0.108, x, 0, z)
          vertex(w, w.grade - 0.108, x, 0, z)
          vertex(w, contactHeight(w), x, 0, z)
          indices.push(j, j + 1, j + 2, j, j + 2, j + 3)
        }
      }
      v = w
    }
  }
  let count = 0
  for (const key of cells) {
    if (++count % 12 === 0) yield
    const k = Math.round(key / keyPitch)
    const ox = (key - k * keyPitch) * tile,
      oz = k * tile
    for (let j = oz; j < oz + tile; j++)
      for (let i = ox; i < ox + tile; i++) {
        const a = lookup(i, j),
          b = lookup(i + 1, j),
          c = lookup(i, j + 1),
          e = lookup(i + 1, j + 1)
        surface(a, b, c)
        surface(b, e, c)
      }
  }
  return { positions, attributes, normals, indices }
}
