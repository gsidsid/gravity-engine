import { metal } from '../../port/metalwork'
import { type Coating, type V, Z } from '../../vessel/geometry'
import { pair, soot } from '../tenants/workbench'
import { ash, brass, clay, elm, jade, nickel, steel, tea, vertical } from '../merchants/diningRoom'
import { merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'
import type { Bank } from './slipBanks'

const kaolin=metal.grit(0xd6b38d),cut=metal.grit(0x80543b),slip=metal.ceramic(0xb96938)
const celadon=metal.ceramic(0x619388),feldspar=metal.ceramic(0xd8cab3)
const ashGlaze=metal.ceramic(0x465456),rust=metal.ceramic(0xaf4831)
const fired=metal.grit(0xa36545)

// The brand cut in the casting matches the actual public lease. A
// shallow inlay has a single key behind each contour; nothing emits.
export function tradeStamp(r:Bank,x:number,y:number,z:number,w:number,h:number,paint:Coating){
  const m=merchant(r.ice?'ice':r.dry?'badlands':'alpine',r.cold?'ORDERS':'CLAY')
  signature(r.g,m,r.at(x,y,z+.003),w,h,.005,0,'name',Z,paint)
}

// Run a set of glaze tests on fired, ridged wedges. The thicker pool
// around each foot and the exposed bisque give the potter two surfaces
// to compare. No repeated swatch cards.
function witness(r:Bank,x:number,width:number,bottom:number,z:number,m:Coating,phase:number){
  const {at,t}=r
  const q=width*.5,h=1.879
  const edge=(y:number,u:number,v:number)=>[at(x-u,y,v),at(x+u,y,v)]
  // Stepped, unglazed heel and turned lip, glazed midriff. The
  // hanging hook is set back and enters the top ridge from above.
  const ring=[
    [bottom,.71*q,.041],[bottom+.039,q,.043],
    [bottom+.066,q,.097],[bottom+.098,q,.091],
    [bottom+.104,.965*q,.046],[bottom+.176,.939*q,.035],
    [h-.074,.863*q,.052],[h,.55*q,.053],
  ]
  const left:V[]=[],right:V[]=[]
  for(let i=0;i<ring.length;i++){
    const [y,u,v]=ring[i],bed=z-.013
    const [a,b]=edge(y,u,z+v)
    const [c,d]=edge(y,u,bed)
    if(i===0)t.face([a,b,d,c],cut,[0,-1,0])
    if(i===ring.length-1)t.face([a,b,d,c],kaolin,[0,1,0])
    if(i>0){
      const [yy,uu]=ring[i-1]
      const [p,e]=edge(yy,uu,bed)
      t.face([left[i-1],right[i-1],b,a],i<2?kaolin:i===2?fired:i===3?ashGlaze:m,Z)
      t.face([p,e,d,c],cut,[0,0,-1])
      t.face([p,left[i-1],a,c],fired,[-1,0,0])
      t.face([e,right[i-1],b,d],kaolin,[1,0,0])
    }
    left.push(a);right.push(b)
  }
  t.beam(steel,at(x-.015,1.99,.209),at(x,1.834,z+.021),.024,.028)
  t.pipe(soot,at(x,1.837,z+.031),at(x,1.837,z+.061),.019,7)
  // Two glassy oxide reactions caught against the vertical test rib.
  for(const s of pair){
    const u=x+s*q*.482
    const y=bottom+.155+.022*Math.cos(phase+s)
    t.beam(s<0?m:phase===1?slip:celadon,at(u,y,z+.043),at(u+.008,h-.067,z+.05),.014,.023)
  }
}

export function glazeRun(r:Bank){
  const {box,t,at}=r,x=-2.336
  box(ash,x,1.971,.116,1.756,.184,.184)
  t.pipe(steel,at(x-.803,1.985,.211),at(x+.803,1.985,.211),.031,9)
  if(r.dry){
    witness(r,-2.935,.267,1.583,.221,celadon,0)
    witness(r,-2.541,.341,1.455,.268,rust,1)
    witness(r,-2.104,.374,1.424,.212,tea,2)
    witness(r,-1.701,.291,1.514,.247,feldspar,3)
  }else{
    witness(r,-2.782,.351,1.544,.222,ashGlaze,2)
    witness(r,-2.319,.313,1.436,.191,jade,0)
    witness(r,-1.894,.328,1.471,.253,feldspar,1)
  }
  const a=-2.088,z=.478
  // A rotating batt slips over the bearing socket. A damp blank
  // remains mounted with the trimming cord hooked beneath the wheel.
  box(ash,a,1.014,z,.788,.108,.481)
  box(steel,a,1.044,.717,.757,.047,.037)
  t.pipe(soot,at(a,1.044,z),at(a,1.105,z),.122,12)
  t.pipe(nickel,at(a,1.096,z),at(a,1.129,z),.306,16)
  t.pipe(elm,at(a,1.119,z),at(a,1.147,z),.279,16)
  t.turn(clay,at(a,1.139,z),[[0,.173],[.031,.189],[.102,.222],[.156,.214],
    [.191,.133],[.202,.101],[.204,.078],[.057,.139],[.049,0]],16,vertical)
  t.turn(cut,at(a,1.286,z),[[0,.209],[.006,.218],[.013,.217],[.018,.205]],16,vertical)
  for(const s of pair)box(brass,a+s*.317,1.012,.741,.045,.05,.048)
}

// A section of the shell being priced, on an independent pan.
// Its hollow neck and rolled foot remain visible from the aisle.
export function weighPiece(r:Bank,x:number){
  const {t,at}=r
  t.turn(r.dry?feldspar:celadon,at(x-.01,1.31,.509),[
    [0,.075],[.018,.104],[.029,.081],[.052,.102],
    [.12,.174],[.149,.187],[.157,.177],[.067,.103],[.046,0],
  ],16,vertical)
}
