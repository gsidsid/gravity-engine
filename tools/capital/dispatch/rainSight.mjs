// Hosted garage sections, each sale plan and ordinary garage, with
// measured sightlines in the #344 exposure, the primary and the reader.
// THEMES=ice PLATES=1 node --experimental-strip-types rainSight.mjs live.json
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
const marks={rainFrame:['primaryWeather','rainFrame'],rainCase:['rainCase']}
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
    const group=role==='primaryWeather'?1:role==='rainFrame'?2:role==='rainCase'?3:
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
  const [,plant,turn,kiosk,lamps]=hits
  console.log(key,{plant,turn,kiosk,lamps,through})
  if(live&&(plant<450||turn<120||kiosk<120||!lamps))flags.add(key+' weak silhouette')
  if(key.startsWith('plant')&&plant<19000)flags.add(key+' no machinery')
  if(key.startsWith('reader')&&(kiosk<6000||lamps<50))flags.add(key+' reader blocked')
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
let newFaces=0,lumens=0,cases=0,grids=0,portraits=0,payRays=0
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
 if(slices.length!==3||!cost.primaryWeather||!cost.rainFrame||!cost.rainCase)issue('scope',JSON.stringify(cost))
 if(cost.primaryWeather>[0,520,1030][lod]||cost.rainFrame>[0,164,480][lod]||cost.rainCase>[0,302,675][lod])
    issue('cost',JSON.stringify(cost))
 if(k===3&&f===ranges[theme][2]){
   console.log(tag,cost,'of',g.idx.length/3)
   if(lod===2){
     const [eye,target]=poses[theme]||[[4.186,1.716,v+13.837],[-8.51,2.776,v-2.034]]
     await plate({g,v,eye,target,fov:1.018,key:'terrace-'+theme,theme,live:true})
     await plate({g,v,eye:[-4.62,3.813,v+7.324],target:[-6.77,6.642,v-.69],fov:.694,key:'plant-'+theme,theme,live:false})
     await plate({g,v,eye:[4.826,1.478,v+.129],target:[5.553,1.311,v-3.279],fov:.801,key:'reader-'+theme,theme,live:false})
     portraits+=3
   }
 }
 const added=[]
 for(const p of all){
   p.new=slices.some(([a,b])=>p.start<b&&p.end>a)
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
   const family=slices.find(([a,b])=>p.start>=a&&p.end<=b)?.[3]
   if(family==='rainCase'){
      if(x<3.844||X>7.178||y<.065||H>2.39||z<v-4.36||Z>v-2.954||x<6.322&&X>4.784)
        issue('service reservation',label(p))
   } else {
      if(y<5.279||H>8.677||z<v-1.381||Z>v-.114)issue('offset',label(p))
      if(family==='primaryWeather'){
        if(x< -9.95||X> -3.782)issue('charging bay',label(p))
      }else if(x<-3.631||X>3.47)issue('inspection bay',label(p))
   }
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
 // Retain the lit opening in the centre and preserve the luminous
 // apertures on the original uprights, even with the new cheek plates.
 for(const eye of [[4.186,1.716,v+13.837],[.151,1.518,v+8.819],[-4.78,1.735,v+14.19]]){
   const strip=x=>{
      const pos=[x,8.051,v-1.706]
      const lens=all.find(q=>q.low[0]<x&&q.high[0]>x&&Math.abs(q.low[1]-8.0515)<1e-5&&q.low[2]<pos[2]&&q.high[2]>pos[2])
      if(!lens||g.finish[2*lens.start+1]!==70)issue('missing main lamp',x)
      const hit=obstructs(eye,pos)
      if(hit)issue('lamp cut',x,label(hit))
      lumens++
   }
   for(let j=-6;j<=6;j++)strip(.744+j*.266)
   if(lod===2)for(const x of [-3.434,3.402,u-1.425])for(const h of [6.615,7.033,7.465]){
      const hit=obstructs(eye,[x,h,v-.361])
      if(hit)issue('pier lamp cut',x,h,label(hit))
      lumens++
   }
 }
 // Measure open area from the street, within the actual weather
 // screen. Keep a generous free opening between the post bearings.
 let open=0,allRays=0,centre=0
 for(let j=0;j<40;j++)for(let i=0;i<52;i++){
   const y=5.635+2.404*j/39,x=-9.852+5.94*i/51
   if(!obstructs([x,y,v],[x,y,v-1.372]))open++
   if(obstructs([x+6.871,y,v],[x+6.871,y,v-1.372]))centre++
   allRays++
 }
 const ratio=open/allRays
 if(ratio<.19||ratio>.85||centre>allRays*.031)issue('opening',ratio,centre)
 grids+=allRays*2
 for(const h of [1.193,1.492,1.713])for(const offset of [-.512,0,.512]){
   const from=[5.553+offset,h,v-1.955]
   for(const [a,y,q] of [[-.27,1.513,.274],[.083,1.513,.274],[.423,1.441,.31],[-.094,.916,.326],[-.321,2.069,.168],[-.557,2.299,.352],[.557,2.299,.352]]){
     const hit=obstructs(from,[5.553+a,y,v-3.33+q])
     if(hit)issue('blocked reader/visor',label(hit))
     payRays++
   }
 }
 if(k===1&&f===101)console.log(tag,'contacts',attachments,'ventilation',ratio.toFixed(3),'centre loss',centre)
}
console.log({cases,newFaces,lumens,payRays,grids,portraits,issues:flags.size})
console.log([...flags].slice(0,43))
if(flags.size||cases!==themes.length*27||portraits!==themes.length*3)process.exitCode=1
