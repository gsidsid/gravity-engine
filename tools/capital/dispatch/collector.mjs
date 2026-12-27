import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { skins } from '../terrace/skins.mjs'
const {survey}=await library('../urban/skylines/stock.ts')
const {collector}=await library('../urban/skylines/collector.ts')
const { sub,cross,dot }=await library('../vessel/geometry.ts')
const at=(p,i)=>p.slice(3*i,3*i+3)
const id=p=>p.method+'('+p.low.map((x,j)=>+((x+p.high[j])*.5).toFixed(4)).join(',')+')'
let count=0,issues=0
const strict=process.env.STRICT!=='0',detail=process.env.DETAIL??'012',limit=+(process.env.LIMIT??20)
for(const arg of process.argv.slice(2))for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const mode of detail) {
  const f=+arg,l=+mode,[u,v,h]=[47,19,283.6],w=new Works(),end=capture(w)
  collector(survey(w,theme,2,92,60,331,false,l));if(l===2)collector(survey(w,theme,2,92,60,331,true,l))
  const parts=end(),t=w.g,p=t.pos,n=t.norm
  const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
  let error=false,k=0,off=0,tilted=0,worst=0
  const bad=new Set(),edge=new Set(),wide=new Set()
  for(const part of parts){
    for(let j=0;j<3;j++){
      low[j]=Math.min(low[j],part.low[j])
      high[j]=Math.max(high[j],part.high[j])
      if(part.low[j]<[-u,0,-v][j]-.0005||part.high[j]>[u,h,v][j]+.0005)edge.add(id(part)+' '+j+' '+[part.low[j],part.high[j]])
    }
  }
  for(let i=0;i<t.idx.length;i+=3) {
    while(k+1<parts.length&&t.idx[i]>=parts[k].end)k++
    const a=at(p,t.idx[i]),b=at(p,t.idx[i+1]),c=at(p,t.idx[i+2])
    const m=cross(sub(b,a),sub(c,a)),len=Math.hypot(...m)
    if(!(len>1e-10)||t.idx.slice(i,i+3).some(j=>dot(m,at(n,j))>-len*.501))bad.add(id(parts[k]))
    if(len>32&&Math.abs(m[1])/len>.008&&Math.abs(m[1])/len<.88&&Math.max(a[1],b[1],c[1])-Math.min(a[1],b[1],c[1])>4.1){
      tilted+=len*.5;worst=Math.max(worst,len*.5)
      if(len>510)wide.add(id(parts[k]))
    }
  }
  for(const face of w.faces)if(Math.abs(face.normal[1])>.002)off++
  const coarse=process.env.SHAPE==='1'
  const hits=coarse?[]:skins(t,parts),loose=coarse?[]:islands(t,parts)
  const fmt=p=>p.map(x=>+x.toFixed(4))
  if(!t.idx.length||!p.every(Number.isFinite)||!n.every(Number.isFinite)||Math.abs(h-high[1])>.1||hits.length+loose.length+bad.size+edge.size+off)error=true
  const key=f+'/'+theme+'/'+l
  console.log(key,'extents',fmt(low).join(','),fmt(high).join(','),'t',t.idx.length/3,'bad',bad.size,'bounds',edge.size,'overlap',hits.length,'loose',loose.length,'tilted panes',off,'rake',Math.round(tilted),'largest',Math.round(worst))
  for(const [tag,a]of [['wind',[...bad]],['outside',[...edge]],['coplanar',hits],['joint',loose.map(g=>g.length+' '+g.slice(0,3).map(id).join(' '))],['slope',[...wide]]]){
    for(const s of a.slice(0,limit))console.log(key,tag,s)
  }
  count++;issues+=+error
}
console.log('surveys',count,'problems',issues)
if(strict&&issues)process.exitCode=1
