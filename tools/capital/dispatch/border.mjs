// Hosted Node. Validate the cut, bearings, four live lane envelopes,
// signal supports and gateworks over the commissioned A1 chord itself.
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands,contact} from '../infrastructure/contact.mjs'
const {airport,roadside}=await library('mobility/arterial.ts')
const {approachPlan,controlBoxes}=await library('mobility/approach.ts')
const {control}=await library('interline/customs/index.ts')
const {interline}=await library('interline/index.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const strict=process.env.STRICT!=='0'
const key=v=>v.map(x=>+x.toFixed(4)).join(',')
const at=(a,k)=>a.slice(k*3,k*3+3)
const label=p=>p.method+' '+key(p.high.map((u,i)=>(u+p.low[i])*.5))
const near=(p,q)=>!p.low.some((v,i)=>v>q.high[i]+1e-6||p.high[i]<q.low[i]-1e-6)
let tests=0,failed=0
function inspect(line,q,theme,lod){
 const {control:kind}=q,id=theme+'/'+kind+'/'+lod
 const w=new Works(),g=w.g,record=capture(w)
 control(w,theme,lod,kind)
 const parts=record().slice(),n=g.idx.length,flag=new Set()
 const cells=[...controlBoxes(line,q)].map(({box:[x,z,u,v,y,h,c,s]})=>{
   const a=(x-q.x)*c-(z-q.z)*s,b=(x-q.x)*s+(z-q.z)*c
   return {low:[a-u,y-q.y,b-v],high:[a+u,y+h-q.y,b+v]}
 })
 const eps=1e-6,inside=(v,b)=>v.every((x,j)=>x>b.low[j]-eps&&x<b.high[j]+eps)
 const check=(v,p)=>{
    if(Math.abs(v[0])>=q.length*.5)flag.add('end '+label(p))
    if(!cells.some(b=>inside(v,b)))flag.add('uncovered '+label(p)+' at '+key(v))
 }
 for(const b of cells)for(const z of [4.5,-4.5,9.9,-9.9]){
    if(b.high[1]>.001&&b.low[1]<6.16&&b.high[2]>z-2.094&&b.low[2]<z+2.094)
      flag.add('survey intrusion '+key(b.low))
 }
 const seen=new Set()
 for(let i=0,k=0;i<n;i+=3){
   while(k+1<parts.length&&parts[k].end<=g.idx[i])k++
   const p=parts[k],ids=g.idx.slice(i,i+3),vertices=ids.map(j=>at(g.pos,j)),[a,b,c]=vertices
   const norm=cross(sub(b,a),sub(c,a)),signature=vertices.map(key).sort().join('/')
   if(!(Math.hypot(...norm)>1e-10)||ids.some(j=>!(dot(norm,at(g.norm,j))<0)))flag.add('winding '+label(p))
   if(seen.has(signature))flag.add('repeat '+label(p))
   seen.add(signature)
   for(let j=0;j<3;j++){
     check(vertices[j],p)
     check(vertices[j].map((x,k)=>(x+vertices[(j+1)%3][k])*.5),p)
   }
   check(a.map((x,k)=>(x+b[k]+c[k])/3),p)
   for(const z of [4.5,-4.5,9.9,-9.9])if(Math.min(a[1],b[1],c[1])<6.16&&
     Math.max(a[1],b[1],c[1])>.001&&Math.min(a[2],b[2],c[2])<z+2.094&&
     Math.max(a[2],b[2],c[2])>z-2.094)flag.add('lane intrusion '+label(p))
 }
 const start=g.pos.length
 interline(w,theme,lod,1,q.wearing)
 const deck=record().slice(parts.length)
 for(let i=start;i<g.pos.length;i+=3)g.pos[i]*=q.length/64
 for(const p of deck){
   p.low[0]*=q.length/64;p.high[0]*=q.length/64;p.method='road '+p.method
 }
 for(const p of parts)p.method='gate '+p.method
 const all=[...parts,...deck],over=skins(g,all).filter(n=>n.includes('gate '))
 const copy=all.map((p,i)=>({...p,i,low:p.low.map((x,k)=>k===1?x+18:x),high:p.high.map((x,k)=>k===1?x+18:x)}))
 const lifted={idx:g.idx,pos:g.pos.map((v,i)=>i%3===1?v+18:v)}
 const loose=islands(lifted,copy).filter(group=>group.some(p=>p.i<parts.length))
 for(const s of [-1,1]){
    const outer=copy.slice(0,parts.length).filter(p=>p.high[2]*s>12&&p.low[1]<19.88)
    if(!outer.some(p=>copy.slice(parts.length).some(q=>near(p,q)&&
      p.tris.some(a=>near(a,q)&&q.tris.some(b=>contact(a,b))))))flag.add('shoulder detached '+s)
 }
 console.log(id,n/3,'tri','fit',flag.size,'planes',over.length,'loose',loose.length)
 for(const i of [...flag].slice(0,19))console.log(id,i)
 for(const i of over.slice(0,22))console.log(id,i)
 for(const c of loose.slice(0,12))console.log(id,'joint',c.length,c.slice(0,3).map(p=>label(all[p.i])))
 if(flag.size+over.length+loose.length)failed++
 tests++
}
const verify=(x,label)=>{if(!x){failed++;console.log('FAULT',label)}}
for(const [k,f]of process.argv.slice(2).entries()){
 const city=JSON.parse(readFileSync(f)).capital
 const [gx,gz,gy,,gc,gs,code]=city.gate
 const theme=['alpine','badlands','ice'][code],title=['range','copper','frost'][code]
 const {roads}=airport(city),line=roads[0],{checks,course}=approachPlan(line)
 const masts=roadside(line)
 const views=[]
 function shoot(q,titleKey,eye,focus,fov){
    const {dx,dz}=line
    const project=([a,h,b])=>{
      const x=q.x-gx+dx*a-dz*b,z=q.z-gz+dx*b+dz*a
      return [x*gc-z*gs,q.y-gy+h+a*q.rise/q.length,x*gs+z*gc].map(x=>+x.toFixed(5))
    }
    views.push([title+'-'+titleKey,project(eye),project(focus),fov])
 }
 console.log(f,theme,checks.map(q=>[q.control,q.at,q.length,q.rise]),'fixtures',masts.length,'works',course.filter(q=>q.works).length)
 verify(checks.length===2&&checks[0].control==='security'&&checks[1].control==='toll','order')
 verify(checks[1]?.at-checks[0]?.at>259,'spacing')
 verify(approachPlan(roads[1]).checks.length===0,'duplicate controls on second leg')
 for(const q of checks){
    verify(Math.abs(q.rise)<1e-5&&q.length>43&&q.wearing>=8,'grade')
    verify(masts.every(p=>Math.hypot(p.x-q.x,p.z-q.z)>41.99),'mast clash')
    const c=q.control==='security'
    for(let lod=0;lod<=2;lod++)inspect(line,q,theme,lod)
    if(k)continue
    shoot(q,q.control+'-air',[c?62:54,31,-49],[0,7,0],.834)
    shoot(q,q.control+'-in',[c?39:34,3.21,-7.32],[0,7.36,-7.2],.867)
    shoot(q,q.control+'-instruments',[c?9.39:6.92,2.05,-10.75],[-3.63,5.1,-9.81],1.023)
 }
 if(k)continue
 const works=course.find(r=>r.works)
 if(works){
   const s=works.works
   shoot(works,'surface',[-19*s,3.16,9.81*s],[8*s,.88,11.83*s],1.046)
   shoot(works,'repairs',[-11*s,2.18,10.83*s],[3*s,1.04,13.15*s],.897)
 }
 const skid=course.find(r=>r.wearing===3||r.wearing===4)
 if(skid){
   const s=skid.wearing===3?1:-1
   shoot(skid,'braking',[-21*s,7.983,8*s],[5*s,.027,s*7.2],.879)
 }
 const post=masts.find(r=>!r.route&&Math.hypot(r.x-line.x,r.z-line.z)>500)
 if(post)shoot({...post,rise:0,length:1},'lighting',[-18,8,12],[2,14,3],.984)
 writeFileSync(title+'border.json',JSON.stringify(views))
}
console.log({tests,failed})
if(strict&&failed)process.exitCode=1
