import { specify } from '../letterpress/measure'
import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Coating, V } from '../../vessel/geometry'
import { finish } from '../../frontage/stock'
import { metal } from '../../port/metalwork'
import { substanceOf } from '../../light/stock'
import { displayZone } from '../fitout/openings'

// The inlay's blank atlas cell identifies the manufacturing process, not
// a rubber sheet. Supply the missing substrate without changing its pigment,
// guidance mask, lamp sockets or occupancy of the common touchdown plane.
const substrate: Record<number, Coating> = {
  [finish.plate]: metal.grit(),
  [finish.extrusion]: metal.satin(),
  [finish.machined]: metal.turned(),
  [finish.paint]: metal.enamel(),
  [finish.nonslip]: metal.grit(),
  [finish.drainage]: metal.carbon(),
  [finish.refractory]: metal.ceramic(),
  [finish.thermal]: metal.carbon(),
  [finish.optic]: metal.optic(),
  [finish.edge]: metal.satin(),
  [finish.mooring]: metal.satin(),
  [finish.carrier]: metal.grit(),
  [finish.signal]: metal.ceramic(),
}

/** Only the command apron has this survey. A negative height outside the
 * city roof atlas identifies its weather zone. Width remains the uploaded
 * de-icing flag. All levels share the same metric coordinates. */
export function terminalFloor(w: Works, theme: PortTheme, draw: () => void) {
  const first = w.uniforms.length
  draw()
  finishTerminalFloor(w, theme, first)
}

// Streaming callers remember the start of the flight deck before any
// yield. Install one stock writer after the last surface cell is drawn.
export function finishTerminalFloor(w: Works, theme: PortTheme, first: number) {
  // Upload consumes these groups before it assembles portFace.
  const groups = w.uniforms.slice(first)
  const previous = w.chartStock
  const zone = theme === 'ice' ? -9 : theme === 'badlands' ? -10 : -8
  w.chartStock = (p, stock) => {
    previous?.(p, stock)
    for (const [start, end, process] of groups) {
      const material = substrate[process]
      if (!material) continue
      for (let j = 4*start; j < 4*end; j += 4) {
        if (stock[j+1] || stock[j] > 0) continue
        stock[j+1] = zone
        if (!stock[j+2]) {
          stock[j+2] = material[2]
          stock[j+3] = material[1]
        }
      }
    }
  }
}

/**
 * Establish a metric frame on the actual flat piece, including changes of
 * pitch on a folded cover. This is local to buildings. The integer in -u
 * still decodes to Fabric's original substrate, positive v above the atlas
 * identifies a construction face. Tag architectural display glass on a
 * second chart. Artwork, small fixtures and custom masks pass through.
 *
 * The existing UV buffer is enough. No per-instance material or extra draw.
 */
export function buildingWorks(w: Works, theme: PortTheme, displayGlass = true): Works {
  const source = w.g
  const g: typeof source = Object.create(source)
  const zone = theme === 'ice' ? 5 : theme === 'badlands' ? 6 : 4
  // p -> two local distances. Roof u is parallel to the ridge. Wall v is
  // uphill. A diagonal cut gets real width, never its smaller X projection.
  let ux = 0, uz = 0, vx = 0, vy = 0, vz = 0
  let left = 0, low = 0, across = 0, rise = 0, tag = 0
  function map(points: V[], normal: V) {
    // Most emitted polygons are sub-metre pieces. Reject them before
    // computing a frame. This also disallows zero-area sections.
    const a = points[0]
    let span = 0
    for (let i = 1; i < points.length; ++i) {
      const p = points[i]
      span = Math.max(span, Math.abs(p[0]-a[0]), Math.abs(p[1]-a[1]), Math.abs(p[2]-a[2]))
    }
    if (span < 1.23) return false
    const [x, y, z] = normal, d = Math.hypot(x,z)
    const h = Math.hypot(y,d)
    if (h < .0001) return false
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
  let candidate: V[] | undefined
  let chart = zone
  g.face = function(points, paint, out, normals, decal) {
    const stock = paint[2]
    const panel = (stock === 74 || stock === 72 || stock === 68 || stock === 64 ||
      stock === 65 || stock === 69 || (displayGlass && stock === 71)) && !normals && (decal ?? -1) < 0
    if (!panel) return source.face.call(this,points,paint,out,normals,decal)
    // The winding hint on a loft points roughly outwards. Use the actual
    // face normal computed by Shell so bevels get perpendicular mill axes.
    candidate = points
    source.face.call(this,points,paint,out,normals,decal)
    tag = 0
    chart = zone
    candidate = undefined
  }
  g.vertex = function(p, n, paint, u = -1, v = -1) {
    if (candidate) {
      if (map(candidate,n)) {
        if (paint[2] === 71) {
          chart = displayZone(candidate,n,zone,ux,uz,left,low,across,rise)
          if (chart) tag = -7
        } else tag = -1 - substanceOf(paint[0])
      }
      candidate = undefined
    }
    if (tag && u === -1 && v === -1) {
      const a = (ux*p[0] + uz*p[2] - left)*across
      const b = (vx*p[0] + vy*p[1] + vz*p[2] - low)*rise
      // Leave the central control value of -1 alone: Fabric assigns the
      // matching substance to that exact value. All offsets stay in ±.4.
      return source.vertex(p,n,paint,tag+.4-a,chart+.1+b)
    }
    return source.vertex(p,n,paint,u,v)
  }
  // Upload and the roof survey both use the owning Works. Forward through
  // the same owner even if fitOut or a shop takes a second view of this one.
  // All stock writers (including siblings) must see the latest callback.
  return specify(Object.create(w,{
    g:{value:g},
    heatedFloor:{value:w.heatedFloor.bind(w)},
    chartStock:{
      get:()=>w.chartStock,
      set:(write:Works['chartStock'])=>{w.chartStock=write},
    },
  }),theme)
}
