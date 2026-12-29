// Hosted installation survey. Test newly drawn mechanical faces, in the
// actual issued template, against both each other and the signed envelope.
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const entries=[['slipStreet','a[0].t',99,0,'slipStreet']]
globalThis.horizonTrace=new WeakMap()
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const themes=(process.env.THEMES||'badlands,ice,alpine').split(',')
const active=()=>true
// First shot is address 15444, Copper ward 1264, after converting the
// recorded #268b lens into signed model space. Others face that bank.
const poses={99:[
  [[-1.71,1.661,11.67],[2.01,2.822,-7.10],1.04,'arches'],
  [[-.62,1.61,7.893],[.053,.03,3.27],.961,'wear'],
  [[.52,1.61,4.993],[-4.186,2.46,2.025],.992,'hot'],
  [[-.521,1.61,4.993],[4.186,2.46,2.025],.992,'cold']
]}
let slices=[]
globalThis.watchRoof=(g,op,args)=>{
 const lo=g.pos.length/3, start=g.idx.length/3
 op(...args)
 if(g.pos.length/3<=lo)return
 slices.push([lo,g.pos.length/3,g.idx.length/3-start])
 if(!globalThis.horizonTrace.has(g.idx))globalThis.horizonTrace.set(g.idx,[])
 globalThis.horizonTrace.get(g.idx).push([start*3,g.idx.length])
}
const hook=registerHooks({load(url,ctx,next){
 const f=next(url,ctx)
 for(const [name,read,,,func] of entries){
   if(url!==new URL('citykit/fitout/'+name+'.ts',root).href)continue
   const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const source=src.replace('export function '+func+'(', 'function fitted(')
   assert.notEqual(src,source)
   return {...f,source:source+'\nexport function '+func+'(...a){globalThis.watchRoof('+read+',fitted,a)}\n'}
 }
 return f
}})
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {slipLay}=await library('fitout/slipStreet.ts')
const {address}=await library('../urban/fronts/site.ts')
hook.deregister()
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
let cases=0,fit=0,newFaces=0,anchors=0
for(const theme of themes)for(const [,,f,k] of entries)for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 addressModel(w,theme,f,k,lod)
 const all=done()
 const [u,v,height]=dimensions(f,k)??dimensions(f,0)
 const total=slices.reduce((s,[,,n])=>s+n,0)
 if(lod!==2||!active(theme,f)){
   if(total)issue('distant template changed',total)
   continue
 }
 if(!total){issue('missing package');continue}
 if(sharp){
   for(const [eye,target,fov,kind] of poses[f]){
     const key='slip-'+theme+'-'+f+'-'+kind
     const img=await plate({g,eye,target,fov,key})
     await sharp(img).jpeg({quality:94}).toFile(key+'.jpg')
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
   if(p.new && (p.low[1]<-1e-5||p.high[1]>4.89||p.low[0]<-4.32||p.high[0]>4.32||p.low[2]<-17.876||p.high[2]>14.57))issue('envelope',label(p),[u,v,height])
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
 const largest=4700
 const assembled=g.idx.length/3
 inspectSite(w,added,slices,theme,issue,tag)
 if(total>largest)issue('mass',total,largest)
 console.log(tag,slices.length,'zones,',total,'extra of',assembled,'triangles,',attachments,'independent bearings')
 anchors+=attachments
 cases++;fit+=added.length
}
if(themes.some(t=>t==='alpine'||t==='badlands'))assert(cases>0&&newFaces>0)
console.log({cases,fit,newFaces,anchors,issues:flags.size})
for(const s of [...flags].slice(0,240))console.log(s)
if(flags.size)process.exitCode=1


// The footprint is a partition, including the recesses and the two
// approaches. Test the projected area, every >20mm obstacle and both
// banks at seated, standing and upper merchandise height.
function inspectSite(w,parts,ranges,theme,issue,tag){
 const b=address(w,theme,9,2)
 const plan=slipLay(b)
 const {pos,norm,finish}=w.g
 let area=0,obstacles=0
 const faces=[]
 for(const p of parts){
   if(p.high[1]<=.02001){
     for(const {n} of p.tris)if(n[1]<0)area-=n[1]*.5
   }else{
     if(p.low[0]<3.2&&p.high[0]>-3.2)issue('in walking route',label(p))
     if(p.high[2]>plan.z+plan.length*.5-.096||p.low[2]<plan.z-plan.length*.5+.096)
       issue('outside return',label(p))
     faces.push(...p.tris)
     obstacles++
   }
 }
 const full=8.264*(b.front-b.back-2*3.019+2*.274)
 if(Math.abs(area-full)>.001)issue('covered area',area,full)
 // Confirm that every support is downstream of the existing glass
 // and does not erase merchandise in the three clear lights.
 let rays=0
 const third=plan.length/3
 for(const s of [-1,1])for(const bay of [-1,0,1])for(const y of [.82,1.284,1.65,2.369,3.053]){
   for(const off of [-.821,-.487,0,.487,.821])for(const approach of [-2.486,0,2.486]){
     const origin=[s*.712,1.65,plan.z+third*bay+approach]
     const dir=sub([s*4.271,y,plan.z+third*bay+off],origin)
     rays++
     for(const {a,b,c,low,high} of faces){
       if(low[1]>Math.max(y,1.65)||high[1]<Math.min(y,1.65))continue
       const v=sub(c,a),u=sub(b,a),h=cross(dir,v),det=dot(u,h)
       if(Math.abs(det)<1e-9)continue
       const t=sub(origin,a),x=dot(t,h)/det
       if(x<0||x>1)continue
       const m=cross(t,u),e=dot(m,dir)/det
       if(e<0||x+e>1)continue
       const q=dot(m,v)/det
       if(q>.00001&&q<.99999){issue('window blocked',s,bay,y,off,approach,fmt(a));break}
     }
   }
 }
 let apertures=0
 for(const lamp of [...plan.hot,...plan.cool]){
   let fitted=0
   for(let i=0;i<ranges[0][0];i++){
     if(finish[i*2+1]!==70||norm[i*3+1]>-.95)continue
     if(Math.abs(pos[3*i]-lamp.x)<.082&&Math.abs(pos[3*i+1]-lamp.y)<.0002&&
       Math.abs(pos[3*i+2]-lamp.z)<lamp.half/.884+.0003)fitted++
   }
   if(fitted!==4)issue('stale light',JSON.stringify(lamp),fitted)
   else apertures++
 }
 const base=ranges[0][0],signed=pos.slice(3*base,3*ranges.at(-1)[1])
 const prep=prepareWorks(w,false,true)
 let next
 do { next=prep.next() }while(!next.done)
 const {panel}=next.value
 let hot=0,cool=0,peak=0
 for(const [begin,end] of ranges)for(let i=begin;i<end;i++){
   if(panel[4*i+2]===70)issue('new light',i)
   if(panel[4*i]!==-2)issue('shelter',i)
   const gain=panel[4*i+1]
   if(gain&&signed[(i-base)*3+1]<.021){
     const chamber=Math.sign(signed[(i-base)*3])
     if(Math.sign(gain)!==(theme==='ice'?1:chamber))issue('light leaked',i)
     // Keep counting the two physical sides independently, even
     // in Frost where both use matching cold phosphor.
     if(chamber<0)hot++
     else cool++
     peak=Math.max(peak,Math.abs(gain))
   }
 }
 if(hot<30||cool<30||peak<.04||peak>.56)issue('transfer',hot,cool,peak)
 console.log(tag,{area,apertures,hot,cool,peak,obstacles,rays})
}
