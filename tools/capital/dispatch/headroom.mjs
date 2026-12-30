// Hosted deck additions. THEMES=ice PLATES=1 node --experimental-strip-types headroom.mjs live.json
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
const marks={skyDeck:['skyDeck'],regulator:['intake']}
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
 console.log('#351',theme,j,i,fastCharge(theme,f),fmt(eye),fmt(target))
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
    const group=role==='skyDeck'?(lit?3:tip[1]<8.45?1:2):role==='intake'&&lit?5:lit?4:0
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
  const [,throat,crown,optics,lamps,flagsSeen]=hits
  console.log(key,{throat,crown,optics,lamps,flagsSeen,through})
  if(live&&(throat<200||crown<850||!lamps))flags.add(key+' low exposure')
  if(!live&&(crown<8000||!optics))flags.add(key+' upper equipment')
  if(!live&&theme==='alpine'&&flagsSeen<55)flags.add(key+' crest')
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
let newFaces=0,lumens=0,cases=0,portraits=0,cores=0,openings=0,brands=0
const drift={}
for(const theme of themes)for(const f of [99,100,101])for(const k of [1,2,3])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 if(k===1)garage(w,theme,f,lod)
 else salesGarage(w,theme,f,lod,k)
 const all=done(),{u,v}=property(f)
 cases++
 const pack=slices.filter(([, , ,id])=>id==='skyDeck')
 if(pack.length!==1){issue('missing front gallery');continue}
 const triCost=pack[0][2]
 if(triCost>[136,1150,2900][lod])issue('budget',triCost)
 const front=w.lamps.filter(({at:[,h,z]})=>Math.abs(h-7.911)<1e-5&&Math.abs(v-z-1.706)<1e-5)
 const runs=Math.ceil((2*v-3.412)/8.2)
 if(w.lamps.filter(({at:[,h]})=>h===7.911).length!==(lod===2?Math.ceil(runs/2)*2:0))issue('total source count')
 if(front.length!==(lod===2?2:0))issue('pair at entrance',front.length)
 const [eye,target]=poses[theme]||[[4.186,1.716,v+13.837],[-8.51,2.776,v-2.034]]
 if(k===3&&f===ranges[theme][2]){
   console.log(tag,triCost,'of',g.idx.length/3)
   if(lod===2){
     await plate({g,v,eye,target,fov:1.018,key:'frontage-'+theme,theme,live:true})
     await plate({g,v,eye:[1.13,3.448,v+22.314],target:[-9.341,9.736,v-1.132],fov:.711,key:'upper-'+theme,theme,live:false})
     portraits+=2
   }
 }
 const added=[]
 for(const p of all){
   p.new=pack.some(([a,b])=>p.start<b&&p.end>a)
   p.root=p
   if(p.new){
     p.method='sky.'+p.method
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
   if(x< -u+.5||X>4.3||y<5.21||H>15.01||Z>v-.021||z<v-4.12)issue('envelope',label(p))
   if(y<8.414&&(x< -3.308||X>3.031||z<v-(y<7.9?1.332:2.003)))issue('opening reach',label(p))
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
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('sky.'))issue('overlap',hit)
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
 if(k===3){
   const mask=[]
   for(let a=0;a<80;a++)for(let b=0;b<29;b++){
     const pos=[-17.5+.269*a,8.767+.209*b,v+.02]
     mask.push(!!obstructs(pos,[pos[0],pos[1],v-4.151]))
   }
   const key=theme+f
   const occupied=mask.filter(Boolean).length/mask.length
   if(occupied<.14||occupied>.99)issue('silhouette',occupied)
   if(lod===0)drift[key]=mask
   else {
     const loss=mask.filter((p,j)=>!p&&drift[key][j]).length/mask.length
     if(loss>.012)issue('lod hole',loss)
     if(lod===2){
       drift[key]=mask
       console.log(tag,'projected area',occupied.toFixed(3),'lost',loss.toFixed(4),'mounts',attachments)
     }
   }
 }
 for(const source of front){
   const [x,y,z]=source.at
   if(![-6.584,.744].includes(x)||source.mode!==-1||source.size!==2.27)issue('source parameters')
   const lens=all.find(p=>Math.abs(p.low[0]+p.high[0]-x*2)<1e-5&&Math.abs(p.low[1]-8.0515)<1e-5&&z>p.low[2]&&z<p.high[2])
   if(!lens||g.finish[2*lens.start+1]!==70)issue('unseated optic')
   for(const dx of [-.71,0,.71]){
     const cut=obstructs([x,y,z],[x+dx,4.21,z-.3])
     if(cut)issue('blocked pool',label(cut))
   }
   cores++
 }
 if(!lod)continue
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
 let open=0,full=0
 for(let sx=0;sx<64;sx++)for(let sy=0;sy<30;sy++){
   const x=-2.98+sx*.094,y=5.649+sy*.082
   if(!obstructs([x,y,v],[x,y,v-1.374]))open++
   full++
 }
 if(open<full*.60||open>full*.995)issue('central ventilation',open,full)
 openings+=full
 if(theme==='alpine'){
   const signs=slices.filter(([, , ,id])=>id==='intake')
   let samples=0
   for(const [start,end] of signs)for(let j=start;j<end;j++){
     if(g.finish[j*2+1]!==70||g.norm[j*3+2]<.96)continue
     const p=at(g.pos,j)
     if(p[0]>=0||p[1]>15.3)continue
     for(const from of [eye,[-9.41,1.663,v+15.74]]){
       const cut=obstructs(from,p)
       if(cut)issue('west flag cut',label(cut),fmt(p))
       brands++;samples++
     }
   }
   if(!samples)issue('missing operator flag')
 }
}
for(const f of [99,100,101])for(let i=0;i<themes.length;i++)for(let j=i+1;j<themes.length;j++){
 const a=drift[themes[i]+f],b=drift[themes[j]+f]
 const difference=a.filter((p,k)=>p!==b[k]).length/a.length
 console.log('crown silhouette difference',f,themes[i],themes[j],difference.toFixed(3))
 if(difference<.129)flags.add('insufficient distinction '+f)
}
console.log({cases,newFaces,lumens,cores,openings,brands,portraits,issues:flags.size})
console.log([...flags].slice(0,43))
if(flags.size||cases!==themes.length*27||portraits!==themes.length*2||cores!==themes.length*18)process.exitCode=1
