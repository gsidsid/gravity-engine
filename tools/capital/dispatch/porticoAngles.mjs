// Hosted: THEMES=ice node tools/capital/dispatch/porticoAngles.mjs seatplan/live.json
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
function inBox(lot,a,b,pad=.08){
  const [,,w,h,,height]=lot
  const x=local(lot,a),q=local(lot,b)
  let l=0,r=1
  for(let i=0;i<3;i++){
    const low=i===1?-pad:-(i===0?w:h)-pad,high=(i===0?w:i===1?height:h)+pad
    const d=q[i]-x[i]
    if(abs(d)<1e-7){if(x[i]<low||x[i]>high)return false;continue}
    const p=(low-x[i])/d,e=(high-x[i])/d
    l=max(l,min(p,e));r=min(r,max(p,e))
    if(l>r)return false
  }
  return true
}




const {addressModel}=await library('../urban/models.ts')
const {arcadeSeat}=await library('fitout/supports.ts')
const {address:site}=await library('../urban/fronts/site.ts')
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
const items=[]
function model(tag,make,xform){
  const w=new Works()
  make(w)
  const {pos,idx}=w.g
  const p=[]
  for(let i=0;i<pos.length;i+=3)p.push(xform(pos.slice(i,i+3)))
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=[p[idx[i]],p[idx[i+1]],p[idx[i+2]]]
    if(min(a[1],b[1],c[1])>6.2||max(a[2],b[2],c[2])<15.4||
      min(a[2],b[2],c[2])>26.9||min(a[0],b[0],c[0])>7.7)continue
    items.push({tag,a,e:sub(b,a),f:sub(c,a)})
  }
}
model('venue',g=>addressModel(g,theme,94,addr[6],2),x=>x)
const close=[]
for(const q of furnish(w,street,kit)){
  if(q.y>4.9)continue
  const seat=fixture(w,q),[x,,z]=local(lot,world(seat.lot,[0,0,0]))
  const margin=seat.lot[2]+seat.lot[3]
  if(z<15.4-margin||z>26.9+margin||x>7.7+margin||x< -34-margin)continue
  close.push(seat)
  model(seat.id,g=>seat.piece.build(g,true),p=>local(lot,world(seat.lot,p)))
}
function ray(eye,v){
  let depth=Infinity,tag
  for(const q of items){
    const p=cross(v,q.f),det=dot(q.e,p)
    if(abs(det)<1e-10)continue
    const d=sub(eye,q.a),u=dot(d,p)/det
    if(u<0||u>1)continue
    const h=cross(d,q.e),t=dot(h,v)/det
    if(t<0||t+u>1)continue
    const along=dot(q.f,h)/det
    if(along>.00001&&along<depth){depth=along;tag=q.tag}
  }
  return {tag,depth,x:eye[0]+depth*v[0],y:eye[1]+depth*v[1],z:eye[2]+depth*v[2]}
}
const b=site(new Works(),theme,4,2),aisle=arcadeSeat(b,-1,false)
const photos=[]
function pose(name,eye,aim,fov,purpose,minHits){
  const f=unit(sub(aim,eye)),r=unit(cross(f,[0,1,0])),up=cross(r,f)
  let near=Infinity,score=0,v=0
  for(let i=-15;i<=15;i++)for(let k=-9;k<=9;k++){
    const dir=unit(f.map((a,j)=>a+tan(fov*.5)*(r[j]*16/9*i/15+up[j]*k/9)))
    const hit=ray(eye,dir)
    near=min(near,hit.depth)
    if(hit.tag==='venue'){
      v++
      if(purpose(hit))score++
    }
  }
  console.log(name,{visible:score,venue:v,near})
  assert(near>.211&&score>=minHits,'occlusion at '+name)
  photos.push({name:town+'-portico-'+name,from:round(world(lot,eye)),at:round(world(lot,aim)),metric:true,fov,wait:167})
}
const footprint=q=>abs(q.x-aisle.x)<.98&&abs(q.z-aisle.z)<1.04&&q.y<3.1
const deck=q=>q.y<.023&&q.z>b.front+.013&&q.z<b.v
pose('avenue',wide,[5.35698,4.17,25.40083],1.018,footprint,4)
pose('bearing',[-9.296,1.65,22.104],[-4.865,1.214,19.872],.997,footprint,41)
pose('sleeve',[-7.55,1.652,20.409],[-5.156,1.194,19.947],1.148,footprint,56)
pose('outlet',[-6.776,1.512,22.931],[-5.261,.193,21.187],.905,
  q=>deck(q)&&q.z>=21.347&&q.z<=21.635,9)
pose('run',[-16.471,1.65,19.139],[-4.304,.717,20.036],.996,deck,54)
pose('entry',[-2.332,1.65,22.462],[.513,.317,18.434],1.06,
  q=>deck(q)&&abs(q.x)<3.75,30)
console.log({triangles:items.length,fittings:close.length,views:photos.length})
writeFileSync('porticoAngles.json',JSON.stringify(photos,null,2))
