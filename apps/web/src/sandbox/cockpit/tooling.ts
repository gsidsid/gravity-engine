import {
  Panel,
  add,
  mul,
  dot,
  sub,
  cross,
  normalize,
  type Corner,
  type Coating,
  type V,
} from './fabrication'

type Shoulder = [distance: number, rise: number, material: Coating, smooth?: boolean]

// Build a perpendicular frame at each point along a closed planar rim.
// Rounded returns are tangent to the straight sides. Distance is measured
// along each side from the theoretical corner to the start of the curve.
export function contour(points: Corner[], distance: number | number[], steps = 5) {
  return points.flatMap(([x, y], i) => {
    const to = ([u, v]: Corner): Corner => {
      const r = Math.hypot(u - x, v - y)
      const d = Math.min(typeof distance === 'number' ? distance : distance[i], r * 0.46) / r
      return [x + (u - x) * d, y + (v - y) * d]
    }
    const [a, b] = to(points[(i + points.length - 1) % points.length])
    const [c, d] = to(points[(i + 1) % points.length])
    return Array.from({ length: steps + 1 }, (_, j): Corner => {
      const t = j / steps,
        s = 1 - t
      return [s * s * a + 2 * t * s * x + t * t * c, s * s * b + 2 * t * s * y + t * t * d]
    })
  })
}

// A formed reveal rather than a stack of increasingly large blocks.
// One cross section describes the seat, the recess and its retaining land.
// The bevel normal interpolates only at shoulders explicitly marked soft.
export class Rim {
  readonly joins: { x: number; y: number; outward: V }[]
  constructor(
    readonly panel: Panel,
    hull: Corner[],
  ) {
    const [u, v] = panel.axes
    const n = hull.length
    const area = hull.reduce(
      (a, [x, y], i) => a + x * hull[(i + 1) % n][1] - y * hull[(i + 1) % n][0],
      0,
    )
    const sides = hull.map(([x, y], i) => {
      const [a, b] = hull[(i + 1) % n]
      return mul(normalize(add(mul(u, b - y), mul(v, x - a))), Math.sign(area))
    })
    this.joins = hull.map(([x, y], i) => {
      const a = sides[(i + n - 1) % n],
        b = sides[i]
      return { x, y, outward: mul(add(a, b), 1 / Math.max(0.01, 1 + dot(a, b))) }
    })
  }
  point(j: number, offset: number, depth: number) {
    const { x, y, outward } = this.joins[j]
    return add(this.panel.at(x, y, depth), mul(outward, offset))
  }
  face(material: Coating, z: number) {
    this.panel.bed.g.face(
      this.joins.map(({ x, y }) => this.panel.at(x, y, z)),
      material,
      this.panel.axes[2],
    )
  }
  form(start: Corner, profile: Shoulder[], emitter = -1) {
    const panel = this.panel,
      front = panel.axes[2],
      g = panel.bed.g
    const n = this.joins.length
    const rings = [start, ...profile].map(([r, z]) => this.joins.map((_, j) => this.point(j, r, z)))
    const normals = profile.map(([r, z], i) => {
      const [a, b] = i ? profile[i - 1] : start
      return this.joins.map(({ outward }) => normalize(add(mul(outward, b - z), mul(front, r - a))))
    })
    for (let i = 0; i < profile.length; i++) {
      const [, , paint, blend] = profile[i]
      const base = g.pos.length / 3
      const ns = normals[i]
      for (let j = 0; j < n; j++) {
        const a = ns[j],
          c = blend && i + 1 < profile.length ? normalize(add(a, normals[i + 1][j])) : a
        const b = i && profile[i - 1][3] ? normalize(add(a, normals[i - 1][j])) : a
        // Screen housings carry their light source and distance from
        // the visible opening. All other hardware keeps the default UV.
        const source = emitter < 0 ? -1 : -10 - emitter
        g.vertex(rings[i][j], b, paint, source, i ? profile[i - 1][0] : start[0])
        g.vertex(rings[i + 1][j], c, paint, source, profile[i][0])
        const k = (j + 1) % n
        const u = base + 2 * j,
          v = base + 2 * k
        const normal = cross(sub(rings[i + 1][j], rings[i][j]), sub(rings[i][k], rings[i][j]))
        if (dot(normal, a) < 0) g.idx.push(u, u + 1, v, v, u + 1, v + 1)
        else g.idx.push(u, v, u + 1, v, v + 1, u + 1)
      }
    }
  }
}

// A section carried laterally along a radiused station line. Derivatives
// used by the normals are the analytic station tangents, so the glare
// shield's specular reflection continues uninterrupted around the bends.
export function arch(panel: Panel, stations: V[], profile: Shoulder[], under = false) {
  const g = panel.bed.g
  const [X, Y, Z] = panel.axes
  function slope(i: number) {
    const [a, b, c] = stations[Math.max(0, i - 1)]
    const [x, y, z] = stations[Math.min(stations.length - 1, i + 1)]
    return [(y - b) / (x - a), (z - c) / (x - a)]
  }
  const curve = stations.slice(1).flatMap(([x, y, z], i) => {
    const [a, b, c] = stations[i]
    const [by, bz] = slope(i),
      [ey, ez] = slope(i + 1)
    return Array.from({ length: i === stations.length - 2 ? 5 : 4 }, (_, j) => {
      const t = j / 4,
        u = 1 - t,
        d = x - a
      const point = (l: number, r: number, m: number, n: number) =>
        u * u * (1 + 2 * t) * l + t * t * (1 + 2 * u) * r + t * u * (u * m - t * n) * d
      const change = (l: number, r: number, m: number, n: number) =>
        (6 * t * u * (r - l)) / d + u * (1 - 3 * t) * m + t * (3 * t - 2) * n
      const center = panel.at(a + t * d, point(b, y, by, ey), point(c, z, bz, ez))
      const tangent = normalize(add(X, add(mul(Y, change(b, y, by, ey)), mul(Z, change(c, z, bz, ez)))))
      return { center, tangent }
    })
  })
  const rings = profile.map(([u, v]) =>
    curve.map(({ center }) => add(center, add(mul(Y, u), mul(Z, v)))),
  )
  const normals = profile.slice(1).map(([u, v], i) => {
    const edge = add(mul(Y, u - profile[i][0]), mul(Z, v - profile[i][1]))
    return curve.map(({ tangent }) => mul(normalize(cross(edge, tangent)), under ? -1 : 1))
  })
  for (let i = 0; i < normals.length; i++) {
    const paint = profile[i + 1][2]
    for (let j = 0; j < curve.length; j++) {
      const a = normals[i][j]
      const b = i && profile[i][3] ? normalize(add(a, normals[i - 1][j])) : a
      const c = i + 1 < normals.length && profile[i + 1][3] ? normalize(add(a, normals[i + 1][j])) : a
      const k = g.vertex(rings[i][j], b, paint)
      g.vertex(rings[i + 1][j], c, paint)
      if (!j) continue
      if (under) g.idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
      else g.idx.push(k - 2, k, k - 1, k, k + 1, k - 1)
    }
  }
}
