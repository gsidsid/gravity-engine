// Hosted flight chord check, all levels and surfaces.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {interline}=await library('interline/index.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const names=process.argv.slice(2)
const {maintenance}=await library('interline/maintenance.ts')
const cases=[]
for(const size of [51,64,76])cases.push(['works'+size,(w,t,l)=>{
  interline(w,t,l,1,1)
  const i=w.g.pos.length
  maintenance(w,t,l)
  return i/3
},[-32,-8,-16],[32,2.4,16]])
const key=(p)=>p.map(x=>+x.toFixed(5)).join(',')
const center=(p)=>p.method+'('+key(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const at=(p,j)=>p.slice(j*3,j*3+3)
const limit=+(process.env.LIMIT??24)
let tested=0,failures=0
for(const theme of themes)for(const [name,draw,min,max] of cases) {
 if(names.length&&!names.includes(name))continue
 for(const level of name==='shutter'?'2':process.env.DETAIL??'012'){
  const id=[name,theme,level].join('/')
  const w=new Works(),record=capture(w)
  const newPart=draw(w,theme,+level)
  const parts=record(),g=w.g,{pos,idx,norm}=g
  const scale=64/Number(name.slice(5))
  for(let j=newPart*3;j<pos.length;j+=3)pos[j]*=scale
  for(const p of parts)if(p.start>=newPart){p.low[0]*=scale;p.high[0]*=scale}
  const hits=new Set(),seen=new Set()
  const low=min.map(()=>Infinity),high=low.map(()=>-Infinity)
  if(!idx.length||![pos,norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite))) hits.add('invalid mesh')
  for(const p of parts){
    for(let i=0;i<3;i++){
      low[i]=Math.min(low[i],p.low[i]);high[i]=Math.max(high[i],p.high[i])
      if(p.low[i]<min[i]-.0001||p.high[i]>max[i]+.0001)hits.add('bounds '+center(p)+' '+key(p.low)+' '+key(p.high))
    }
    if(p.start>=newPart&&(p.low[2]<12.38||p.low[1]<-.164||p.high[2]>14.199))hits.add('exceeds shoulder '+center(p))
    if(p.high[1]<=.002||p.low[1]>=5.11)continue
    for(const lane of name.startsWith('deck3')?[3.35]:[4.5,9.9])for(const s of [-1,1]){
      const z=lane*s
      if(p.high[2]>z-1.666&&p.low[2]<z+1.666)hits.add('traffic clearance '+center(p)+' lane '+z)
    }
  }
  let area=0
  for(let i=0,k=0;i<idx.length;i+=3){
    while(k<parts.length-1&&idx[i]>=parts[k].end)k++
    const ids=idx.slice(i,i+3)
    const [a,b,c]=ids.map(j=>at(pos,j))
    const m=cross(sub(b,a),sub(c,a))
    if(!(Math.hypot(...m)>1e-11)||ids.some(j=>!(dot(m,at(norm,j))<0)))hits.add('winding '+center(parts[k]))
    const triangle=[a,b,c].map(key).sort().join('/')
    if(seen.has(triangle))hits.add('repeat '+center(parts[k]))
    seen.add(triangle)
    if(a[1]===0&&b[1]===0&&c[1]===0&&m[1]<0)area-=m[1]*.5
  }
  const target=128*(14.2-1.24)
  if(Math.abs(area-target)>1e-5)hits.add('bearing area '+area+' / '+target)
  const overlap=skins(g,parts)
  // Use the deck soffit as the lower datum so that detached fittings
  // underneath a suspended road are visible to the contact test.
  const copy=parts.map(p=>({...p,low:p.low.slice(),high:p.high.slice()}))
  for(const p of copy){p.low[1]+=23;p.high[1]+=23}
  const raised={idx,pos:pos.map((x,i)=>i%3===1?x+23:x)}
  const groups=islands(raised,copy)
  const loose=groups.map(group=>group.length+' '+group.slice(0,3).map(p=>center(parts[copy.indexOf(p)])).join(' '))
  console.log(id,'tri',idx.length/3,'bounds',key(low),key(high),'fit',hits.size,'overlap',overlap.length,'loose',loose.length)
  for(const [category,list] of [['fit',[...hits]],['overlap',overlap],['joint',loose]])
    for(const item of list.slice(0,limit))console.log(id,category,item)
  failures+=+(hits.size+overlap.length+loose.length>0)
  tested++
 }
}
console.log('road surveys',tested,'flagged',failures)
if(failures&&process.env.STRICT!=='0')process.exitCode=1
