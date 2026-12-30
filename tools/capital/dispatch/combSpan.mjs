// Hosted-only. Original factories, camera charts and actual moving-leaf poses.
// Compare a symmetric longest-edge bisection with the submitted triangles.
// No browser required. Run once for both probes.
import { readFileSync, writeFileSync } from 'node:fs'
import { Works, root, library } from '../terrace/load.mjs'
const { carriage, track, displacement } = await library('../berths/carriage.ts')
const { finishes } = await library('../berths/markings.ts')
const { lock } = await library('harbours/iceward/lock.ts')
const { flightYard } = await library('fabric/command.ts')
const { moorings } = await library('../urban/moorings.ts')
const { ice:{capital:c} }=JSON.parse(readFileSync(new URL('berths/airfields.json',root)))
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i])
const unit=a=>a.map(v=>v/Math.hypot(...a))
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const dot=(a,b)=>a.reduce((k,v,i)=>k+v*b[i],0)
const length=(a,b)=>Math.hypot(...sub(a,b))
const fold=([x,y,z])=>[x,y-(x*x+z*z)*.0000005,z]
// Recovered site-to-world frame, independent of stale thin instance bounds.
function lens(from,to,fov,observer,jitter,band) {
  const offset=[observer[0]-from[0],observer[1]-from[1]+(observer[0]**2+observer[2]**2)*.0000005,observer[2]-from[2]]
  const f=unit(sub(fold(add(to,offset)),observer)),r=unit(cross(f,[0,1,0])),u=cross(r,f)
  const scale=360/Math.tan(fov*.5)
  function project(o){
    const delta=sub(fold(o),observer),w=dot(delta,f)
    return [640+jitter[0]+scale*dot(delta,r)/w,360-jitter[1]-scale*dot(delta,u)/w,w]
  }
  return {offset,project,band:band.map(v=>v*1280/1360)}
}
const pipe=lens([-3436.066,337.63,1095.154],[-3433.648,337.718,1091.409],.729,
  [-636.0659790039062,-2167.965087890625,3845.154052734375],[.28125,-.09259259],[1084,370,1360,403])
const jamb={...pipe,band:[0,194,236,236].map(v=>v*1280/1360)}
const tray=lens([-2939.6295717638627,505.651,3182.8869258966392],[-2939.525170723856,505.227,3180.9775371402966],.615,
  [-1139.629638671875,-274.5672607421875,3022.88671875],[.03125,.42592593],[0,349,242,431])
const sites=[]
for(let j=0;j<3;j++){
  const g=new Works()
  carriage(g,c,finishes.ice,j,false)
  const poses=[-1,1].map(s=>[2800+c.x+s*displacement(c,j,0),-2318.552734375+track(c,j),2750+c.z,s,0])
  sites.push({name:'F4.'+(j+1),g:g.g,expected:[10983,13788,13800][j],lens:pipe,poses})
}
lock((name,_,draw)=>{
  if(name!=='Frost freight bed')return
  const g=new Works()
  draw(flightYard(g,'ice',1))
  sites.push({name,g:g.g,expected:40920,lens:jamb,poses:[add(jamb.offset,[-1100,990,0]).concat(0,1)]})
})
{
  const g=new Works()
  moorings(g,'alpine',4,false)
  sites.push({name:'Signal Wharf',g:g.g,expected:39810,lens:tray,poses:[add(tray.offset,[-3610.325843331526,197,1797.3970916223573]).concat(-.7636004423026189,-.6456890617899956)]})
}
// Bisect all edges over the limit. The edge-only rule is conforming across
// adjacent triangles, even at coincident seams with different UVs or normals.
function split(A,B,C,max,visit){
  const ab=length(A,B),bc=length(B,C),ca=length(C,A)
  if(Math.max(ab,bc,ca)<=max)return visit(A,B,C)
  if(bc>=ab&&bc>=ca)[A,B,C]=[B,C,A]
  else if(ca>=ab)[A,B,C]=[C,A,B]
  const m=A.map((v,i)=>(v+B[i])*.5)
  split(A,m,C,max,visit);split(m,B,C,max,visit)
}
const digits=v=>+v.toFixed(6)
function inspect({name,g,expected,lens:{project,band},poses},cap){
  const {pos,idx}=g,pts=[]
  for(let i=0;i<pos.length;i+=3)pts.push(pos.slice(i,i+3).map(Math.fround))
  const [l,t,r,b]=band
  let tris=0,lengthMax=0,depthMin=Infinity,depthMax=-Infinity,seen=0,tiny=0,sliver=0,zero=0,danger=0,extent=0,prime
  const common=new Map()
  for(let i=0;i<idx.length;i+=3)split(pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]],cap,(A,B,C)=>{
    tris++
    const d=Math.max(length(A,B),length(B,C),length(C,A))
    lengthMax=Math.max(lengthMax,d)
    for(const [x,y,z,c,s] of poses){
      const v=[A,B,C].map(([a,h,b])=>project([x+c*a+s*b,y+h,z+c*b-s*a]))
      const xs=v.map(p=>p[0]),ys=v.map(p=>p[1]),ws=v.map(p=>p[2])
      depthMin=Math.min(depthMin,...ws);depthMax=Math.max(depthMax,...ws)
      if(Math.max(...xs)<l||Math.min(...xs)>r||Math.max(...ys)<t||Math.min(...ys)>b)continue
      seen++
      const a=v[0],m=v[1],n=v[2]
      const horizon=Math.max(...xs)-Math.min(...xs),line=Math.hypot(horizon,Math.max(...ys)-Math.min(...ys))
      const area=Math.abs((m[0]-a[0])*(n[1]-a[1])-(n[0]-a[0])*(m[1]-a[1]))
      const altitude=area/Math.max(line,1e-12)
      const snap=(q)=>q.map(h=>Math.round(h*16))
      const U=snap(a),V=snap(m),W=snap(n)
      const snapped=Math.abs((V[0]-U[0])*(W[1]-U[1])-(W[0]-U[0])*(V[1]-U[1]))
      if(altitude<.0625)tiny++
      if(!snapped)zero++
      if(line>8&&altitude<.0625)sliver++
      if(line>=12&&altitude<.25){
        danger++
        if(line>extent){
          extent=line
          prime={index:i,source_m:[A,B,C],projected_px:v.map(p=>p.map(digits)),altitude:digits(altitude),area_16ths:snapped}
        }
        const bin=2**Math.ceil(Math.log2(Math.max(1,d)))
        common.set(bin,1+(common.get(bin)||0))
      }
    }
  })
  const record={name,limit:Number.isFinite(cap)?cap:'raw',indices:idx.length,expected,triangles:tris,extra:tris-idx.length/3,
    longest_m:digits(lengthMax),z:[digits(depthMin),digits(depthMax)],band:seen,sub16:tiny,collapsed:zero,longThin:sliver,
    danger,maxThin_px:digits(extent),bins:Object.fromEntries(common)}
  console.log(JSON.stringify(record))
  return {...record,prime}
}
if(sites.length!==5)throw Error('unresolved production asset')
const output=sites.map(site=>[Infinity,512,256,128,64].map(cap=>inspect(site,cap)))
writeFileSync('combSpan.json',JSON.stringify(output,null,2))
for(const rows of output){
 const {name,indices,expected}=rows[0]
 if(indices!==expected)console.warn('check indexed vs pre-upload path',name,indices,expected)
 if(rows.some(r=>!(r.z[0]>.071)))throw Error('near clip is reachable in '+name)
}
