// Hosted Node 24. THEMES=ice node plantStair.mjs
// Optional VIEWS=1 node plantStair.mjs seatplan/live.json for chart cameras.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {portStation}=await library('garages/portStation.ts')
const {portSeats}=await library('garages/portContacts.ts')
const {serviceFlights,gauge,headroom}=await library('garages/plantStairPlan.ts')
const {airport}=await library('mobility/arterial.ts')
const {portEV,driveway}=await library('garages/portPlan.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {abs,min,max,ceil}=Math
const fmt=p=>p.map(q=>+q.toFixed(4)).join(',')
const errors=new Set()
const widths=[-.699,-.643,-.432,-.15,0,.15,.432,.643,.699]
let passages=0,spans=0,rays=0,handles=0,thermal=0,sweeps=0
const cameras=[]

// True clipping, including triangles that cross an air volume without
// any vertices inside. Axes x,y,z, unlike the chart's x,z,y order.
function hits({lo,hi,points},l,r,b,t,d,f){
  if(lo[0]>r||hi[0]<l||lo[1]>t||hi[1]<b||lo[2]>f||hi[2]<d)return false
  for(const [i,s,end] of [[0,1,l],[0,-1,r],[1,1,b],[1,-1,t],[2,1,d],[2,-1,f]]){
    const next=[]
    for(let k=0;k<points.length;k++){
      const p=points[k],q=points[(k+1)%points.length],a=s*(p[i]-end),c=s*(q[i]-end)
      if(a>=0)next.push(p)
      if((a<0)!==(c<0))next.push(p.map((v,j)=>v+(q[j]-v)*a/(a-c)))
    }
    if(!next.length)return false
    points=next
  }
  return true
}
function height({lo,hi,points:[a,b,c]},x,z){
  if(x<lo[0]-1e-7||x>hi[0]+1e-7||z<lo[2]-1e-7||z>hi[2]+1e-7)return
  const u=b[0]-a[0],v=b[2]-a[2],m=c[0]-a[0],n=c[2]-a[2],det=u*n-v*m
  // Positive XZ area is the actual top surface with the production winding.
  if(det<1e-11)return
  const i=((x-a[0])*n-(z-a[2])*m)/det,j=((z-a[2])*u-(x-a[0])*v)/det
  if(i< -1e-7||j< -1e-7||i+j>1.0000001)return
  return a[1]+i*(b[1]-a[1])+j*(c[1]-a[1])
}

function fit(theme,lod){
  const fail=label=>errors.add(theme+'/'+lod+' '+label)
  const {x,front,end,level,count,tread,approach:stage}=serviceFlights[theme],rise=level/count
  const turn=Math.sign(x)*4.014
  const start=min(turn,x)-.748,finish=max(turn,x)+.748
  if(rise>.175||tread<.28||gauge<.7||headroom<2.34||front-(count-1)*tread-end<1.44)fail('nominal clearance')
  const w=new Works(),g=w.g
  portStation(w,theme,lod)
  const boxes=Array.from(portSeats(theme)),tris=[]
  const point=j=>[g.pos[3*j],g.pos[3*j+1],g.pos[3*j+2]]
  for(let k=0;k<g.idx.length;k+=3){
    const j=g.idx[k],p=point(j),q=point(g.idx[k+1]),r=point(g.idx[k+2])
    const lo=p.map((v,i)=>min(v,q[i],r[i])),hi=p.map((v,i)=>max(v,q[i],r[i]))
    if(lo[0]>finish+.26||hi[0]<start-.26||lo[2]>stage+.722||hi[2]<end||lo[1]>level+2.39||hi[1]<-.01)continue
    tris.push({points:[p,q,r],lo,hi,heated:w.heated?.some(([a,b])=>j>=a&&j<b)})
  }
  function air(id,l,r,b,t,d,f){
    if([l,r,b,t,d,f].some(v=>!Number.isFinite(v))||r<=l||t<=b||f<=d)throw Error('invalid prism')
    const surface=tris.find(q=>hits(q,l,r,b,t,d,f))
    if(surface)fail(id+' render '+fmt(surface.points[0]))
    const collision=boxes.find(([L,R,D,F,B,T])=>L<r&&R>l&&D<f&&F>d&&B<t&&T>b)
    if(collision)fail(id+' contact '+fmt(collision))
    spans++
  }
  function sample(id,a,y,z,heat){
    rays++
    const face=tris.find(q=>abs(height(q,a,z)-y)<.00008)
    if(!face)fail(id+' no surface '+fmt([a,y,z]))
    if(heat){
      if(!face?.heated)fail(id+' cold tread')
      thermal++
    }
    if(!boxes.some(([L,R,D,F,,T])=>L<=a&&R>=a&&D<=z&&F>=z&&abs(T-y)<.00008))
      fail(id+' unsupported '+fmt([a,y,z]))
  }
  const margin=.699
  air('approach',min(x,turn)-margin,max(x,turn)+margin,.002,2.34,stage-margin,stage+margin)
  for(let i=0;i<=88;i++){
    const u=turn+(x-turn)*i/88
    for(const v of widths)sample('approach',u,0,stage+v,false)
  }
  const run=(id,near,far,y,heat)=>{
    air(id,x-margin,x+margin,y+.001,y+2.34,far+.0001,near-.0001)
    // Include the shoulder projection across neighbouring nosings when
    // the shoe still belongs to this step, including the first riser.
    air(id+' carry',x-margin,x+margin,y+.46,y+2.14,max(end+.016,far-.254),near+.254)
    const n=ceil((near-far)/.023)
    for(let i=0;i<n;i++)for(const u of widths)sample(id,x+u,y,near-(i+.5)*(near-far)/n,heat)
  }
  run('approach turn',stage,front,0,false)
  for(let j=0;j<count;j++){
    const h=rise*(j+1),z=front-j*tread
    run('step '+j,z,j===count-1?end+.021:z-tread,h,theme==='ice')
    for(const s of [-1,1]){
      const grip=tris.some(q=>{
        const y=height(q,x+s*.813,z-.132)
        return y>h+.904&&y<h+1.096
      })
      if(!grip)fail('missing safety rail step '+j+' side '+s)
      handles++
    }
  }
  // The patch is at the outboard edge of the turnaround. Require clear
  // separation from a 5.4 x 2.3 m body throughout the complete drive.
  const L=min(x,turn)-margin,R=max(x,turn)+margin
  const hx=(R-L)*.5,cx=(L+R)*.5
  for(const p of driveway.poses){
    const u=p.x-cx,v=p.z-stage,c=abs(p.c),s=abs(p.s)
    if(abs(u)<hx+1.15*c+2.7*s&&abs(v)<margin+1.15*s+2.7*c&&
      abs(u*p.c-v*p.s)<1.15+hx*c+margin*s&&abs(u*p.s+v*p.c)<2.7+hx*s+margin*c)
      fail('car overlaps approach '+fmt([p.x,p.z]))
    sweeps++
  }
  console.log(theme,lod,'risers',count,'rise',rise,'run',tread,'landing',front-(count-1)*tread-end,
    'clear m',margin*2,2.34,'triangles in route',tris.length)
  passages++
}
for(const theme of themes){
  for(const lod of [0,1,2])fit(theme,lod)
  if(process.env.VIEWS==='1'){
    const file=process.argv.slice(2).find(q=>q.endsWith('.json'))
    const input=JSON.parse(readFileSync(file,'utf8'))
    const city=input.capital??input.site?.capital??input
    if(theme!==['alpine','badlands','ice'][city.gate[6]])continue
    const name={alpine:'range',ice:'frost',badlands:'copper'}[theme]
    const v=portEV(airport(city).roads.find(q=>q.atrium))
    const {x,front,end,level}=serviceFlights[theme]
    const convert=([a,b,c])=>[v.x+v.dx*a-v.dz*c,v.y+b,v.z+v.dz*a+v.dx*c]
    const from=[x-Math.sign(x)*(theme==='ice'?1.393:2.06),1.65,front+(theme==='badlands'?1.679:3.176)]
    cameras.push({name:name+'-a1-staff-step',from:convert(from),at:convert([x,level+1.018,front-.779]),metric:true,fov:1.113,wait:165},
      {name:name+'-a1-staff-entry',from:convert([x,1.61,front+.747]),at:convert([x,level+1.08,end]),metric:true,fov:.976,wait:165})
  }
}
console.log({passages,spans,rays,handles,thermal,sweeps,faults:errors.size})
if(cameras.length)console.log('cameras',JSON.stringify(cameras))
if(errors.size){console.log([...errors].slice(0,32).join('\n'));process.exitCode=1}
