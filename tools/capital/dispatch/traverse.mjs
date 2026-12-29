// Hosted hall proof. Build the isolated ceiling through the same stock
// writer as the complete passage, then check the reader's view in situ.
// THEMES=alpine PLATES=1 node .local/citykit/dispatch/traverse.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {traverse}=await library('fitout/traverse.ts')
const {layout}=await library('fitout/traversePlan.ts')
const {boardFrame}=await library('fitout/traverseBoard.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??930),height=Math.round(width*.743),cases=[0,4,11]
const flags=new Set(),cost=[0,0,0],max=[0,0,0]
let draws=0,lamps=0,seats=0,rays=0,letters=0,floor=20
const fmt=p=>p.map(n=>+n.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((u,i)=>(p.high[i]+u)*.5))+')'
const emit=(name,issue)=>flags.add(name+' '+issue)

const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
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
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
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

function stock(theme,id,d){
  const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,id,d)
  return {w,b,done}
}
function verify(theme,id,d){
  const {w,b,done}=stock(theme,id,d)
  const key=theme+'/'+id+'/'+d,{front,back,ceiling:h,side}=b
  const count=2+Math.ceil((front-back)/12),span=(front-back)/count
  traverse(b)
  const g=w.g,{pos,norm,idx}=g,parts=done(),tris=idx.length/3
  const {finish,uv}=g.content()
  if(!tris||![pos,norm,finish,uv].every(ar=>ar.every(Number.isFinite)))emit(key,'buffer')
  if(tris>(d===2?5300:790))emit(key,'triangles '+tris)
  let m=0
  for(let j=0;j<idx.length;j+=3){
    while(m<parts.length-1&&parts[m].end<=idx[j])m++
    const q=idx.slice(j,j+3),[a,b,c]=q.map(i=>at(pos,i))
    const n=cross(sub(b,a),sub(c,a)),len=Math.hypot(...n)
    if(!(len>1e-10)||q.some(i=>dot(n,at(norm,i))>-.62*len))emit(key,'winding '+ref(parts[m]))
  }
  for(const part of parts){
    const {low:l,high:r}=part
    // The existing edge shoes extend .35/2-.121 and .379/2-.133 into
    // the backing slab. Keep the tighter bound for all new hardware.
    const x=Math.abs((l[0]+r[0])*.5)
    const seat=d===2&&part.method==='box'&&(
      Math.abs(x-3.413)<1e-6&&Math.abs(r[0]-l[0]-.411)<1e-6&&Math.abs(r[1]-l[1]-.35)<1e-6||
      Math.abs(x-3.901)<1e-6&&Math.abs(r[0]-l[0]-.336)<1e-6&&Math.abs(r[1]-l[1]-.379)<1e-6)
    if(l[0]<-side-.066||r[0]>side+.066||l[2]<back-.176||r[2]>front+.176||r[1]>h+(seat?.05651:.051))
      emit(key,'outside '+ref(part)+' '+fmt(l)+' / '+fmt(r))
    // The entire open walk is 6.4 m wide. Test the bounding boxes
    // conservatively on both sides, including tilted lettering.
    if(l[0]<3.2&&r[0]>-3.2){
      floor=Math.min(floor,l[1])
      if(l[1]<3.75)emit(key,'walk '+ref(part)+' '+l[1])
    }
  }
  for(const s of [-1,1]){
    // Preserve the original longitudinal rail footprint and the full
    // bearing width and height of each beam, not only their centres.
    const rail=parts.find(({low:l,high:r})=>l[0]<=s*2.738-.23&&r[0]>=s*2.738+.23&&
      l[2]<=back+.0001&&r[2]>=front-.0001&&r[1]>=h&&l[1]<h-.188)
    if(!rail)emit(key,'longitudinal '+s)
    for(let j=0;j<=count;j++){
      const z=back+span*j
      if(!parts.some(({low:l,high:r})=>l[0]<-side-.064&&r[0]>side+.064&&l[1]<=h-.292&&r[1]>=h&&
        l[2]<z-.133&&r[2]>z+.133))emit(key,'beam seat '+s+'/'+j)
      seats++
    }
  }
  let lights=0
  if(d===2)for(let j=1;j<=count;j+=2){
    const z=back+span*j
    if(!w.lamps.some(({at,size,color,mode})=>Math.hypot(at[0]+1.114,at[1]-h+.396,at[2]-z)<.0001&&
      color===b.light[0]&&size===1.851&&mode===-1))emit(key,'lamp '+j)
    lights++
  }
  if(w.lamps.length!==lights)emit(key,'new light count')
  const loose=islands(g,parts)
  for(const group of loose)emit(key,'loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  for(const clash of skins(g,parts))emit(key,'overlap '+clash)
  lamps+=lights
  draws++
  cost[d]+=tris
  max[d]=Math.max(max[d],tris)
  console.log(key,b.plan.street[0][0],tris,'triangles',parts.length,'pieces',loose.length,'loose')
}

async function study(theme,id,cells){
  const {w,b}=stock(theme,id,2),key=theme+'/'+id+'/full'
  passage(b)
  const a=layout(b),f=boardFrame(a),{normal,p,cap}=f
  const {pos,idx}=w.g,samples=[],barriers=[]
  const centre=p(0,0,cap)
  for(let j=0;j<idx.length;j+=3){
    const tri=idx.slice(j,j+3).map(i=>at(pos,i)),[u,v,q]=tri
    if(tri.every(t=>Math.abs(dot(sub(t,centre),normal))<.00001&&Math.abs(t[1]-f.y)<.224&&Math.abs(t[0]-f.x)<1)){
      samples.push(u.map((x,k)=>(x+v[k]+q[k])/3))
    }else if(tri.some(t=>t[2]>=f.z-.35)&&tri.some(t=>t[1]>1.4)&&
      tri.some(t=>t[0]>-3.3)&&tri.some(t=>t[0]<3.3)){
      barriers.push([u,sub(v,u),sub(q,u)])
    }
  }
  if(samples.length<20)emit(key,'missing cast title '+samples.length)
  letters+=samples.length
  for(const origin of [[0,1.62,b.front],[2.57,1.68,b.front+1.093],[-2.57,1.68,b.front+1.093],[.3,1.51,b.v+3]]){
    for(const end of samples){
      const line=sub(end,origin)
      rays++
      for(const [u,v,q] of barriers){
        const crossP=cross(line,q),det=dot(v,crossP)
        if(Math.abs(det)<1e-9)continue
        const gap=sub(origin,u),j=dot(gap,crossP)/det
        if(j<0||j>1)continue
        const d=cross(gap,v),k=dot(line,d)/det
        if(k<0||k+j>1)continue
        const t=dot(q,d)/det
        if(t>0&&t<1-1e-6){
          emit(key,'hidden from '+fmt(origin)+' behind '+fmt(u));break
        }
      }
    }
  }
  if(!sharp||!cases.includes(id))return
  const column=cases.indexOf(id)
  const views=[
    [[-f.k*.69,1.65,b.front+1.29],[f.k*.186,3.472,f.z-2.51],1.008],
    [[a.s*.93,1.65,a.cross+4.218],[-a.s*.639,(a.h+a.low)*.5,a.cross-.393],.904],
  ]
  for(const [row,[eye,target,fov]] of views.entries()){
    cells.push({input:await plate({g:w.g,eye,target,fov}),left:column*(width+4),top:row*(height+4)})
    console.log(key,'camera',JSON.stringify({eye,target,fov}))
  }
}
for(const theme of themes){
  const cells=[]
  for(let id=0;id<12;id++){
    for(let d=1;d<=2;d++)verify(theme,id,d)
    await study(theme,id,cells)
  }
  if(cells.length)await sharp({create:{width:width*3+8,height:height*2+4,channels:3,background:'#181f20'}})
    .composite(cells).jpeg({quality:95}).toFile('traverse-'+theme+'.jpg')
}
console.log([...flags].slice(0,90))
console.log({draws,cost,max,lamps,seats,floor,letters,rays,issues:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
