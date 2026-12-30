// Hosted garage sections, each sale plan and ordinary garage, with
// measured sightlines in the #344 exposure, the winding gear and the number display.
// THEMES=ice PLATES=1 node --experimental-strip-types drumSight.mjs live.json
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=1360,height=765
const ranges={alpine:[194,2244,100],ice:[201,1981,99],badlands:[1798,22763,101]}
const cameras={
 ice:[[-3955.7316,337.716,1278.9108],[-3974.7208593876835,338.776,1286.1473757031401]],
 alpine:[[-4631.356,361.716,-382.1578],[-4642.976580094275,362.776,-365.4868036808672]],
 badlands:[[7039.5293,409.716,650.1208],[7026.749557267337,410.776,665.920742268469]]
}
const poses={}
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(p,j)=>p.slice(j*3,j*3+3)
let slices=[]
const marks={driveAccess:['driveAccess'],identity:['vacancy'],rainFrame:['rainFrame']}
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 for(const [file,names] of Object.entries(marks)){
   if(url!==new URL('citykit/garages/'+file+'.ts',root).href)continue
   let src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   for(const name of names){
     const edit=src.replace('export function '+name+'(', 'function cast_'+name+'(')
     if(edit===src)throw Error(name+' not captured')
     src=edit+'\nexport function '+name+'(...args){return globalThis.noteMark("'+name+'",cast_'+name+',args)}\n'
   }
   return {...f,source:src}
 }
 return f
}})
globalThis.noteMark=(name,fn,args)=>{
 const g=args[0].t,low=g.pos.length/3,i=g.idx.length
 fn(...args)
 if(g.idx.length>i)slices.push([low,g.pos.length/3,(g.idx.length-i)/3,name])
}
const {garage}=await library('garages/index.ts')
const {salesGarage}=await library('garages/salesGarage.ts')
const {property}=await library('garages/parcel.ts')
const {fastCharge}=await library('mobility/marques/registry.ts')
const {rampX}=await library('garages/plan.ts')
hook.deregister()
const flags=new Set()
const planPath=process.argv[2]
if(planPath?.endsWith('.json')){
 const {address,building}=await library('../urban/chart.ts')
 const {garagePlot}=await library('garages/plan.ts')
 const raw=JSON.parse(readFileSync(planPath,'utf8'))
 const city=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][city.gate[6]]
 const [j,i,f]=ranges[theme],w=city.wards[j],q=garagePlot(city,w)
 if(!q||q.i!==i||q.family!==f||q.variant!==3)throw Error(theme+' garage address changed '+j+'/'+i)
 const [x,z,,v,y,,c,s]=building(w,address(city,i))
 const inverse=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
 const [eye,target]=cameras[theme].map(inverse)
 if(Math.hypot(...sub(eye,[4.186,1.716,v+q.edge+.837]))>.001)throw Error('eye '+fmt(eye))
 console.log('#344',theme,j,i,fastCharge(theme,f),fmt(eye),fmt(target))
 poses[theme]=[eye,target]
}
async function plate({g,v,eye,target,fov,key,theme,live}){
  const ss=1,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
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
    const role=slices.find(([s,e])=>j>=s&&j<e)?.[3]
    const tip=at(g.pos,j)
    const group=role==='driveAccess'?1:role==='vacancy'?(g.finish[2*j+1]===70&&g.norm[3*j+2]>.999?(tip[0]<rampX-.894?2:3):0):
      g.finish[2*j+1]===70?4:0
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
      const level=g.finish[2*x+1]===70?1.26:.617+.57*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      if(index===center)through=[role||'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
      visible[index]=group
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const hits=new Array(5).fill(0)
  for(const k of visible)hits[k]++
  const [,drive,digits,vacant,other]=hits
  console.log(key,{drive,digits,vacant,other,through})
  if(live&&(drive<500||!digits||!vacant))flags.add(key+' lost silhouette')
  if(!live&&(drive<31000||digits<140||vacant<80))flags.add(key+' lost display')
  if(!sharp)return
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
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(1000).jpeg({quality:84}).toFile(key+'.jpg')
}

function ray([a,b,c],p,d){
  const u=sub(b,a),v=sub(c,a),t=sub(p,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-12)return
  const X=dot(t,k)/det
  if(X< -1e-9||X>1+1e-9)return
  const q=cross(t,u),Y=dot(d,q)/det
  if(Y< -1e-9||X+Y>1+1e-9)return
  return dot(v,q)/det
}


const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
let newFaces=0,cases=0,grids=0,portraits=0,signRays=0
for(const theme of themes)for(const f of [99,100,101])for(const k of [1,2,3])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 if(k===1)garage(w,theme,f,lod)
 else salesGarage(w,theme,f,lod,k)
 const all=done(),{u,v}=property(f)
 cases++
 if(!lod){
   if(slices.length)issue('distant changes')
   continue
 }
 const cost=Object.fromEntries(slices.map(([a,b,n,id])=>[id,n]))
 if(slices.length!==3||!cost.driveAccess||!cost.vacancy||!cost.rainFrame)issue('scope',JSON.stringify(cost))
 if(cost.driveAccess>[0,228,622][lod])issue('cost',JSON.stringify(cost))
 if(k===3&&f===ranges[theme][2]){
   console.log(tag,cost,'of',g.idx.length/3)
   if(lod===2){
     const [eye,target]=poses[theme]||[[4.186,1.716,v+13.837],[-8.51,2.776,v-2.034]]
     await plate({g,v,eye,target,fov:1.018,key:'drive-'+theme,theme,live:true})
     await plate({g,v,eye:[rampX+2.81,2.387,v+8.53],target:[rampX,6.761,v-.15],fov:.54,key:'drum-'+theme,theme,live:false})
     portraits+=2
   }
 }
 const [start,end]=slices.find(q=>q[3]==='driveAccess')
 const [first,last]=slices.find(q=>q[3]==='rainFrame')
 const added=[]
 for(const p of all){
   p.new=p.start<end&&p.end>start
   p.root=p
   if(p.new){
     p.method='edge.'+p.method
     added.push(p)
   }
   p.low.fill(Infinity);p.high.fill(-Infinity)
   for(let i=p.start*3;i<p.end*3;i++){
     p.low[i%3]=Math.min(g.pos[i],p.low[i%3])
     p.high[i%3]=Math.max(g.pos[i],p.high[i%3])
   }
   if(!p.new)continue
   const [x,y,z]=p.low,[X,H,Z]=p.high
   if(!Number.isFinite(x+y+z+X+H+Z))issue('nonfinite',label(p))
   if(y<6.456||H>8.547||z<v-.403||Z>v-.025||x<rampX-3.538||X>rampX+3.538)
     issue('slot',label(p))
   for(let i=p.start;i<p.end;i++){
     if(g.finish[2*i+1]===70)issue('new emitter',label(p))
   }
 }
 let ix=0
 const idx=[],collision=[]
 for(const p of all){
   const keep=p.new||added.some(q=>near(p,q))
   if(keep)collision.push(p)
   p.tris=[]
   while(ix<g.idx.length&&g.idx[ix]<p.end){
     if(keep){
       const ids=g.idx.slice(ix,ix+3)
       idx.push(...ids)
       const [a,b,c]=ids.map(i=>at(g.pos,i))
       p.tris.push(tri(a,b,c))
       if(p.new){
         const norm=cross(sub(b,a),sub(c,a)),len=Math.hypot(...norm)
         if(!(len>1e-11)||ids.some(i=>!(dot(norm,at(g.norm,i))<-.62*len)))issue('winding',label(p))
         newFaces++
       }
     }
     ix+=3
   }
 }
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('edge.'))issue('overlap',hit)
 let attachments=0
 const fixed={};fixed.root=fixed
 for(const p of collision)if(!p.new)p.root=fixed
 for(const p of added) for(const q of collision){
   const a=rootPart(p),b=rootPart(q)
   if(a===b||!near(p,q))continue
   if(!p.tris.some(t=>near(t,q)&&q.tris.some(u=>contact(t,u))))continue
   if(a===fixed)b.root=a
   else a.root=b
   if(!q.new)attachments++
 }
 for(const q of new Set(added.map(rootPart)))if(q!==fixed){
   const loose=added.filter(r=>rootPart(r)===q)
   issue('loose',loose.length,loose.slice(0,3).map(label).join(' / '))
 }

 function obstructs(from,to){
   const d=sub(to,from)
   for(const p of added){
     if(p.low.some((a,i)=>a>Math.max(from[i],to[i])||p.high[i]<Math.min(from[i],to[i])))continue
     if(p.tris.some(({a,b,c})=>{const t=ray([a,b,c],from,d);return t>0&&t<=1}))return p
   }
 }
 // The opacity test is aimed at the face of all the existing
 // number caps and status lamps, not the fixture housing behind.
 const [lo,hi]=slices.find(q=>q[3]==='vacancy')
 const points=[]
 for(let k=0;k<g.idx.length;k+=3){
   const i=g.idx[k]
   if(i<lo||i>=hi||g.finish[2*i+1]!==70||g.norm[3*i+2]<.999)continue
   const [a,b,c]=g.idx.slice(k,k+3).map(x=>at(g.pos,x))
   points.push(a.map((q,j)=>(q+b[j]+c[j])/3))
 }
 const digits=points.filter(([x])=>x<rampX-.894)
 if(!digits.length||digits.length===points.length)issue('missing marks')
 for(const pos of points){
   for(const eye of [[4.186,1.716,v+13.837],[rampX-1.656,1.14,v+4.271],[rampX+1.656,1.81,v+3.992]]){
      const hit=obstructs(eye,pos)
      if(hit)issue('sign cut',label(hit))
      signRays++
   }
 }
 // Keep a full opening from the terrace inside the header jambs.
 const screen=[]
 for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i]
    if(j<first||j>=last)continue
    screen.push(g.idx.slice(i,i+3).map(k=>at(g.pos,k)))
 }
 for(let j=0;j<40;j++)for(let i=0;i<52;i++){
   const y=5.635+2.404*j/39,x=-2.981+5.94*i/51
   if(screen.some(t=>{const d=ray(t,[x,y,v],[0,0,-1.372]);return d>0&&d<=1}))issue('collector',x,y)
   grids++
 }
 if(!attachments)issue('unseated')
 if(k===1&&f===101)console.log(tag,'contacts',attachments,'caps',digits.length)
}
console.log({cases,newFaces,signRays,grids,portraits,issues:flags.size})
console.log([...flags].slice(0,43))
if(flags.size||cases!==themes.length*27||portraits!==themes.length*2)process.exitCode=1
