// Hosted only. Survey both traffic ends and the through car on the same
// railhead as the production standalone and suspended interline gallery.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { metroCar }=await library('../urban/fleet/metro.ts')
const { sub,cross,dot }=await library('../vessel/geometry.ts')
const { heads }=await library('../urban/fleet/metroStock.ts')
const point=(v,i)=>v.slice(3*i,3*i+3)
const fmt=p=>p.map(x=>+x.toFixed(5)).join(',')
const ref=q=>q.method+'('+fmt(q.low.map((x,i)=>(x+q.high[i])*.5))+')'
const limit=+(process.env.LIMIT??40), shapes=new Set()
let count=0,issues=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))
for(const cab of [false,true])for(const l of process.env.DETAIL??'012') {
  const name=[theme,cab?'driver':'through',l].join('/')
  const w=new Works(), g=w.g, end=capture(w)
  metroCar(w,theme,+l,cab)
  const parts=end(), {pos:p,norm:n,idx,uv}=g
  const errors=new Set(), seen=new Set(), patch=new Map(), tips=[0,0]
  let crown=0, half=0, panes=0
  if(!idx.length||idx.length%3||![p,n,g.tint,g.finish,uv].every(v=>v.every(Number.isFinite)))
    errors.add('buffers')
  for(const q of parts) {
    const [a,y,z]=q.low,[b,h,t]=q.high
    if(a< -11.00001||b>11.00001||y<-.00001||h>5.70001||z< -2.75001||t>2.75001)
      errors.add('outside '+ref(q)+' '+fmt(q.low)+' '+fmt(q.high))
    crown=Math.max(crown,h)
    half=Math.max(half,-z,t)
  }
  for(let i=0;i<p.length/3;i++) {
    const [x,y,z]=point(p,i)
    if(y<.00001) {
      const axle=heads.find(q=>Math.abs(q-x)<.00001)
      if(axle==null||Math.abs(Math.abs(z)-2.08)>.22001)errors.add('off rail '+fmt([x,y,z]))
      const k=axle+'/'+Math.sign(z)
      const a=patch.get(k)??[]
      a.push(Math.abs(z))
      patch.set(k,a)
    }
    if(Math.abs(x)>10.99999) {
      if(y<.50||y>1.19||Math.abs(z)>.59)errors.add('uncoupled '+fmt([x,y,z]))
      tips[+(x>0)]++
    }
    if(uv[2*i]<0 && uv[2*i+1]<=-10 && uv[2*i+1]>=-11)panes++
  }
  if(patch.size!==8||tips.includes(0)||panes<80)errors.add('wheels, couplings or windows')
  for(const [k,q] of patch) {
    const a=Math.min(...q),b=Math.max(...q)
    if (Math.abs((a+b)*.5-2.08)>1e-5||b-a<.3)errors.add('patch '+k)
  }
  for(let j=0,k=0;j<idx.length;j+=3) {
    while(k+1<parts.length&&idx[j]>=parts[k].end)k++
    const ids=idx.slice(j,j+3), [a,b,c]=ids.map(i=>point(p,i))
    const normal=cross(sub(b,a),sub(c,a)), len=Math.hypot(...normal)
    if(!(len>1e-11)||ids.some(i=>dot(normal,point(n,i))>=-len*.501))errors.add('winding '+ref(parts[k]))
    const key=[a,b,c].map(fmt).sort().join('/')
    if(seen.has(key))errors.add('repeated '+ref(parts[k]))
    seen.add(key)
  }
  const overlap=skins(g,parts)
  const elevated=parts.map((q,i)=>({...q,i,low:q.low.slice(),high:q.high.slice()}))
  for(const q of elevated){q.low[1]+=10;q.high[1]+=10}
  const detached=islands({idx,pos:p.map((v,i)=>i%3===1?v+10:v)},elevated)
    .map(a=>a.length+' '+a.slice(0,3).map(q=>ref(parts[q.i])).join(' '))
  const design=idx.length+' '+crown+' '+panes
  if(shapes.has(design))errors.add('indistinguishable geometry')
  shapes.add(design)
  console.log(name,'tri',idx.length/3,'half',half,'height',crown,'axles',patch.size,'glass',panes,
    'flags',errors.size,'overlap',overlap.length,'loose',detached.length)
  for(const [kind,lines] of [['fit',[...errors]],['overlap',overlap],['loose',detached]])
    for(const hit of lines.slice(0,limit))console.log(name,kind,hit)
  count++; issues+=+(errors.size+overlap.length+detached.length>0)
}
console.log('surveys',count,'problems',issues)
if(issues&&process.env.STRICT!=='0')process.exitCode=1
