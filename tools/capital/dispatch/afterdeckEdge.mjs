// Node 24 hosted. THEMES=alpine node tools/capital/dispatch/afterdeckEdge.mjs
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
    if(ids.every(j=>abs(g.pos[j*3])<.12||g.pos[3*j+2]>-1.927))continue
    const corners=ids.map(j=>g.pos.slice(j*3,j*3+3))
    const y=corners.map(p=>p[1]),lo=min(...y),hi=max(...y)
    if(lo>.737||hi<.566)continue
    const id=ids[0]
    faces.push({corners,lo,hi,mat:g.finish[id*2+1],band:Math.floor((-4-g.uv[id*2+1])*.5)})
  }
  // Rotate a vertical survey through each chord of the glass. At
  // constant angle collect the illuminated and shaded depths, then
  // follow the same cut forward along the straight wing extension.
  return (q,r,z,x0=.789)=>{
    const dx=q*Math.sin(r),dz=-Math.cos(r)
    const slice=[]
    for(const {corners,lo,hi,mat,band} of faces){
      const P=corners.map(([x,y,d])=>[y,(x-q*x0)*dz-(d-z)*dx,(x-q*x0)*dx+(d-z)*dz])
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
  // The lenses end on a shared vertical die at x = 789 mm.
  // Sweep the *actual* emitting rail, and the entire dark corner
  // swept from the inset edge of the lamp bed to the wing return.
  let rays=0,scans=0,lenses=0
  const range=[],back=[]
  for(const q of [-1,1]){
    for(let i=0;i<197;i++){
      const x=.17+.00315*i
      const points=read(q,0,-2.131,x)
      scans++
      rays+=points.length
      for(const [lo,hi,y,band,half] of [[.173,.654,.709,6,.019*.748*.82],
        [.681,.789,.709,9,.019*.37*.82],[.359,.789,.605,6,.019*.518*.82]]){
        if(abs(x-lo)<1e-5||abs(x-hi)<1e-5)continue
        const slot=points.filter(p=>abs(p.y-y)<=.016&&p.band===band)
        const count=x<lo||x>hi?0:points.filter(p=>abs(p.y-y)<half).length
        requireFit(slot.length===count,key,'electrical mask',q,x,band,y,slot.length,count)
        requireFit(!slot.some(p=>abs(p.d-.074)>.00001),key,'tilted optic',q,x,y,band)
        lenses+=slot.length
      }
      const middle=points.filter(p=>p.y>=.621&&p.y<=.691)
      requireFit(middle.every(p=>p.d>.018&&p.mat!==69&&![6,9].includes(p.band)),key,'open backing',q,x)
      back.push(min(...middle.map(p=>p.d)))
    }
    for(let k=0;k<130;k++){
      const angle=Math.PI*.5*min(1,(k+.371)/96)
      const z=-2.131+max(0,k-95)*.0013
      const points=read(q,angle,z)
      scans++
      rays+=points.length
      const visible=points.filter(p=>p.band===6||p.band===9)
      requireFit(!visible.length,key,'light seep',q,k,visible.length)
      const through=points.filter(p=>p.mat===69)
      const holes=points.filter(p=>p.d<.035)
      requireFit(!(through.length+holes.length),key,'corner break',q,k,through.length,holes.length)
      range.push(min(...points.map(p=>p.d)))
    }
  }
  const mm=a=>[min(...a),max(...a)].map(v=>+(v*1000).toFixed(2))
  console.log(key,{scans,rays,lenses,clearanceMM:mm(back),cornerMM:mm(range)})
}
console.log({flags})
if(flags)process.exitCode=1
