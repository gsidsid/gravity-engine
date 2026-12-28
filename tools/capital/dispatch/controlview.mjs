// Hosted only. THEMES=ice node tools/capital/dispatch/controlview.mjs seatplan/live.json
// Output is a metric PLAN. All diagnostics stay on stdout. No camera
// is written without a free line to the actual illuminated triangles.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'

const {airport,roadside}=await library('mobility/arterial.ts')
const {approachPlan}=await library('mobility/approach.ts')
const {pointOn}=await library('mobility/lines.ts')
const {control}=await library('interline/customs/index.ts')
const {signDepth}=await library('interline/customs/racks.ts')
const {interline}=await library('interline/index.ts')
const {motorpost}=await library('interline/motorpost.ts')
const {sub,cross,dot,unit}=await library('../vessel/geometry.ts')

const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=raw.capital??raw.site?.capital??raw
const code=city.gate[6],town=['range','copper','frost'][code]
const theme=['alpine','badlands','ice'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'wrong city')
const line=airport(city).roads[0],posts=roadside(line),{course,checks}=approachPlan(line)
const {min,max,hypot,tan,atan,abs}=Math
const round=p=>p.map(x=>+x.toFixed(5)),eps=1e-6,detail=2
const at=(v,i)=>v.slice(i*3,i*3+3)
const centre=([a,b,c])=>a.map((x,i)=>(x+b[i]+c[i])/3)
const samples=triangle=>{
  const p=centre(triangle)
  return [p,...triangle.map(v=>v.map((x,i)=>x*.89+p[i]*.11))]
}
const plan=[],missed=[]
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


// The entry and departure face a separate side of the same casting.
// Frame the illuminated graphic on a single carriageway. Include the
// entire cassette, directional arrows and the upper Alpine PORT cap.
function visit(q){
  const gate=q.control==='security',depth=signDepth(theme,gate)
  const world=([x,y,z])=>[q.x+x*line.dx-z*line.dz,q.y+y,q.z+x*line.dz+z*line.dx]
  const labels=['legend','symbol','inner arrow','outer arrow','inner studs','outer studs']
  if(theme==='alpine'&&gate)labels.push('PORT')
  const required=[20,8,7,7,4,4,20]
  const sides=[-1,1].map(s=>({s,faces:labels.map(()=>[])}))
  const aperture=[],badge=[],bodies=[]
  function collect(name,draw,local){
    const w=new Works(),g=w.g
    draw(w)
    for(let j=0;j<g.idx.length;j+=3){
      const id=g.idx[j],xyz=g.idx.slice(j,j+3).map(i=>local(at(g.pos,i)))
      const [a,b,c]=xyz
      const lo=a.map((x,i)=>min(x,b[i],c[i])),hi=a.map((x,i)=>max(x,b[i],c[i]))
      if(hi[1]<-6||lo[1]>23||hi[2]<-17||lo[2]>17||hi[0]<-77||lo[0]>77)continue
      bodies.push({lo,hi,a,b:sub(b,a),c:sub(c,a),label:name})
      if(name!=='control')continue
      const m=centre(xyz),nx=g.norm[3*id]
      const plate=(x,v=1)=>xyz.every(p=>abs(p[0]*v-x)<eps)
      // Inbound lane A. The first security lens has a different axis
      // and radius in each port. Record the recessed pupil cap itself.
      if(nx>.9999&&abs(m[2]+9.9)<1.25){
        const x=5.612+[.812+.553*.664,.896+.558*.664,1.012+.457*.664][code]
        if(gate?plate(x):plate(5.329+1.239))aperture.push(xyz)
        if(gate&&plate(5.612+[.764,.866,.821][code]+.032+.024)&&g.finish[2*id+1]===70)
          badge.push(xyz)
      }
      if(g.finish[2*id+1]!==70)continue
      for(const {s,faces} of sides){
        const v=-s,u=s*m[2]-7.2
        if(nx*v<.9999)continue
        const plane=x=>plate(depth+x,v)
        const index=plane(.681+.095)?0:plane(.865+.031*2.229)?1:
          plane(.611+.031*1.592)?(u<0?2:3):plane(.615+.123*.5)?(u<0?4:5):
          labels.length===7&&plane(.482+.093)?6:-1
        if(index>=0)faces[index].push(xyz)
      }
    }
  }
  collect('control',w=>control(w,theme,detail,q.control),p=>p)
  for(const b of course){
    if(abs(b.at-q.at)>79+b.length*.5)continue
    collect('deck',w=>interline(w,theme,detail,1,b.wearing),
      ([x,y,z])=>[b.at-q.at+x*b.length/64,b.y-q.y+y+x*b.rise/64,z])
  }
  for(const m of posts){
    const x=(m.x-q.x)*line.dx+(m.z-q.z)*line.dz
    if(abs(x)>95)continue
    collect(m.approach?'cutoff rail':m.route?'board':'mast',w=>motorpost(w,theme,detail,m.route,m.approach),
      ([a,y,z])=>[a+x,m.y-q.y+y,z])
  }
  const scene=tree(bodies)
  function eye(x,h,z){
    const [a,b,c]=pointOn(line,q.at+x,z),p=[x,b-q.y+h,z]
    const projected=world(p)
    assert(hypot(a-projected[0],c-projected[2])<1e-4,'off approach')
    return p
  }
  // Keep the outer 8% of the frame free. The driver sees the open lane
  // below the legend. Tighter views sit on the paved strip at |Z|=13.36.
  function request(title,subject,target,extent,lenses,aux=[]){
    const defects={},name=town+'-control-'+title
    const reject=k=>{defects[k]=(defects[k]??0)+1}
    let best
    for(const [from,aim,span] of lenses){
      const delta=sub(aim,from),range=hypot(...delta)
      const h=unit(delta),r=unit(cross([0,1,0],h)),u=cross(h,r)
      const fov=min(1.19,max(.25,2*atan(span*.5/range))),scale=tan(fov*.5)
      const fits=point=>{
        const v=sub(point,from),k=dot(h,v)*scale
        return k>0&&abs(dot(v,u))<.832*k&&abs(dot(v,r))<1.496*k
      }
      if(!extent.every(fits)||!target.every(fits)){reject('crop');continue}
      let block
      for(const v of [[.29,0,0],[-.29,0,0],[0,.29,0],[0,-.29,0],[0,0,.29],[0,0,-.29]]){
        block=hit(scene,from,v)
        if(block)break
      }
      if(block){reject('lens in '+block);continue}
      for(const p of target){
        block=hit(scene,from,sub(p,from))
        if(block)break
      }
      if(block){reject(block);continue}
      const y=subject.flat().map(p=>{
        const v=sub(p,from)
        return 324*dot(v,u)/(scale*dot(v,h))
      })
      const height=Math.floor(max(...y)-min(...y))
      if(height<16){reject('undersized');continue}
      const partial=aux.filter(p=>!fits(p)||hit(scene,from,sub(p,from))).length
      if(!best||partial<best.partial){
        const pose={name,from:round(world(from)),at:round(world(aim)),fov:+fov.toFixed(5),metric:true,wait:126}
        best={pose,partial,info:{name,chainage:q.at,localEye:round(from),range:+range.toFixed(3),
          opticalHeightPx:height,samples:target.length,badgeHidden:partial,badgeSamples:aux.length}}
      }
      if(!partial)break
    }
    if(!best){
      missed.push(name)
      console.error('Missed',name,'samples',target.length,'failures',defects)
      return
    }
    console.log(JSON.stringify({...best.info,discarded:defects}))
    plan.push(best.pose)
  }
  for(const {s,faces} of sides){
    const name=gate?(s<0?'security':'depart'):(s<0?'toll-in':'toll-out')
    faces.forEach((a,i)=>assert(a.length>=required[i],name+' missing '+labels[i]))
    const reading=faces.flat().flatMap(samples)
    const port=faces.length===7,overhead=port?17.5:13.54
    const sign=[-6.93,6.93].flatMap(z=>[6.93,overhead].map(y=>[-s*(depth+.77),y,(7.2+z)*s]))
    const road=[...sign,[-s*(depth+.74),.11,s*4.5],[-s*(depth+.74),.11,s*9.9]]
    const front=port?8.83:7.26
    const lanes=s<0?[9.9,4.5]:[4.5,9.9]
    const driver=[]
    for(const lane of lanes)for(const d of [29.8,36.5,26.8,42.3])for(const width of [1,1.17]){
      const p=eye(-s*(depth+d),s<0?1.21:1.58,s*lane)
      driver.push([p,[-s*(depth+.77),front,s*6.7],(port?22.4:18.7)*width])
    }
    request(name,faces[0],reading,road,driver)
    if(s>0)continue
    const shoulder=[]
    for(const d of [17.35,20.94,24.78,28.51,33.21])for(const width of [1,1.14,1.29]){
      const p=eye(depth+d,1.65,-13.36)
      shoulder.push([p,[depth+.77,port?11.79:10.15,-7.45],(port?13.85:11.61)*width])
    }
    request(q.control+'-shoulder',faces[0],reading,sign,shoulder)
  }

  assert(aperture.length>3,q.control+' lane A pupil missing')
  const lensPoints=aperture.flatMap(samples),idPoints=badge.flatMap(samples)
  const size=gate?1.67:1.19,h=gate?7.61:7.94
  const rim=[-size,size].flatMap(z=>[h-size*.82,h+size*.82].map(y=>[6.63,y,z-9.9]))
  const lenses=[]
  for(const x of [19.41,16.27,22.54,14.11,12.19,25.75,28.85,10.07])
    for(const dz of [-.61,0,.63])
      lenses.push([eye(x,1.42,-9.9+dz),[6.67,h,-9.9],gate?3.84:3.27])
  // Report incomplete ID coverage independently. A closer diagnostic
  // of a partially shielded lane ID is useful even if the iris is clear.
  request(gate?'scanner':'transponder',aperture,lensPoints,rim,lenses,idPoints)
}

assert.deepEqual(checks.map(q=>q.control).sort(),['security','toll'])
for(const q of checks)visit(q)
writeFileSync('controlview.json',JSON.stringify(plan,null,2)+'\n')
console.log('Approach',town,theme,plan.length,'poses',missed)
assert.deepEqual(missed,[],'No clear lens for '+missed.join(', '))
assert.equal(plan.length,8)
