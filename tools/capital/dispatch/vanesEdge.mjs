// Node 24 hosted. THEMES=alpine node tools/capital/dispatch/vanesEdge.mjs
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {min,max,abs}=Math
let flags=0
function requireFit(ok,...message){
  if(!ok&&flags++<27)console.log(...message)
}
function rail(g){
  const faces=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    if(ids.every(j=>abs(g.pos[j*3])<.63||g.pos[3*j+2]>-1.927))continue
    const corners=ids.map(j=>g.pos.slice(j*3,j*3+3))
    const y=corners.map(p=>p[1]),lo=min(...y),hi=max(...y)
    if(lo>.737||hi<.566)continue
    const id=ids[0]
    faces.push({corners,lo,hi,mat:g.finish[id*2+1],band:Math.floor((-4-g.uv[id*2+1])*.5)})
  }
  // Rotate a vertical survey through each chord of the glass. At
  // constant angle collect the illuminated and shaded depths, then
  // follow the same cut forward along the straight wing extension.
  return (q,r,z)=>{
    const dx=q*Math.sin(r),dz=-Math.cos(r)
    const slice=[]
    for(const {corners,lo,hi,mat,band} of faces){
      const P=corners.map(([x,y,d])=>[y,(x-q*.74)*dz-(d-z)*dx,(x-q*.74)*dx+(d-z)*dz])
      if(P.every(p=>p[1]>1e-7)||P.every(p=>p[1]<-1e-7))continue
      const [p,...tail]=P,[u,v]=tail.map(q=>q.map((x,i)=>x-p[i]))
      const det=u[0]*v[1]-v[0]*u[1]
      if(abs(det)<1e-12)continue
      slice.push({p,u,v,det,lo,hi,mat,band})
    }
    const exposed=[]
    for(let i=0;i<=326;i++){
      const y=.569+i*.0005
      let best=-Infinity,stock=-1,chart=-1
      for(const {p,u,v,det,lo,hi,mat,band} of slice){
        if(y<lo-1e-7||y>hi+1e-7)continue
        const x=((y-p[0])*v[1]+p[1]*v[0])/det,h=(-(y-p[0])*u[1]-p[1]*u[0])/det
        if(x< -1e-6||h< -1e-6||x+h>1.000001)continue
        const d=p[2]+x*u[2]+h*v[2]
        if(d>best){best=d;stock=mat;chart=band}
      }
      exposed.push({y,d:best,mat:stock,band:chart})
    }
    return exposed
  }
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const detail of [0,1,2]){
  const car=new Works()
  fleet(car,theme,17,detail)
  const read=rail(car.g),key=theme+'/'+detail
  let lenses=0,bare=0,rays=0,scans=0,paint=0
  const gaps=[]
  for(const q of [-1,1])for(let k=0;k<130;k++){
    const angle=Math.PI*.5*min(1,(k+.371)/96)
    const z=-2.05+max(0,k-95)*.00197
    const points=read(q,angle,z)
    rays+=points.length
    scans++
    const amber=points.filter(p=>p.band===9)
    const red=points.filter(p=>p.band===6)
    requireFit(red.length>=2&&amber.length>=2,key,'light guide',q,k,red.length,amber.length)
    if(!amber.length||!red.length)continue
    lenses+=amber.length+red.length
    const slot=points.filter(p=>p.y>red.at(-1).y&&p.y<amber[0].y)
    const intrusion=slot.filter(p=>p.mat===69)
    const voids=slot.filter(p=>p.d<.076)
    paint+=intrusion.length
    bare+=voids.length
    requireFit(!intrusion.length&&!voids.length,key,'wing through backing',q,k,intrusion.length,voids.length)
    if(slot.length)gaps.push(.155-min(...slot.map(p=>p.d)))
  }
  console.log(key,{scans,rays,lenses,bare,paint,recessMM:[min(...gaps),max(...gaps)].map(n=>+(n*1000).toFixed(2))})
}
console.log({flags})
if(flags)process.exitCode=1
