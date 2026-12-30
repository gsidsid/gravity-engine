import { formedTube } from '../../port/metalwork'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { edge, pair, seal, soot, zinc } from '../tenants/workbench'
import { diecut } from './diecut'
import { braid, bronze, cartridge, claret, handle, indicator, iron, nickel,
  ochre, ticket, verdigris } from './toolHireBench'

// Brant. A rail saw with its carriage clamped up clear of the trolley.
// The wet guard wraps the upper sector only. A tubular handhold doubles
// as a transport brace between the pivot and the hose coupling.
export function railSaw(b:Bay){
  const {x,base,w,box,lod,fine,t,at,view,pan,bolt}=b
  const n=fine?36:lod?22:12
  const y=base+.113,u=x-.249,v=y+.794,h=at(u,v,0)
  shelf(b,y)
  for(const s of pair){
    const a=x+s*.706
    box(iron,a,y+.066,.136,.279,.141,.242)
    box(verdigris,a,y+.198,.114,.241,.147,.252)
  }
  pan(iron,x,y+.189,.183,w-.169,.123,.205,.027)
  box(nickel,x,y+.251,.188,w-.107,.055,.196)
  box(soot,x,y+.244,.283,w-.193,.024,.023)
  box(iron,x+.497,y+.527,.077,.408,.582,.169)
  pan(verdigris,x+.503,v-.085,.151,.487,.467,.171,.065)
  // Cast webs, with pin bores carried onto the outer face.
  diecut(b,verdigris,iron,.142,.031,[u-.114,v-.057,x+.462,v-.236,
    x+.479,v+.092,u+.008,v+.196,u-.127,v+.127],true)
  t.band(soot,at(x+.503,v-.081,0),.193,.257,.127,0,0,n,view)
  t.pipe(nickel,at(x+.503,v-.081,.23),at(x+.503,v-.081,.272),.077,n)
  // The disk is dished to its boss, with individual silver sintered tips.
  t.turn(zinc,h,[[.153,.059],[.153,.446],[.179,.446],[.179,.19],[.199,.159],
    [.199,.059],[.153,.059]],n,view)
  t.pipe(iron,at(u,v,.108),at(u,v,.222),.117,n)
  t.pipe(bronze,at(u,v,.215),at(u,v,.241),.076,6)
  t.pipe(edge,at(u,v,.223),at(u,v,.256),.042,8)
  const a=-.066,p=Math.PI+.066
  t.turn(ochre,h,[[.081,.502],[.197,.502],[.228,.48],[.228,.328],
    [.081,.328]],n,view,a,p)
  const rim=(k:number,r:number)=>at(u+r*Math.cos(a+(p-a)*k/n),v+r*Math.sin(a+(p-a)*k/n),.081)
  for(let j=0;j<n;j++)t.face([rim(j,.328),rim(j+1,.328),rim(j+1,.502),rim(j,.502)],ochre,
    [-view[0][0],0,-view[0][2]])
  t.turn(verdigris,h,[[.222,.466],[.239,.46],[.239,.427],[.218,.427]],n,view,.244,2.886)
  if(lod){
    // The pivot arm is behind the disk. Pin each end of the guard
    // into the casting and leave the toothed bottom edge exposed.
    for(const s of pair){
      bolt(u+.402*s,v+.039,.228,.015)
      bolt(x+.52+.153*s,v-.237,.2365,.014)
    }
    for(let j=0;j<(fine?15:9);j++){
      const phase=Math.PI*(1+(j+.5)/(fine?15:9))
      const r=Math.cos(phase),q=Math.sin(phase)
      t.beam(edge,at(u+.424*r,v+.424*q,.171),at(u+.457*r,v+.457*q,.171),.032,.062)
      if(fine&&j%2===1)t.pipe(seal,at(u+.379*r,v+.379*q,.174),at(u+.379*r,v+.379*q,.182),.008,7)
    }
  }
  // Trolley end stop, movable clamp and feed.
  box(verdigris,x-.77,y+.296,.236,.166,.135,.153)
  t.pipe(iron,at(x-.771,y+.286,.236),at(x-.771,y+.46,.236),.034,lod?9:6)
  t.pipe(claret,at(x-.886,y+.451,.233),at(x-.661,y+.451,.233),.032,lod?10:6)
  pan(iron,x+.338,v+.288,.079,.377,.398,.177,.066)
  box(verdigris,x+.384,v+.268,.147,.304,.291,.129)
  ticket(b,x+.387,v+.204,.2115)
  handle(b,u+.132,v+.359,.169,.305,.282,iron)
  formedTube(t,braid,[at(x+.45,v+.372,.133),at(x+.656,v+.372,.133),
    at(x+.656,v+.079,.133)],.027,.074,lod?10:6)
  if(lod){
    for(let j=0;j<4;j++)box(iron,x+.386,v+.29+j*.026,.209,.211,.012,.016)
    b.wear(x+.001,y+.247,.2945,w-.659,.01,7,.87)
  }
  // Snap-in stock fence and a pair of depth shoes stowed overhead.
  const r=y+1.731
  box(iron,x,r,.019,w-.141,.112,.052)
  for(const s of pair)box(nickel,x+.611*s,r,.087,.091,.25,.163)
  pan(verdigris,x-.027,r-.018,.134,w-.187,.183,.119,.027)
  box(zinc,x-.021,r-.049,.194,w-.261,.058,.029)
  box(ochre,x+.384,r,.202,.171,.274,.066)
  if(fine)for(let i=0;i<19;i++)box(iron,x-.67+.046*i,r-.046,.208,.005,i%4?.022:.039,.005)
}

// Portable wash set. The hose leaves a three-leg reel, follows the
// fairlead and ends at the spring clip on a separate lance.
export function wash(b:Bay){
  const {x,base,t,box,pan,lod,fine,at,view}=b
  const y=base+.102,v=y+.697,u=x-.134
  const n=fine?30:lod?16:10
  const p=at(u,v,0)
  shelf(b,y)
  pan(iron,u,y+.114,.125,1.073,.244,.251,.047)
  for(const s of pair){
    const a=u+.433*s
    t.beam(verdigris,at(a,y+.204,.065),at(u+s*.097,v-.054,.065),.106,.109)
    box(ochre,a,y+.191,.123,.119,.078,.267)
  }
  t.pipe(iron,at(u,v,.031),at(u,v,.249),.197,n)
  t.band(braid,p,.082,.212,.426,.156,0,n,view)
  t.band(verdigris,p,.204,.26,.478,.404,0,n,view)
  if(lod)for(let k=0;k<(fine?6:4);k++){
    const r=.405-k*(fine?.037:.054)
    t.band(k===1?iron:seal,p,.193,.234-k*.001,r,r-.029,0,n,view)
  }
  for(let j=0;j<3;j++){
    const a=j*2*Math.PI/3+.352
    t.beam(zinc,at(u+.112*Math.cos(a),v+.112*Math.sin(a),.257),
      at(u+.432*Math.cos(a),v+.432*Math.sin(a),.257),.053,.093)
  }
  t.pipe(iron,at(u,v,.229),at(u,v,.301),.129,n)
  t.pipe(ochre,at(u,v,.296),at(u,v,.329),.076,8)
  const a=x+.508
  box(nickel,a,v+.051,.037,.174,.642,.081)
  t.pipe(edge,at(a,y+.212,.147),at(a,v+.557,.147),.034,lod?10:6)
  t.pipe(iron,at(a,y+.247,.147),at(a,y+.576,.147),.059,lod?11:6)
  pan(claret,a-.041,y+.519,.149,.221,.131,.138,.041)
  for(const s of pair)box(iron,a,v+.026+.218*s,.114,.152,.061,.166)
  t.pipe(bronze,at(a,v+.501,.147),at(a,v+.605,.147),.06,8,.027)
  formedTube(t,braid,[at(u+.339,v-.146,.139),at(a-.121,v-.146,.139),
    at(a-.121,y+.147,.139),at(a,y+.147,.139),at(a,y+.284,.139)],.019,.047,7)
  const z=y+1.382
  shelf(b,z)
  pan(verdigris,x-.145,z+.11,.139,.809,.233,.269,.027)
  pan(iron,x-.187,z+.318,.118,.594,.298,.243,.037)
  indicator(b,x-.282,z+.339,.2395,false)
  box(zinc,x-.054,z+.336,.236,.157,.111,.032)
  handle(b,x-.191,z+.444,.139,.227,.118,ochre)
  cartridge(b,x+.454,z,.149,.545,bronze)
}
