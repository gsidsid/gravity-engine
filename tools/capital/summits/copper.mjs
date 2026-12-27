// Remote Node 24. Three drawings of Badlands command only. No game or scene.
// node .local/citykit/summits/copper.mjs
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { commandYard } = await library('fabric/command.ts')
const { copper }=await library('summits/copper.ts')
const { pressure,marshalling }=await library('fabric/bastion.ts')
const { eastTiers,westTiers }=await library('../urban/admiralty/gantry.ts')
const { plan } = await library('spine/plan.ts')
const { glassWall } = await library('../port/fenestration.ts')
const { default: atlas } = await library('../urban/admiralty/headroom.json')
const zones=atlas.badlands.filter(([x,z,u,v,h])=>h<930&&Math.abs(x)-u<278&&Math.abs(z)-v<152)
const feet=[...plan([0,143,-14,111,103]),...plan([0,-134,-14,122,108])]
const lights=[[143,909.534+19.826-1.827*.49,-14],
  ...[-1,1].map(s=>[143+s*61.785,861.815+9.751-1.211*.49,32.177]),
  ...[-1,0,1].map(k=>[-134+k*58-1.727,(k?607:625)+5.687+4.994-.884*.49,-22.963])]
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
  const d=commandYard(w,'badlands',lod)
  copper(d,eastTiers[0],westTiers[0])
  const authored=g.idx.length,plant=g.pos.length/3
  const panes=w.faces.filter(f=>glassWall(f.id))
  const lamps=w.lamps.filter(l=>l.mode===1).map(a=>a.at)
  marshalling(d)
  pressure(d)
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
    if(i<plant&&v[1]<eps)base.push(v)
    if(v[1]<-eps||v[1]>930+eps||Math.abs(v[0])>280+eps||Math.abs(v[2])>150+eps)
      bad.add('envelope '+v.map(val))
    if(!(Math.abs(Math.hypot(...n.slice(i*3,i*3+3))-1)<eps&&v.every(Number.isFinite)&&
      Number.isFinite(uv[i*2])&&Number.isFinite(uv[i*2+1])))bad.add('vertex '+i)
  }
  if(!feet.every(a=>base.some(b=>near(a,b)))||!base.every(b=>feet.some(a=>near(a,b)))) fail(lod,'feet',base)
  if(!lights.every(a=>lamps.some(b=>near(a,b)))||lamps.length!==6||Math.abs(high[1]-929.434)>eps)
    fail(lod,'beacons',lamps,high)
  let at=0,weld=0,mitre=0,wrong=0,angle=0,open=0,ceiling=0
  for(let i=0;i<idx.length;i+=3){
    const a=point(idx[i]),b=point(idx[i+1]),c=point(idx[i+2])
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2]
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
    const A=Math.hypot(nx,ny,nz),vertical=Math.abs(ny)/A
    while(idx[i]>=parts[at].end)at++
    const lathed=['pipe','turn'].includes(parts[at].method)
    const note=s=>bad.add(s+' '+label(parts[at]))
    // The unchanged ground beacon and bolt studies have hexagonal
    // rods. Radial normals diverge by up to pi/n on an n-sided pipe.
    const alignment=lathed?Math.cos(Math.PI/(i<authored?12:6))-1e-5:.9999
    if(!(A>1e-9) || idx.slice(i,i+3).some(k=>(n[3*k]*nx+n[3*k+1]*ny+n[3*k+2]*nz)/A>-alignment)) {
      wrong++;note('winding')
    }
    // A front-facing bevel on a 45° XY corner has normal (½,½,√½).
    // The same double mitre on a roof has the larger component in Y.
    const m=[Math.abs(nx)/A,vertical,Math.abs(nz)/A].sort((x,y)=>x-y)
    const triple=Math.abs(m[0]-.5)+Math.abs(m[1]-.5)+Math.abs(m[2]-Math.SQRT1_2)<eps
    if(triple)mitre++
    else if(i<authored&&!lathed&&(Math.min(vertical,Math.abs(vertical-Math.SQRT1_2),Math.abs(1-vertical))>eps||
       Math.min(Math.abs(nx),Math.abs(nz),Math.abs(Math.abs(nx)-Math.abs(nz)))>eps*A)) {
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
    for(const [L,R,B,H] of [[120,166,307,418],[120,166,531,697],[134,152,480,521],[-152,-116,204,411],[-11,24,298,382]]){
      if(y0>=H||y1<=B||r<=L||l>=R)continue
      if(inside(inside([a,b,c],0,L,R),1,B,H).length){
        open++;note('blocks opening '+[L,R,B,H])
      }
    }
  }
  if(bad.size) fail(lod,'geometry',bad.size,[...bad].slice(0,18))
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
  console.log(JSON.stringify({lod,triangles:idx.length/3,authored:authored/3,low:low.map(val),high:high.map(val),bevelTriangles:weld,mitre,
    panes:panes.length,glassM2:Math.round(glazing),mode1:lamps.length,feet:feet.length,open,
    winding:wrong,angle,ceiling,overlap:hits.length,detached:loose.length}))
}
console.log({errors})
