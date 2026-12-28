// Hosted-only component proof. Exercise the A1 orbital socket without
// the adjoining stay, so the bridge cannot conceal floating bay pieces.
// Supply the capital fixtures or use the extreme shaft depths below.
import { readFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {bay,bayPose}=await library('interline/bay.ts')
const {atriumBoxes}=await library('interline/atriumSurvey.ts')
const {gallery}=await library('mobility/interlockGallery.ts')
const {apronBoxes}=await library('mobility/interlockDeck.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const {X,Y,Z,dot,sub,cross}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const at=(a,i)=>a.slice(3*i,3*i+3)
const key=a=>a.map(v=>+v.toFixed(5)).join(',')
const label=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])/2))
function region(name,low,high){
  const c=low.map((v,i)=>(v+high[i])/2)
  return {name,low,high,c,r:high.map((v,i)=>v-c[i]-eps)}
}
function near(p,b,tol=eps){
  return !p.low.some((v,i)=>v>b.high[i]+tol||p.high[i]<b.low[i]-tol)
}
function enters(vertices,n,area){
  const {c,r}=area
  const separates=axis=>{
    const d=dot(c,axis)
    const h=r[0]*Math.abs(axis[0])+r[1]*Math.abs(axis[1])+r[2]*Math.abs(axis[2])
    if(h<1e-12)return false
    const q=vertices.map(v=>dot(v,axis))
    return Math.min(...q)>d+h||Math.max(...q)<d-h
  }
  if([X,Y,Z,n].some(separates))return false
  for(let i=0;i<3;i++){
    const edge=sub(vertices[i],vertices[(i+1)%3])
    if([X,Y,Z].some(axis=>separates(cross(axis,edge))))return false
  }
  return true
}
const files=process.argv.slice(2).filter(s=>s.endsWith('.json')),profiles=[],supports=[]
if(files.length){
  const {airport,towers}=await library('mobility/arterial.ts')
  for(const f of files){
    const data=JSON.parse(readFileSync(f,'utf8')),city=data.capital??data
    const theme=['alpine','badlands','ice'][city.gate[6]]
    if(!themes.includes(theme))continue
    const {roads,gates}=airport(city)
    for(const gate of gates)for(const arm of gate.arms)
      supports.push({gate,arm,theme,climate:city.gate[6],name:f})
    for(const line of roads)for(const t of towers(line))
      if(!t.station)profiles.push({theme,depth:t.depth,name:f})
  }
}else for(const theme of themes)
  for(const depth of process.env.DEPTHS?.split(',').map(Number)??[65,216,1300])
    profiles.push({theme,depth,name:'sample'})
if(!profiles.length)throw Error('missing A1 bay fixtures')
let draws=0,errors=0
for(const {theme,depth,name} of profiles)for(const digit of detail){
  const lod=+digit,id=[theme,lod,name,+depth.toFixed(3)].join('/')
  const issues=new Set(),seen=new Set(),sweeps=[]
  const w=new Works(),g=w.g,done=capture(w),{pos,norm,idx}=g
  bay(w,theme,lod,1,depth,true)
  const parts=done()
  const boxes=Array.from(atriumBoxes(713,642,-47,.6,.8,depth,true),({box})=>{
    const [x,z,u,v,h,t,c,s]=box,a=.6*(x-713)+.8*(z+47),b=.6*(z+47)-.8*(x-713)
    if(c!==.6||s!==-.8||u<=0||v<=0||t<=0)issues.add('survey basis')
    return region('survey',[a-u,h-642,b-v],[a+u,h+t-642,b+v])
  })
  // Recover endpoints from the same physical pose as the moving fleet.
  // The 280 mm tray and 4.984 m yoke must clear every intermediate lift
  // position. The street and upper seams admit the moving vehicle body.
  for(let lane=0;lane<4;lane++){
    const a=bayPose(1,lane,depth,0),b=bayPose(1,lane,depth,1),z=a.z
    if(a.x!==b.x||a.z!==b.z||a.y!==0||b.y!==-depth)issues.add('plumb '+lane)
    sweeps.push(region('platen '+lane,[a.x-4.766,b.y-.28,z-2.492],[a.x+4.766,a.y+5.059,z+2.492]))
    sweeps.push(region('mouth '+lane,[-34,b.y+.075,z-1.74],[-9.9,b.y+4.01,z+1.74]))
    sweeps.push(region('roll-on '+lane,[-17.9,a.y+.075,z-1.74],[21,a.y+3.85,z+1.74]))
  }
  for(const b of boxes)for(const q of sweeps)
    if(near(b,q,-eps))issues.add('survey blocks '+q.name+' '+key(b.low)+' / '+key(b.high))
  const low=[-34,-depth,-17],high=[21,29,17]
  for(const p of parts){
    if(p.low.some((v,i)=>v<low[i]-eps||p.high[i]>high[i]+eps))issues.add('outside '+label(p))
    const here=boxes.filter(b=>near(p,b))
    p.covered=q=>here.some(b=>q.every((v,i)=>v>=b.low[i]-eps&&v<=b.high[i]+eps))
    for(let j=p.start;j<p.end;j++)if(!p.covered(at(pos,j))){
      issues.add('uncovered '+label(p)+' vertex '+key(at(pos,j)));break
    }
    p.zones=sweeps.filter(b=>near(p,b))
  }
  if(!idx.length||![pos,norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))issues.add('stream')
  for(let i=0,k=0;i<idx.length;i+=3){
    while(k+1<parts.length&&idx[i]>=parts[k].end)k++
    const p=parts[k],ids=idx.slice(i,i+3),v=ids.map(j=>at(pos,j))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...n)<=1e-10||ids.some(j=>dot(n,at(norm,j))>=0))issues.add('winding '+label(p))
    const signature=v.map(key).sort().join('/')
    if(seen.has(signature))issues.add('repeat '+label(p))
    seen.add(signature)
    const center=v[0].map((a,k)=>(a+v[1][k]+v[2][k])/3)
    if(!p.covered(center))issues.add('uncovered interior '+label(p)+' '+key(center))
    for(const b of p.zones)if(enters(v,n,b))issues.add(b.name+' strike '+label(p))
  }
  const overlap=skins(g,parts)
  const lift=(v,i)=>i%3===1?v+depth+3:v
  const clusters=islands({idx,pos:pos.map(lift)},parts.map((p,i)=>({
    ...p,i,low:p.low.map(lift),high:p.high.map(lift)
  })))
  const loose=clusters.map(a=>a.length+' '+a.slice(0,3).map(p=>label(parts[p.i])).join(' / '))
  const crown=Math.max(...parts.map(p=>p.high[1]))
  console.log(id,'tri',idx.length/3,'crown',+crown.toFixed(4),'openings',sweeps.length,'boxes',boxes.length,
    'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
  for(const [kind,list] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
    for(const item of list.slice(0,+(process.env.LIMIT??40)))console.log(id,kind,item)
  if(issues.size+overlap.length+loose.length)errors++
  draws++
}
// The same survey should cover the new gantry *outside* the vehicle
// envelope. Reproject the real boxes, including the skewed apron axes,
// independent of the render path. Existing interlock.mjs tests traffic.
let brackets=0
for(const {gate,arm,theme,climate,name} of supports)for(const digit of detail){
  const w=new Works(),g=w.g,done=capture(w),issues=new Set()
  gallery(yard(w,theme,+digit),arm)
  const {x,y,z,dx,dz}=gate
  const boxes=Array.from(apronBoxes(gate,climate),({box})=>box)
  const visible=p=>boxes.some(([a,b,u,v,h,t,c,s])=>{
    const A=x+dx*p[0]-dz*p[2]-a,B=z+dz*p[0]+dx*p[2]-b
    return y+p[1]>=h-eps&&y+p[1]<=h+t+eps&&Math.abs(c*A-s*B)<=u+eps&&Math.abs(c*B+s*A)<=v+eps
  })
  const road=region('signal arch',[arm.s>0?60:-94,.08,-13.56],[arm.s>0?94:-60,6.36,13.56])
  const parts=done()
  for(const p of parts)for(let j=p.start;j<p.end;j++){
    const pos=at(g.pos,j)
    if(!visible(pos)){issues.add('uncovered '+label(p)+' '+key(pos));break}
  }
  for(let i=0,k=0;i<g.idx.length;i+=3){
    while(k+1<parts.length&&g.idx[i]>=parts[k].end)k++
    const p=parts[k],v=g.idx.slice(i,i+3).map(j=>at(g.pos,j))
    const centre=v[0].map((a,j)=>(a+v[1][j]+v[2][j])/3)
    if(!visible(centre))issues.add('interior '+label(p)+' '+key(centre))
    if(near(p,road,-eps)&&enters(v,cross(sub(v[1],v[0]),sub(v[2],v[0])),road))
      issues.add('gantry strike '+label(p))
  }
  const id=[theme,digit,name,gate.loop,arm.s].join('/')
  console.log(id,'bracket tri',g.idx.length/3,'issues',issues.size)
  for(const issue of [...issues].slice(0,20))console.log(id,issue)
  if(issues.size)errors++
  brackets++
}
console.log({draws,brackets,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
