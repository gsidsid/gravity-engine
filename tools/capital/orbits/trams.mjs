// Node 24 on the geometry runner. No canvas, simulator, worker, or GPU.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { canopy }=await library('../urban/canopies.ts')
const { dot, cross, sub, add }=await library('../vessel/geometry.ts')
const seats=[[-2.981,2.227],[-.407,2.11],[2.059,1.884]]
const close=(a,b)=>Math.abs(a-b)<1e-6
const round=a=>a.map(v=>+v.toFixed(4))
const point=(p,i)=>p.slice(i*3,i*3+3)
const where=p=>p.method+'('+round(p.low.map((v,i)=>(p.high[i]+v)*.5))+')'
const campaigns={
  alpine:[2,10],ice:[9,0],badlands:[1,5]
}
let draws=0,failures=0
const silhouettes=new Set()
for(const theme of Object.keys(campaigns))for(const lod of [0,1,2]) {
  const w=new Works(),g=w.g,read=capture(w)
  canopy(w,theme,2,lod)
  const parts=read(),issues=[]
  const minimum=[Infinity,Infinity,Infinity],maximum=minimum.map(()=>-Infinity)
  for(const p of parts)for(let k=0;k<3;k++) {
    minimum[k]=Math.min(minimum[k],p.low[k])
    maximum[k]=Math.max(maximum[k],p.high[k])
  }
  if(minimum[0]<-8.14||maximum[0]>8.14||minimum[1]<-1e-7||minimum[1]>1e-6||maximum[1]>4.3||
      minimum[2]<-1.245||maximum[2]>1.245)issues.push('outside shelter reservation')
  if(lod===0)silhouettes.add(round(maximum).join(','))
  const uv=g.content().uv
  for(const field of [g.pos,g.norm,g.shades,uv])if(!field.every(Number.isFinite))issues.push('bad vertex')
  const get=i=>point(g.pos,i),normal=i=>point(g.norm,i)
  for(let i=0;i<g.idx.length;i+=3) {
    const a=g.idx[i],b=g.idx[i+1],c=g.idx[i+2]
    const axis=cross(sub(get(b),get(a)),sub(get(c),get(a)))
    const n=add(add(normal(a),normal(b)),normal(c))
    if(!(dot(axis,n)<0&&dot(axis,axis)>1e-20)) {
      issues.push('winding/area at '+round(get(a))+' in '+where(parts.find(p=>p.end>a)))
    }
  }
  // Conservative component-level clearance, including the approach from
  // the payment machine and a 1.36 m wide accessible boarding space.
  for(const [zone,lo,hi] of [
    ['eastern bay',[4.962,.001,-.33],[6.327,2.18,1.245]],
    ['reader queue',[-7.095,.001,.84],[-6.381,2.18,1.245]],
    ['boarding edge',[-6.18,.001,.143],[6.325,2.202,1.245]],
    ['above rail',[4.986,.995,-.542],[6.295,1.447,-.336]],
  ])for(const p of parts) {
    if(lo.every((x,i)=>p.high[i]>x&&p.low[i]<hi[i]))issues.push(zone+' blocked '+where(p))
  }
  for(const [x,width] of seats){
    if(!parts.some(p=>close(p.low[0],x-width/2)&&close(p.high[0],x+width/2)&&
      p.low[2]<-.238&&p.high[2]>-.238&&p.high[1]>.451&&p.high[1]<.475))
      issues.push('missing seat pan '+x)
    for(const s of [-1,1]){
      const foot=x+s*(width*.5-.248)
      if(!parts.some(p=>close(p.low[1],0)&&p.low[0]<foot&&p.high[0]>foot&&
        p.low[2]<-.238&&p.high[2]>-.238))issues.push('missing foot '+foot)
    }
  }
  if(!parts.some(p=>p.low[0]<4.85&&p.high[0]>6.446&&p.low[1]>.82&&p.high[1]<.962&&p.high[2]>-.396))
    issues.push('missing grab rail')
  if(!parts.some(p=>p.low[0]<-6.72&&p.high[0]>-6.72&&p.low[2]<.473&&p.high[2]>.473&&
    close(p.low[1],0)&&p.high[1]>1.45))issues.push('missing reader')
  if(!parts.some(p=>close(p.low[0],5.246)&&close(p.high[0],6.042)&&
    close(p.low[2],-1.1665)&&close(p.high[1],1.9135)))issues.push('missing illuminated street-side cab')
  const ads=g.flats.filter(([at,n])=>n===4&&uv[2*at+1]<=-40).map(([at])=>at)
  const signs=[[2.833,1.367,-1.027,-1],[3.821,1.379,-.799,1]]
  if(ads.length!==2)issues.push('poster count '+ads.length)
  signs.forEach(([x,y,z,s],i)=>{
    const found=ads.some(a=>{
      const p=get(a),q=get(a+2)
      return [x,y,z].every((v,k)=>close(v,(p[k]+q[k])*.5))&&close(normal(a)[2],s)
        &&Math.floor((-uv[2*a+1]-40)*12)===campaigns[theme][i]
    })
    if(!found)issues.push('poster seat/row '+i)
  })
  issues.push(...skins(g,parts))
  // Use actual triangles for support, including the main island (which
  // the helper treats as grounded by default in detached subassemblies).
  islands(g,parts)
  const groups=new Map()
  for(const p of parts){
    let root=p
    while(parts[root.root]!==root)root=parts[root.root]
    if(!groups.has(root))groups.set(root,[])
    groups.get(root).push(p)
  }
  if(groups.size!==5)issues.push('expected three independent seats, a reader, and a shelter')
  for(const group of groups.values())if(!group.some(p=>p.low[1]<.00012)) {
    issues.push('detached '+group.length+' '+group.slice(0,2).map(where).join(' + '))
  }
  console.log(theme,lod,g.idx.length/3+' tris',groups.size+' groups',round(minimum),round(maximum),issues.length+' issues')
  for(const msg of issues.slice(0,36))console.log('  '+msg)
  draws++
  failures+=issues.length
}
if(silhouettes.size!==3){failures++;console.log('reused roof silhouette')}
console.log({draws,failures})
process.exitCode=failures?1:0
