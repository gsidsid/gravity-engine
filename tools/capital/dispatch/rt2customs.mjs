// Hosted Node 24. Recheck both customs faces with low arrival banks.
// use the drawn optical faces, including the small clipped arrowheads,
// not the centre of an unlit sign or a visibility test of its box.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'

const {airport,roadside}=await library('mobility/arterial.ts')
const {approachPlan}=await library('mobility/approach.ts')
const {pointOn}=await library('mobility/lines.ts')
const {control}=await library('interline/customs/index.ts')
const {signDepth}=await library('interline/customs/racks.ts')
const {interline}=await library('interline/index.ts')
const {motorpost}=await library('interline/motorpost.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(a,k)=>a.slice(k*3,k*3+3)
const centre=(a,b,c)=>a.map((x,i)=>(x+b[i]+c[i])/3)
const eps=1e-6
let tests=0,failed=0,rays=0

// Split the physical triangles by their longest common extent. A ray
// terminates immediately in front of the selected visible face, so a
// lens cannot block itself. The back side of a plate still blocks a ray.
function tree(items){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity)
  for(const f of items)for(let i=0;i<3;i++){
    lo[i]=Math.min(lo[i],f.lo[i]);hi[i]=Math.max(hi[i],f.hi[i])
  }
  if(items.length<13)return {lo,hi,items}
  const span=lo.map((x,i)=>hi[i]-x),k=span.indexOf(Math.max(...span))
  items.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k])
  const m=items.length>>1
  return {lo,hi,left:tree(items.slice(0,m)),right:tree(items.slice(m))}
}
function hit(node,p,v){
  let start=1e-6,stop=.999998
  for(let j=0;j<3;j++){
    if(Math.abs(v[j])<1e-10){
      if(p[j]<node.lo[j]-eps||p[j]>node.hi[j]+eps)return
      continue
    }
    const a=(node.lo[j]-p[j])/v[j],b=(node.hi[j]-p[j])/v[j]
    start=Math.max(start,Math.min(a,b));stop=Math.min(stop,Math.max(a,b))
    if(start>stop+1e-10)return
  }
  if(!node.items)return hit(node.left,p,v)??hit(node.right,p,v)
  for(const f of node.items){
    const m=cross(v,f.c),det=dot(f.b,m)
    if(Math.abs(det)<1e-11)continue
    const s=sub(p,f.a),u=dot(s,m)/det
    if(u< -eps||u>1+eps)continue
    const h=cross(s,f.b),w=dot(v,h)/det
    if(w< -eps||w+u>1+eps)continue
    const t=dot(f.c,h)/det
    if(t>1e-6&&t<.999998)return f.label
  }
}

function check(line,course,posts,theme,q,lod){
  const gate=q.control==='security',depth=signDepth(theme,gate)
  const labels=['heading','symbol','inner arrow','outer arrow','inner markers','outer markers']
  if(theme==='alpine'&&gate)labels.push('PORT')
  const required=[20,8,7,7,4,4,20]
  const groups=[-1,1].map(s=>({s,faces:labels.map(()=>[]),parts:[]}))
  function geometry(name,draw,local){
    const w=new Works(),g=w.g,done=capture(w)
    draw(w)
    const parts=done()
    for(let j=0,k=0;j<g.idx.length;j+=3){
      const id=g.idx[j]
      while(k+1<parts.length&&id>=parts[k].end)k++
      const ids=g.idx.slice(j,j+3)
      const xyz=ids.map(i=>local(at(g.pos,i)))
      const [a,b,c]=xyz
      const lo=a.map((x,i)=>Math.min(x,b[i],c[i])),hi=a.map((x,i)=>Math.max(x,b[i],c[i]))
      if(hi[1]<-4||lo[1]>22||hi[2]<-13.2||lo[2]>13.2)continue
      for(const row of groups){
        const v=-row.s
        if((v>0?hi[0]:-lo[0])<depth+.51)continue
        const f=parts[k],p=local(f.low.map((x,i)=>(x+f.high[i])*.5))
        row.parts.push({lo,hi,a,b:sub(b,a),c:sub(c,a),label:name+' '+f.method+' '+fmt(p)})
        if(name!=='control'||g.norm[3*id]*v<.9999||g.finish[2*id+1]!==70)continue
        const m=centre(a,b,c),u=row.s*m[2]-7.2
        const plane=x=>xyz.every(q=>Math.abs(q[0]*v-depth-x)<eps)
        // ReturnWall rotates the front normal onto ±X. Identify the five
        // actual working depths of this physical assembly independently.
        const index=plane(.681+.095)?0:plane(.865+.031*2.229)?1:
          plane(.611+.031*1.592)?(u<0?2:3):plane(.615+.123*.5)?(u<0?4:5):
          labels.length===7&&plane(.482+.093)?6:-1
        if(index>=0)row.faces[index].push(xyz)
      }
    }
  }
  geometry('control',w=>control(w,theme,lod,q.control),p=>p)
  // Project the current and adjoining 64 m prototypes to their actual
  // chord length and grade. Include any full route board or nearby mast.
  for(const b of course){
    if(Math.abs(b.at-q.at)>104+b.length*.5)continue
    geometry('deck',w=>interline(w,theme,lod,1,b.wearing),
      ([x,y,z])=>[b.at-q.at+x*b.length/64,b.y-q.y+y+x*b.rise/64,z])
  }
  for(const m of posts){
    const at=(m.x-q.x)*line.dx+(m.z-q.z)*line.dz
    if(Math.abs(at)>109)continue
    geometry(m.approach?'cutoff rail':m.route?'route board':'lamp post',w=>motorpost(w,theme,lod,m.route,m.approach),
      ([x,y,z])=>[at+x,m.y-q.y+y,z])
  }
  for(const {s,parts,faces} of groups){
    const variant=gate?(s<0?'SECURITY':'DEPART'):'TOLL'
    const tag=[theme,q.control,lod,s<0?'in':'out',variant].join('/')
    const scene=tree(parts),eyes=[],issues=new Set()
    for(const lane of [4.5,9.9])for(const height of [1.12,2.41,3.51])for(const d of [14,24,45,78]){
      const x=-(depth+d)*s
      const [cx,h,cz]=pointOn(line,q.at+x,lane*s)
      const a=(cx-q.x)*line.dx+(cz-q.z)*line.dz,b=(cz-q.z)*line.dx-(cx-q.x)*line.dz
      if(Math.abs(a-x)>1e-4||Math.abs(b-lane*s)>1e-4)issues.add('driver projection')
      eyes.push([a,h-q.y+height,b])
    }
    // Flight 79's published checkpoint and toll cameras, mirrored on
    // the reciprocal carriageway. Include the divider perspective too.
    eyes.push([-(gate?39:34)*s,3.21,7.32*s])
    let count=0,blocked=0
    for(const [k,list] of faces.entries()){
      if(list.length<required[k])issues.add('incomplete '+labels[k]+' '+list.length)
      for(const tri of list){
        const centrePoint=centre(...tri)
        const points=[centrePoint,...tri.map(p=>p.map((x,i)=>x*.89+centrePoint[i]*.11))]
        for(const eye of eyes)for(const aim of points){
          count++
          const block=hit(scene,eye,sub(aim,eye))
          if(!block)continue
          blocked++
          issues.add(labels[k]+' hidden by '+block+' from '+fmt(eye))
        }
      }
    }
    console.log(tag,'eyes',eyes.length,'faces',faces.map(a=>a.length).join('/'),'rays',count,'blocked',blocked,'issues',issues.size)
    for(const issue of [...issues].slice(0,+(process.env.LIMIT??14)))console.log(tag,issue)
    tests++;rays+=count
    if(issues.size)failed++
  }
}

for(const file of process.argv.slice(2)){
  const city=JSON.parse(readFileSync(file)).capital
  const theme=['alpine','badlands','ice'][city.gate[6]],line=airport(city).roads[0]
  const {checks,course}=approachPlan(line),posts=roadside(line)
  console.log(file,theme)
  if(checks.length!==2||!checks.some(b=>b.control==='toll')||!checks.some(b=>b.control==='security'))
    throw Error('Missing customs controls on '+file)
  for(const q of checks)for(let lod=0;lod<=2;lod++)check(line,course,posts,theme,q,lod)
}
console.log({tests,rays,failed})
if(!tests||!rays||failed&&process.env.STRICT!=='0')process.exitCode=1
