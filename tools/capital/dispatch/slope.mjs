import { library, root, Works } from '../terrace/load.mjs'
import {readFileSync} from 'node:fs'
const {initSync,site_plan}=await import(new URL('../pkg/gravity.js',root))
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
const {building,address,dimensions}=await library('../urban/chart.ts')
const {familyLimit}=await library('../urban/estates/ledger.ts')
const {addressModel}=await library('../urban/models.ts')
const {sub,cross,dot,unit,add,mul,Y}=await library('../vessel/geometry.ts')
initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
const [mission='spaceport',depth='1']=process.argv.slice(2)
const theme={spaceport:'alpine',snowport:'ice',dustport:'badlands'}[mission]
const city=JSON.parse(site_plan(JSON.stringify(worldFor({mission,...siteFor(mission)})))).capital
const xyz=(v,j)=>v.slice(j*3,j*3+3)
const fmt=v=>v.map(a=>+a.toFixed(3))
function wall(w,f,k){
  const {pos:p,idx}=w.g
  let total=0,max=0,tilt=0,rise=0,large=0,normal
  for(let i=0;i<idx.length;i+=3){
    const a=xyz(p,idx[i]),b=xyz(p,idx[i+1]),c=xyz(p,idx[i+2])
    const t=cross(sub(b,a),sub(c,a)),scale=Math.hypot(...t)
    if(scale<.01)continue
    const ny=Math.abs(t[1])/scale
    if(ny>.92)continue
    total+=scale
    const h=Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])
    if(ny>.008&&ny<.88&&h>4.1&&scale>24) {
      tilt+=scale
      if(scale>max){max=scale;normal=fmt(unit(t));rise=+h.toFixed(2)}
    }
    if(scale>1100&&ny<.008)large+=scale
  }
  return {f,k,sloping:Math.round(tilt/2),percent:Math.round(100*tilt/total),largest:Math.round(max/2),rise,normal,flat:Math.round(large/2)}
}
for(const field of ['lift-shaft','lift-across']){
  const {from,at,fov}=JSON.parse(readFileSync(new URL('./'+mission+'-'+field+'.json',import.meta.url)))
  const f=unit(sub(at,from)),r=unit(cross(Y,f)),u=unit(cross(f,r))
  const near=[]
  for(const ward of city.wards){
    if(Math.hypot(ward[0]-from[0],ward[1]-from[2])>860)continue
    for(let j=ward[8];j<ward[8]+ward[9];j++){
      const lot=building(ward,address(city,j))
      const [x,z,w,h,base,H,c,s,model,k]=lot
      const d=Math.hypot(x-from[0],z-from[2])-Math.hypot(w,h)
      if(d>455||H+base<from[1]-400||base>from[1]+310)continue
      const toLocal=([a,b,d])=>[a*c-d*s,b,a*s+d*c]
      const origin=toLocal(sub(from,[x,base,z]))
      const rays=[]
      for(let col=-4;col<=4;col++)for(let row=-2;row<=2;row++){
        const dir=toLocal(add(f,add(mul(r,col*.212*1.777*Math.tan(fov/2)),mul(u,row*.385*Math.tan(fov/2)))))
        let lo=0,hi=450
        for(let axis=0;axis<3;axis++){
          const l=([-w,0,-h][axis]-origin[axis])/(dir[axis]||1e-12),q=([w,H,h][axis]-origin[axis])/(dir[axis]||1e-12)
          lo=Math.max(lo,Math.min(l,q));hi=Math.min(hi,Math.max(l,q))
        }
        if(lo<hi)rays.push({dir,col,row})
      }
      if(rays.length)near.push({model,k,d,lot,rays,origin})
    }
  }
  const hit=new Map()
  for(const {model,k,lot,rays,origin} of near){
    const w=new Works()
    addressModel(w,theme,model,k,+depth)
    const {pos:p,idx}=w.g
    for(let i=0;i<idx.length;i+=3){
      const a=xyz(p,idx[i]),e=sub(xyz(p,idx[i+1]),a),b=sub(xyz(p,idx[i+2]),a)
      const h=sub(origin,a),t=cross(h,e),c=dot(b,t)
      for (const {dir,col,row}of rays) {
        const s=cross(dir,b),den=dot(e,s)
        if(Math.abs(den)<1e-8)continue
        const q=c/den,key=col+'/'+row
        if(q<.2||q>(hit.get(key)?.q??450))continue
        const u=dot(h,s)/den,v=dot(dir,t)/den
        if(u<0||v<0||u+v>1)continue
        hit.set(key,{q,f:model,k,location:fmt(lot.slice(0,8)),target:fmt(add(origin,mul(dir,q))),origin:fmt(origin),normal:fmt(unit(cross(e,b)))})
      }
    }
  }
  console.log('Shot',mission,field,'boxes',near.length)
  const examples=new Map()
  for(let row=2;row>=-2;row--){
    console.log(Array.from({length:9},(_,i)=>{
      const v=hit.get((i-4)+'/'+row)
      if(!v)return '-'
      const k=v.f+'.'+v.k
      if(!examples.has(k)||v.q<examples.get(k).q)examples.set(k,v)
      return k
    }).join('  '))
  }
  for(const v of examples.values())console.log(JSON.stringify(v))
}
const report=[]
for(let f=0;f<familyLimit;f++)for(let k=0;k<6;k++){
  if(!dimensions(f,k))continue
  const w=new Works();addressModel(w,theme,f,k,+depth)
  report.push(wall(w,f,k))
}
console.log('Sloped area by model',mission,report.length)
for (const r of report.filter(a=>a.percent>1||a.largest>155).sort((a,b)=>b.largest-a.largest).slice(0,22))console.log(JSON.stringify(r))
