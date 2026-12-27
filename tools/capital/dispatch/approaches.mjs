// Hosted only. Survey each transfer hall with its own dynamic wayboards
// and the two independent floor-level passenger and cargo sweeps.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { transfer } = await library('transfers/index.ts')
const { approach } = await library('transfers/approach.ts')
const { cross, sub, dot, X, Y, Z } = await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')

const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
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
const sweeps=[volume('ticket approach',[-2.8,.021,-8.8],[2.8,5.01,23.1]),
  // Entry readers flank a retractable stop line at z13.486.
  volume('cargo gate',[24.72,.05,13.77],[29.7,5.78,23.1]),
  volume('cargo scanner',[24.72,1.17,13.18],[29.7,5.78,13.77]),
  volume('cargo doors',[24.72,.05,-13.11],[29.7,5.78,13.18])]
for(const theme of themes)for(const l of process.env.DETAIL??'012'){
  for (const purpose of process.env.PURPOSES??'1234567')for(const end of [0,1]){
    // The three modes share the same mounts but carry different text.
    // Sweep the alternate headers on one representative civic district.
    const selected=+purpose===4?'123':+purpose===5?'3':+purpose===6?'1':'2'
    for(const m of process.env.MODES??selected){
      const w=new Works(),record=capture(w)
      transfer(w,theme,+l,end?4:+purpose)
      approach(w,theme,+l,+purpose,+m,end)
      const id=[theme,purpose,m,end,l].join('/')
      check(w,record(),id,sweeps,[-42,0,-23],[42,42,23])
    }
  }
}
console.log('transfer approaches',tested,'flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
