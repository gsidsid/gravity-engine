// Actual role-1 signed motorway inserts and two fixed #237 camera rays.
// Resolve the nearest support surface before looking up remote plots.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {intake,pier,tower}=await library('../urban/motorways/bearings.ts')
const {dot,sub,cross,unit,Y}=await library('../vessel/geometry.ts')
const {first,pitch}=await library('../urban/motorways/timetable.ts')
const at=(a,i)=>a.slice(3*i,3*i+3)
const centre=p=>p.method+'('+p.low.map((x,i)=>((x+p.high[i])/2).toFixed(4)).join(',')+')'
const frames=[
 [[-10432.45672,828,-1761.859773],19,[-10434.259972,830.991811,-1793.471949],[-10439.55829,829.01888,-1787.438291],.841052,95,141,5,53],
 [[-10485.083517,772,-1298.03522],-19,[-10495.796472,776.541668,-1265.384093],[-10490.317345,773.38386,-1272.751643],.851532,173,207,5,42],
]
function photo(g,panel,parts){
 const [p,z,from,atCam,fov,x0,x1,y0,y1]=frames[panel]
 const u=-.1127393516,v=.9936245964
 const local=r=>{const [x,h,y]=sub(r,p);return [x*u+y*v,h,y*u-x*v-z]}
 const eye=local(from), dir=unit(sub(local(atCam),eye)),left=unit(cross(Y,dir)),up=cross(dir,left)
 const d=90/Math.tan(fov*.5)
 const ray=(x,y)=>dir.map((a,k)=>a+(left[k]*(160-x)+up[k]*(90-y))/d)
 const intersections=new Map()
 const tris=[]
 for(let i=0,k=0;i<g.idx.length;i+=3){
   while(g.idx[i]>=parts[k].end)k++
   const [a,b,c]=g.idx.slice(i,i+3).map(j=>at(g.pos,j))
   const e=sub(b,a),f=sub(c,a),s=sub(eye,a),q=cross(s,e)
   tris.push({e,f,s,q,l:dot(f,q),face:k})
 }
 for(let x=x0;x<=x1;x+=2)for(let y=y0;y<=y1;y+=2){
   const r=ray(x+.5,y+.5)
   let hit=-1,depth=Infinity
   for(const {e,f,s,q,l,face} of tris){
     const h=cross(r,f),k=dot(e,h)
     if(Math.abs(k)<1e-9)continue
     const u=dot(s,h)/k,v=dot(r,q)/k,t=l/k
     if(u<0||v<0||u+v>1||t<.05||t>=depth)continue
     depth=t;hit=face
   }
   if(hit>=0)intersections.set(hit,(intersections.get(hit)??0)+1)
 }
 console.log('photograph',panel?'reefer':'linecrew','hits',Array.from(intersections.values()).reduce((s,m)=>s+m,0),'distinct components',intersections.size)
 return intersections.size
}
const flags=new Set()
for(const theme of (process.env.THEMES??'ice,badlands,alpine').split(','))for(const lod of [0,1,2])
for(const [id,draw,bottom,top] of [
 ['pylon',tower,-2.18,13],['portal',intake,0,6.582],['shaft',(w,t,l)=>pier(w,t,false,l),-100,0]
]){
 const key=[theme,id,lod].join('/')
 const fail=(...v)=>flags.add([key,...v].join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 draw(w,theme,lod)
 const parts=done(),ix=g.idx
 console.log(key,parts.length,'components',ix.length/3,'triangles')
 if(!ix.length||![g.pos,g.norm,g.uv,g.finish,g.tint].every(a=>a.every(Number.isFinite)))fail('invalid geometry')
 for(const p of parts){
   for(let i=p.start*3;i<p.end*3;i++){
     const k=i%3,n=g.pos[i]
     if(n<[-3.4,bottom,-3.2][k]-.0001||n>[3.4,top,3.2][k]+.0001)fail('envelope',centre(p),k,n.toFixed(4))
   }
   for(const hand of [-1,1])for(let j=0;j<3;j++){
     const centreline=first+j*pitch
     if(hand*19+p.high[2]>=hand*centreline-1.38&&hand*19+p.low[2]<=hand*centreline+1.38)fail('traffic',centre(p))
   }
 }
 for(let i=0,k=0;i<ix.length;i+=3){
   while(ix[i]>=parts[k].end)k++
   const ids=ix.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
   const n=cross(sub(b,a),sub(c,a))
   if(!(Math.hypot(...n)>1e-12)||ids.some(j=>!(dot(n,at(g.norm,j))<0)))fail('winding',centre(parts[k]))
 }
 for(const group of islands(g,parts))fail('loose',group.length,group.slice(0,2).map(centre).join('/'))
 for(const f of skins(g,parts))fail('overlap',f)
 if(theme==='ice'&&id!=='shaft'&&!photo(g,id==='pylon'?0:1,parts))fail('missing from photograph')
}
console.log('pylon/portal/shaft issues',flags.size)
for(const f of [...flags].slice(0,80))console.log(f)
if(flags.size)process.exitCode=1
