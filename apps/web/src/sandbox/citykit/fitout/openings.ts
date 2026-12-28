import type { V } from '../../vessel/geometry'

// The Works face writer leaves atlas sheets and optical inserts alone.
// Broad outward-facing stock glass is the architectural glazing in the
// older models. Record a rectangle in the otherwise unused part of UV1.
// -7 keeps the ordinary glass substrate if a renderer ignores the chart.
// v 7/8/9 is a shopfront, 10/11/12 a ribbon or a multi-storey light well.
export const shopPitch = 3.258

export function displayZone(
  points: V[], n: V, zone: number, ux: number, uz: number,
  left: number, low: number, across: number, rise: number,
) {
  if (points.length !== 4 || Math.abs(n[1]) > .0001 || across > .8/1.95 || rise > .8/1.36)
    return 0
  // Check all four corners. Reject chamfers and diagonal cuts instead
  // of building a fictitious rectangular room behind a clipped panel.
  let corners = 0, plane = 0
  for (const [x,y,z] of points) {
    const u = (ux*x+uz*z-left)*across
    const v = (y-low)*rise
    if (Math.min(Math.abs(u),Math.abs(u-.8)) > .0001 ||
        Math.min(Math.abs(v),Math.abs(v-.8)) > .0001) return 0
    corners |= 1 << ((u>.4 ? 1 : 0)+(v>.4 ? 2 : 0))
    plane += x*n[0]+z*n[2]
  }
  // One surface of a solid glazing slab faces the back of the shop.
  // It must not contribute a second bank of inward-pointing room lights.
  if (corners !== 15 || plane < .2) return 0
  return zone + (low < 8.8 && rise >= .8/6.6 ? 3 : 6)
}

// Shell.box, loft and hand-cut faces begin at different corners. Recover
// [upper left, upper right, lower left] in exterior view. Float32-safe.
export function displayCorners(uv: ArrayLike<number>, i: number) {
  let ul = -1, ur = -1, ll = -1, lr = -1
  const zone = Math.floor(uv[2*i+1])
  if (zone < 7 || zone > 12) return
  for (let k=0; k<4; k++) {
    const u = -uv[(i+k)*2]-7, v = uv[(i+k)*2+1]-zone-.5
    if (Math.abs(Math.abs(u)-.4) > .001 || Math.abs(Math.abs(v)-.4) > .001) return
    if (u<0) {
      if (v>0) ul = k
      else ll = k
    } else {
      if (v>0) ur = k
      else lr = k
    }
  }
  if (Math.min(ul,ur,ll,lr) >= 0) return { ul, ur, ll, shop: zone<10 }
}
