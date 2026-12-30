import type { V } from '../../../vessel/geometry'
import { type Car, iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { type Section, flank, hydraulic, oil, pin, rivet, top } from './form'

// Constant radius between the thrust bands. The back falls away towards
// the dump door, the front contracts around the pair of suction bells.
const ribs:Section[]=[
  [-1.937,.683,1.036,1.816,.148,.201],
  [-1.865,.767,.975,1.91,.172,.224],
  [-1.742,.846,.906,2.007,.211,.234],
  [-1.589,.864,.892,2.09,.226,.283],
  [-1.477,.869,.889,2.117,.229,.299],
  [-.603,.869,.889,2.117,.229,.299],
  [-.476,.851,.898,2.091,.208,.266],
  [-.321,.793,.918,1.996,.188,.2],
  [-.208,.711,.977,1.878,.164,.182],
  [-.123,.579,1.067,1.695,.134,.137],
]

// The shoulder and the two pressed straps use the same bend templates.
// Endpoints are exact, even where the material rolls over the crown.
function round(b:Car) {
  const n=b.fine?8:5
  const arc:[number,number][]=[]
  for(let j=1;j<n;j++){
    const a=.5*Math.PI*j/n
    arc.push([Math.cos(a),Math.sin(a)])
  }
  return arc
}

export function hopper(b:Car) {
  const n=round(b)
  const rows=ribs.map(([z,w,lo,hi,k,r])=>{
    const p=(x:number,y:number):V=>[x,y,z]
    const side=(s:number)=>{
      const flank=(u:number,v:number)=>p(s*(w-u),v)
      return [flank(k,lo),flank(.464*k,lo+k*.11),flank(.116*k,lo+.463*k),
        flank(0,lo+k),flank(0,hi-r),
        ...n.map(([x,y])=>flank((1-x)*r,hi-r+y*r)),
        flank(r,hi)]
    }
    const row=side(-1).concat(side(1).reverse())
    return [...row,row[0]]
  })
  const last=rows[0].length-2
  const lid=(last-1)/2
  press(b,iron,rows,1,0,2)
  press(b,steel,rows,1,2,3)
  press(b,b.ink,rows,1,3,lid)
  press(b,b.accent,rows,1,lid,lid+1)
  press(b,b.ink,rows,1,lid+1,last-3)
  press(b,steel,rows,1,last-3,last-2)
  press(b,iron,rows,1,last-2)
  for(const i of [0,rows.length-1])
    b.t.face(rows[i].slice(0,-1),b.ink,[0,0,i?1:-1])
}

export function strap(b:Car,s:number,z:number) {
  const {t}=b
  const at=(x:number,y:number,nx:number,ny:number)=>{
    const p=(d:number,v:number):V=>[s*(x+d*nx),y+d*ny,z+v]
    return [p(-.005,-.033),p(.016,-.033),p(.021,-.026),
      p(.021,.026),p(.016,.033),p(-.005,.033)]
  }
  const rows=[at(.869,1.178,1,0),at(.869,1.818,1,0)]
  for(const [u,v] of round(b))rows.push(at(.57+.299*u,1.818+.299*v,u,v))
  rows.push(at(.57,2.117,0,1),at(.527,2.117,0,1))
  // The folded edges bury into the elastomer, with the strap ends
  // captured by a roof stud and the transverse clevis at the sill.
  press(b,seal,rows,s,0,1)
  press(b,hydraulic,rows,s,1,4)
  press(b,seal,rows,s,4,5)
  // The washer bears on the flat tang. Its outer edge (x=.57)
  // stops exactly at the tangent of the rolled shoulder.
  t.pipe(rivet,[s*.53,2.104,z],[s*.53,2.15,z],.04,10)
  t.box(iron,[s*.871,1.193,z],[.098,.164,.103],.016)
  t.pipe(steel,[s*.828,1.238,z],[s*.927,1.238,z],.031,10)
  if(b.fine){
    pin(b,[s*.927,1.238,z],flank(s),.017)
    pin(b,[s*.53,2.15,z],top,.018,oil)
    const a:V=[s*.896,1.274,z],c:V=[s*.896,1.441,z]
    t.beam(oil,a,c,.027,.013)
    t.pipe(steel,[s*.85,1.423,z],[s*.905,1.423,z],.022,10)
  }
}

export function bell(b:Car,s:number) {
  const {t,fine}=b
  const p:V=[s*.736,1.246,-.261],f=flank(s)
  // Flare at the tank, a machined ring and a rubber bellows into the
  // original elbow. Bolt heads stay clear of the dirty-air throat.
  t.turn(b.accent,p,[[-.168,0],[-.168,.173],[-.117,.177],[-.057,.154],
    [.003,.149],[.013,.129],[.013,0]],fine?22:12,f)
  t.turn(iron,p,[[.006,.072],[.006,.128],[.016,.145],[.031,.145],
    [.036,.137],[.036,.072]],fine?22:12,f)
  if(!fine)return
  for(const q of sides)for(const r of sides)
    pin(b,[s*.772,1.246+q*.084,-.261+r*.087],f,.013)
}
