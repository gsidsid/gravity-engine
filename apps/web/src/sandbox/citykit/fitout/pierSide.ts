import type { Bearing } from './supports'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'

// The shell's front is +Z. Work in a cheek of the casting, in mm-sized
// offsets from its spine, so a handed installation needs no extra mesh
// or rotated draw. Stock and wear come from the actual bearing writer.
export function cheek(a: Bearing, s: number) {
  const { t, at } = a
  const point = (x: number, y: number, z: number): V => at(s*x,y,z)
  const block = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number) =>
    t.box(m,point(x,y,z),[d,h,w])
  const cast = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, r: number) =>
    t.loft(m,[[-d*.5,h*.5,w*.5,r],[d*.5,h*.5,w*.5,r]], point(x,y,z), [X,Y,Z])
  // Turn on the contact face. A captive boss has no exposed back disc.
  const boss = (m: Coating,x0: number,x1: number,y: number,z: number,r: number,n=8) =>
    t.turn(m,point(x0,y,z),[[0,r],[x1-x0,r],[x1-x0,0]],n,[[s,0,0],Y,[0,0,s]])
  // Open-ended folded sheet, both returns tucked behind a backing
  // skin. The two flanks catch light independently even at distance.
  const fold = (m: Coating, x0: number, x1: number, y: number, z: number, w: number, h: number) => {
    const a=z-w*.5,b=z+w*.5,top=y+h*.5,rim=y-h*.19,back=y-h*.5
    const l=point(x1,rim,a),r=point(x1,rim,b)
    t.face([point(x0,top,a),point(x0,top,b),r,l],m,[s,1,0])
    t.face([l,r,point(x0,back,b),point(x0,back,a)],m,[s,-1,0])
  }
  // A folded diffuser returns into the sill below it, and the upper
  // edge keys into a canopy. Only this inclined face is an emitter in
  // the aperture sampler. Light the hand position rather than the roof.
  const slit = (m: Coating, lo: number, hi: number, y: number, z: number, w: number, h: number) => {
    const d = hi-lo,n = Math.hypot(h,d)
    t.face([point(lo,y,z-w*.5),point(lo,y,z+w*.5),point(hi,y+h,z+w*.5),point(hi,y+h,z-w*.5)],
      m,[s*h/n,-d/n,0])
  }
  return {point,block,cast,boss,slit,fold}
}

export const pearl = metal.ceramic(0xc0baac)
// Downward emitter faces are rated at 16,200 cd/m² in the installed
// survey. Smoke the lens to keep a close task light under 340 cd.
export const ember = metal.optic(0x896b4b)
export const mint = metal.optic(0x638f7d)
export const dim = metal.enamel(0x234147)
export const forge = metal.enamel(0x943c27)
export const mica = metal.turned(0x696b64)
