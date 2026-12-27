import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, Y } from '../../vessel/geometry'
import { alphabet } from '../market/signs'

// Stock common to the loading doors and the municipal service contracts.
// Bare shoulders are much lighter than the deep return of a light trap.
export const soot = metal.carbon(0x141a1c)
export const seal = metal.elastic(0x191b1c)
export const oxide = metal.grit(0x563f31)
export const zinc = metal.satin(0x6e7776)
export const edge = metal.turned(0xb3b0a0)
export const linen = metal.ceramic(0xcfbea1)
export const glass = metal.glass(0x1e3537)
export const ember = metal.optic(0xe78e4d)
export const pair = [-1, 1]

const finish = {
  alpine: [metal.enamel(0x355652), metal.satin(0x785034), metal.optic(0xffd298), metal.grit(0x35403c)],
  ice: [metal.ceramic(0x969f9e), metal.enamel(0xb36430), metal.optic(0xffca84), metal.grit(0x53626e)],
  badlands: [metal.grit(0x846247), metal.enamel(0xb18040), metal.optic(0xcbe1da), metal.grit(0x61432d)],
}

export type Bench = ReturnType<typeof bench>

// Local +Z looks out of the bay. Keeping the surveyed wall at z=0 also
// lets the front blade, fasteners and the light all share the same seat.
export function bench(g: Works, theme: PortTheme, lod: number, origin: V, n: V) {
  const u: V = [n[2], 0, -n[0]]
  const view: Axes = [n, u, Y], across: Axes = [u, Y, n]
  const at = (x: number, y: number, z: number): V =>
    [origin[0] + x*u[0] + z*n[0], origin[1] + y, origin[2] + x*u[2] + z*n[2]]
  const [coat, accent, lamp, stain] = finish[theme]
  const t = g.g, fine = lod > 1, ice = theme === 'ice', dry = theme === 'badlands'
  function box(m: Coating, x: number, y: number, z: number, w: number, h: number, d: number) {
    t.box(m, at(x, y, z), [w, h, d], 0, across)
  }
  function pan(m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, k: number) {
    t.loft(m, [[-d/2, w/2, h/2, k], [d/2, w/2, h/2, k]], at(x,y,z), view)
  }
  function bolt(x: number, y: number, z: number, r = .014) {
    if (!fine) return
    t.pipe(zinc, at(x,y,z-.003), at(x,y,z+.008), r, 6)
    box(soot, x, y, z+.0082, r*1.2, r*.25, .0011)
  }
  // The lettering is cut from the same stencil as the market, without a
  // new texture page. Raised sides enter the plate by half a millimetre.
  function stamp(word: string, stock: Coating, x: number, y: number, z: number, height: number) {
    if (!lod) return
    const size = height/8
    for (let i=0; i<word.length; i++) {
      const ox = x+(i-(word.length-1)/2)*size*7.1
      for (const { rim, start, end } of alphabet[word[i]] ?? []) {
        const face = (depth: number) => rim.map(([a,b]) => at(ox+a*size, y+b*size, z+depth))
        const a=face(.0024), b=face(-.0005)
        t.face(a, stock, n)
        for (let j=0; j<4; j++) {
          if (j===1 && !end || j===3 && !start) continue
          const k=(j+1)%4, dx=rim[k][0]-rim[j][0], dy=rim[k][1]-rim[j][1]
          t.face([a[j], a[k], b[k], b[j]], stock, [dy*u[0], -dx, dy*u[2]])
        }
      }
    }
  }
  // Abrasion starts at the exposed edge of a fold. Each streak tapers
  // back into its receiving plate instead of lying coincident with it.
  function wear(x: number, y: number, z: number, w: number, h: number, count: number, code: number) {
    if (!fine) return
    for (let i=0; i<count; i++) {
      const a = .5+.5*Math.sin(18.17*i+code), b=.5+.5*Math.cos(7.42*i-code)
      const q=x+w*((i+.23+.31*a)/count-.5)
      const width=w/count*(.13+.22*b), end=y-h*(.31+.69*a)
      t.face([at(q,y,z-.0003),at(q+width,y,z+.0018),at(q+width*.37,end,z+.0011)],
        i%4===1 ? zinc : i%3===0 ? oxide : stain, n)
    }
  }
  return { g,t,at,view,across,box,pan,bolt,stamp,wear,lod,fine,ice,dry,coat,accent,lamp,stain }
}

// Street illumination integrates individual kind-70 faces. Light leaves
// only the front diffuser and its 45° wash, never the back of the tray.
export function diffuser(b: Bench, x: number, y: number, z: number, w: number, light: Coating) {
  const { t,at,view:[n,u] }=b
  const cap=(q:number)=>[
    at(q,y-.0145,z-.001),at(q,y-.0035,z+.01),
    at(q,y+.0145,z+.01),at(q,y+.0145,z-.001),
  ]
  const left=cap(x-w/2), right=cap(x+w/2)
  t.face([left[0],right[0],right[1],left[1]],light,[n[0],-1,n[2]])
  t.face([left[1],right[1],right[2],left[2]],light,n)
  t.face([left[2],right[2],right[3],left[3]],seal,Y)
  t.face(left,seal,[-u[0],0,-u[2]])
  t.face(right,seal,u)
}

// A lipped channel with the emitter at the back of a blackened reveal.
// The two hems cast separate dark lines when viewed along the street.
export function strip(b: Bench, x: number, y: number, z: number, w: number, light: Coating) {
  const { box,lod,fine }=b
  box(soot,x,y,z+.016,w,.085,.038)
  diffuser(b,x,y,z+.035,w-.064,light)
  if (!lod) return
  for (const s of pair) {
    box(s<0 ? zinc : seal,x,y+s*.034,z+.044,w-.016,.014,.026)
    box(seal,x+s*(w/2-.017),y,z+.041,.026,.052,.024)
  }
  if (fine) {
    const panels=Math.ceil(w/.46)
    for (let j=1;j<panels;j++) box(zinc,x+w*(j/panels-.5),y,z+.046,.012,.057,.008)
  }
}

// Section of a folded return at the outer edge of an actual canopy.
// The sides are mitred, the fascia is below the tray and the luminaire
// is recessed behind it. z0 is the anchor plane, y is the upper weather line.
export function hood(b: Bench, x: number, y: number, z0: number, w: number, d: number) {
  const {t,at,across,box,coat,accent,ice,dry,lod,fine,lamp,wear}=b
  const h=ice?.144:dry?.074:.102
  const z=z0+d, k=dry?.171:ice?.088:.119
  t.loft(coat,[[-w/2,h*.37,d/2-k,k*.28,0,-k],
    [-w/2+k,h*.5,d/2,h*.25],[w/2-k,h*.5,d/2,h*.25],
    [w/2,h*.37,d/2-k,k*.28,0,-k]],at(x,y-h/2,z0+d/2-.006),across)
  box(soot,x,y-h-.034,z-.059,w-2*k-.012,.086,.08)
  box(accent,x,y-h-.038,z-.016,w-2*k-.048,.043,.015)
  strip(b,x,y-h-.038,z-.218,w-2*k-.104,lamp)
  if (!lod) return
  for (const s of pair) {
    const end=x+s*(w/2-k-.038)
    t.beam(zinc,at(end,y-h-.201,z0+.028),at(end,y-h+.016,z-.254),.052,.053)
    if (ice) box(accent,end,y-.014,z-.212,.046,.055,.321)
  }
  if (dry) {
    for (const q of [.14,.28]) {
      box(zinc,x,y+.019,z-q,w-2*k,.043,.054)
      box(b.stain,x,y+.04,z-q+.015,w-2*k-.06,.01,.017)
    }
  } else if (!ice) {
    box(zinc,x,y-.002,z-.078,w-2*k-.019,.049,.052)
    box(soot,x,y+.019,z-.074,w-2*k-.054,.015,.024)
  }
  if (fine) wear(x,y-h-.018,z-.0085,w-2*k-.091,.032,9,w*3.8)
}
