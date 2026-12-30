// Hosted: THEMES=ice node tools/capital/dispatch/fittingFrame.mjs seatplan/live.json
// Locate the signed #324i cinema. Test the first surfaces of the complete
// current model and nearby sidewalk fixtures before writing observer poses.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {sub,cross,unit}=await library('../vessel/geometry.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site?.capital??signed
const [,,,,,,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
interchanges(street)
const {abs,min,max,tan}=Math

const round=p=>p.map(v=>+v.toFixed(5))

function world([a,b,,,floor,,c,s],[x,y,z]){return [a+x*c+z*s,floor+y,b-x*s+z*c]}
function local([x,z,,,y,,c,s],[u,a,v]){return [(u-x)*c-(v-z)*s,a-y,(u-x)*s+(v-z)*c]}
function fixture(w,{piece:p,x,y,z,turn}){
  const a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [X,Y,Z]=world(w,[x,y,z])
  return {lot:[X,Z,p.width*.5,p.depth*.5,Y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}
const {addressModel}=await library('../urban/models.ts')
const {dot}=await library('../vessel/geometry.ts')
const [original,expected,wardNo]=[
 [[-3472.12342,361.65,2582.94615],2447,202],
 [[1072.8922,361.65,5514.84349],4922,425],
 [[-1590.251147951095,481.65,-3794.691966515155],3306,298]
][code]
const wide=[-15.1060818,1.65,25.715]
let place
for(const [n,w] of street.wards.entries()){
  if(abs(w[4]-original[1]+1.65)>.04)continue
  const [x,,z]=local(w,original)
  if(abs(x)>w[2]+1||abs(z)>w[3]+1)continue
  for(let j=w[8];j<w[8]+w[9];j++){
    const addr=address(street,j)
    if(addr[5]!==94)continue
    const lot=building(w,addr)
    const err=Math.hypot(...sub(local(lot,original),wide))
    if(err<.03)place={n,w,j,addr,lot,err}
  }
}
assert(place,'No f94 matching the photographed walk; use current live, not alternate')
const {w,n,j,lot,addr,err}=place
console.log('matched',town,{ward:n,lease:j,previous:[wardNo,expected],err})

const eye=original,aim=[[-3466.3507113629194,364.17,2602.5805997327243],
 [1091.427053934936,364.17,5506.166232891236],[-1600.8983889693213,484.17,-3812.169719795234]][code]
const f=unit(sub(aim,eye)),r=unit(cross(f,[0,1,0])),up=cross(r,f)
const size=2,W=1360/size,H=382,scale=765/(2*size*Math.tan(1.018/2))
const zBuffer=new Float64Array(W*H).fill(Infinity),ids=new Int32Array(W*H).fill(-1),objects=[]
function project(v){
  const d=sub(v,eye),z=dot(d,f)
  return [W*.5+dot(d,r)*scale/z,382.5/size-dot(d,up)*scale/z,z]
}
function placeMesh(id,loc,make){
  const g=new Works()
  make(g)
  const {pos,idx,uv}=g.g
  const a=objects.length
  let old=0,available=0
  for(let i=0;i<uv.length;i+=2){
    if(uv[i]<-.5&&uv[i+1]<-48&&uv[i+1]>-50)old++
    if(uv[i]<-.5&&uv[i+1]===-1)available++
  }
  const q={id,lot:loc,observer:round(local(loc,eye)),triangles:idx.length/3,old,available,lamps:g.lamps.length,total:0,bounds:[W,H,-1,-1]}
  objects.push(q)
  const points=[]
  for(let i=0;i<pos.length;i+=3)points.push(project(world(loc,pos.slice(i,i+3))))
  for(let k=0;k<idx.length;k+=3){
    const [x,y,z]=points[idx[k]],[u,v,j]=points[idx[k+1]],[h,l,m]=points[idx[k+2]]
    if(min(z,j,m)<.06)continue
    const det=(u-x)*(l-y)-(v-y)*(h-x)
    if(abs(det)<1e-8)continue
    const x0=max(0,Math.floor(min(x,u,h))),x1=min(W-1,Math.ceil(max(x,u,h)))
    const y0=max(0,Math.floor(min(y,v,l))),y1=min(H-1,Math.ceil(max(y,v,l)))
    for(let b=y0;b<=y1;b++)for(let c=x0;c<=x1;c++){
      const xx=c+.5-x,yy=b+.5-y,p=(xx*(l-y)-yy*(h-x))/det,t=((u-x)*yy-(v-y)*xx)/det
      if(p<0||t<0||p+t>1)continue
      const depth=1/((1-p-t)/z+p/j+t/m),at=b*W+c
      if(depth>=zBuffer[at])continue
      zBuffer[at]=depth;ids[at]=a
    }
  }
}
placeMesh('portico',lot,g=>addressModel(g,theme,94,addr[6],2))
for(const q of furnish(w,street,kit)){
  if(q.y>4.9)continue
  const seat=fixture(w,q)
  const d=Math.hypot(...local(seat.lot,eye)),k=seat.piece
  if(d>39||project(world(seat.lot,[0,0,0]))[2]<-.8)continue
  placeMesh(seat.id,seat.lot,g=>k.build(g,d<18))
}
for(let i=0;i<ids.length;i++)if(ids[i]>=0){
  const body=objects[ids[i]],x=i%W,y=Math.floor(i/W),b=body.bounds
  body.total+=size*size
  b[0]=min(b[0],x);b[1]=min(b[1],y);b[2]=max(b[2],x);b[3]=max(b[3],y)
}
const visible=objects.filter(q=>q.total>10).sort((a,b)=>b.total-a.total)
for(const q of visible){
  q.bounds=q.bounds.map(v=>size*v)
  console.log(q.id,q.total,'bounds',q.bounds,'eye in body',q.observer,'emitters',q.lamps,'bare UVs',q.available,'old chart',q.old)
}
const sight=[[ [719,486],[719,510],[730,499],[736,453] ],
 [[793,663],[753,525],[751,480],[781,596],[1122,548],[1214,596]],
 [[1156,460],[1114,508],[1253,511],[954,671],[732,471]]][code].map(([x,y])=>{
 const c=Math.floor(x/size),b=Math.floor(y/size),v=b*W+c,d=zBuffer[v],o=objects[ids[v]]
 if(!o)return {x,y}
 const p=f.map((q,i)=>eye[i]+d*(q+r[i]*(c+.5-W*.5)/scale+up[i]*(382.5/size-b-.5)/scale))
 return {x,y,id:o.id,point:round(local(o.lot,p))}
})
console.log('survey hits',JSON.stringify(sight))
writeFileSync('fittingFrame.json',JSON.stringify({theme,eye,aim,visible,sight},null,2))
assert(sight.some(s=>s.id&&s.id!=='portico'),'no foreground model at selected samples')
