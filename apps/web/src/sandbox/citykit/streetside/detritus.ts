import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Patch, cord, folded, ivory, edging, ink, lime, oxidized, paper, pulp, sheet } from './vergeKit.ts'

const tab = metal.turned(0xbcb4a2)
const blue = metal.enamel(0x354d57), red = metal.enamel(0x8c4338)
const film = metal.elastic(0x292e30), skin = metal.satin(0x373c3b)
const foil = metal.satin(0x807c6a), paperboard = metal.grit(0xb6986f)
const tau = 2 * Math.PI

// A crushed, drawn-aluminium tin on its side. The rolled ends survive a
// dent that has buckled the thin wall. Use the same floor tangent for the
// ends, any flats in the crease, and both drawings.
export function tin(p: Patch, x: number, z: number, angle: number, size: number, seed: number) {
  const { t, fine, random, dry } = p
  const n = fine ? 20 : 10, ca = Math.cos(angle), sa = Math.sin(angle)
  const R = .035 * size
  const pt = (d: number, a: number, h: number): V =>
    [x + R * (d*ca - a*sa), R * (1 + h), z + R * (d*sa + a*ca)]
  const axis: V = [ca,0,sa]
  const bands: [number, number, number, Coating][] = [
    [-2.02,.83,0,edging], [-1.941,.97,0,sheet], [-1.793,1,0,ivory],
    [-1.526,1,.023,dry?red:blue], [-.446,.97,.51,lime], [-.264,.836,.72,dry?red:blue],
    [.212,.784,.58,ivory], [.67,.949,.17,dry?red:blue], [1.495,1,0,sheet],
    [1.821,.824,0,edging], [1.897,.857,0,tab], [1.969,.853,0,sheet], [1.965,.743,0,edging],
  ]
  const ring = (u: number, r: number, press: number, i: number): V => {
    const a = i*tau/n - Math.PI*.5, s = Math.sin(a), c = Math.cos(a)
    const crush = press * (.25 + .75 * Math.max(0,s)) * (.69 + .27*random(seed + i))
    return pt(u + press*.156*c, r*c*(1 + crush*.291), r*s*(1 - crush) - crush*.47)
  }
  let last: V[] = []
  for (const [u,r,b,m] of bands) {
    const loop = Array.from({length:n},(_,i)=>ring(u,r,b,i))
    if (!last.length) t.face(loop,sheet,[-ca,0,-sa])
    else for (let i = 0; i < n; i++) {
      const j = (i+1)%n, h = (i+.5)*tau/n - Math.PI*.5
      const out: V = u > 1.96 && r < .8 ? axis : [-sa*Math.cos(h),Math.sin(h),ca*Math.cos(h)]
      const a = last[i], e = last[j]
      t.face([a,e,loop[j]],m,out)
      t.face([a,loop[j],loop[i]],m,out)
    }
    last = loop
  }
  t.face(last,foil,axis)
  // Puncture and the two sides of the folded pull ring.
  if (fine) {
    t.pipe(ink,pt(1.956,.009,.313),pt(1.987,.009,.313),.0092*size,10)
    t.pipe(tab,pt(1.958,.014,-.031),pt(2.021,.014,-.031),.0033*size,9)
    const path = [[0,0],[.147,-.206],[.162,-.308],[.088,-.409],[-.074,-.409],[-.164,-.312],[-.135,-.174],[0,0]]
    for (let i=1;i<path.length;i++) {
      const [a,b] = path[i-1], [u,v] = path[i]
      t.pipe(tab,pt(2.007-.205*b,a,b),pt(2.007-.205*v,u,v),.0018*size,6)
    }
  }
}

// Six independently wrinkled courses and the compressed neck of a
// collection sack. The same low-frequency folds run through every course.
export function bundle(p: Patch, x: number, z: number, r: number, seed: number) {
  const { fine, dry, random, t } = p, n = fine ? 28 : 14
  const hx = .211*(random(seed) - .5), hz = .19*(random(seed+1) - .5)
  const levels = [[0,.559],[.141,.842],[.574,.986],[1.004,.861],[1.313,.558],
    [1.56,.153],[1.609,.129],[1.806,.314]]
  let prior: V[] = []
  for (const [j,[h,k]] of levels.entries()) {
    const points = Array.from({length:n},(_,i):V=>{
      const a=tau*i/n, f=random(seed+11+i)-.5
      const b = a + .068*Math.sin(j*.7 + i*3)
      const dr = r*k*(.956 + .067*Math.sin(5*a + .64*j) + .228*f + .06*Math.cos(9*a))
      const y = h===0?0:h + (j===7 ? .184 : j>=5?.009:.116)*(random(seed+i*181+j)-.5)
      return [x + hx*h*r + dr*Math.cos(b),r*y,z + hz*h*r + .874*dr*Math.sin(b)]
    })
    if (prior.length) for(let i=0; i<n; i++) {
      const e=(i+1)%n, a=(i+.5)*tau/n
      const direction: V = [Math.cos(a), j===1?-.35:j>3&&j<6?.67:0, Math.sin(a)]
      const m=j===6?(dry?pulp:lime):(i+j+seed)%9===0?skin:film
      t.face([prior[i],prior[e],points[e]],m,direction)
      t.face([prior[i],points[e],points[i]],m,direction)
    }
    prior=points
  }
  // The mouth folds inwards so there is no open tube seen from above.
  const neck: V = [x+hx*1.61*r,1.593*r,z+hz*1.61*r]
  for (let i=0;i<n;i++) t.face([prior[i],prior[(i+1)%n],neck],cord,Y)
  const a: V = [neck[0]+.172*r,neck[1]+.054*r,neck[2]]
  t.pipe(dry?folded:ivory,neck,a,.014*r,6)
  t.pipe(dry?pulp:lime,a,[a[0]+.31*r,a[1]-.093*r,a[2]+.092*r],.012*r,6)
}

// Slipped receipts are three or four folds and a torn end. The first
// and final creases are seated, the printed face follows the inner fold.
export function docket(p: Patch, x: number, z: number, a: number, width: number, seed: number, foilSide=false) {
  const { random, fine, t }=p, ca=Math.cos(a),sa=Math.sin(a)
  const point=(u:number,v:number,h:number):V=>[x+width*(ca*u-sa*v),width*h,z+width*(sa*u+ca*v)]
  const m = foilSide?foil:random(seed)>.49?ivory:paperboard
  const pins = [[-1.169,.013],[-.836,.124],[-.589,.016],[.212,0],[.482,.214],[.944,.007]]
  let l=point(-.51,-1.036,0), r=point(.477,-1.106,.019)
  for(const [i,[v,h]] of pins.entries()){
    if(!i)continue
    const q=point(-.493+(random(seed+i)-.4)*.084,v,h)
    const k=point(.487,v+.073,h+.108*random(seed+i+17))
    paper(p,l,r,k,q,i===4&&!foilSide?lime:m,folded)
    if(fine && i===3){
      const mid=(u:number,b:number,z:number):V=>l.map((x,index)=>x+(k[index]-x)*u+(q[index]-x)*b+(index===1?z:0)) as V
      for(let j=0;j<6;j++) {
        const v=.084+j*.098, w=(.476+random(seed+j)*.431)*(1-v)
        t.face([mid(.069,v,-.00019),mid(w,v,.00073),mid(w,v+.035,.00073),mid(.069,v+.035,-.00019)],foilSide?oxidized:ink,Y)
      }
    }
    l=q;r=k
  }
  const pointy=point(-.047,1.172,0)
  t.face([l,r,pointy],m,Y)
}
