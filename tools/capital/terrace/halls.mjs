import {Works,library} from './load.mjs'
import {capture,separated} from './check.mjs'
import {skins} from './skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import assert from 'node:assert/strict'
const {sounding,baseline,eclipse}=await library('showrooms/survey.ts')
const {showroom}=await library('showrooms/index.ts')
const {windows}=await library('showrooms/glass.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const fmt=p=>p.method+' '+p.low.map((x,j)=>+((x+p.high[j])*.5).toFixed(4))
const [include='356',levels='0',themeList='badlands',probes='skin']=process.argv.slice(2)
const runtime=probes.includes('runtime')?(await library('../urban/models.ts')).addressModel:null
const limit=+(process.env.LIMIT||9)
for(const h of [sounding,baseline,eclipse])if(include.includes(String(h.id)))for(const theme of themeList.split(','))for(const l of levels){
 const level=+l,w=new Works(),t=w.g,stop=capture(w)
 if(runtime)runtime(w,theme,h.family,h.issue,level)
 else showroom(buildingWorks(w,theme),theme,h,level,h.id===3?(theme==='ice'?19:16):0)
 const p=t.pos,n=t.norm,{finish,uv}=t.content(),idx=t.idx
 const parts=stop()
 const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
 for(const piece of parts){
   piece.low.fill(Infinity);piece.high.fill(-Infinity)
   for(let j=piece.start*3;j<piece.end*3;++j){
    const k=j%3
    if(p[j]<piece.low[k])piece.low[k]=p[j]
    if(p[j]>piece.high[k])piece.high[k]=p[j]
   }
   for(let k=0;k<3;k++){
    low[k]=Math.min(low[k],piece.low[k])
    high[k]=Math.max(high[k],piece.high[k])
   }
 }
 let bad=0,zero=0,inverted=0,light=0,tilt=0
 for(let i=0;i<p.length;i+=3){
   const j=i/3*2
   if(!Number.isFinite(p[i]+p[i+1]+p[i+2]+uv[j]+uv[j+1])||finish[j+1]===75||!(Math.abs(n[i]**2+n[i+1]**2+n[i+2]**2-1)<1e-4))bad++
   if(uv[j+1]<-43&&uv[j+1]>-46)light++
 }
 for(let i=0;i<idx.length;i+=3){
  const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
  const X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2]
  const u=y*Z-z*Y,v=z*X-x*Z,q=x*Y-y*X
  if(!(u*u+v*v+q*q>1e-23))zero++
  else if(u*(n[a]+n[b]+n[c])+v*(n[a+1]+n[b+1]+n[c+1])+q*(n[a+2]+n[b+2]+n[c+2])>=0)inverted++
 }
 for(const f of w.faces)if([3,11,19].includes(f.id)){
  const [a,b,c,e]=f.p
  if(Math.abs(a[1]-b[1])+Math.abs(c[1]-e[1])+Math.abs(a[0]-e[0])+Math.abs(a[2]-e[2])>1e-4)tilt++
 }
 const group={p:[],uv:[],axis:[],spec:[],index:[]}
 windows(group,{lot:[0,0,h.u,h.v,0,h.height,.6,.8],hall:h})
 for(let i=0;i<group.index.length;i+=3){
   const [a,b,c]=group.index.slice(i,i+3).map(j=>j*3)
   const p=group.p
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
   const X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2]
   assert((y*Z-z*Y)*group.axis[a]+(x*Y-y*X)*group.axis[a+2]<0)
 }
 const lo=runtime&&h.id===3?-22:0
 const bounds=low[0]<-h.u-.001||low[1]<lo-.001||low[2]<-h.v-.001||high[0]>h.u+.001||Math.abs(high[1]-h.height)>.001||high[2]>h.v+.001
 const cover=probes.includes('skin')?skins(t,parts):[]
 const joints=probes.includes('contact')?islands(t,parts):probes.includes('bounds')?separated(parts):[]
 console.log(h.id,theme,level,idx.length/3,'tris',w.faces.length,'openings',light,'lit vertices', 'low',low.map(x=>+x.toFixed(2)),'high',high.map(x=>+x.toFixed(2)),{bad,zero,inverted,tilt,overlap:cover.length,loose:joints.length})
 if(bad+zero+inverted+tilt+cover.length+joints.length>0||bounds||!light)process.exitCode=1
 if(cover.length)console.log(cover.slice(0,limit).join('\n'))
 if(joints.length)console.log(joints.slice(0,limit).map(group=>group.length+': '+fmt(group[0])).join(' / '))
}
