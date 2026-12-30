// Hosted upper tray and ramp. PLATES=1 writes ungraded geometry plates.
// Screen, bearing, ramp and luminaire checks exercise real templates.
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??918),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
let slices=[]
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 for(const name of ['deckPier']){
   if(url!==new URL('citykit/garages/'+name+'.ts',root).href)continue
   const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const edit=src.replace('export function '+name+'(', 'function cast_'+name+'(')
   if(edit===src)throw Error(name+' not captured')
   return {...f,source:edit+'\nexport function '+name+'(b){return globalThis.noteWay("'+name+'",cast_'+name+',b)}\n'}
 }
 return f
}})
globalThis.noteWay=(name,fn,b)=>{
 const g=b.t,low=g.pos.length/3,i=g.idx.length
 fn(b)
 if(g.idx.length>i)slices.push([low,g.pos.length/3,(g.idx.length-i)/3,name])
}
const {garage}=await library('garages/index.ts')
const {salesGarage}=await library('garages/salesGarage.ts')
const {rampX}=await library('garages/plan.ts')
const {deckGrid}=await library('garages/deckPier.ts')
const {yard}=await library('garages/yard.ts')
const {property}=await library('garages/parcel.ts')
hook.deregister()
function ray([a,b,c],p,d){
  const u=sub(b,a),v=sub(c,a),t=sub(p,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-12)return
  const X=dot(t,k)/det
  if(X< -1e-9||X>1+1e-9)return
  const q=cross(t,u),Y=dot(d,q)/det
  if(Y< -1e-9||X+Y>1+1e-9)return
  return dot(v,q)/det
}

const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,key}){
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
    const fitted=slices.some(([s,e])=>j>=s&&j<e)
    const tip=at(g.pos,j)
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
      if(index===center)through=[fitted?'new':'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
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
  console.log(key,'unoccluded service pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(area<width*height*.001)flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}


let newFaces=0,lumens=0,seats=0,grids=0,cases=0
for(const theme of themes)for(const f of [99,100,101])for(const k of [1,2,3])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 if(k===1)garage(w,theme,f,lod)
 else salesGarage(w,theme,f,lod,k)
 const all=done(),{u,v,tables}=property(f)
 const total=slices.reduce((s,[,,n])=>s+n,0)
 cases++
 if(!total||slices.length!==1){issue('missing package');continue}
 if(total>[105,1850,6200][lod])issue('budget',total)
 if(sharp&&k===1&&lod===2&&f===({alpine:100,ice:99,badlands:101})[theme]){
   const poses=[
    [[4.186,1.716,v+13.837],[-8.76,2.776,v-1.793],1.018,'terrace'],
    [[-1.541,1.717,v+12.412],[-3.213,6.879,v-.741],.573,'screen'],
    [[-11.511,1.676,v+4.79],[-15.444,2.616,v-4.137],.779,'ramp'],
    [[2.882,6.031,v-8.948],[-3.622,6.431,v-.741],.777,'inside']
   ]
   for(const [eye,target,fov,kind] of poses){
     const key='vault-'+theme+'-'+kind
     const img=await plate({g,eye,target,fov,key})
     await sharp(img).jpeg({quality:95}).toFile(key+'.jpg')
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
   if(!Number.isFinite(x+y+z+X+H+Z)||x<-17.989||X>u-.31||y<.011||H>8.755||z<v-10.602||Z>v-.114)issue('envelope',label(p))
   if(y<5.01){
      if(X>-10.559||z<v-10.602||Z>v-1.319)issue('ramp reach',label(p))
      if(y<4.151&&x<rampX+3.218&&X>rampX-3.218)issue('ramp obstruction',label(p))
   }else if(z<v-1.381)issue('over deck',label(p))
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

 const axes=deckGrid(yard(w,theme,f,lod))
 const pitch=Math.max(...axes.slice(1).map((x,i)=>x-axes[i]))
 if(!(pitch<9.5))issue('unsupported run',pitch)
 for(const x of axes.slice(3,-1)){
    if(Math.min(...tables.map(z=>Math.abs(z-x)))<1.74)issue('post at table',x)
    const r=added.find(p=>Math.abs(p.low[0]+.1925-x)<1e-5&&Math.abs(p.low[1]-5.158)<1e-5)
    if(!r){issue('missing post',x);continue}
    for(const y of [4.17,8.685]){
       if(!collision.some(p=>!p.new&&Math.abs(p.low[1]-y)<1e-6&&near(r,p)&&r.tris.some(t=>p.tris.some(u=>contact(t,u)))))
         issue('post seat',x,y)
       else seats++
    }
 }
 if(!lod)continue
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
 if(k===1)console.log(tag,'tri',total,'of',g.idx.length/3,'connections',attachments,'longest',pitch.toFixed(2),'ventilation',ratio.toFixed(3),'centre loss',centre)
}
console.log({cases,newFaces,lumens,seats,grids,issues:flags.size})
console.log([...flags].slice(0,62))
if(flags.size||!cases)process.exitCode=1
