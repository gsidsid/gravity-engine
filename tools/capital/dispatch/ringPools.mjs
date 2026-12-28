// Nighttime direct-response audit. Measure the real finite light bank at
// carriageway points. Atmospheric fill and sun are deliberately excluded.
import {readFileSync} from 'node:fs'
import {themes,pipe,build,streetLighting,roadSwitch,fall,Vector3} from './ringOptics.mjs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {orbits}=await library('orbits/survey.ts')
const {radialGates,radialCut}=await library('mobility/interlock.ts')
const {notices}=await library('orbits/advance.ts')
const {shoulder}=await library('orbits/steel.ts')
const {flood}=await library('roadlights/heads.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const strict=!!Number(process.env.STANDARDS)
let flags=0, checks=0
const fail=(k,x)=>{ if(++flags<30)console.log('FAIL',k,x) }
const round=x=>+x.toFixed(5), V=(g,i)=>g.pos.slice(3*i,3*i+3)
function assembly(theme,lod){
 const w=new Works(),separate=capture(w)
 shoulder(w,theme,lod);flood(w,theme,lod)
 const g=w.g,p=separate(),faults=skins(g,p),gaps=islands(g,p)
 let limit=0,winding=0,collar=0
 for(let k=0;k<g.pos.length;k+=3){
   const [x,y,z]=g.pos.slice(k,k+3)
   const inside=Math.abs(x)<=.52&&Math.abs(z)<=.47&&y>=-1.16&&y<=12.55||
     Math.abs(x)<=2.34&&z>=.23&&z<=3.25&&y>=11.21&&y<=12.75
   if(!inside){limit++;if(limit<4)console.log('outer',x,y,z)}
   if(y<2.34&&z>=-.1)collar++
 }
 for(let i=0;i<g.idx.length;i+=3){
   const [j,k,l]=g.idx.slice(i,i+3)
   const n=cross(sub(V(g,k),V(g,j)),sub(V(g,l),V(g,j)))
   if(![j,k,l].every(i=>dot(n,g.norm.slice(3*i,3*i+3))<0))winding++
 }
 const issue=[limit,winding,faults.length,gaps.length]
 console.log('hardware',theme,lod,g.idx.length/3,'tri',issue,collar)
 if(issue.some(Boolean)||!collar)fail('geometry',[faults.slice(0,5),gaps.slice(0,7).map(x=>x[0].low)])
}
function reader(theme,lod){
 const {model,count}=build(theme,'flood',lod),sw=roadSwitch()
 if(count!==3)fail('optic',count)
 const m=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 let dispose
 const road=streetLighting({getScene(){},onDisposeObservable:{addOnce:f=>dispose=f},computeWorldMatrix:()=>({m})})
 sw.install(model)
 model.data=new Float32Array(16*60)
 const ls=[...pipe.lamps]
 function survey(eye,row,sun){
   const mat=model.data
   if(row.length>60)throw Error('too many lenses')
   model.count=row.length*16
   for(let i=0;i<row.length;i++){
     const {x,y,z,dx,dz}=row[i]
     mat.set([-dx,0,-dz,0,0,1,0,0,dz,0,-dx,0,x,y,z,1],16*i)
   }
   sw.update(sun);road.survey([model],eye);road.update(sun)
   return ls.filter(b=>b.reach)
 }
 const at={x:0,y:1.38,z:0}
 for(const a of [0,1.18,2.766]){
   const dx=Math.cos(a),dz=Math.sin(a),r=[{...at,dx,dz,y:0}]
   const night=survey(at,r,-.27)
   const beam=night[0]?.to.subtract(night[0]?.from)
   const len=beam?.length()
   if(!(night.length===1&&len>3.19&&len<4.7&&Math.abs(beam.x*dz-beam.z*dx)<.003))fail('transverse bank',[night.length,len,beam?.asArray()])
   if(survey(at,r,.2).length||[...pipe.haze.local][0].count)fail('day','stray')
 }
 return {survey,dispose}
}
function gain(bank,point){
 let total=0
 for(const q of bank){
  const d=q.to.subtract(q.from),a=q.from.subtract(point)
  const t=Math.min(1,Math.max(0,-Vector3.Dot(a,d)/d.lengthSquared()))
  const L=a.add(d.scale(t)),r=L.length()
  if(r>=q.reach)continue
  const facing=L.y/r
  const k=Math.min(.4,q.radius/r),nl=Math.max(0,(facing+k)/(1+k))
  const f=(1-(r/q.reach)**4)**2/(r*r+q.radius*q.radius+.5*r*d.length())
  const hood=Math.max(0,Math.min(1,(facing-.12)/.44))
  total+=f*nl*hood*hood*(3-2*hood)*(.2126*q.color[0]+.7152*q.color[1]+.0722*q.color[2])
 }
 return total
}
function locate(spans,v){
 let i=0,j=spans.length
 while(i+1<j){const m=(i+j)>>1;if(spans[m].a.station<=v)i=m;else j=m}
 return spans[i]
}
function pathAt(spans,v,z){
 const {a,b}=locate(spans,v),t=(v-a.station)/a.length
 const side=p=>[p.x-Math.sin(p.tangent)*z,p.y,p.z+Math.cos(p.tangent)*z]
 const l=side(a),r=side(b)
 return l.map((x,i)=>x+t*(r[i]-x))
}
function audit(theme,plan,ring,index,gates){
 const {length,spans,lamps}=ring
 const signs=notices(ring,gates,index)
 const buckets=new Map()
 const code=(x,z)=>100000*Math.floor(x/114)+Math.floor(z/114)
 let offset=0,cut=0
 for(const l of lamps){
   const id=code(l.x,l.z)
   if(!buckets.has(id))buckets.set(id,[])
   buckets.get(id).push(l)
   if(!Number.isFinite(l.station))continue
   const p=pathAt(spans,l.station,6.483)
   offset=Math.max(offset,Math.hypot(p[0]-l.x,p[1]-l.y,p[2]-l.z))
   const {a}=locate(spans,l.station),c=radialCut(a,1)
   if(c&&l.station>=a.station+c.from*a.length-.82&&l.station<=a.station+c.to*a.length+.82)cut++
 }
 const {survey,dispose}=reader(theme,2)
 const samples=[[],[],[]],minmax=[],zones=[]
 let under=0,zero=0,worst=Infinity,count=0,dark=0,longest=0
 const signSamples=signs.flatMap(s=>[s.station,(s.station+length-18)%length])
 const n=Math.ceil(length/5.21)
 for(let i=0;i<n+signSamples.length;i++){
   const v=i<n?length*i/n:signSamples[i-n]
   const [x,y,z]=pathAt(spans,v,0),near=[],id=code(x,z)
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
     const list=buckets.get(id+a*100000+b)
     if(list)for(const l of list)if((l.x-x)**2+(l.z-z)**2<110**2)near.push(l)
   }
   const bank=survey({x,y:y+1.7,z},near,-.26)
   let w=Infinity
   for(const [j,lane] of [-3.76,0,3.76].entries()){
      const [u,h,p]=pathAt(spans,v,lane)
      const f=gain(bank,new Vector3(u,h+.024-fall(Math.hypot(u,p)),p))
      w=Math.min(w,f)
      if(i<n){samples[j].push(f);under+=+(f<.029);zero+=+(f<.000001);count++}
      else zones.push(f)
   }
   if(i<n){
     if(w<.001){dark+=length/n;longest=Math.max(longest,dark)} else dark=0
     if(w<worst){worst=w;minmax[0]=[v,near.length,bank.length]}
   }
 }
 dispose()
 const profile=a=>{
   a.sort((a,b)=>a-b)
   return [0,.001,.01,.05,.5,.95,1].map(p=>round(a[Math.floor((a.length-1)*p)]??0))
 }
 const outcome={length:round(length),lamps:lamps.length,offset:round(offset),cut,count,zero,below:round(under/count),longest:round(longest),lanes:samples.map(profile),atSigns:profile(zones),worst:minmax[0]}
 console.log(theme,plan,index,JSON.stringify(outcome))
 if(!(lamps.length&&count&&samples.every(a=>a.every(x=>x>=0&&x<2))&&offset<.001&&!cut&&zero/count<.002&&under/count<.018&&longest<32))fail('coverage',index)
 checks+=count
}
for(const theme of themes){
 for(const lod of [0,1,2]){
  assembly(theme,lod)
  reader(theme,lod).dispose()
 }
 for(const name of process.argv.slice(2)){
  const data=JSON.parse(readFileSync(name)),city=streetPlan(data.capital??data)
  const {loops}=orbits(city),links=radialGates(city,loops)
  for(const [i,l] of loops.entries())audit(theme,name,l,i,links)
 }
}
console.log({checks,flags,strict})
if(strict&&(flags||!checks))process.exitCode=1
