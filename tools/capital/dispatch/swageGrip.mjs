// Hosted on Node 24. PLATES=1 writes both f94 fixtures at the captured
// pedestrian eye and an arm's length from their operating surfaces.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,dot,cross,Y,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??772),height=Math.round(width*.662)
const at=(p,j)=>p.slice(j*3,j*3+3),fmt=p=>p.map(k=>+k.toFixed(4)).join(',')
const ref=v=>v?.method+'('+fmt(v.low.map((x,i)=>(x+v.high[i])*.5))+')'
const {inventory}=await library('../urban/fittings.ts')
const {cityKit}=await library('index.ts')
const {taskFitting}=await library('market/taskFitting.ts')
const theme='badlands', entries=inventory(theme).entries
const items=['shopfront-stencil-trade','kiosk-flask-credit']
const poses=[
 [[[5.39608,1.65,.5635],[.675,1.06,0],.38],[[2.55,1.12,.08],[1.44,.585,-.033],.72],[[.647,1.541,.448],[-.491,1.333,.04],.681]],
 [[[1.75008,1.65,1.463],[.093,1.286,.126],.6],[[.732,1.637,1.057],[.066,1.393,.268],.553],[[1.318,1.489,.174],[.451,1.293,-.079],.744]]
]
const views=[],flags=new Set()
let rays=0
function hit(o,d,[a,b,c]){
  const u=sub(b,a),v=sub(c,a),p=cross(d,v),det=dot(u,p)
  if(Math.abs(det)<1e-12)return Infinity
  const t=sub(o,a),s=dot(t,p)/det
  if(s<0||s>1)return Infinity
  const q=cross(t,u),r=dot(d,q)/det
  if(r<0||s+r>1)return Infinity
  const h=dot(v,q)/det
  return h>0?h:Infinity
}
async function plate({g,eye,target,fov,glass}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      const normal=at(g.norm,x)
      const level=g.content().finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return (glass.has(x)?[.178,.245,.276]:g.content().tint.slice(x*4,x*4+3)).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth

      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}


for(const [i,id] of items.entries())for(const fine of [false,true]){
  const p=entries.get(id),w=new Works(),g=w.g
  const key=id+'/'+(+fine),bad=msg=>flags.add(key+' '+msg)
  const done=capture(w),item=cityKit.find(t=>t.id===id)
  item.draw(w,theme,fine)
  const triangles=g.idx.length/3,cut=g.pos.length/3
  taskFitting(theme,id)(w,0,fine)
  const parts=done(),content=g.content()
  const {pos,norm,idx}=g
  if(![pos,norm,content.finish,content.uv,content.tint].every(a=>a.every(Number.isFinite)))bad('nonfinite')
  if(idx.some(j=>j<0||j>=pos.length/3))bad('index outside')
  for(const hit of skins(g,parts))bad('overlap '+hit)
  for(const set of islands(g,parts))bad('loose '+set.length+' '+set.slice(0,7).map(ref).join(' '))
  for(const v of parts)if(v.low[0]<-p.width*.5-.00005||v.high[0]>p.width*.5+.00005||
    v.low[2]<-p.depth*.5-.00005||v.high[2]>p.depth*.5+.00005||
    v.low[1]<-.00005||v.high[1]>p.height+.00005)
    bad('outside '+ref(v)+' '+fmt(v.low)+' .. '+fmt(v.high))
  const faces=[]
  for(let j=0,k=0;j<idx.length;j+=3){
    const tri=idx.slice(j,j+3),v=tri.map(j=>at(pos,j))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0])),area=Math.hypot(...n)
    while(k+1<parts.length&&parts[k].end<=tri[0])k++
    if(area<1e-12||tri.some(h=>dot(n,at(norm,h))>-.05*area))bad('normal '+ref(parts[k]))
    faces.push(v)
  }
  function cast(o,to){
    const dir=sub(to,o)
    let t=Infinity
    rays++
    for(const tri of faces)t=Math.min(t,hit(o,dir,tri))
    return o.map((x,j)=>x+t*dir[j])
  }
  const eye=poses[i][0][0]
  if(i){
    for(const x of [-.151,-.127,-.082,-.024,.029,.109,.153])
      for(const y of [-.028,-.012,.004,.015,.028]){
        const point=[-.141+x,1.46+y,.293]
        for(const e of [eye,[.31,1.619,1.64]]){
          const q=cast(e,point)
          if(q[2]<.289||q[2]>.301)bad('notice '+fmt(point)+' via '+fmt(q))
        }
      }
    const q=cast([1.441,1.157,-.143],[.536,1.143,-.148])
    if(q[0]<.528||q[0]>.538)bad('cutout '+fmt(q))
  }else{
    let min=2,max=0
    for(let j=0;j<=60;j++){
      const y=.368+.0048*j,q=cast(eye,[1.46,y,.008])
      if(q[0]<1.411||q[0]>1.509)bad('dryer overrun '+fmt(q))
      min=Math.min(min,q[0]);max=Math.max(max,q[0])
    }
    if(max-min<.019)bad('flat fins '+(max-min))
    console.log({min,max})
  }
  if(fine&&sharp)for(const [x,[eye,target,fov]] of poses[i].entries())
    views.push({input:await plate({g,eye,target,fov,glass:new Set()}),left:x*width,top:i*height})
  const baseline=[[7580,21396],[3976,12611]][i][+fine]
  const ratio=triangles/baseline
  console.log(key,{baseline,triangles,ratio,bodyVertices:cut,withLights:idx.length/3,assembly:parts.length})
  if(ratio>(fine?1.125:1.17))bad('fixture cost '+ratio)
  if(i){
    // Walk the rolled faces along both edges of the fixed pump lever.
    // The channel web is behind both them and the visible wrist boss.
    const y=-.195,z=.431,len=Math.hypot(y,z)
    for(let j=0;j<=32;j++){
      const t=.24+.61*j/32,h=.04-.013*(t-.078)/(.972-.078)
      const scan=v=>{
        const p=[.43,1.474+y*t+v*z/len,-.084+z*t-v*y/len]
        return cast([1.75,p[1],p[2]],p)[0]
      }
      const centre=scan(0),l=scan(-h+.006),r=scan(h-.006)
      if(Math.abs(centre-.524)>.003||l-centre<.007||r-centre<.007)
        bad('lever '+fmt([t,centre,l,r]))
    }
  }
}
if(sharp)await sharp({create:{width:width*3,height:height*2,channels:3,background:'#555555'}})
  .composite(views).jpeg({quality:96}).toFile('swage.jpg')
console.log({rays,issues:flags.size})
console.log([...flags].slice(0,32))
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
