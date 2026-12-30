import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { library, root } from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {address,building}=await library('../urban/chart.ts')
const {decodeSite}=await library('../simulation/sites.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const {clients,estateIndex,familyLimit}=await library('../urban/estates/ledger.ts')
const sharp=createRequire(new URL('station.ts',root))('sharp')
const plan=decodeSite(readFileSync(process.argv[2],'utf8'))
const c=plan.capital, [gx,gz,gy,,,sn,idx]=c.gate, title=['Range','Copper','Frost'][idx]
const plazas=plazaPlan(c)
const districts=c.districts||[],gates=new Set(districts.map(x=>x[3]))
const baseline=process.env.INITIAL==='1'
const limit=[6000,10000,14000,18000,22000,30000,40000,Infinity]
const step=()=>({count:0,area:0,height:0,cover:0,homes:0,lower:0,specials:0,occupied:0,repeat:0,same:0,gaps:[],h:[],distance:[],wards:0})
const band=Array.from(limit,step),single=step(),urbs=step(),sat=step()
const size=2352,scale=size/232000
const coords=(x,z)=>[Math.round((x-gx)*scale+size/2),Math.round((z-gz)*scale+size/2)]
const points=Buffer.alloc(size*size*3)
const canv=Buffer.alloc(size*size*3)
for(let i=0;i<size*size;i++){
  const v=(i%size-size/2)/scale,u=(Math.floor(i/size)-size/2)/scale
  const ring= Math.abs(Math.hypot(u,v)%10000-5000)>4935?6:0
  const grid= Math.min(Math.abs(v-10000*Math.round(v/10000)),Math.abs(u-10000*Math.round(u/10000)))<82?5:0
  canv[3*i]=12+ring+grid;canv[3*i+1]=20+ring+grid;canv[3*i+2]=29+ring+grid
}
function plot(x,z,colour,weight,shade=1){
  const [a,b]=coords(x,z)
  if(a<0||a>=size||b<0||b>=size)return
  const k=(b*size+a)*3
  for(let t=0;t<3;t++){
    const m=colour[t]*shade
    points[k+t]=Math.min(255,points[k+t]+Math.round(m*weight))
  }
}
function route(x,z,u,v,colour){
  const n=Math.ceil(Math.hypot(u-x,v-z)*scale)
  for(let j=0;j<n;j++)plot(x+(u-x)*j/n,z+(v-z)*j/n,colour,.71)
}
let vacant=0,collisions=0,unseen=0
const near=[],wardCount=[]
function record(b,p,h,r,g){
   b.h.push(h); b.gaps.push(g); b.height+=h; b.count++
   b.distance.push(r); b.homes+=+p.home; b.lower+=+(p.f<3)
   b.specials+=+(p.f>=9&&p.f<16);b.occupied+=4*p.u*p.v
   b.repeat+=Number(!!p.repeat);b.same+=Number(!!p.same)
}
let sorted=0
for(let j=0;j<c.wards.length;j++){
  const w=c.wards[j], [x,z,u,v,y,,cs,s,a,n]=w
  assert.equal(sorted,a);sorted+=n
  const r=Math.hypot(x-gx,z-gz),regional=districts.some(t=>j>=t[1]&&j<t[1]+t[2])
  const other=regional?sat:urbs
  const stats=band[limit.findIndex(t=>t>r)]
  const plaza=plazas.at.get(w),lots=[]
  for(let i=a;i<a+n;i++){
    if(retired(plaza,i)){unseen++;continue}
    const q=address(c,i),[e,d,A,B,h,f,k,t]=q
    const estate=(f>=16&&f<46||f>=124&&f<familyLimit)?clients[estateIndex(f)]:null
    const home=f<=2||estate?.use===0
    const [east,south]=building(w,q)
    const p={e,d,u:t%2?B:A,v:t%2?A:B,h,f,k,home,dist:1e12,east,south}
    assert.ok(Math.abs(e)+p.u<=u&&Math.abs(d)+p.v<=v)
    for(const o of lots){
      const X=Math.abs(o.e-e)-p.u-o.u,Z=Math.abs(o.d-d)-p.v-o.v
      const space=Math.hypot(Math.max(0,X),Math.max(0,Z))
      if(X<0&&Z<0){if(collisions<10)console.log('cross',j,i,p.f,o.f,X,Z);collisions++}
      for(const [l,m] of [[o,p],[p,o]])if(space<l.dist){l.dist=space;l.repeat=l.f===m.f&&l.k===m.k;l.same=l.f===m.f}
    }
    lots.push(p)
  }
  if(!lots.length)vacant++
  for(const v0 of [stats,other,single]){
    v0.area+=4*u*v;v0.wards++
    for(const p of lots)record(v0,p,p.h,r,p.dist<1e9?p.dist:null)
  }
  for(const p of lots)plot(p.east,p.south,p.home?[54,201,184]:p.h>120?[249,192,111]:[128,161,203],.88)
  if(lots.length>=4&&n===lots.length&&n<28&&!gates.has(j)){
    let built=lots.reduce((s,p)=>s+4*p.u*p.v,0)
    let middle=lots.filter(p=>p.home)
    if(middle.length>=n*.68 && built/(4*u*v)<.4){
      const mx=Math.max(...lots.map(q=>q.h)),aim=[x,y+mx*.19,z]
      const from=[x+(.68*u)*cs-1.15*v*s,y+mx+135,z-(.68*u)*s-1.15*v*cs]
      const dist=Math.hypot(from[0]-x,from[2]-z)
      near.push({metric:true,name:title.toLowerCase()+'-ward-'+j,at:aim,from,fov:1.048,wait:186,
        ward:j,r:Math.round(r),n,h:mx,regional,score:Math.abs(dist-242)/100+Math.abs(n-11)/4+Math.abs(mx-38)/33})
    }
  }
}
assert.equal(sorted,c.houses.length+(c.frontage?.length||0))
for(const [a,b] of c.trunks||[]){
  const p=c.wards[a],q=c.wards[b]
  route(p[0],p[1],q[0],q[1],[187,160,95])
}
for(const line of c.motorways||[])for(let i=1;i<line.length;i++){
  const [x,,z]=line[i-1],[u,,v]=line[i]
  route(x,z,u,v,[126,98,71])
}
for(let j=0;j<points.length;j++)canv[j]=Math.min(255,canv[j]+points[j])
function stats(b){
 const {distance,gaps,h,count}=b,order=(a,b)=>a-b
 const g=gaps.filter(q=>q!=null).sort(order)
 h.sort(order);distance.sort(order)
 const percentile=(v,p=.5)=>v[Math.min(v.length-1,Math.floor(v.length*p))]
 const round=v=>+v.toFixed(2)
 return !count?{}:{count,wards:b.wards,res:round(100*b.homes/count),small:b.lower,mean:round(b.height/count),
    median:percentile(h),tall:percentile(h,.9),gap:percentile(g),clearance10:percentile(g,.1),area:round(b.area*1e-6),
    built:round(100*b.occupied/b.area),repeat:round(100*b.repeat/count),sameFamily:round(100*b.same/count),
    perKm:round(count*1e6/b.area),r90:Math.round(percentile(distance,.9)),rMax:Math.round(distance.at(-1))}
}
const result={title,raw:sorted,retired:unseen,visible:stats(single),port:stats(urbs),satellites:stats(sat),otherUrban:plan.urban.length,collisions,vacant,
  bands:limit.map((upper,k)=>({upper,...stats(band[k])})),districts:districts.length}
const poses=[12500,18600,23800,32000,46000].map(rad=>near.filter(p=>Math.abs(p.r-rad)<3000).sort((a,b)=>a.score-b.score)[0]).filter(Boolean)
console.log(JSON.stringify(result))
writeFileSync('field-'+title+'.json',JSON.stringify(result))
writeFileSync('oblique-'+title+'.json',JSON.stringify(poses))
await sharp(canv,{raw:{width:size,height:size,channels:3}}).png().toFile('field-'+title+'.png')
if(!baseline)assert.equal(collisions,0)
