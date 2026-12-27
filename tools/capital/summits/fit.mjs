// Remote Node 24. Three drawings of Ice command only. No game or scene.
// node .local/citykit/summits/fit.mjs
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { commandYard } = await library('fabric/command.ts')
const { polarGate } = await library('summits/index.ts')
const { plan } = await library('spine/plan.ts')
const { glassWall } = await library('../port/fenestration.ts')
const { default: atlas } = await library('../urban/admiralty/headroom.json')
const zones=atlas.ice.filter(([x,z,u,v,h])=>h<930&&Math.abs(x)-u<232&&Math.abs(z)-v<93)
const feet=[-119,119].flatMap(x=>plan([0,x,-3,112,89]))
const lights=[[-119,753.4479,-31],[-119,753.4479,25],[119,928.8984,-3]]
const eps=.00001
let errors=0
const val=n=>+n.toFixed(5)
const label=p=>p.method+' '+p.low.map((n,k)=>val((n+p.high[k])/2)).join(',')
function fail(lod,what,...data){
  if(++errors<90)console.log(lod,what,...data)
  process.exitCode=1
}
function clip(q,k,t,s) {
  if(!q.length)return q
  const out=[]
  let a=q.at(-1),u=(a[k]-t)*s
  for(const b of q){
    const v=(b[k]-t)*s
    if((v>=0)!==(u>=0))out.push(a.map((x,i)=>x+(b[i]-x)*(u/(u-v))))
    if(v>=0)out.push(b)
    a=b;u=v
  }
  return out
}
function inside(q,k,l,r) {
  return clip(clip(q,k,l+eps,1),k,r-eps,-1)
}
const near=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<eps)
let reference
for(const lod of [0,1,2]){
  const w=new Works(),g=w.g,done=capture(w)
  polarGate(commandYard(w,'ice',lod))
  const parts=done()
  const hits=skins(g,parts), loose=islands(g,parts)
  if(hits.length) fail(lod,'overlap',hits.length,hits.slice(0,25))
  if(loose.length) fail(lod,'detached',loose.length,loose.slice(0,15).map(group=>[group.length,label(group[0])]))
  const { pos:p,norm:n,idx,uv }=g
  const point=i=>p.slice(3*i,3*i+3)
  const base=[],low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
  const bad=new Set()
  for(let i=0;i<p.length/3;i++){
    const v=point(i)
    for(let k=0;k<3;k++){low[k]=Math.min(low[k],v[k]);high[k]=Math.max(high[k],v[k])}
    if(v[1]<eps)base.push(v)
    if(v[1]<-eps||v[1]>930+eps||Math.abs(v[0])>231+eps||Math.abs(v[2]+3)>89+eps)
      bad.add('envelope '+v.map(val))
    if(!(Math.abs(Math.hypot(...n.slice(i*3,i*3+3))-1)<eps&&v.every(Number.isFinite)&&
      Number.isFinite(uv[i*2])&&Number.isFinite(uv[i*2+1])))bad.add('vertex '+i)
  }
  if(!feet.every(a=>base.some(b=>near(a,b)))||!base.every(b=>feet.some(a=>near(a,b)))) fail(lod,'feet',base)
  const lamps=w.lamps.filter(l=>l.mode===1).map(a=>a.at)
  if(!lights.every(a=>lamps.some(b=>near(a,b)))||lamps.length!==3||Math.abs(high[1]-929.874)>eps)
    fail(lod,'beacons',lamps,high)
  let at=0,weld=0,mitre=0,wrong=0,angle=0,open=0,ceiling=0
  for(let i=0;i<idx.length;i+=3){
    const a=point(idx[i]),b=point(idx[i+1]),c=point(idx[i+2])
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
    const A=Math.hypot(nx,ny,nz),vertical=Math.abs(ny)/A
    while(idx[i]>=parts[at].end)at++
    const note=s=>bad.add(s+' '+label(parts[at]))
    if(!(A>1e-9) || idx.slice(i,i+3).some(k=>(n[3*k]*nx+n[3*k+1]*ny+n[3*k+2]*nz)/A>-.9999)) {
      wrong++;note('winding')
    }
    // A front-facing bevel on a 45° XY corner has normal (½,½,√½).
    // The same double mitre on a roof has the larger component in Y.
    const m=[Math.abs(nx)/A,vertical,Math.abs(nz)/A].sort((x,y)=>x-y)
    const triple=Math.abs(m[0]-.5)+Math.abs(m[1]-.5)+Math.abs(m[2]-Math.SQRT1_2)<eps
    if(triple)mitre++
    else if(Math.min(vertical,Math.abs(vertical-Math.SQRT1_2),Math.abs(1-vertical))>eps||
       Math.min(Math.abs(nx),Math.abs(nz),Math.abs(Math.abs(nx)-Math.abs(nz)))>eps*A) {
      angle++;note('angle')
    }
    if(Math.abs(vertical-Math.SQRT1_2)<eps)weld++
    const l=Math.min(a[0],b[0],c[0]),r=Math.max(a[0],b[0],c[0])
    const f=Math.min(a[2],b[2],c[2]),t=Math.max(a[2],b[2],c[2])
    const y0=Math.min(a[1],b[1],c[1]),y1=Math.max(a[1],b[1],c[1])
    // A triangle can cross the edge of a lower survey parcel between
    // two vertices. Clip the whole triangle to every affected parcel.
    for(const [u,v,w,d,h] of zones) {
      if(y1<=h+eps||l>=u+w-eps||r<=u-w+eps||f>=v+d-eps||t<=v-d+eps) continue
      const q=inside(inside([a,b,c],0,u-w,u+w),2,v-d,v+d)
      if(q.some(p=>p[1]>h+eps)) {
        ceiling++
        note('crosses '+[u,v,w,d,h])
      }
    }
    for(const [L,R,B,H] of [[-59,57,255,425],[102,120,248,441],[-12,12,232,481]]){
      if(y0>=H||y1<=B||r<=L||l>=R)continue
      if(inside(inside([a,b,c],0,L,R),1,B,H).length){
        open++;note('blocks opening '+[L,R,B,H])
      }
    }
  }
  if(bad.size) fail(lod,'geometry',bad.size,[...bad].slice(0,18))
  const panes=w.faces.filter(f=>glassWall(f.id))
  let glazing=0
  for(const {p,normal} of panes){
    const [a,b,c,d]=p
    if(Math.abs(a[1]-b[1])+Math.abs(c[1]-d[1])+Math.abs(a[0]-d[0])+Math.abs(a[2]-d[2])+Math.abs(normal[1])>eps)
      fail(lod,'non-plumb',p)
    glazing+=Math.hypot(a[0]-b[0],a[2]-b[2])*(a[1]-d[1])
  }
  const outlines=JSON.stringify(panes.map(({id,p})=>[id,p]))
  if(lod===0)reference=outlines
  if(!panes.length||outlines!==reference) fail(lod,'changed opening schedule',panes.length)
  console.log(JSON.stringify({lod,triangles:idx.length/3,low:low.map(val),high:high.map(val),bevelTriangles:weld,mitre,
    panes:panes.length,glassM2:Math.round(glazing),mode1:lamps.length,feet:feet.length,open,
    winding:wrong,angle,ceiling,overlap:hits.length,detached:loose.length}))
}
console.log({errors})
