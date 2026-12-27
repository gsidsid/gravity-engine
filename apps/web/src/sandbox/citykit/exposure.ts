import type { PortTheme } from '../berths/reserve'
import type { Coating, V } from '../vessel/geometry'

// Broad, metre-space soiling in the vertex paint. Leave the micro-pitting,
// grain, rain streaks and specular highlights to the port's stock shader.
// A local field keeps every shared corner the same colour, independent of
// builder order, tessellation, placement, bed elevation and detail mode.
function field(x: number, y: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = x - i, v = y - j
  const s = u*u*(3-2*u), t = v*v*(3-2*v)
  const p = Math.imul(35771,i) + Math.imul(74293,j) + seed
  const a = cell(p), b = cell(p+35771), c = cell(p+74293), d = cell(p+110064)
  const k = a + s * (b-a)
  return k + t * ((c + s * (d-c)) - k)
}
function cell(p: number) {
  const n = Math.imul(p ^ (p >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 11)) & 65535) / 65535
}
const clamp = (v: number) => Math.min(1, Math.max(0,v))
const channel = (c: number) => Math.max(0, Math.min(255, Math.round(c)))

export function exposure(theme: PortTheme, id: string) {
  const coast = theme === 'alpine', cold = theme === 'ice'
  const soil = coast ? [54,49,41] : cold ? [118,128,130] : [124,86,58]
  let seed = 413
  for (let i=0; i<id.length; i++) seed = (seed * 37 + id.charCodeAt(i)) & 0xffff
  // Fabric.vertex copies immediately into its numeric arrays. Reuse one
  // temporary triplet per draw. Never recolour a caller's palette in place.
  const out: [number, number, number] = [0,0,0]
  return (paint: Coating, p: V, n: V): Coating => {
    const stock = paint[2]
    if (stock < 64 || stock > 74 || stock === 70 || stock === 71) return paint
    const x=p[0], y=p[1], z=p[2]
    // The slow wash follows horizontal surfaces. Narrow gravity streaks
    // break up vertically facing parts, especially below the wheel line.
    const wash = field(2.54*x+.68*y, 2.03*z-1.38*y, seed)
    const drain = field(17.2*x-14.5*z, 1.17*y+.97*z, seed+577)
    const up = Math.max(0,n[1]), wall = 1 - Math.abs(n[1])
    const foot = clamp(1 - (y + .12*wash - .07*drain) / .38)
    const mist = clamp((drain - .45) * 2.4) * wall
    const hard = stock === 65 || stock === 66
    const cloth = stock === 73 || stock === 74
    const film = (cloth ? .54 : 1) *
      (.024 + .08*foot + .105*mist + .064*up) * (.37+wash)
    const rgb = paint[0], r = rgb >>> 16, g = (rgb >>> 8) & 255, b = rgb & 255
    const value = .24*r + .63*g + .13*b
    // Loss of pigment in the binding, oil below the housings and silt
    // on ledges. Keep legibility of dark cables, controls and rubber.
    const chalk = (cloth ? .06 : hard ? .05 : .143) * (.85+wash*.44)
    const attenuation = clamp(value/103) * (cloth ? .45 : 1) *
      (.045 + .118*wash + .116*foot + .141*mist + .034*Math.max(0,-n[1]))
    const weight = (1 - attenuation) * (1 - film)
    const base = value * chalk * weight, color = (1 - chalk) * weight
    out[0] = (channel(base+r*color+soil[0]*film) << 16) |
      (channel(base+g*color+soil[1]*film) << 8) | channel(base+b*color+soil[2]*film)
    const wet = coast ? mist*.063 : 0
    out[1] = Math.min(.966,paint[1] + (.038+.38*film+.072*wash-wet)*(cloth?.47:1))
    out[2] = stock
    return out
  }
}
