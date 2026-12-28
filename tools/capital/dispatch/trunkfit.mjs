// Hosted only. The active old-yard and intercity stocks both run along
// +Z here. Inspect the coach shop before clip planes split its surfaces,
// then inspect the indexed assembly after both doors have been punched.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { carriage,doors }=await library('../dispatch/rollingStock.ts')
const { threshold,pitch }=await library('../dispatch/platforms.ts')
const { Rig }=await library('../motorpool/shop.ts')
const { trunkShell,intercityCab }=await library('rail/intercity.ts')
const { trunkRoof }=await library('rail/intercityRoof.ts')
const { cross,dot,sub }=await library('../vessel/geometry.ts')
const real=([x,y,z])=>[x,y,z].map(n=>n.toFixed(4)).join(',')
const xyz=(p,i)=>p.slice(i*3,i*3+3)
const ref=p=>p.method+'('+real(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
let n=0,flagged=0
function clip(p,box) {
  for(let i=0;i<6;i++){
    const k=i>>1,d=v=>(v[k]-box[i])*(i%2?-1:1),a=[]
    for(let j=0;j<p.length;j++){
      const u=p[j],v=p[(j+1)%p.length],f=d(u),g=d(v)
      if(f>=0)a.push(u)
      if((f<0)!==(g<0))a.push(u.map((x,l)=>x+(v[l]-x)*f/(f-g)))
    }
    if(!a.length)return false
    p=a
  }
  return true
}
for(const ice of [false,true])for(const near of [false,true])for(const type of ['cab','saloon','tail','reverse']) {
  const mark=[ice?'F2':'R1',near?'near':'road',type].join('/')
  const cab=type!=='saloon',side=type==='tail'||type==='reverse'?-1:1
  const problems=new Set()
  const w=new Works(),record=capture(w)
  const l={cream:0xe3e8ec,paint:0x314049,line:0x713128,glass:0x123556}
  const r=new Rig(w,'carrier',{site:ice?'frost':'range',detail:near?'near':'road',paint:l.cream})
  trunkShell(r,l,cab?8.372:11.214)
  trunkRoof(r,l)
  if(cab)intercityCab(r,l,type==='tail')
  const parts=record()
  for(const hit of skins(w.g,parts))problems.add('overlap '+hit)
  for(const group of islands(w.g,parts))problems.add('joint '+group.length+' '+group.slice(0,3).map(ref).join(' '))
  const {pos:p,norm,idx}=w.g
  for(let j=0,k=0;j<idx.length;j+=3){
    while(k+1<parts.length&&parts[k].end<=idx[j])k++
    const tri=idx.slice(j,j+3),[a,b,c]=tri.map(i=>xyz(p,i))
    const d=cross(sub(b,a),sub(c,a)),q=Math.hypot(...d)
    if(!(q>1e-12)||tri.some(i=>!(dot(d,xyz(norm,i))<-.5*q)))problems.add('winding '+ref(parts[k]))
    // New surfaces must not enter the free span of the 176 mm plug at
    // full lateral stroke or the 1.128 m longitudinal door traverse.
    const points=[a,b,c].map(([x,y,z])=>[side*x,y,z])
    for(const z of [-threshold,threshold]){
      if(clip(points,[2.555,2.76,1.272,3.947,z-2.344,z+2.344]))
        problems.add('leaf sweep '+ref(parts[k]))
    }
  }
  const car=new Works()
  carriage(car,ice,type,near)
  const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
  const {pos,idx:index}=car.g
  for(let j=0;j<index.length;j+=3){
    const a=index.slice(j,j+3).map(i=>xyz(pos,i))
    for(const p of a)for(let k=0;k<3;k++){
      low[k]=Math.min(low[k],p[k]); high[k]=Math.max(high[k],p[k])
      if(!Number.isFinite(p[k]))problems.add('nonfinite stream')
    }
    if(a.every(p=>side*p[0]<.22)||a.every(p=>side*p[0]>2.65))continue
    for(const z of [-threshold,threshold])
      if(clip(a.map(([u,v,q])=>[u*side,v,q]),[.22,2.65,1.351,3.60,z-.69,z+.69]))
        problems.add('aisle '+a.map(real).join(' '))
  }
  if(low[0]<-2.733||high[0]>2.733||low[1]<-.001||high[1]>4.84301||low[2]<-11.799||high[2]>11.799)
    problems.add('clearance')
  if(high[2]-low[2]>=pitch)problems.add('coupling gap')
  if(Math.abs(low[1]-.006)>.001)problems.add('shoes')
  if(cab){
    const lamps=car.lamps.filter(q=>q.at[2]>11.7)
    if(lamps.length!==2||lamps.some(q=>Math.abs(Math.abs(q.at[0])-1.413)>.001||
      Math.abs(q.at[1]-(ice?1.889:1.509))>.001))problems.add('headlamp datum')
  }
  if(type==='cab')for(const s of [-1,1]){
    const b=new Works()
    doors(b,ice,s,near)
    for(let j=0;j<b.g.pos.length;j+=3) {
      const [x,y,z]=xyz(b.g.pos,j/3)
      if(x+.176>2.76||Math.abs(z+s*1.128)>threshold+2.345||y<1.269)
        problems.add('door envelope '+real([x,y,z]))
    }
  }
  console.log(mark,'min',real(low),'max',real(high),'tri',index.length/3,'flags',problems.size)
  for(const v of [...problems].slice(0,16))console.log(mark,v)
  n++;flagged+=+(problems.size>0)
}
console.log('trunk assemblies',n,'flagged',flagged)
if(flagged)process.exitCode=1
