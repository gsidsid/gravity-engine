// Hosted Node 24. A1 shaft, the physical bay, approach chord, three
// bearing lines, clear lift sweeps and both public routes at all LODs.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {atrium}=await library('interline/atrium.ts')
const {interline}=await library('interline/index.ts')
const {atriumBoxes}=await library('interline/atriumSurvey.ts')
const {X,Y,Z,dot,sub,cross}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const at=(a,i)=>a.slice(3*i,3*i+3)
const key=a=>a.map(v=>+v.toFixed(5)).join(',')
const label=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])/2))
function sweep(name,min,max){
  const c=min.map((v,i)=>(v+max[i])/2)
  return {name,min,max,c,r:max.map((v,i)=>v-c[i]-eps)}
}
function near(p,b){
  return !p.low.some((v,i)=>v>=b.max[i]-eps||p.high[i]<=b.min[i]+eps)
}
function enters(vertices,n,region){
  const {c,r}=region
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
let draws=0,errors=0
for(const theme of themes)for(const digit of detail){
  const lod=+digit
  const samples=process.env.DEPTHS?.split(',').map(Number)??[180,357.38,920]
  for(const depth of samples){
    const id=[theme,lod,depth].join('/'), issues=new Set(), seen=new Set()
    const w=new Works(), g=w.g, done=capture(w)
    atrium(w,theme,lod,depth)
    const end=done().length, terminal=g.idx.length/3
    for(const x of [53]){
      const begin=g.pos.length,count=done().length
      interline(w,theme,lod,1)
      for(let i=begin;i<g.pos.length;i+=3)g.pos[i]+=x
      for(const p of done().slice(count)){
        p.low[0]+=x;p.high[0]+=x;p.method='road '+p.method
      }
    }
    const parts=done(),low=[-64,-depth,-43],high=[64,42,43]
    const floor=[Infinity,Infinity,Infinity],top=floor.map(v=>-v)
    // The adjoining tile occupies the roadway, so the aperture itself
    // is tested only against the stationary transfer, before that tile.
    const opening=sweep('radial opening',[21,-10,-16],[85,16,16])
    const sweeps=[]
    for(const s of [-1,1]){
      for (const lane of [4.5,9.9]){
        const z=s*lane
        sweeps.push(sweep('moving car',[-18.666,-depth-.28,z-2.492],[-9.134,5.059,z+2.492]))
        sweeps.push(sweep('exit road',[-17.9,.075,z-1.74],[85,3.85,z+1.74]))
        sweeps.push(sweep('street tunnel',[-33.6,-depth+.075,z-1.74],[-9.9,-depth+3.85,z+1.74]))
      }
      for(const y of [0,-depth]){
        const a=12.72*s,b=(y===0?39.942:43)*s
        sweeps.push(sweep('passenger bank',[-50.31,y+.053,Math.min(a,b)],[-45.69,y+3.786,Math.max(a,b)]))
      }
      sweeps.push(sweep('control access',[-49.81,.061,s*20.683-1.16],[20.031,3.577,s*20.683+1.16]))
    }
    // Survey again in a rotated world frame and recover each local
    // prism. Check both collision coverage and every open passage.
    const reservations=Array.from(atriumBoxes(137,-412,820,.6,.8,depth),({box})=>{
      const [x,z,u,v,h,t,c,s]=box,a=.6*(x-137)+.8*(z-820),b=.6*(z-820)-.8*(x-137)
      if(c!==.6||s!==-.8||u<=0||v<=0||t<=0)issues.add('survey basis')
      const p={low:[a-u,h+412,b-v],high:[a+u,h+412+t,b+v]}
      for(const clearance of [opening,...sweeps])if(near(p,clearance))issues.add('survey blocks '+clearance.name)
      return p
    })
    const fixed=parts.slice(0,end)
    for(const [x,z] of [[-48,0],[-5.341,-30.761],[-5.341,30.761],[43.277,30.634],[43.277,-30.634]]){
      if(!fixed.some(p=>Math.abs(p.low[1]+depth)<eps && p.high[1]>-10 &&
        p.low[0]<x-1&&p.high[0]>x+1&&p.low[2]<z-1&&p.high[2]>z+1))
        issues.add('bearing '+x+'/'+z)
    }
    for(const [i,part] of parts.entries()){

      for(let k=0;k<3;k++){
        if(part.low[k]<low[k]-eps||part.high[k]>(i>=end&&k===0?85:high[k])+eps)issues.add('outside '+label(part))
        floor[k]=Math.min(floor[k],part.low[k])
        top[k]=Math.max(top[k],part.high[k])
      }
      if(i<end){
        const room=reservations.filter(p=>p.low.every((v,k)=>v<=part.high[k]+eps&&p.high[k]>=part.low[k]-eps))
        for(let j=i===0?0:parts[i-1].end;j<part.end;j++){
          const pos=at(g.pos,j)
          if(!room.some(p=>p.low.every((v,k)=>v<=pos[k]+eps&&p.high[k]>=pos[k]-eps))){
            issues.add('no survey '+label(part)+' at '+key(pos))
            break
          }
        }
      }
      part.zones=sweeps.filter(b=>near(part,b))
      if(i<end&&near(part,opening))part.zones.push(opening)
    }
    if(Math.abs(floor[1]+depth)>eps)issues.add('floating lobby')
    if(!w.lamps.length)issues.add('missing beacon')
    if(!terminal||![g.pos,g.norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))issues.add('stream')
    for(let i=0,k=0;i<g.idx.length;i+=3){
      while(k<parts.length-1&&g.idx[i]>=parts[k].end)k++
      const p=parts[k],ids=g.idx.slice(i,i+3),v=ids.map(j=>at(g.pos,j))
      const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
      if(Math.hypot(...n)<=1e-10||ids.some(j=>dot(n,at(g.norm,j))>=0))issues.add('winding '+label(p))
      const signature=v.map(key).sort().join('/')
      if(seen.has(signature))issues.add('repeat '+label(p))
      seen.add(signature)
      for(const b of p.zones)if(enters(v,n,b))issues.add(b.name+' strike '+label(p))
    }
    const overlap=skins(g,parts)
    const lift=(v,i)=>i%3===1?v+depth+3:v
    const groups=islands({idx:g.idx,pos:g.pos.map(lift)},parts.map((p,i)=>({
      ...p,i,low:p.low.map(lift),high:p.high.map(lift)
    })))
    const loose=groups.map(a=>a.length+' '+a.slice(0,3).map(p=>label(parts[p.i])).join(' / '))
    console.log(id,'terminal',terminal,'tri',g.idx.length/3,'bounds',key(floor),key(top),
      'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
    for(const [kind,list] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
      for(const item of list.slice(0,+(process.env.LIMIT??70)))console.log(id,kind,item)
    if(issues.size+overlap.length+loose.length)errors++
    draws++
  }
}
console.log({draws,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
