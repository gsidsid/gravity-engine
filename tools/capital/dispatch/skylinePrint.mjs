// Hosted Node 24. THEMES=alpine PLATES=1 node tools/capital/dispatch/skylinePrint.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {estate}=await library('../urban/estates/index.ts')
const {drawing}=await library('../urban/estates/drawing.ts')
const {estateIndex}=await library('../urban/estates/ledger.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {merchant}=await library('merchants/shops.ts')
const {programme,service,bearing}=await library('fitout/skylinePrint.ts')
const {blade}=await library('fitout/skylineStreet.ts')
const {sling}=await library('fitout/skyline.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const flags=new Set()
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
let draws=0,rays=0
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,start,end,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=j>=start&&j<end,tip=at(g.pos,j)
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
      if(index===center)through=[fitted?'sign':'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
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
  console.log(key,'illustrated pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(area<width*height*.001)flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
const sign=(g,theme,f,d)=>{
  if(f===168){
    const index=estateIndex(f)
    const site=drawing(g,theme,index,d),{near}=site
    const owner=merchant(theme,businesses[index][1])
    const x=-38.404,y=10.367,z=22.368
    bearing(g,owner,x,y,z,near)
    return {
      eye:[-11.72,1.65,36.07],aim:[-31.44,3.93,28.04],close:[x+9.44,4.17,28.72],fov:.468,
      boxes:[['race',-1.58,-.462,-.45,.483],['maker',-.286,-.295,1.672,.417]],
      on:(u,v)=>[x+.235,y+v,z+.064-u],
    }
  }
  const b=address(g,theme,f-90,d)
  if(f===94){
    const {x,y,z}=blade(b)
    programme(b,x,y,z)
    const title=theme==='ice'?'collector':theme==='badlands'?'transporter':'cab'
    const boxes=[['publisher',-1.258,.273,-.191,.675],[title,-1.207,-.463,-.441,.119]]
    // Retain both original rectangles, plus the larger primary profiles
    // of Sund's complete weather dish and Sola's hoisted load.
    if(theme==='ice')boxes.push(['dish',-1.281,-.518,-.318,.237])
    if(theme==='badlands')boxes.push(['tank',-.863,-.237,.016,.117])
    return {
      eye:[-15.11,1.65,25.71],aim:[5.35,4.17,25.44],close:[x-4.823,2.968,z-.174],fov:.484,
      boxes,
      on:(u,v)=>[x-.149,y+v,z+u],
    }
  }
  const {cx:x,y,z,side}=sling(b),q=z-.314
  service(b,side,x,y,q)
  return {
    eye:[1.21,1.661,-16.67],aim:[-1.76,2.822,8.94],close:[x+.958,2.221,q-4.527],fov:.366,
    boxes:[['steam',-.997,-.204,-.437,.234],['table',-.336,-.146,1.015,.236]],
    on:(u,v)=>[x-u,y+v,q-.124],
  }
}
// A whole sign carrier can be visible while another fixture cuts the
// copy in half. Locate these exact registered vertices inside the real
// model, leave only the print out, then sweep every blocking surface
// from the signed street pose to the active regions of its base plate.
function locate(g,marks){
  const n=marks.pos.length
  if(!n)throw Error('empty graphic')
  for(let i=g.pos.length-n;i>=0;i-=3){
    if(g.pos[i]!==marks.pos[0]||g.pos[i+1]!==marks.pos[1]||g.pos[i+2]!==marks.pos[2])continue
    if(marks.pos.every((v,k)=>Number.isFinite(v)&&Math.abs(g.pos[k+i]-v)<.000001))
      return [i/3,(i+n)/3]
  }
  throw Error('registered artwork missing')
}
function exposure(g,key,lo,hi,pose){
  const {eye,on,boxes}=pose
  const {idx,pos}=g
  const probes=[]
  for(const [title,l,b,r,t] of boxes){
    for(let i=0;i<=12;i++)for(let j=0;j<=7;j++){
      const p=on(l+(r-l)*i/12,b+(t-b)*j/7)
      probes.push({title,v:sub(p,eye),p,hit:null})
    }
  }
  rays+=probes.length
  const low=eye.map((s,k)=>Math.min(s,...probes.map(p=>p.p[k])))
  const high=eye.map((s,k)=>Math.max(s,...probes.map(p=>p.p[k])))
  for(let j=0;j<idx.length;j+=3){
    if(idx[j]>=lo&&idx[j]<hi)continue
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
    if([0,1,2].some(k=>Math.min(pos[a+k],pos[b+k],pos[c+k])>high[k]||
      Math.max(pos[a+k],pos[b+k],pos[c+k])<low[k]))continue
    const start=at(pos,idx[j]),d1=sub(at(pos,idx[j+1]),start),d2=sub(at(pos,idx[j+2]),start)
    const s=sub(eye,start),q=cross(s,d1)
    for(const ray of probes){
      if(ray.hit)continue
      const p=cross(ray.v,d2),det=dot(p,d1)
      if(Math.abs(det)<.0000001)continue
      const u=dot(s,p)/det
      if(u<0||u>1)continue
      const w=dot(ray.v,q)/det
      if(w<0||u+w>1)continue
      const t=dot(d2,q)/det
      if(t>0&&t<1)ray.hit=eye.map((x,k)=>x+t*ray.v[k])
    }
  }
  for(const [title] of boxes){
    const blocked=probes.filter(p=>p.title===title&&p.hit)
    if(blocked.length)flags.add(key+' '+title+' blocked '+blocked.length+' at '+fmt(blocked[0].hit)+' to '+fmt(blocked[0].p))
  }
}
for(const theme of themes){
  const frames=[]
  for(const f of [94,168,92])for(const d of [1,2]){
    const full=new Works(),proof=new Works(),whole=buildingWorks(full,theme)
    const pose=sign(buildingWorks(proof,theme),theme,f,d)
    if(f===168)estate(whole,theme,estateIndex(f),d)
    else passage(address(whole,theme,f-90,d))
    const g=full.g,key=theme+'/'+f+'/'+d,[start,end]=locate(g,proof.g)
    if(proof.lamps.length||proof.faces.length)flags.add(key+' broad light')
    exposure(g,key,start,end,pose)
    console.log(key,'tri',proof.g.idx.length/3,'total',g.idx.length/3)
    draws++
    if(!sharp||d===1)continue
    for(const [eye,target,fov] of [[pose.eye,pose.aim,f===92?1.04:1.018],[pose.close,pose.on(0,0),pose.fov]]){
      const input=await plate({g,eye,target,fov,start,end,key})
      frames.push({input,left:width*(frames.length%2),top:height*Math.floor(frames.length/2)})
    }
  }
  if(sharp)await sharp({create:{width:width*2,height:height*3,channels:3,background:'#282728'}})
    .composite(frames).jpeg({quality:96}).toFile('skyline-print-'+theme+'.jpg')
}
console.log({draws,rays,issues:flags.size},[...flags].slice(0,80))
if(flags.size)process.exitCode=1
