// Hosted Node 24. From the first kerb contact through the turntable stop,
// trace to the actual green datum in each rear instrument. A missing lens,
// an emitter covered by the housing, and an obstruction all fail separately.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {garage}=await library('garages/index.ts')
const {salesGarage}=await library('garages/salesGarage.ts')
const {garageEV}=await library('garages/plan.ts')
const {property}=await library('garages/parcel.ts')
const {openLight}=await library('garages/yard.ts')
const {fastCharge}=await library('mobility/marques/registry.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const W=784,H=513,gap=6,tiles=[]
const issues=new Set()
let rooms=0,rayCount=0,blocked=0,signals=0
const fmt=p=>p.map(i=>+i.toFixed(4)).join(',')
const point=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]]

function distance(t,p,d){
  const k=cross(d,t.v),det=dot(k,t.u)
  if(Math.abs(det)<1e-12)return
  const q=sub(p,t.a),x=dot(q,k)/det
  if(x< -1e-9||x>1+1e-9)return
  const r=cross(q,t.u),y=dot(d,r)/det
  if(y< -1e-9||x+y>1+1e-9)return
  return dot(t.v,r)/det
}

function sample(g,x,v,tag){
  const {pos,idx,finish,tint,norm}=g,aisle=[],lens=[]
  for(let i=0;i<idx.length;i+=3){
    const id=idx[i],a=point(pos,id),b=point(pos,idx[i+1]),c=point(pos,idx[i+2])
    const lo=a.map((n,j)=>Math.min(n,b[j],c[j])),hi=a.map((n,j)=>Math.max(n,b[j],c[j]))
    if(hi[0]<-10.81||lo[0]>-4.84||hi[1]<1||lo[1]>2.42||hi[2]<v-11.38||lo[2]>v+.01)continue
    const t={a,u:sub(b,a),v:sub(c,a),lo,hi}
    aisle.push(t)
    if(lo[2]<v-11.28||hi[2]>v-10.99||lo[0]>x+.09||hi[0]<x-.09||norm[3*id+2]<.9999)continue
    const rgb=(Math.round(255*tint[4*id])<<16)+(Math.round(255*tint[4*id+1])<<8)+Math.round(255*tint[4*id+2])
    if(finish[2*id+1]===70&&rgb===openLight[0])lens.push(t)
  }
  const targets=[]
  for(const dx of [-.014,0,.014])for(const dy of [-.041,0,.041]){
    const probe=[x+dx,1.984+dy,v-10.91]
    let d=Infinity
    for(const q of lens){
      const k=distance(q,probe,[0,0,-1])
      if(k>0)d=Math.min(k,d)
    }
    if(!Number.isFinite(d))issues.add(tag+' missing datum at '+fmt(probe))
    else targets.push([probe[0],probe[1],probe[2]-d])
  }
  signals+=targets.length
  function trace(from,to){
    rayCount++
    const dir=sub(to,from)
    for(const q of aisle){
      if(q.lo[0]>Math.max(from[0],to[0])||q.hi[0]<Math.min(from[0],to[0])||
        q.lo[1]>Math.max(from[1],to[1])||q.hi[1]<Math.min(from[1],to[1])||
        q.lo[2]>from[2]||q.hi[2]<=to[2]+1e-6)continue
      const k=distance(q,from,dir)
      if(k>1e-7&&k<.9999999){
        blocked++
        if(issues.size<100)issues.add(tag+(q.hi[2]<v-10.9?' buried lens ':' blocked ')+
          fmt(from)+' to '+fmt(to)+' by '+fmt(q.lo)+'..'+fmt(q.hi))
        return
      }
    }
  }
  return {targets,trace}
}

for(const theme of themes){
  tiles.length=0
  for(const f of [99,100,101]){
    const {v}=property(f)
    const owner=fastCharge(theme,f),[x,,z]=garageEV(f).bay
    for(const [edition,draw] of [['garage',garage],['sales',salesGarage]])for(const level of [1,2]){
      const tag=[theme,owner,edition,level].join('/')
      const w=new Works()
      draw(w,theme,f,level)
      const start=rayCount,before=blocked
      const {targets,trace}=sample(w.g,x,v,tag)
      for(const edge of [11,13,15,16]){
        const {approach}=garageEV(f,edge)
        for(let j=0;j<approach.length;j++){
          const [a,y,b]=approach[j]
          const fwd=unit(sub(approach[Math.min(approach.length-1,j+1)],approach[Math.max(j-1,0)]))
          for(const off of [-.413,.413])for(const h of [1.138,1.422,1.789]){
            const eye=[a+off*fwd[2],y+h,b-off*fwd[0]]
            for(const q of targets)trace(eye,q)
          }
        }
      }
      rooms++
      console.log(tag,'target',fmt(targets[4]??[]),'rays',rayCount-start,'obstructed',blocked-before)
      if(!sharp||edition!=='garage'||level!==2)continue
      const views=[
        [[-6.199,1.57,v+7.013],[-6.986,2.401,v-.541],.815],
        [[-8.39,1.426,v+.214],[x,1.791,z+.168],.89],
        [[x-.41,1.327,z+1.39],[x,1.814,v-11.02],.9],
      ]
      for(const [i,camera] of views.entries()){
        const {pixels,width,height}=picture([{g:w.g}],...camera)
        const input=await sharp(pixels,{raw:{width,height,channels:3}}).resize(W,H).png().toBuffer()
        tiles.push({input,left:i*(W+gap),top:(f-99)*(H+gap)})
      }
    }
  }
  if(sharp){
    const create={width:3*W+2*gap,height:3*H+2*gap,channels:3,background:'#292829'}
    const name='portals-'+theme+'.jpg'
    await sharp({create}).composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
    console.log(name,'Rows ROTHE, SEN, HARROW. Street, driving, rear instrument. Geometry only.')
  }
}
console.log({rooms,signals,rayCount,blocked,issues:issues.size})
for(const issue of issues)console.log(issue)
if((!rooms||issues.size||blocked||signals!==9*rooms)&&process.env.STRICT!=='0')process.exitCode=1

// Exterior and interior use one perspective projection. Clip at the eye
// before division, including the floor and ceiling the viewer stands between.
function picture(subjects,eye,target,angle){
  const width=2*W,height=2*H,focal=height/(2*Math.tan(angle*.5))
  const ahead=unit(sub(target,eye)),right=unit(cross(ahead,[0,1,0])),up=unit(cross(right,ahead))
  const depth=new Float32Array(width*height).fill(Infinity)
  const pixels=Buffer.alloc(3*depth.length,178)
  const near=.074,half=width*.5,centre=height*.5
  function draw(a,b,c){
    const A=1/a[2],B=1/b[2],C=1/c[2]
    const x=half+focal*a[0]*A,y=centre-focal*a[1]*A
    const u=half+focal*b[0]*B-x,t=centre-focal*b[1]*B-y
    const v=half+focal*c[0]*C-x,w=centre-focal*c[1]*C-y
    const det=u*w-t*v
    if(det<1e-8)return
    const l=Math.max(0,Math.floor(x+Math.min(0,u,v))),r=Math.min(width,Math.ceil(x+Math.max(0,u,v)))
    const low=Math.max(0,Math.floor(y+Math.min(0,t,w))),high=Math.min(height,Math.ceil(y+Math.max(0,t,w)))
    for(let j=low;j<high;j++)for(let i=l;i<r;i++){
      const dx=i+.5-x,dy=j+.5-y,f=(dx*w-dy*v)/det,h=(dy*u-dx*t)/det
      if(f<0||h<0||f+h>1)continue
      const aa=A*(1-f-h),bb=B*f,cc=C*h,d=1/(aa+bb+cc),k=j*width+i
      if(d>=depth[k])continue
      depth[k]=d
      for(let q=0;q<3;q++)pixels[k*3+q]=Math.min(255,Math.round(d*(aa*a[q+3]+bb*b[q+3]+cc*c[q+3])))
    }
  }
  for(const {g,x=0,y=0,z=0,c=1,s=0} of subjects){
    const buffer=[]
    const orient=(a,b,d)=>[a*c+d*s,b,d*c-a*s]
    for(let i=0;i<g.pos.length;i+=3){
      const p=orient(g.pos[i],g.pos[i+1],g.pos[i+2])
      const u=sub([x+p[0],y+p[1],z+p[2]],eye)
      const n=orient(g.norm[i],g.norm[i+1],g.norm[i+2]),k=i/3
      const emissive=g.finish[k*2+1]===70
      const soft=Math.max(0,.41*n[0]+.744*n[1]+.527*n[2])
      const facing=Math.max(0,-dot(u,n)/Math.max(.001,Math.hypot(...u)))
      const gain=255*(emissive?1.46:.526+.535*soft+.247*facing)
      buffer.push([dot(u,right),dot(u,up),dot(u,ahead),
        g.tint[k*4]*gain,g.tint[k*4+1]*gain,g.tint[k*4+2]*gain])
    }
    for(let i=0;i<g.idx.length;i+=3){
      const a=buffer[g.idx[i]],b=buffer[g.idx[i+1]],h=buffer[g.idx[i+2]]
      if(Math.min(a[2],b[2],h[2])>=near){draw(a,b,h);continue}
      if(Math.max(a[2],b[2],h[2])<near)continue
      const poly=[]
      let prev=h
      for(const v of [a,b,h]){
        if((prev[2]<near)!==(v[2]<near)){
          const t=(near-prev[2])/(v[2]-prev[2])
          poly.push(prev.map((x,k)=>x+t*(v[k]-x)))
        }
        if(v[2]>=near)poly.push(v)
        prev=v
      }
      for(let j=2;j<poly.length;j++)draw(poly[0],poly[j-1],poly[j])
    }
  }
  const taps=[-1,1,-width,width,-width-1,-width+1,width-1,width+1]
  for(let i=0;i<depth.length;i++){
    if(!Number.isFinite(depth[i]))continue
    let gain=1
    for(const k of taps){
      if(depth[i+k]+.012<depth[i])gain-=.035
      if(depth[i+k*5]+.071<depth[i])gain-=.022
      if(depth[i+k*18]+.233<depth[i])gain-=.018
    }
    for(let j=0;j<3;j++)pixels[3*i+j]=Math.round(pixels[3*i+j]*gain)
  }
  return {pixels,width,height}
}
