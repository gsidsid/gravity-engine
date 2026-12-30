// Hosted only. Pair the studio geometry with the full street worker.
// THEMES=badlands node tools/capital/dispatch/porticoBearing.mjs seatplan/live.json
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

const {accessLots}=await library('access/routes.ts')
const {registerWinterSeats,winterLots}=await library('access/frostSites.ts')
const {paving,sills}=await library('../urban/terraces.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const plots=accessLots(street,w),receiver={}
if(code===2)registerWinterSeats(receiver,id=>{
  assert.equal(id,n)
  return furnish(w,street,kit)
})
const lots=code===2?winterLots(receiver,street,n,plots):plots
const mask=sills(street)[n]
function pack(build){
  const g=new Works()
  build(g)
  const task=prepareWorks(g,false,true)
  let run
  do { run=task.next() } while(!run.done)
  return run.value
}
const court=pack(g=>paving(g,...structuredClone([theme,w[2],w[3],mask,false,w[10]-4,lots,w[11]])))
const face=pack(g=>addressModel(g,theme,94,addr[6],2))
function locate(part,instance){
  const {data:{position:p,indices:i,normal:t},panel}=part
  const plan=[]
  for(let j=0;j<i.length;j+=3){
    const u=i[j],v=i[j+1],m=i[j+2]
    if(t[u*3+1]<.81||max(p[u*3+1],p[v*3+1],p[m*3+1])>.01805)continue
    const q=k=>[p[3*k],p[3*k+1],p[3*k+2]]
    const make=k=>instance?q(k):local(lot,world(w,q(k)))
    const [x,y,z]=make(u),a=make(v),b=make(m)
    if(max(x,a[0],b[0])< -34||min(x,a[0],b[0])>34||
       max(z,a[2],b[2])<16||min(z,a[2],b[2])>22.6)continue
    const l=a[0]-x,d=a[2]-z,h=b[0]-x,r=b[2]-z
    const det=l*r-h*d
    if(det<1e-9)continue
    plan.push({x,y,z,l,d,h,r,det,ay:a[1]-y,by:b[1]-y,
       dry:!!(panel&&panel[4*u]===-1),stock:panel?.[4*u+2]})
  }
  console.log(instance?'theatre':'base',plan.length,'near triangles')
  return (u,v)=>{
    let height=-Infinity,stock=0,heated=false
    for(const p of plan){
      const a=(u-p.x)*p.r-(v-p.z)*p.h
      if(a< -1e-10||a>p.det+1e-10)continue
      const b=(v-p.z)*p.l-(u-p.x)*p.d
      if(b< -1e-10||a+b>p.det+1e-10)continue
      const slab=p.y+(a*p.ay+b*p.by)/p.det
      if(slab>height){
        height=slab;stock=p.stock;heated=p.dry
      }
    }
    return {height,stock,heated}
  }
}
const base=locate(court,false),top=locate(face,true)
const b=site(new Works(),theme,4,2)
const flags=[],fields={}
function step(x,z,name,covered=true){
  const p=base(x,z),q=top(x,z)
  const stat=fields[name]??={count:0,foundation:0,baseHeat:0,topHeat:0,highest:-Infinity,lowest:Infinity}
  const height=max(p.height,q.height)
  const error=abs(p.height)>.00015||!Number.isFinite(height)||height<-.00015||height>.01805||
    covered&&height<.001||covered&&code===2&&!q.heated
  stat.highest=max(stat.highest,height);stat.lowest=min(stat.lowest,height)
  stat.count++
  if(p.heated)stat.baseHeat++
  if(q.heated)stat.topHeat++
  if(height<.0001)stat.foundation++
  if(error&&flags.length<24)flags.push({name,x,z,p,q})
}
// The four original bearings reach the ground behind the reveal. The
// two unheated cities must retain the real ward between stone and curb.
for(const sign of [-1,1])for(const corner of [true,false]){
  const p=arcadeSeat(b,sign,corner)
  for(let x=-.835;x<=.836;x+=.0179)for(let z=-.906;z<=.9;z+=.0181)
    step(p.x+x,p.z+z,'socket',code===2)
  for(let z=21.18;z<21.91;z+=.01271)for(let x=-.883;x<.819;x+=.0343)
    step(p.x+x,z,'grille')
}
for(let z=16.539;z<22.19;z+=.04531)for(let x=-3.197;x<3.2;x+=.07631)
  step(x,z,'crossing',z<21.93)
for(const hand of [-1,1])for(let z=16.551;z<22.13;z+=.0274)for(let x=-1.21;x<1.218;x+=.0654)
  step(hand*26.249535+x,z,'shop',z<21.95)
console.log({fields,flags})
assert.equal(flags.length,0)
if(code!==2)assert(fields.socket.foundation>900)
assert(fields.crossing.foundation>0)
writeFileSync('porticoBearing.json',JSON.stringify({theme,ward:n,lease:j,fields,flags},null,2))
