// Node 24. Fixed and moving geometry are surveyed independently.
// The complete swept carrier prism must clear every stationary triangle.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { bay, bayPlaten, bayPose } = await library('interline/bay.ts')
const { cross, sub, dot, X, Y, Z } = await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const heights=(process.env.HEIGHTS??'45,156.72,900').split(',').map(Number)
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
let tested=0,bad=0,parked=0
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
  const copy=parts.map((p,i)=>({...p,i,low:p.low.slice(),high:p.high.slice()}))
  for(const p of copy){p.low[1]+=1000;p.high[1]+=1000}
  const raised={idx,pos:pos.map((v,i)=>i%3===1?v+1000:v)}
  const loose=islands(raised,copy).map(group=>group.length+' '+group.slice(0,4).map(p=>label(parts[p.i])).join(' '))
  console.log(id,'tri',idx.length/3,'box',fmt(actual),fmt(peak),'fit',hits.size,'overlap',overlap.length,'loose',loose.length)
  for(const [name,list] of [['fit',[...hits]],['overlap',overlap],['loose',loose]])
    for(const item of list.slice(0,+(process.env.LIMIT??140)))console.log(id,name,item)
  if(hits.size+loose.length+overlap.length)bad++
  tested++
}
for(const theme of themes)for(const m of process.env.MODES??'123')for(const l of process.env.DETAIL??'012'){
  const mode=+m,lod=+l, id=[theme,m,l].join('/')
  const plate=new Works(), done=capture(plate)
  bayPlaten(plate,theme,lod,mode)
  check(plate,done(),id+'/car',[volume('car',[-4,.06,-1.74],[4,3.85,1.74])],[-4.766,-.28,-2.492],[4.766,5.059,2.492])
  const lanes=mode===3?[-3.35,3.35]:[-9.9,-4.5,4.5,9.9]
  for(const h of heights) {
    const w=new Works(), record=capture(w)
    bay(w,theme,lod,mode,h)
    const parts=record(), sweeps=[]
    for(const [k,z] of lanes.entries()){
      for(const f of [0,.5,1]){
        const center=bayPose(mode,k,h,f)
        if(center.x!==-13.9||center.z!==z||center.direction!==Math.sign(z)||Math.abs(center.y+h*f)>eps)
          throw Error('carrier transform '+JSON.stringify(center))
        if(f!==.5)parked++
      }
      sweeps.push(volume('platen',[-18.666,-h-.28,z-2.492],[-9.134,5.059,z+2.492]))
      sweeps.push(volume('upper lane',[-17.9,.075,z-1.74],[21,3.85,z+1.74]))
      sweeps.push(volume('lower lane',[-33.6,-h+.075,z-1.74],[-9.9,-h+3.85,z+1.74]))
    }
    if(mode===2)for(const s of [-1,1]){
      // The passenger face is at 2.81 m, 87.5 mm from a 5.445 m car.
      // Retain the higher clearance over the full side platform.
      sweeps.push(volume('metro',[-5.6,-13.998,s*8-2.80],[21,-7,s*8+2.80]))
      sweeps.push(volume('metro headroom',[-5.6,-12.581,s*8-4.8],[21,-7,s*8+4.8]))
      for(const x of [.076,10.724]){
        const bearing=parts.some(p=>Math.abs(p.high[1]+12.65)<1e-6 &&
          Math.abs((s>0?p.low[2]:-p.high[2])-10.81)<1e-6 &&
          p.low[0]<=x-1.05&&p.high[0]>=x+1.05)
        if(!bearing)throw Error('boarding level '+id+' '+x)
      }
    }
    check(w,parts,id+'/'+h,sweeps,[-34,-h,-23],[21,mode===3?11:16,23])
  }
}
console.log('bay surveys',tested,'parked cars',parked,'flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
