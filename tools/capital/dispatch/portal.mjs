// Hosted Node 24. Check one terminal with the actual two 64 m gallery
// tiles in their operating positions. No scene, engine, or upload.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const {portal}=await library('interline/portal.ts')
const {interline}=await library('interline/index.ts')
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
  const samples=process.env.DEPTHS?.split(',').map(Number)??[190,theme==='badlands'?329:298]
  for(const depth of samples){
    const id=[theme,lod,depth].join('/'), issues=new Set(), seen=new Set()
    const w=new Works(), g=w.g, done=capture(w)
    portal(w,theme,lod,depth)
    const end=done().length, terminal=g.idx.length/3
    for(const x of [32,96]){
      const begin=g.pos.length,count=done().length
      interline(w,theme,lod,4)
      for(let i=begin;i<g.pos.length;i+=3)g.pos[i]+=x
      for(const p of done().slice(count)){
        p.low[0]+=x;p.high[0]+=x;p.method='rail '+p.method
      }
    }
    const parts=done(),low=[0,-depth,-43],high=[128,68,43]
    const floor=[Infinity,Infinity,Infinity],top=floor.map(v=>-v)
    const sweeps=[
      sweep('entrance',[59,-depth+.028,-43],[69,-depth+3.8,13]),
      sweep('subway lobby',[42.81,-depth+.05,-1.21],[85.19,-depth+2.49,1.21]),
      sweep('transfer',[60,-12.22,-23],[68,-8.87,23]),
      sweep('platform',[42.81,1.43,-1.17],[85.19,3.71,1.17])
    ]
    for(const side of [-1,1]){
      sweeps.push(sweep('rail',[0,.0001,side*8-2.75],[124,6.1,side*8+2.75]))
      sweeps.push(sweep('island',[21,1.42,side*4.08-1],[107,3.72,side*4.08+1]))
      for(const x of [31,53,75,97])for(const u of [-5.324,5.324]){
        const edge=5.19*side
        if(!parts.slice(0,end).some(p=>Math.abs(p.high[1]-1.35)<eps&&
          Math.abs((side===1?p.high:p.low)[2]-edge)<eps&&p.low[0]<=x+u-1.13&&p.high[0]>=x+u+1.13))
          issues.add('boarding sill '+(x+u)+'/'+edge)
      }
    }
    for(const part of parts){
      for(let k=0;k<3;k++){
        if(part.low[k]<low[k]-eps||part.high[k]>high[k]+eps)issues.add('outside '+label(part))
        floor[k]=Math.min(floor[k],part.low[k])
        top[k]=Math.max(top[k],part.high[k])
      }
      part.zones=sweeps.filter(b=>near(part,b))
    }
    if(Math.abs(floor[1]+depth)>eps)issues.add('floating lobby')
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
