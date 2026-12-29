// Hosted alongside refectory.mjs. Evaluate the covered response after
// roof preparation on the same flat and curved surfaces the client sees.
import { Works, library } from '../terrace/load.mjs'
const {prepareWorks}=await library('../port/prepared.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {display}=await library('../urban/fronts/fittings.ts')
const {shopDepth,upstand}=await library('fitout/refectoryKit.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const faults=[],themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
let rooms=0,triangles=0,active=0,shade=0,hot=0,cold=0,crossings=0,returns=0
for(const theme of themes)for(let id=0;id<12;id++)for(const hall of [false,true])for(const hand of [-1,1]){
  const work=new Works(),g=work.g,b=address(buildingWorks(work,theme),theme,id,2)
  const [name,trade]=(hall?b.plan.hall:b.plan.street)[hand<0?0:1]
  const d=shopDepth(name,trade)
  if(!d)continue
  const span=hall?b.front-b.back:b.edge-b.side,w=Math.min(11.81,.396*span)
  display(b,trade,-hand*span*.174,w,upstand(name,trade),name)
  const key=[theme,id+90,name].join('/')
  const pos=g.pos.slice(),idx=g.idx.slice(),norm=g.norm.slice()
  let gap=Infinity
  for(let i=2;i<pos.length;i+=3)gap=Math.min(gap,-pos[i])
  if(gap<.02)faults.push([key,'glass seat',gap])
  const {finish}=g.content()
  const stock=finish.slice()
  mapRoofs(work,roofStudy(16,1,100,100,66),2)
  const upload=prepareWorks(work,false,true)
  let next=upload.next()
  while(!next.done)next=upload.next()
  const panel=next.value.panel
  let coldPoints=0,warmPoints=0,mixed=0,hi=0,glare=0,inside=0,samples=0,middle=0,top=0
  for(let i=0;i<pos.length/3;i++){
    const k=i*4,kind=stock[i*2+1],heat=panel[k]===-2?panel[k+1]:0
    if(!Number.isFinite(heat)||Math.abs(heat)>.954)faults.push([key,'response',i,heat])
    if((kind===70||kind===71)&&heat!==0)glare++
    if(kind===70||kind===71||kind<64||kind>74)continue
    if(panel[k]!==-2)continue
    inside++
    if(heat<-.035)warmPoints++
    if(heat>.035)coldPoints++
    if(Math.abs(heat)>.49)hi++
    if(norm[i*3+2]>.999&&Math.abs(pos[i*3+2]+d-.111)<.00001){
      samples++
      if(Math.abs(heat)>.074)middle++
      top=Math.max(top,Math.abs(heat))
    }
  }
  for(let i=0;i<idx.length;i+=3){
    let min=0,max=0
    for(let q=i;q<i+3;q++){
      const k=idx[q]*4
      if(panel[k]!==-2)continue
      min=Math.min(min,panel[k+1])
      max=Math.max(max,panel[k+1])
    }
    if(min<-.002&&max>.002)mixed++
  }
  if(samples<125||middle<4||!hi||glare||mixed||warmPoints+coldPoints<125)
    faults.push([key,{samples,middle,hi,glare,mixed,coldPoints,warmPoints}])
  console.log(key,{samples,middle,top:+top.toFixed(3),coldPoints,warmPoints,hi,inside,mixed,glare,gap})
  warmPoints+coldPoints>0?active++:shade++
  rooms++;hot+=warmPoints;cold+=coldPoints;crossings+=mixed;returns+=middle;triangles+=idx.length/3
}
console.log({rooms,active,shade,hot,cold,crossings,returns,triangles,issues:faults.length})
console.log(faults.slice(0,35))
if(rooms!==30*themes.length||faults.length)process.exitCode=1
