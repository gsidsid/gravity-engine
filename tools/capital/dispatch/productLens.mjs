// Hosted inspection of production models around real driver cameras.
// Inputs are ASL, not the gate or planet frame. Visibility covers buildings
// only, deliberately looking through the vehicle itself and street furniture.
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {galleryFit}=await library('fitout/gallery.ts')
const {inscription}=await library('../urban/estates/front.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {stock}=await library('../urban/terminal/profiles.ts')
const {address,building}=await library('../urban/chart.ts')
const {addressModel}=await library('../urban/models.ts')
const {facesOf,roomLights}=await library('../light/rooms.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {sub,add,mul,unit,dot,cross,Y}=await library('../vessel/geometry.ts')
const fmt=p=>p.map(t=>+t.toFixed(3))
const point=(p,i)=>p.slice(3*i,3*i+3)
function displays(theme){
  let faults=0
  const lease=clients[29],face=lease.size[1]-2.85
  const start=4.07+.272+13.972+.166,end=lease.size[0]-.6-3.035
  const width=end-start,n=Math.max(2,Math.round(width/4.129))
  const label=p=>p.method+' '+fmt(p.low.map((x,j)=>(x+p.high[j])/2))
  for(const near of [false,true])for(const side of [-1,1]){
    const works=new Works(),g=works.g,record=capture(works),paint=stock[theme]
    const member=(m,x,y,z,w,h,d)=>g.box(m,[x,y,face+z],[w,h,d])
    const x=side*(start+end)/2
    const drawing={...paint,member,lease,face,g:works,works:true,lining:paint.shell,lamp:paint.light,
      hot:theme==='badlands',cold:theme==='ice'}
    if(near){
      member(paint.frame,x,.364,.421,width,.709,.937)
      member(paint.rib,x,.659,.585,width-.048,.236,1.106)
      member(paint.glass,x,2.488,.102,width-.029,3.701,.233)
    }else{
      const pane=(m,y,z,h)=>{
        const a=x-width/2,b=x+width/2
        g.face([[a,y-h/2,z],[a,y+h/2,z],[b,y+h/2,z],[b,y-h/2,z]],m,[0,0,1])
      }
      pane(paint.glass,2.384,face+.162,3.901)
      pane(paint.rib,.445,face+.674,.865)
    }
    const first=record().length,idx=g.idx.length
    galleryFit(drawing,side,start,width,n,near,inscription)
    const all=record(),kit=all.slice(first)
    const bad=new Set()
    if(!kit.length)bad.add('no exhibit')
    for(const p of kit){
      p.method='exhibit '+p.method
      if(p.low[1]<.09||p.high[1]>3.9||p.low[2]<face||p.high[2]>face+1.56||
         Math.abs(p.low[0])<start||Math.abs(p.high[0])>end||Math.abs(p.low[0])>end||Math.abs(p.high[0])<start)
        bad.add('outside '+label(p))
    }
    for(let i=idx;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>point(g.pos,j)),norm=cross(sub(b,a),sub(c,a))
      if(Math.hypot(...norm)<1e-10||ids.some(j=>!(dot(norm,point(g.norm,j))<0)))bad.add('winding '+fmt(a))
    }
    const over=skins(g,all).filter(s=>s.includes('exhibit '))
    const loose=islands(g,all).filter(group=>group.some(p=>p.method.startsWith('exhibit ')))
    faults+=bad.size+over.length+loose.length
    console.log('gallery',theme,near?'close':'middle',side,(g.idx.length-idx)/3,'tri',bad.size,'fit',over.length,'overlaps',loose.length,'loose')
    for(const issue of [...bad,...over].slice(0,20))console.log(issue)
    for(const group of loose.slice(0,16))console.log('joint',group.length,group.slice(0,3).map(label))
  }
  return faults
}
function handover(theme){
  // A room is allowed to acquire the cap thickness on approach; it
  // may not change which light circuit or tenant owns that window.
  const [street,near]=[1,2].map(lod=>{
    const w=new Works()
    addressModel(w,theme,45,0,lod)
    const {faces}=facesOf(Float32Array.from(w.g.pos),Float32Array.from(w.g.uv))
    return faces.filter(f=>f.shop&&f.across[0]>24&&Math.abs(f.corner[2]-26.34)<.14)
      .sort((a,b)=>a.corner[0]-b.corner[0])
  })
  if(street.length!==2||near.length!==2){
    console.log('missing gallery pairs',street.length,near.length)
    return 1
  }
  let faults=0
  for(let i=0;i<2;i++){
    const a=street[i],b=near[i]
    if(a.seed!==b.seed)faults++
    for(const offset of [0,11,73,177,236,344,397]){
      const A=roomLights(a,offset),B=roomLights(b,offset)
      if(A.length!==B.length){faults++;continue}
      for(let j=0;j<A.length;++j){
        if(Math.hypot(...sub(A[j].color,B[j].color))>1e-7||Math.hypot(...sub(A[j].at,B[j].at))>.221)faults++
      }
    }
  }
  console.log('street and close gallery seeds',street.map(f=>f.seed),near.map(f=>f.seed),'mismatches',faults)
  return faults
}

let bad=0
for(const theme of ['alpine','ice','badlands'])bad+=displays(theme)+handover(theme)
console.log({bad});if(bad)process.exitCode=1
