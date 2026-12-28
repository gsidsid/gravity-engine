// Hosted inspection at fixed eye heights. The near and initial drawings
// use exactly the same camera. This is a neutral geometry plate without
// room shaders, atlas content, lighting effects or the scene background.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const sharp=createRequire(new URL('station.ts',root))('sharp')
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {marquee}=await library('../urban/marquees.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {address}=await library('../urban/fronts/site.ts')
const {concourse}=await library('../urban/strata/concourse.ts')
const {drawing:district}=await library('../urban/strata/station.ts')
const {estate}=await library('../urban/estates/index.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const width=+(process.env.PITCH??648),height=Math.round(width*.808)
function camera(theme,j,detail){
  const w=new Works(),b=buildingWorks(w,theme)
  const view=(name,eye,target,fov)=>({name,g:w.g,eye,target,fov})
  if(j===0){
    marquee(w,theme,2,detail===2?2:0)
    return view('ARC',[1.9,1.682,5.292],[0,2.797,.701],1.137)
  }
  if(j===1){
    const i=theme==='alpine'?29:theme==='ice'?28:24
    const {size:[u,v],name}=clients[i]
    estate(b,theme,i,detail)
    return view(name,[-u+10.431,1.65,v+4.963],[-u+5.078,3.534,v-1.444],.962)
  }
  if(j===2){
    const d=district(b,theme,1,detail)
    concourse(d)
    return view(d.name,[18.132,1.65,d.v+8.843],[21.372,4.461,d.v-3.355],.899)
  }
  const p=address(b,theme,10,detail)
  passage(p)
  return view('Blue Run',[-p.u+10.817,1.65,p.v+3.963],[-p.u+4.969,3.595,p.v-1.698],.939)
}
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
for(const theme of themes){
  const cells=[]
  for(let k=0;k<4;k++)for(const d of [1,2]){
    const lens=camera(theme,k,d)
    console.log(theme,d,k,lens.name,lens.g.idx.length/3)
    cells.push({input:await plate(lens),left:k*(width+5),top:(d-1)*(height+5)})
  }
  const file='supports-'+theme+'.png'
  await sharp({create:{width:width*4+15,height:height*2+5,channels:3,background:'#202126'}})
    .composite(cells).png().toFile(file)
}

