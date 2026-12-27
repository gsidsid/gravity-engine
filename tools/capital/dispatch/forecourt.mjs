// Hosted assembly check. Both routes into the terminal and the rear
// truck lane are guaranteed open at every level, including tow height.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { forecourt } = await library('transfers/forecourt.ts')
const { cross, sub, dot, X, Y, Z } = await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')

const fmt=p=>p.map(x=>+x.toFixed(6)).join(',')
const label=p=>p.method+'('+fmt(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const at=(p,i)=>p.slice(3*i,3*i+3)
const eps=1e-6
const axes=[X,Y,Z]
function volume(name,min,max){
  const center=min.map((x,i)=>(x+max[i])/2)
  return { name, min, max, center, size:max.map((x,i)=>x-center[i]-eps) }
}
function outside(p,s){
  for(let i=0;i<3;i++)if(p.high[i]<=s.min[i]+eps||p.low[i]>=s.max[i]-eps)return true
  return false
}
function enters([a,b,c],normal,s){
  const clear=n=>{
    const radius=s.size[0]*Math.abs(n[0])+s.size[1]*Math.abs(n[1])+s.size[2]*Math.abs(n[2])
    if (radius<1e-12)return false
    const mid=dot(s.center,n), u=dot(a,n), v=dot(b,n), w=dot(c,n)
    return Math.max(u,v,w)<mid-radius||Math.min(u,v,w)>mid+radius
  }
  if(axes.some(clear)||clear(normal))return false
  for(const e of [sub(a,b),sub(b,c),sub(c,a)])for(const axis of axes)if(clear(cross(axis,e)))return false
  return true
}
let tested=0,bad=0
function check(w,parts,id,sweeps,low,high){
  const g=w.g,{pos,norm,idx}=g
  const hits=new Set(),seen=new Set()
  if(w.uniforms.length||w.smallEquipment)hits.add('static draw leaked per-vehicle state')
  const actual=[Infinity,Infinity,Infinity],peak=actual.map(x=>-x)
  if(!idx.length||![pos,norm,g.uv,g.tint,g.finish].every(v=>v.every(Number.isFinite)))hits.add('streams')
  for(const p of parts){
    for(let k=0;k<3;k++){
      actual[k]=Math.min(actual[k],p.low[k]);peak[k]=Math.max(peak[k],p.high[k])
      if(p.low[k]<low[k]-eps||p.high[k]>high[k]+eps)hits.add('outside '+label(p)+' '+fmt(p.low)+' '+fmt(p.high))
    }
    p.sweeps=sweeps.filter(s=>!outside(p,s))
  }
  if(Math.abs(actual[1]-low[1])>.0001)hits.add('floor datum')
  for(let i=0,k=0;i<idx.length;i+=3){
    while(k<parts.length-1&&idx[i]>=parts[k].end)k++
    const part=parts[k],ids=idx.slice(i,i+3)
    const p=ids.map(j=>at(pos,j))
    const normal=cross(sub(p[1],p[0]),sub(p[2],p[0]))
    if(!(Math.hypot(...normal)>1e-10)||ids.some(j=>!(dot(normal,at(norm,j))<0)))hits.add('winding '+label(part))
    const key=p.map(fmt).sort().join('/')
    if(seen.has(key))hits.add('repeat '+label(part))
    seen.add(key)
    for(const s of part.sweeps)if(enters(p,normal,s))hits.add(s.name+' strike '+label(part))
  }
  const overlap=skins(g,parts)
  const loose=islands(g,parts).map(group=>group.length+' '+group.slice(0,4).map(label).join(' '))
  console.log(id,'tri',idx.length/3,'box',fmt(actual),fmt(peak),'fit',hits.size,'overlap',overlap.length,'loose',loose.length)
  for(const [name,list] of [['fit',[...hits]],['overlap',overlap],['loose',loose]])
    for(const item of list.slice(0,+(process.env.LIMIT??140)))console.log(id,name,item)
  if(hits.size+loose.length+overlap.length)bad++
  tested++
}
const sweeps=[
  volume('rear entrance',[-5,-.1,-52.5],[5,9,-23]),
  volume('cargo lane',[24,-.1,-52.5],[30.4,9,-23]),
  volume('cross lane',[-42,.035,-52],[42,9,-44]),
  volume('door apron',[-42,.035,-26],[42,9,-23]),
]
for(const theme of themes)for(const l of process.env.DETAIL??'012'){
  for (const purpose of process.env.PURPOSES??'1234567')for(const end of [0,1]){
    const selected=+purpose===4?'123':+purpose===5?'3':+purpose===6?'1':'2'
    for(const mode of process.env.MODES??selected){
      const w=new Works(),record=capture(w)
      forecourt(w,theme,+l,+purpose,+mode,end)
      const id=[theme,purpose,mode,end,l].join('/')
      check(w,record(),id,sweeps,[-41,0,-52],[41,7,-23.5])
    }
  }
}
console.log('service forecourts',tested,'flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
