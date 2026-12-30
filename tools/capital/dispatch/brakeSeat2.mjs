// Hosted only. Sample seat, pedal and leg clearances on the production
// mesh in metres. These are design clearances, not occupant simulation.
import { Works,library } from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {namiFloor,namiSquab}=await library('mobility/workshop/namiPlan.ts')
const {abs,min,max}=Math
const errors=new Set()
const expect=(ok,...why)=>{if(!ok&&errors.size<48)errors.add(why.join(' '))}
const mm=x=>Math.round(x*1e4)/10
let rays=0
function access(g){
  const panels=[]
  for(let i=0;i<g.idx.length;i+=3){
    const [a,b,c]=g.idx.slice(i,i+3).map(j=>g.pos.slice(j*3,j*3+3))
    const lo=a.map((x,k)=>min(x,b[k],c[k])),hi=a.map((x,k)=>max(x,b[k],c[k]))
    if(hi[1]<.27||hi[0]<-.63||lo[0]>.63||lo[2]>.98||hi[2]<-1.14)continue
    const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k])
    panels.push({a,u,v,lo,hi})
  }
  return (axis,x,y)=>{
    rays++
    const k=axis===1?2:1
    const list=[]
    for(const {a,u,v,lo,hi} of panels){
      if(x<lo[0]||x>hi[0]||y<lo[k]||y>hi[k])continue
      const den=u[0]*v[k]-u[k]*v[0]
      if(abs(den)<1e-12)continue
      const i=((x-a[0])*v[k]-(y-a[k])*v[0])/den
      const j=((y-a[k])*u[0]-(x-a[0])*u[k])/den
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      list.push(a[axis]+i*u[axis]+j*v[axis])
    }
    return list.sort((a,b)=>a-b)
  }
}

for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const d of [0,1,2]){
  const g=new Works(),key=theme+'/'+d
  fleet(g,theme,11,d)
  const scan=access(g.g)
  const floor=(x,z)=>scan(1,x,z).filter(y=>y<.43).at(-1)
  // A continuous level passenger deck above the traction cassette.
  for(const x of [-.47,-.337,-.298,-.239,.217,.298,.337,.469])for(const z of [.391,.542,.66,-.283,-.547]){
    const y=floor(x,z)
    expect(abs(y-namiFloor)<.0001&&y>.277&&y<.36,key,'floor',x,z,y)
  }
  if(!d)continue
  const seats=[]
  for(const x of [-.337,.337])for(const z of [.182,-.767]){
    const top=scan(1,x,z).filter(y=>y<.623).at(-1)
    expect(top>namiSquab+.042&&top<namiSquab+.083,key,'cushion',x,z,top)
    expect(top-namiFloor>.167&&top-namiFloor<.237,key,'seat rise',x,z,top-namiFloor)
    seats.push(top)
  }
  const rim=scan(1,-.337,.412).find(y=>y>.588)
  expect(rim-seats[0]>.2&&rim-seats[0]<.29,key,'wheel margin',rim,seats[0])
  // Test the forward sweep below the rim and either side of the column.
  // Verify the back of the front shell leaves the rear row a knee bay.
  for(const x of [-.441,-.401,-.262,-.218])for(const y of [.617,.652,.688]){
    const z=scan(2,x,y)
    expect(!z.some(k=>k>.338&&k<.603),key,'column corridor',x,y,z.map(mm))
    expect(!z.some(k=>k>-.593&&k<-.242),key,'rear clearance',x,y,z.map(mm))
  }
  for(const [x,y,z] of [[-.359,1.14,.112],[-.337,1.17,.144],[-.315,1.2,.171]]){
    const roof=scan(1,x,z).find(v=>v>y)
    expect(roof-y>.152&&roof-y<.267,key,'eye to roof',x,y,roof)
    expect(y-seats[0]>.63&&y-seats[0]<.75,key,'eye to cushion',x,y,seats[0])
  }
  const pads=[]
  if(d===2)for(const [x,y] of [[-.366,.411],[-.236,.403]]){
    // The leading surface should be the pedal, with free toe space
    // above the heel and no console or column hanging in front of it.
    const face=scan(2,x,y).find(k=>k>.416)
    expect(face>.658&&face<.76,key,'pedal face',x,face)
    const foot=scan(1,x,face+.005).filter(v=>v>.33&&v<.47)
    const gap=foot[0]-namiFloor
    expect(foot.length>1&&gap>.033&&gap<.089,key,'heel gap',x,gap)
    for(const u of [-.017,0,.017])for(const h of [-.019,0,.019]){
      const first=scan(2,x+u,y+h).find(k=>k>.416)
      expect(abs(first-face)<.0001,key,'pad access',x,u,h,first)
    }
    pads.push([mm(face),mm(gap)])
  }
  console.log(key,{cushionsMM:seats.map(mm),rimMM:mm(rim),marginMM:mm(rim-seats[0]),pedalZAndGapMM:pads})
}
console.log({rays,errors:[...errors]})
if(errors.size)process.exitCode=1
