// Hosted Works proof for causeways. Run alongside footway.mjs, which
// exercises actual diagonals, bearings, occupants and both ward seats.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { viaductBody }=await library('../urban/viaducts.ts')
const { divide }=await library('../urban/viaducts/gussets.ts')
const { divider, promenade, rail }=await library('mobility/passage.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
let errors=0,draws=0
const eps=1e-6
const key=p=>p.map(x=>+x.toFixed(5)).join(',')
const name=p=>p.method+' '+key(p.low.map((x,i)=>(x+p.high[i])/2-(i===1?6:0)))
for(const theme of themes)for(const near of [false,true]){
  const label=theme+'/'+(near?'near':'mid')
  const w=new Works(),mark=capture(w)
  viaductBody(w,9.8,0,theme,near)
  const g=w.g,parts=mark(),{pos,idx}=g,seen=new Set(),flags=new Set()
  const sides=[[],[]]
  for(let i=0;i<pos.length;i+=3){
    const x=Math.abs(pos[i]),y=pos[i+1],z=pos[i+2]
    if(x>9.8+eps||y>1.133+eps||Math.abs(z)>50+eps)flags.add('exterior bound')
    if(y>.04&&(x<divider-eps||x>promenade+eps&&x<rail-eps))flags.add('walk or lane width')
  }
  for(let i=0;i<idx.length;i+=3){
    const p=idx.slice(i,i+3).map(v=>pos.slice(v*3,v*3+3))
    const k=p.map(key).sort().join('/')
    if(seen.has(k))flags.add('repeat '+k)
    seen.add(k)
    if(p.every(([x])=>Math.abs(x)>=rail-eps)&&p.some(([,y])=>y>0))
      sides[+(p[0][0]>0)].push(p)
  }
  // At each opening sample the actual vertical silhouette of the bars
  // and pressure panels. Fallen-through guards and fully walled-off
  // bays both need to be detected.
  let gap=0,open=0,rays=0
  for(const side of sides)for(let k=0;k<120;k++){
    const z=-49.889+k*.838
    const runs=[]
    for(const p of side){
      const y=[]
      for(let j=0;j<3;j++){
        const a=p[j],b=p[(j+1)%3]
        if((a[2]<z)===(b[2]<z))continue
        y.push(a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2]))
      }
      if(y.length===2)runs.push([Math.min(...y),Math.max(...y)])
    }
    let top=0
    for(const [a,b] of runs.sort(([a],[b])=>a-b)){
      gap=Math.max(gap,a-top)
      open+=Math.max(0,a-top)
      top=Math.max(top,b)
    }
    if(Math.abs(top-1.133)>eps)flags.add('missing coping')
    rays++
  }
  if(gap>.105+eps||open/rays<.05)flags.add('guard slots')
  let heated=0
  if(theme==='ice')for(const far of [false,true]){
    // New edge vertices on a diagonal are appended outside the initial
    // heated ranges. Check masks directly without baking or opening a scene.
    const half=new Works()
    viaductBody(half,9.8,0,theme,near)
    const t=half.g,start=t.pos.length/3
    divide(half,9.8,far)
    const channels=new Float32Array(4*t.pos.length/3)
    for(const [a,b] of half.heated??[])for(let j=a;j<b;j++)
      if(t.norm[j*3+1]>.7)channels[4*j]=-1
    half.chartStock?.(t.pos,channels)
    for(const j of new Set(t.idx)){
      const y=t.pos[j*3+1]
      if(Math.abs(y)<eps&&t.norm[j*3+1]>.99){
        if(channels[4*j]!==-1)flags.add('cold paving')
        if(j>=start)heated++
      }
      if(y>.04&&channels[4*j])flags.add('heated guard')
    }
    if(!heated)flags.add('missed gusset')
  }
  const overlap=skins(g,parts)
  for(let i=1;i<pos.length;i+=3)pos[i]+=6
  for(const p of parts){p.low[1]+=6;p.high[1]+=6}
  const loose=islands(g,parts)
  console.log(label,'tri',idx.length/3,'max gap mm',Math.round(gap*1000),
    'mean opening mm',Math.round(open*1000/rays),'heated splice',heated,'issues',flags.size,'overlap',overlap.length,'loose',loose.length)
  for(const x of [...flags].slice(0,3))console.log(label,x)
  for(const x of overlap.slice(0,8))console.log(label,x)
  for(const group of loose.slice(0,12))console.log(label,'loose',group.length,group.slice(0,3).map(name))
  errors+=+(flags.size+overlap.length+loose.length>0)
  draws++
}
console.log({draws,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
