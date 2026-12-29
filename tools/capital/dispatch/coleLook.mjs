// Hosted Node 24 only. Compare the complete prepared address against the
// rear, foreground and overhead clearances and take six studio plates.
// THEMES=ice PLATES=1 node tools/capital/dispatch/coleLook.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {estateIndex}=await library('../urban/estates/ledger.ts')
const {addressModel}=await library('../urban/models.ts')
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {diningRoom}=await library('merchants/diningPlan.ts')
const {roomDrawing}=await library('merchants/diningStreet.ts')
const {bench}=await library('tenants/workbench.ts')
const themes=(process.env.THEMES??'ice,alpine,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??1114),height=Math.round(width*.5625)
const flags=new Set()
// First frame: eye and direction transformed from frost-deice-queued
// into the local frame of Cole House i53239 by horizonSites.mjs.
const frames=[
  ['truck',[-.35,4.541668,38.96],[-8.287,1.38386,34.346],.8515325],
  ['front',[-14.242,2.309,28.035],[-12.713,2.136,15.229],.579],
  ['kettle',[-7.637,1.559,18.074],[-9.152,1.559,14.726],.732],
  ['serve',[-14.259,1.614,18.468],[-13.251,1.43,14.637],.712],
  ['packing',[-17.372,1.571,18.783],[-18.682,1.562,15.643],.728],
  ['intake',[-14.982,2.171,22.229],[-16.347,3.51,16.631],.562]
]
function intrudes(points,bounds){
  const axes=[[1,0,0],[0,1,0],[0,0,1]]
  const a=points.map(p=>p.map((n,i)=>n-(bounds[i]+bounds[i+3])*.5))
  const half=bounds.slice(0,3).map((n,i)=>(bounds[i+3]-n)*.5)
  function apart(axis){
    const q=a.map(v=>dot(v,axis))
    const r=dot(half,axis.map(Math.abs))
    return Math.min(...q)>r+1e-7||Math.max(...q)<-r-1e-7
  }
  if(axes.some(apart))return false
  const edges=a.map((v,j)=>sub(v,a[(j+1)%3]))
  if(apart(cross(edges[0],edges[1])))return false
  return !edges.some(v=>axes.some(axis=>apart(cross(v,axis))))
}

for(const theme of themes)for(const lod of [1,2]){
  const key=theme+'/'+lod
  const issue=msg=>flags.add(key+' '+msg)
  const p=diningRoom(theme,estateIndex(127),-1)
  if(!p||p.word!=='CORNER')throw Error('Expected Cole House lease')
  const w=new Works(),done=capture(w)
  roomDrawing(bench(w,theme,lod,[0,0,0],[0,0,1]),p)
  const parts=done()
  const fmt=a=>a.map(x=>+x.toFixed(4)).join(',')
  const ref=v=>v.method+'('+fmt(v.low.map((n,k)=>(n+v.high[k])/2))+')'
  for(const group of islands(w.g,parts))issue('unseated '+group.length+' '+group.slice(0,5).map(ref).join(' '))
  for(const v of skins(w.g,parts))issue('overlap '+v)
  const model=new Works(),g=model.g
  addressModel(model,theme,127,0,lod)
  const points=[]
  for(let i=0;i<g.pos.length/3;i++){
    const [u,v,z]=at(g.pos,i)
    points.push([u,v,z-p.front])
  }
  const zones=[
    ['threshold',[-p.door-.635,.063,.842,-p.door+.635,2.16,p.depth+.14]],
    ['through',[-p.end+.24,.063,.844,-p.door+.28,1.92,1.429]],
    ['under tray',[-19.716,1.924,.913,-7.637,2.166,1.406]]
  ]
  for(const [zone,bounds] of zones){
    let count=0,first
    for(let j=0;j<g.idx.length;j+=3){
      const q=g.idx.slice(j,j+3).map(i=>points[i])
      if(!intrudes(q,bounds))continue
      count++;first??=q[0]
    }
    if(count)issue([zone,count,fmt(first)].join(' '))
  }
  console.log(key,{sweeps:zones.length,triangles:w.g.idx.length/3,lot:g.idx.length/3})
  if(!sharp||lod===1)continue
  const images=[]
  for(const [name,eye,target,fov] of frames){
    const input=await plate({g,eye,target,fov,key:name})
    images.push({input,left:width*(images.length%2),top:height*Math.floor(images.length/2)})
  }
  await sharp({create:{width:width*2,height:height*3,channels:3,background:'#282728'}})
    .composite(images).jpeg({quality:95}).toFile('cole-'+theme+'.jpg')
}
console.log({issues:flags.size},[...flags].slice(0,55))
if(flags.size)process.exitCode=1
function at(p,j){return p.slice(j*3,j*3+3)}
async function plate({g,eye,target,fov,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=[j,m,n].every(v=>g.pos[3*v]>-20.31&&g.pos[3*v]<-7.31&&
      g.pos[3*v+1]>.055&&g.pos[3*v+1]<3.13&&g.pos[3*v+2]>14.168&&g.pos[3*v+2]<16.376)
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
      visible[index]=fitted?1:0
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
  const area=visible.reduce((a,b)=>a+b,0)/(ss*ss)
  console.log(key,'visible indoor pixels',area)
  if(key!=='intake'&&area<width*height*(key==='truck'?.002:.058))flags.add(key+' obstructed room '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
