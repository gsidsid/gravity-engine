import type { Coating,V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Shop, boot, edge, mill, zinc } from './steel'
import { type Fold, length } from './drainSeat'

const shoe=metal.carbon(0x293033), wet=metal.satin(0x536063)
const rolled=metal.turned(0x918e7f), weather=metal.satin(0x956345)
const resin=metal.enamel(0x953821), pack=metal.enamel(0x90a6ad)
const slush=metal.carbon(0x2c454b), porcelain=metal.ceramic(0xbcc4c2)
const ferric=metal.satin(0x6c4936)

// The removable lid has one pressed end, tucked into its own rebate.
// A single web fills the section at each end instead of folding each
// narrow face of the extrusion back to a common hidden depth.
export function endPress(a:Shop,l:number,r:number,z:number,y:number,profile:Fold[],pivot:number){
  length(a,l,r,[z,y],profile)
  for(const x of [l,r]){
    const root=a.side(x,pivot,z),hint:V=[x===l?-1:1,0,0]
    let last=a.side(x,y,z)
    for(const [v,h] of profile){
      const next=a.side(x,h,v)
      a.t.face([root,last,next],shoe,hint)
      last=next
    }
  }
}

// A rolled retaining strap has two wide bearing lands, a narrow waist
// and a jog into the underside of the lid. The side cheeks fold behind
// the bed. No end faces are needed where the pressing enters the wall.
type Course=[h:number,half:number,z:number,finish:Coating]
function saddle(a:Shop,x:number,courses:Course[],back:number){
  const p=([y,w,z]:Course,s:number,d=z)=>a.side(x+s*w,y,d)
  for(let k=1;k<courses.length;k++){
    const low=courses[k-1],high=courses[k]
    a.t.face([p(low,-1),p(low,1),p(high,1),p(high,-1)],high[3],a.out)
    for(const hand of [-1,1])
      a.t.face([p(low,hand),p(high,hand),p(high,hand,back),p(low,hand,back)],mill,[hand,0,0])
  }
}
export function retaining(a:Shop,x:number,i:number){
  const {ice,dry,fine,bolt}=a
  // Opposite faces expose the two ends of each tie. Equip alternate
  // fixed and sliding stations with the corresponding wider bearing.
  const fixed=(i+(a.s>0?1:0))%2===0
  const w=ice?.082:dry?.073:.069,k=fixed?w+.017:w-.008
  const lower=ice?slush:dry?ferric:wet
  const upper=ice?pack:dry?weather:zinc
  const rows:Course[]=[
    [.463,w*.62,.251,shoe],[.505,w,.312,rolled],
    [.719,w,.312,lower],[.788,w*.65,.271,upper],
    [.923,k,.271,lower],[.981,k*.75,.237,upper],
  ]
  if(fine){
    rows.splice(3,0,[.751,w-.011,.306,rolled])
    rows.splice(-1,0,[.951,k,.282,upper])
  }
  saddle(a,x,rows,.201)
  if(!fine)return
  // The top washer slides vertically in a captive guide. Its lower
  // partner is keyed into the fixed land at the toe of the strap.
  a.t.box(boot,a.side(x,.681,.314),[.048,.085,.015])
  bolt(x,.689,.321,.016,true)
  bolt(x,.531,.312,.02,true)
}

// A detachable cassette above a service cover. Its full-height edge
// and recessed lip change the section of the otherwise open conduit
// only in bays where access is required. Neither face is coplanar with
// the wall or the latch. The top fold stays below the lamp bearing.
export function hood(a:Shop,l:number,r:number){
  const {ice,dry,fine}=a
  const face=ice?porcelain:dry?ferric:wet
  const lip=ice?pack:dry?weather:edge
  const z=ice?.319:dry?.281:.304
  const lo=ice?.773:dry?.759:.752
  const fold:Fold[]=fine?[
    [z-.027,.897,lip],[z,.873,face],[z,.827,face],
    [z-.023,.804,lip],[.197,lo,shoe],
  ]:[[z,.885,lip],[z,.811,face],[.197,lo,shoe]]
  endPress(a,l,r,.197,.931,fold,.839)
}

// Full-width deck joint. Mate the vertical boot to the actual two
// wear bars and compression groove in ordinary/wear. Top anchors must
// be perfectly flush wherever the lighting mast could be seated.
export function girderSeal(a:Shop,bed:Fold[],toe:Fold[]){
  const {fine,side,ice,dry}=a
  const start=-17.887,end=-17.813
  const bar=(l:number,r:number,joint:boolean)=>{
    const dark=(list:Fold[])=>joint?list.map(([z,y]):Fold=>[z,y,boot]):list
    length(a,l,r,[.252,.944],dark(bed))
    length(a,l,r,[.399,.218],dark(toe))
  }
  bar(-18,start,false)
  bar(start,end,true)
  bar(end,18,false)
  // The water stop crosses the unbroken collector web. The folded
  // skirt wraps a flexible rib just proud of the concrete, flush
  // with the seal above and at the top of the toe.
  length(a,start,end,[.398,.341],[
    [.407,.332,mill],[.407,.227,boot],[.398,.218,shoe],
  ])
  if(!fine)return
  const lock=ice?pack:dry?resin:rolled
  // Fixed cheek on the upstream end, shield sliding over the rubber
  // pocket immediately downstream. Both cheeks stop short of the lip.
  for(const s of [-1,1]){
    const u=s<0?start:end,x=u+s*.035
    saddle(a,x,[
      [.459,.018,.253,shoe],[.492,.03,.297,lock],
      [.746,.03,.297,s>0?lock:mill],[.785,.023,.246,rolled],
      [.913,.021,.246,s>0?mill:lock],[.942,.021,.229,edge],
    ],.199)
  }
  // The tongues of the compressible water stop enter both cheeks.
  a.t.box(boot,side(-17.85,.621,.27),[.107,.241,.035])
}
