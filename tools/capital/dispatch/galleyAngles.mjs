// Hosted Node 24. THEMES=ice PLATES=1 node tools/capital/dispatch/galleyAngles.mjs
// A plan-and-profile supplement to refectory and lampbench. The plate
// renderer below uses the same studio exposure as refectory.mjs.
import {createRequire} from 'node:module'
import {Works, library, root} from '../terrace/load.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {display}=await library('../urban/fronts/fittings.ts')
const {shop}=await library('../urban/fronts/shop.ts')
const {shopDepth,upstand}=await library('fitout/refectoryKit.ts')
const {shopWindow}=await library('glazing/passageCase.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??1160),height=Math.round(width*.5625)
const flags=new Set()
const frames=[
  ['oblique',[-4.98,1.577,4.681],[.225,1.347,-1.88],.634],
  ['line',[2.55,1.566,.768],[1.616,1.422,-3.042],.824],
  ['cutlery',[-2.396,1.395,.623],[-2.913,.903,-1.349],.674],
  ['stools',[.176,1.495,.933],[1.883,.952,-.893],.803],
  ['returns',[-.408,1.613,-.743],[-1.481,1.329,-4.368],.778],
  ['pans',[.617,1.633,-1.946],[3.681,1.896,-2.801],.623],
]
// Swept 780 mm cart aisle behind the landing and through the centre.
// Triangle against an axis-aligned prism, including all edge axes.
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
for(const theme of themes){
  const work=new Works(),g=work.g,b=address(buildingWorks(work,theme),theme,0,2)
  const [name,trade]=b.plan.street[1],span=b.edge-b.side
  if(name!=='PANTRY')throw Error('Expected f90 PANTRY')
  const {store:x,wide}=shopWindow(span,1),d=shopDepth(name,trade)
  display(b,trade,x,wide,upstand(name,trade),name)
  const zones=[
    ['range',[-3.687,.023,1.076,3.624,1.954,1.856]],
    ['door',[-3.699,.023,.301,-2.916,1.954,1.835]],
    ['aisle',[-1.059,.023,1.639,-.223,1.954,4.589]],
    ['rail',[-1.026,.023,2.811,3.689,1.954,3.593]]
  ]
  const points=[]
  for(let i=0;i<g.pos.length/3;i++){
    const [u,v,z]=at(g.pos,i)
    points.push([u-x,v,z+d])
  }
  for(const [zone,bounds] of zones){
    let count=0,first
    for(let j=0;j<g.idx.length;j+=3){
      const p=g.idx.slice(j,j+3).map(i=>points[i])
      if(!intrudes(p,bounds))continue
      count++;first??=p[0].map(n=>+n.toFixed(4))
    }
    if(count)flags.add([theme,zone,count,first].join(' '))
  }
  console.log(theme,name,{width:wide,depth:d,aisles:zones.length,triangles:g.idx.length/3})
  if(!sharp)continue
  const scene=new Works(),place=address(buildingWorks(scene,theme),theme,0,2)
  shop(place,span,1,[name,trade],false)
  const shift=([u,v,w])=>[x+u,v,w],images=[]
  for(const [key,from,to,fov] of frames){
    const input=await plate({g:scene.g,eye:shift(from),target:shift(to),fov,start:0,end:scene.g.pos.length/3,key})
    images.push({input,left:width*(images.length%2),top:height*Math.floor(images.length/2)})
  }
  await sharp({create:{width:width*2,height:height*3,channels:3,background:'#25262a'}})
    .composite(images).jpeg({quality:95}).toFile('galley-'+theme+'.jpg')
}
console.log({issues:flags.size},[...flags])
if(flags.size)process.exitCode=1
function at(p,j){return p.slice(j*3,j*3+3)}
async function plate({g,eye,target,fov,start,end,key}){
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
    const fitted=j>=start&&j<end&&g.pos[j*3+2]+g.pos[m*3+2]+g.pos[n*3+2]<-3*1.672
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
  console.log(key,'visible room pixels beyond 1.672 metres',area)
  if((key==='line'||key==='pans'||key==='returns')&&area<width*height*.15)flags.add(key+' obstructed deep room '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
