// Hosted Works survey. Usage: node tools/capital/dispatch/airberths.mjs [ice|alpine|badlands]
import { Works, library } from '../terrace/load.mjs'
const { localPads, localAir }=await library('harbours/localair/index.ts')
const { commandYard }=await library('fabric/command.ts')
const { harbours }=await library('harbours/index.ts')
const rail={alpine:[3520,-416,-1490],ice:[4180,-580,-1660],badlands:[2220,-523,-1590]}
const eps=1e-5
function tube(box,p) {
  const [x,z,u,v]=box
  return Math.hypot(Math.max(0,Math.abs(p.x-x)-u),Math.max(0,Math.abs(p.z-z)-v))<p.radius-eps
}
// A point sample within an actual top surface triangle, at deck height.
function support(a,b,c,x,z) {
  const cross=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0])
  const v=cross(a,b),w=cross(b,c),u=cross(c,a)
  return Math.abs(v+w+u)>eps&&(Math.min(v,w,u)>-eps||Math.max(v,w,u)<eps)
}
function edge(a,b,p) {
  const x=b[0]-a[0],z=b[2]-a[2]
  const t=Math.max(0,Math.min(1,((p.x-a[0])*x+(p.z-a[2])*z)/(x*x+z*z||1)))
  return Math.hypot(a[0]+x*t-p.x,a[2]+z*t-p.z)
}
let failures=0
for(const theme of process.argv.length>2 ? process.argv.slice(2) : Object.keys(rail)){
  const [rx,ry,rz]=rail[theme]
  const pads=localPads(theme), rows=harbours(theme)
  if(!rows.some(a=>a.name==='local air departures'))
    localAir((name,solid,draw)=>rows.push({name,solid,draw}),theme)
  const names=new Set(pads.map(p=>p.id))
  if(names.size!==3||pads.filter(p=>p.occupied).length!==1)throw Error('Missing designators or occupied stand')
  for(const {name,solid} of rows)if(name.startsWith('local air '))for(const [x,z,u,v,a,b] of solid){
    if(x+u>rx-180&&x-u<rx+190&&Math.abs(rz-z)<v+20&&a<ry+16&&b>ry)
      throw Error('Rail mouth intruded '+theme+' '+name)
  }
  for(const p of pads)for(let lod=0;lod<=2;lod++){
    const errors=new Set(), flat=[],body=[]
    if(p.radius!==47||p.heading!==0)errors.add('Unexpected radio data')
    for(const {name,solid,draw} of rows){
      const boxes=solid.filter(r=>r[5]>=p.y-eps&&tube(r,p))
      if(!boxes.length)continue
      const own=name==='local air '+p.id
      for(const box of boxes)if(box[5]>p.y+.161&&!(own&&p.occupied&&box[5]<=p.y+14))
        errors.add('Overhead survey '+name)
      const w=new Works()
      draw(commandYard(w,theme,lod))
      const {pos,idx}=w.g
      for(let i=0;i<idx.length;i+=3){
        const points=[0,1,2].map(k=>pos.slice(3*idx[i+k],3*idx[i+k]+3))
        if(own&&points.every(q=>Math.abs(q[1]-p.y)<eps))flat.push(points)
        if(points.every(q=>q[1]<=p.y+.16+eps))continue
        if(!support(...points,p.x,p.z)&&points.every((q,j)=>edge(q,points[(j+1)%3],p)>=p.radius-eps))continue
        if(!own||!p.occupied)errors.add('Occupied airspace '+name)
        else {
          body.push(points)
          if(points.some(q=>Math.hypot(q[0]-p.x,q[2]-p.z)>25 || q[1]>p.y+14))errors.add('Tender envelope')
        }
      }
    }
    if(p.occupied&&!body.length)errors.add('No visiting vehicle')
    let count=0
    for(let r=0;r<=p.radius;r+=1)for(let j=0;j<48;j++){
      const a=j*Math.PI/24,x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a)
      if(!flat.some(t=>support(...t,x,z)))errors.add('Missing seat')
      count++
    }
    console.log(theme,p.id,lod,count,'datum samples',body.length,'visitor triangles','faults',[...errors])
    failures+=errors.size
  }
}
if(failures)process.exitCode=1
