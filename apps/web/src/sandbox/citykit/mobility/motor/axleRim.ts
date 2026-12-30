import { metal } from '../../../port/metalwork'
import { type Coating, type V, tau, mul, sub, add } from '../../../vessel/geometry'
import type { Wheel } from './axle'
import { sheet } from './die'

const machined=metal.turned(0xd3cdc0),aluminium=metal.satin(0xa4a59f)
const brass=metal.satin(0xab9772),annealed=metal.turned(0xb9afa1)
const carbon=metal.carbon(0x272c2e),brake=metal.turned(0x766f65),rotor=metal.carbon(0x454746)
const dark=metal.carbon(0x15191b),casting=metal.satin(0x626765)
const white=metal.enamel(0xbcb9a9),grey=metal.satin(0x808584),seal=metal.elastic(0x131414)
const faded=metal.grit(0x615444)

function barrel(q:Wheel) {
  const {turn,fine,seat,core,model,power,b}=q
  const lip=model===4?brass:b.theme==='badlands'&&power?annealed:machined
  if(!fine){
    turn(lip,[[.937,seat],[1.066,seat+.008],[1.044,seat-.038],[.21,seat-.05]])
    turn(carbon,[[.21,seat-.05],[.21,core-.032]])
    return
  }
  // Raised, burnished lip over the bead. The dark barrel and hot annulus
  // remain visible through the genuine apertures between the cast webs.
  turn(seal,[[.937,seat],[1.015,seat+.012]])
  turn(lip,[[1.015,seat+.012],[1.081,seat],[1.07,seat-.027]])
  turn(casting,[[1.07,seat-.027],[.962,seat-.05]])
  turn(model===3?grey:carbon,[[.962,seat-.05],[.21,seat-.05],[.21,seat-.083]])
  turn(q.heavy?rotor:brake,[[.21,seat-.083],[.21,core+.064]])
  turn(dark,[[.21,core+.064],[.21,core-.032]])
}

// A cast spoke has a narrow turned edge and a deeper return to the
// shaded rear. Both ends enter the bell or the barrel, never a decal.
type Section=[radius:number,angle:number,half:number,depth:number]
function vane(q:Wheel,m:Coating,rows:Section[],height:number) {
  const {at,axis,b,model}=q
  const front=axis[0]
  const list=rows.map(([r,a,w,d])=>({
    toe:at(d-.033,r,a-w),edge:at(d+.033,r,a-.51*w),crown:at(d,r,a+w),
    left:at(d-height,r,a-w),right:at(d-height,r,a+w),
    tangent:[0,-Math.sin(a),q.s*Math.cos(a)] as V,
  }))
  for(let i=1;i<list.length;i++){
    const p=list[i-1],v=list[i]
    sheet(b,model===4?annealed:machined,p.toe,p.edge,v.edge,v.toe,front)
    sheet(b,m,p.edge,p.crown,v.crown,v.edge,front)
    sheet(b,rotor,p.toe,p.left,v.left,v.toe,mul(p.tangent,-1))
    sheet(b,casting,p.crown,v.crown,v.right,p.right,p.tangent)
    sheet(b,carbon,p.left,p.right,v.right,v.left,mul(front,-1))
  }
}

function passenger(q:Wheel) {
  const {core,seat,model,s}=q
  const estate=model===4,count=estate?11:5
  const foot=core-.023,rim=seat-.023
  for(let j=0;j<count;j++){
    const a=tau*j/count
    if(estate) {
      // Directional turbine blades. Reverse their lead at the other
      // wheel so both fronts draw through the same brake passage.
      vane(q,brass,[[foot,a,.186,.817],[.406,a+.064*s,.154,.976],
        [.542,a+.166*s,.124,1.007],[rim,a+.279*s,.114,.912]],.247)
    }else{
      // A fork divides after the drive land. Separate castings leave a
      // true triangular daylight opening between the two outer toes.
      vane(q,aluminium,[[foot,a,.237,.812],[.317,a,.173,1.014],
        [.392,a,.196,.967]],.229)
      for(const d of [-1,1])
        vane(q,aluminium,[[.352,a+.114*d,.081,.902],[.482,a+.196*d,.079,.977],
          [rim,a+.302*d,.061,.935]],.243)
    }
  }
}

// Each sector of the pressed wheel encloses a punched passage. Build
// the front between its outer boundary and the curved punch, then carry
// the wall of the aperture back to the dark ventilated brake casting.
function pressing(q:Wheel,count:number) {
  const {model,at,b,axis,seat,core,power}=q
  const bus=model===3,sweep=model===1,cold=model===5
  const m=bus?white:sweep?casting:cold?aluminium:power?grey:annealed
  const pitch=tau/count
  const inner=core-.027,outer=seat-.023
  const low=core+(sweep?.048:bus?.034:.026),high=seat-(sweep?.102:bus?.11:.092)
  const mid=(low+high)/2
  const reach=bus?.306:sweep?.19:cold?.325:.286
  const shoulder=power?.743:.858
  for(let j=0;j<count;j++) {
    const a=(j+.5)*pitch
    const place=(x:number,r:number,u:number)=>at(x,r,a+u*pitch)
    const ring=[
      place(.804,inner,-.5),place(.804,inner,0),place(.804,inner,.5),
      place(shoulder+.079,mid,.5),place(.917,outer,.5),place(.917,outer,0),
      place(.917,outer,-.5),place(shoulder+.079,mid,-.5),
    ]
    const edge=(x:number)=>[
      place(x,low,-.67*reach),place(x,low,0),place(x,low,.67*reach),
      place(x,mid,reach),place(x,high,.78*reach),place(x,high,0),
      place(x,high,-.78*reach),place(x,mid,-reach),
    ]
    const trim=edge(shoulder),hole=edge(.309)
    const center=place(shoulder,mid,0)
    for(let i=0;i<8;i++) {
      const k=(i+1)%8
      sheet(b,i===4||i===5?bus?aluminium:grey:m,ring[i],ring[k],trim[k],trim[i],axis[0])
      const inward=sub(center,mul(add(trim[i],trim[k]),.5))
      sheet(b,i===1||i===0?casting:carbon,trim[i],trim[k],hole[k],hole[i],inward)
    }
  }
}

// A lighter reduction with the same pitch and blocked-out wheel face
// proportions. No bolt hardware at distances where the head is subpixel.
function road(q:Wheel,count:number) {
  const {b,axis,at,model,seat,core}=q
  if(model===4||model===0){
    // Preserve the handed air vanes and bifurcated spokes at street
    // range. A pair of facets carries the reveal between turned edges.
    const estate=model===4
    for(let i=0;i<count;i++){
      const a=i*tau/count,lo=core-.026,hi=seat-.021
      const blade=(u:number,v:number,x:number,y:number,w:number,k:number)=>{
        const p=at(.894,u,x-w),r=at(.946,v,y-k)
        const h=at(.817,u,x+w),l=at(.849,v,y+k)
        const g=at(.944,u,x-.63*w),f=at(.968,v,y-.62*k)
        sheet(b,machined,p,g,f,r,axis[0])
        sheet(b,estate?brass:aluminium,g,h,l,f,axis[0])
        sheet(b,rotor,p,at(.584,u,x-w),at(.581,v,y-k),r,
          [0,Math.sin(x),-q.s*Math.cos(x)])
      }
      if(estate)blade(lo,hi,a,a+.261*q.s,.182,.11)
      else{
        blade(lo,.391,a,a,.21,.196)
        for(const d of [-1,1])blade(.36,hi,a+d*.109,a+d*.294,.081,.062)
      }
    }
    return
  }
  const m=model===3?white:grey
  const w=.379*tau/count
  for(let i=0;i<count;i++){
    const a=i*tau/count,v=a+.031
    const lo=core-.024,hi=seat-.024
    const p=at(.845,lo,a-w),l=at(.926,hi,v-w)
    const h=at(.877,lo,a+w),r=at(.956,hi,v+w)
    sheet(b,m,p,h,r,l,axis[0])
    sheet(b,rotor,p,at(.584,lo,a-w),at(.581,hi,v-w),l,[0,Math.sin(a),-q.s*Math.cos(a)])
  }
}

export function rim(q:Wheel) {
  barrel(q)
  const count=[5,6,10,8,11,8][q.model]
  if(!q.fine)road(q,count)
  else if(q.model===0||q.model===4)passenger(q)
  else pressing(q,count)

  // A single pressed balance clip over the outer flange with a darker
  // replacement weight on quarry vehicles. Integral with the rim group.
  if(!q.fine)return
  const {s,seat,axis,b,at,t}=q
  const a=.911+s*.267+q.z*.173,radial:V=[0,Math.cos(a),s*Math.sin(a)]
  const tangent:V=[0,-Math.sin(a),s*Math.cos(a)]
  t.box(b.theme==='badlands'?faded:grey,at(1.077,seat-.011,a),[.012,.015,.041],0,
    [axis[0],radial,tangent])
}
