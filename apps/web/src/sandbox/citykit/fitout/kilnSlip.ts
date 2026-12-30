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
  t.pipe(soot,at(x,1.837,z+.031),at(x,1.837,z+.061),.019,6)
  // Two glassy oxide reactions caught against the vertical test rib.
  for(const s of pair){
    const u=x+s*q*.482
    const y=bottom+.155+.022*Math.cos(phase+s)
    t.face([at(u-.009,y,z+.032),at(u+.013,y,z+.049),
      at(u+.019,h-.067,z+.06),at(u-.001,h-.067,z+.045)],
      s<0?m:phase===1?slip:celadon,Z)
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
  t.turn(soot,at(a,0,z),[[1.044,.122],[1.105,.122]],10,vertical)
  t.turn(nickel,at(a,0,z),[[1.096,0],[1.096,.306],[1.129,.306],[1.129,.279]],14,vertical)
  t.turn(elm,at(a,0,z),[[1.129,.279],[1.147,.279],[1.147,0]],14,vertical)
  const blank=at(a,1.139,z)
  t.turn(clay,blank,[[0,.173],[.103,.222],[.143,.216]],13,vertical)
  t.turn(cut,blank,[[.143,.216],[.157,.208]],13,vertical)
  t.turn(clay,blank,[[.157,.208],[.202,.102],[.204,.078],[.057,.139],[.049,0]],13,vertical)
  for(const s of pair)box(brass,a+s*.317,1.012,.741,.045,.05,.048)
}

// A section of the shell being priced, on an independent pan.
// Its hollow neck and rolled foot remain visible from the aisle.
export function weighPiece(r:Bank,x:number){
  const {t,at}=r
  t.turn(r.dry?feldspar:celadon,at(x-.01,1.31,.509),[
    [0,.075],[.018,.104],[.034,.087],[.149,.187],[.157,.177],[.067,.103],[.046,0],
  ],12,vertical)
}
