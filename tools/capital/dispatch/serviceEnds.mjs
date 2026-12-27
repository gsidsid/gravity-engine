import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { commandYard } = await library('fabric/command.ts')
const { terminalEnd }=await library('fabric/terminalEnds.ts')
const { cross, sub, dot }=await library('../vessel/geometry.ts')
const { hall }=await library('../urban/admiralty/hall.ts')
const at=(p,i)=>p.slice(3*i,3*i+3)
const id=a=>a.method+' @ '+a.low.map((v,i)=>((a.high[i]+v)*.5).toFixed(4)).join(',')
const fail=(...r)=>{process.exitCode=1;console.log(...r)}
for(const climate of ['alpine','badlands','ice'])for(const lod of [0,1,2]){
  for(const side of [-1,1]){
    const w=new Works(),d=commandYard(w,climate,lod)
    const done=capture(w),{pos,norm,idx}=w.g
    // Same hall volume and face datum as the actual mount.
    d.box(d.lip,0,28.32,-1.279,312.41,56.64,279.474)
    const start=idx.length,first=pos.length/3
    terminalEnd(d,side)
    const parts=done()
    const limits=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity]
    for(let i=first;i<pos.length/3;i++){
      const p=at(pos,i)
      p[0]*=side
      for(let j=0;j<3;j++){
        limits[2*j]=Math.min(limits[2*j],p[j])
        limits[2*j+1]=Math.max(limits[2*j+1],p[j])
      }
    }
    if(!limits.every((v,i)=>Number.isFinite(v)&&(i%2?v<= [0,155,0,46.89,0,156][i]:v>=[126,0,16,0,138,0][i])))fail(climate,lod,side,'bounds',limits)
    let part=1,wrong=new Set()
    for(let i=start;i<idx.length;i+=3){
      const [a,b,c]=idx.slice(i,i+3).map(j=>at(pos,j))
      const n=cross(sub(b,a),sub(c,a)),den=Math.hypot(...n)
      while(idx[i]>=parts[part].end)part++
      const limit=['turn','pipe'].includes(parts[part].method)?.848:.999
      if(!(den>1e-9)||idx.slice(i,i+3).some(k=>dot(at(norm,k),n)/den>-limit))wrong.add(id(parts[part]))
    }
    const hits=skins(w.g,parts),groups=islands(w.g,parts)
    if(hits.length)fail('overlap',hits.slice(0,10))
    if(groups.length)fail('floating',groups.map(g=>g.map(id).slice(0,3)).slice(0,8))
    if(wrong.size)fail('winding',Array.from(wrong).slice(0,5))
    console.log(climate,lod,side,'triangles',(idx.length-start)/3,'overlap',hits.length,'floating',groups.length,'winding',wrong.size,JSON.stringify(limits))
  }
  // Cover ties with the adjoining arcade, canopy and shop floors.
  const w=new Works(),done=capture(w)
  hall(commandYard(w,climate,lod))
  const parts=done(),hits=skins(w.g,parts)
  const ends=hits.filter(a=>/\(-?1[2345][0-9]\./.test(JSON.stringify(a)))
  if(ends.length)console.log('check installation',climate,lod,ends.length,ends.slice(0,6))
  console.log('installed',climate,lod,hits.length)
}
