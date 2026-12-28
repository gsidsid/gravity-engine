// Hosted-only proof of the four return counters and their real street seats.
// THEMES=badlands node tools/capital/dispatch/returns.mjs [012]
import {Works,library} from '../terrace/load.mjs'
import {capture,examine} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {pavilions}=await library('../urban/promenade/pavilions.ts')
const {cityKit}=await library()
const {serviceCase}=await library('tenants/returns.ts')
const {packLights}=await library('tenants/returnsFilm.ts')
const {metal}=await library('../port/metalwork.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const name=p=>p.method+' ['+p.low.map((v,i)=>.5*(v+p.high[i])).map(v=>v.toFixed(3)).join(',')+']'
const drawings=new Set()
let jobs=0,flagged=0

// Rear sight rays on the installed pavilion including the original kitchen,
// steam bank and signs. Read actual triangles along the display normal, so
// a solid glass slab, signal bar or a leaked front prop cannot pass as depth.
function survey(w,q,issues){
  const g=w.g
  const {pos,idx}=g
  const polygons=[]
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
    const x=pos[a],y=pos[a+1],z=pos[a+2]
    if(Math.min(z,pos[b+2],pos[c+2])>q.liner+.02)continue
    const ux=pos[b]-x,uy=pos[b+1]-y,uz=pos[b+2]-z
    const vx=pos[c]-x,vy=pos[c+1]-y,vz=pos[c+2]-z
    const d=ux*vy-uy*vx
    if(Math.abs(d)<1.e-9)continue
    polygons.push({x,y,z,ux,uy,uz,vx,vy,vz,d})
  }
  const through=(x,y)=>{
    let hit=Infinity
    for(const t of polygons){
      const a=((x-t.x)*t.vy-(y-t.y)*t.vx)/t.d
      if(a<0||a>1)continue
      const b=((y-t.y)*t.ux-(x-t.x)*t.uy)/t.d
      if(b<0||a+b>1)continue
      hit=Math.min(hit,t.z+a*t.uz+b*t.vz)
    }
    return hit-q.glass
  }
  const view=[]
  for(let b=1;b<q.bars.length;b++){
    const samples=[]
    for(let i=0;i<11;i++)for(let j=0;j<13;j++){
      const u=q.bars[b-1]+(q.bars[b]-q.bars[b-1])*(.069+.0862*i)
      samples.push(through((.5-u)*q.span,q.sill+(.069+.0712*j)*(q.head-q.sill)))
    }
    const lo=Math.min(...samples),hi=Math.max(...samples)
    const relief=samples.filter(d=>d<q.liner-q.glass-.012).length/samples.length
    if(!(lo>.001&&hi<=q.liner-q.glass+.002&&hi-lo>.053&&relief>.071))
      issues.push('leaf '+b+' min / max / visible '+[lo,hi,relief].join('/'))
    view.push([Math.round(lo*1000),Math.round(hi*1000),Math.round(relief*100)].join('/'))
  }
  return view.join(' ')
}

for(const theme of themes){
  const entries=new Map(cityKit.filter(item=>item.themes.includes(theme)).map(item=>[item.id,item]))
  pavilions(theme,entries)
  const windows=[...entries.values()].filter(p=>p.window)
  if(windows.length!==4)throw Error(theme+' display count '+windows.length)
  for(const host of windows)for(const lod of Array.from(process.argv[2]??'012',Number)){
    const q=host.window
    const draw=(w,t,l)=>serviceCase(w,t,l,q,metal.enamel(0x305675))
    const fixture={...host,draw,placement:{mount:'ground'}}
    const report=examine(fixture,theme,lod,true)
    const issues=report.issues
    if(drawings.has(report.shape))issues.push('repeated case')
    drawings.add(report.shape)
    const w=new Works(),end=capture(w)
    draw(w,theme,lod)
    const parts=end()
    const overlaps=skins(w.g,parts)
    if(overlaps.length)issues.push('coplanar '+overlaps.length,...overlaps.slice(0,18))
    const loose=islands(w.g,parts)
    if(loose.length)issues.push('unseated '+loose.length,...loose.slice(0,27).map(a=>a.length+' '+name(a[0])))
    const {finish,tint,norm}=w.g
    if(tint.some(v=>!Number.isFinite(v)||v<0||v>1))issues.push('invalid finish tint')
    let emit=0
    for(let j=0;j<finish.length;j+=2){
      if(finish[j+1]===71)issues.push('opaque lens')
      if(finish[j+1]===70&&norm[j*1.5+1]<-.85)emit++
    }
    if(emit<(q.bars.length-1)*4)issues.push('missing task light')
    const installed=new Works()
    if(lod)host.build(installed,lod===2)
    else host.far(installed)
    const view=survey(installed,q,issues)
    const {p,axis,uv,spec,index}=packLights([{panel:q,x:3217,y:487,z:-1222,c:.6,s:.8}],1,theme)
    if(index.length!==6*(q.bars.length-1)||p.length!==index.length*2||p.length!==uv.length||spec.length*3!==p.length*4)
      issues.push('batch sizes')
    for(let k=0;k<p.length;k+=3){
      const x=p[k]-3217,z=p[k+2]+1222
      const b=Math.floor(k/12)
      const ok=Math.abs(-x*.6+z*.8-uv[k]-q.span*(q.bars[b]-.5)-.019)<.00025&&
        Math.abs(x*.8+z*.6-q.glass)<.00025&&Math.abs(p[k+1]-487-q.sill-.031-uv[k+1])<.00008&&
        Math.abs(.8*axis[k]+.6*axis[k+2]+1)<1.e-6
      if(!ok)issues.push('glass registration '+k)
    }
    console.log(theme,q.name,lod,report.triangles+' new / '+installed.g.idx.length/3+' total',view)
    if(issues.length){console.log(issues);flagged++}
    jobs++
  }
}
console.log({jobs,flagged})
if(flagged)process.exitCode=1
