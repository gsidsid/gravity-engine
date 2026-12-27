import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'
import { substanceOf } from '../../light/stock'

/**
 * Establish a metric frame on the actual flat piece, including changes of
 * pitch on a folded cover. This is local to buildings. The integer in -u
 * still decodes to Fabric's original substrate, positive v above the atlas
 * identifies a construction face. Glass, sheet artwork, small fixtures,
 * service labels, lathed parts and custom vertex masks pass through.
 *
 * The existing UV buffer is enough. No per-instance material or extra draw.
 */
export function buildingWorks(w: Works, theme: PortTheme): Works {
  const source = w.g
  const g: typeof source = Object.create(source)
  const zone = theme === 'ice' ? 5 : theme === 'badlands' ? 6 : 4
  // p -> two local distances. Roof u is parallel to the ridge. Wall v is
  // uphill. A diagonal cut gets real width, never its smaller X projection.
  let ux = 0, uz = 0, vx = 0, vy = 0, vz = 0
  let left = 0, low = 0, across = 0, rise = 0, tag = 0
  function map(points: V[], out: V) {
    // Most emitted polygons are sub-metre pieces. Reject them before
    // computing a frame. This also disallows zero-area sections.
    const a = points[0]
    let span = 0
    for (let i = 1; i < points.length; ++i) {
      const p = points[i]
      span = Math.max(span, Math.abs(p[0]-a[0]), Math.abs(p[1]-a[1]), Math.abs(p[2]-a[2]))
    }
    if (span < 1.23) return false
    const [x, y, z] = out, d = Math.hypot(x,z)
    const h = Math.hypot(y,d)
    if (h < .0001 || y < -.68*h) return false
    if (d < .0001) {
      ux = 1; uz = 0; vx = 0; vy = 0; vz = 1
    } else {
      ux = z/d; uz = -x/d
      vx = uz*y/h; vy = d/h; vz = -ux*y/h
    }
    let right = -Infinity, high = -Infinity
    left = low = Infinity
    for (const p of points) {
      const u = ux*p[0] + uz*p[2]
      const v = vx*p[0] + vy*p[1] + vz*p[2]
      left = Math.min(left, u); right = Math.max(right, u)
      low = Math.min(low, v); high = Math.max(high, v)
    }
    if (right-left < .48 || high-low < .48 || (high-low)*(right-left) < 1.67) return false
    across = .8/(right-left)
    rise = .8/(high-low)
    return true
  }
  g.face = function(points, paint, out, normals, decal) {
    const stock = paint[2]
    const panel = (stock === 74 || stock === 72 || stock === 68 || stock === 64 ||
      stock === 65 || stock === 69) && !normals && (decal ?? -1) < 0 && map(points,out)
    if (!panel) return source.face.call(this,points,paint,out,normals,decal)
    tag = -1 - substanceOf(paint[0])
    source.face.call(this,points,paint,out,normals,decal)
    tag = 0
  }
  g.vertex = function(p, n, paint, u = -1, v = -1) {
    if (tag && u === -1 && v === -1) {
      const a = (ux*p[0] + uz*p[2] - left)*across
      const b = (vx*p[0] + vy*p[1] + vz*p[2] - low)*rise
      // Leave the central control value of -1 alone: Fabric assigns the
      // matching substance to that exact value. All offsets stay in ±.4.
      return source.vertex(p,n,paint,tag+.4-a,zone+.1+b)
    }
    return source.vertex(p,n,paint,u,v)
  }
  // The upload reads heated ranges on the owning Works. Inherited
  // methods would otherwise create a private list on this drawing.
  return Object.create(w,{g:{value:g},heatedFloor:{value:w.heatedFloor.bind(w)}})
}
