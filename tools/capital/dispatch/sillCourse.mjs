// Hosted throughway and ramp contacts. THEMES=ice PLATES=1 node --experimental-strip-types sillCourse.mjs live.json
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const {Kindling,EMBER}=await library('../light/embers.ts')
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
const marks={wearingCourse:['wearingCourse'],throatPlant:['throatPlant']}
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
 console.log('#355',theme,j,i,fastCharge(theme,f),fmt(eye),fmt(target))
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
    const lit=g.finish[2*j+1]===70
    const group=role==='throatPlant'?(lit?3:1):role==='wearingCourse'?(Math.abs(tip[0])>=2.764?5:2):lit?4:0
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
  const hits=new Array(6).fill(0)
  for(const k of visible)hits[k]++
  const [,plant,walk,bulbs,fixtures,grates]=hits
  console.log(key,{plant,walk,bulbs,fixtures,grates,through})
  if(live&&(walk<1900||plant<70||!fixtures))flags.add(key+' masked')
  if(key.startsWith('grade')&&(plant<10000||bulbs<430))flags.add(key+' plant or lens hidden')
  if(key.startsWith('walk')&&(walk<60000||grates<3400))flags.add(key+' walk hidden')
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
let newFaces=0,illuminated=0,cases=0,portraits=0,heated=0,probed=0,joins=0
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
 const costs=Object.fromEntries(slices.map(([a,b,n,key])=>[key,n]))
 if(!costs.wearingCourse||!costs.throatPlant||slices.length!==2)issue('scopes')
 if(costs.wearingCourse>(lod===2?2100:725)||costs.throatPlant>(lod===2?1350:430))issue('budget',JSON.stringify(costs))
 const [eye,target]=poses[theme]||[[4.186,1.716,v+13.837],[-8.51,2.776,v-2.034]]
 if(k===3&&f===ranges[theme][2]){
   console.log(tag,costs,'of',g.idx.length/3)
   if(lod===2){
     await plate({g,v,eye,target,fov:1.018,key:'sill-'+theme,theme,live:true})
     await plate({g,v,eye:[-12.727,1.604,v+4.707],target:[-15.151,1.949,v-2.93],fov:.872,key:'grade-'+theme,theme})
     await plate({g,v,eye:[1.973,1.572,v+1.365],target:[-.139,.247,v-2.966],fov:.844,key:'walk-'+theme,theme})
     portraits+=3
   }
 }
 const added=[],floor=[],lights=[]
 for(const p of all){
   const role=slices.find(([a,b])=>p.start<b&&p.end>a)?.[3]
   p.new=!!role
   p.root=p
   if(!role)continue
   p.method='sill.'+p.method
   added.push(p)
   const [x,y,z]=p.low,[X,H,Z]=p.high
   if(!Number.isFinite(x+y+z+X+H+Z))issue('nonfinite',label(p))
   if(role==='wearingCourse'){
     if(x<-3.38001||X>3.38001||z<-v-.00001||Z>v+.00001||y<-.00001||H>.04201)issue('walk',label(p))
     if(!w.heated?.some(([a,b])=>p.start>=a&&p.end<=b))issue('heater',label(p))
     if(g.finish[p.start*2+1]===70)issue('luminous floor')
     floor.push(p)
     heated+=p.end-p.start
   }else{
     if(x< -17.99||X> -10.64||z<v-6.973||Z>v-.197||y<.04||H>5.29)issue('ramp pocket',label(p))
     if(y<3.967&&x< -14.26+3.22&&X> -14.26-3.22)issue('mirror clearance',label(p))
     if(g.finish[p.start*2+1]===70)lights.push(p)
   }
 }
 let ix=0
 const idx=[],collision=[]
 for(const p of all){
   const keep=p.new||p.low[0]<-10.56&&p.high[0]> -17.98&&p.low[1]<5.27&&p.high[2]>v-8||added.some(q=>near(p,q))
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
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('sill.'))issue('overlap',hit)
 let attachments=0
 const fixed={};fixed.root=fixed
 for(const p of collision)if(!p.new||p.low[1]===0)p.root=fixed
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


 // The slab has exactly one upper surface across its full projection.
 // Exclude the fasteners and fishplates, but count every groove slope.
 let area=0
 const levels=new Set(),paints=new Set()
 for(const p of floor)for(const {n} of p.tris){
   if(n[1]>=0||p.method==='sill.pipe'||p.method==='sill.box')continue
   area+=Math.abs(n[1])*.5
   for(let j=p.start;j<p.end;j++){
     if(g.finish[j*2+1]===74){levels.add(g.finish[j*2].toFixed(2));paints.add(g.tint[4*j])}
   }
 }
 if(Math.abs(area-6.76*(2*v))>1e-5)issue('plan area',area)
 if(levels.size<8||paints.size<11)issue('flat finish',levels.size,paints.size)
 function height(x,d){
   const z=v-d
   let y=-Infinity
   for(const p of floor){
     if(x<p.low[0]||x>p.high[0]||z<p.low[2]||z>p.high[2])continue
     for(const {a,b,c} of p.tris){
       const t=ray([a,b,c],[x,.08,z],[0,-1,0])
       if(t>0)y=Math.max(y,.08-t)
     }
   }
   probed++
   return y
 }
 for(const x of [-3.351,-3.131,-3.056,-2.816,-2.656,-1.217,-.064,.183,1.377,2.665,2.988,3.117,3.345])
   for(let j=0;j<=120;j++){
     const d=2*v*j/120,y=height(x,d)
     if(!(y>.03899&&y<.04201))issue('floor datum',x,d,y)
   }
 for(const s of [-1,1])for(const q of [-1,1]){
   const x=s*(2.991+.042*q)
   const y=height(x,.781)
   if(!(Math.abs(y-.033)<.0001))issue('shallow slot',x,y)
   if(!(height(x-.011,.781)>.0389&&height(x+.011,.781)>.0389))issue('slot too wide',x)
   joins++
 }

 // Use the actual Kindling area integrator and street light luminance.
 // Estimate direct normal illuminance on the tread. Check the path to
 // the shoulder and wheel lines against the physical shutter and rails.
 const pack=new Kindling(4.8)
 for(const p of lights){
   if(p.tris.length!==2)issue('unshielded lens',label(p))
   const rgb=g.tint.slice(p.start*4,p.start*4+3)
   const watts=16200*Math.max(...rgb)**2
   for(const {a,b,c} of p.tris)pack.add([...a,...c,...b],0,3,6,rgb,watts)
 }
 const results=pack.take(),lux=[]
 if(lights.length!==2||results.length!==2*EMBER)issue('light budget',lights.length,results.length)
 for(let i=0;i<results.length;i+=EMBER){
   const [x,y,z,power]=results.slice(i,i+4)
   const dose=14600*(1-Math.exp(-power/14600))/(y-.038)**2
   lux.push(+dose.toFixed(2))
   if(dose<85||dose>240||results[i+9]>-.999)issue('normal intensity',dose,results[i+9])
   for(const u of [-.74,0,.74])for(const d of [-1.395,0,2.237]){
     const a=[x,y-.001,z],b=[x+u,.275,z+d],dir=sub(b,a)
     for(const p of collision){
       if(p.low[1]>a[1]||p.high[1]<b[1]||p.low[0]>Math.max(a[0],b[0])||p.high[0]<Math.min(a[0],b[0]))continue
       for(const {a:r,b:s,c:t} of p.tris){
         const h=ray([r,s,t],a,dir)
         if(h>0&&h<=1)issue('lamp reach',label(p),u,d)
       }
     }
     illuminated++
   }
 }
 if(k===3)console.log(tag,costs,'area',area.toFixed(2),'aggregate',paints.size,'roughness',levels.size,'lux',lux,'mounts',attachments)
}
console.log({cases,newFaces,probed,joins,heated,illuminated,portraits,issues:flags.size})
console.log([...flags].slice(0,48))
if(flags.size||cases!==themes.length*27||portraits!==themes.length*3||illuminated!==themes.length*324)process.exitCode=1
