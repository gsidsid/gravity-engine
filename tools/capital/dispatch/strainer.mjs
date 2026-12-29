// Hosted installation survey. Test newly drawn mechanical faces, in the
// actual issued template, against both each other and the signed envelope.
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const entries=[['arenaAir','a[0].t',72,0,'arenaAir']]
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??923),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const themes=['alpine','ice','badlands']
const active=(theme,f)=>theme==='alpine'&&f===72
const poses={72:[
  [[21.1060818,1.65,52.285],[.64302,4.17,52.59917],1.018,'avenue-cinema'],
  [[6.061,3.158,53.132],[-1.083,13.713,28.407],.828,'arena-stage'],
  [[-1.429,13.92,37.314],[-7.361,15.168,28.971],.956,'arena-filter'],
  [[12.391,1.67,35.321],[-4.36,8.709,28.526],.748,'arena-fascia'],
  [[-13.816,5.53,31.292],[-5.892,9.354,27.47],.814,'arena-slip'],
  [[-13.221,2.917,62.091],[-30.371,9.371,29.12],.831,'arena-letters'],
]}
let samples=0,protectedSamples=0,addedSamples=0
let slices=[]
globalThis.watchRoof=(g,op,args)=>{
 const lo=g.pos.length/3, start=g.idx.length/3
 op(...args)
 if(g.pos.length/3<=lo)return
 slices.push([lo,g.pos.length/3,g.idx.length/3-start])

}
const hook=registerHooks({load(url,ctx,next){
 const f=next(url,ctx)
 if(!url.startsWith(new URL('citykit/fitout/',root).href))return f
 const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 let source=src
 for(const [name,read,,,func] of entries){
   if(url!==new URL('citykit/fitout/'+name+'.ts',root).href)continue
   const key='fitted'+func
   const before=source
   source=source.replace('export function '+func+'(', 'function '+key+'(')
   assert.notEqual(before,source)
   source+='\nexport function '+func+'(...a){globalThis.watchRoof('+read+','+key+',a)}\n'
 }
 if(source!==src)return {...f,source}
 return f
}})
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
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
  const visible=new Uint8Array(w*h),before=new Float32Array(w*h),protect=new Uint8Array(w*h)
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
    const mark=g.finish[j*2+1]===70||g.uv[j*2+1]<-40&&g.uv[j*2+1]>-41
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
      if(!fitted&&before[index]<depth){
        before[index]=depth
        protect[index]=mark?1:0
      }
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
  samples++
  let blocked=0,retained=0
  for(let i=0;i<visible.length;i++)if(protect[i]){
    retained++
    if(visible[i]&&before[i]<z[i]-1e-6)blocked++
  }
  console.log(key,'existing optical samples',retained,'occluded',blocked)
  protectedSamples+=retained
  if(blocked)flags.add(key+' masked '+blocked+' luminaire or ad samples')
  const area=visible.reduce((a,b)=>a+b,0)/(ss*ss)
  console.log(key,'unoccluded service pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  addedSamples+=area
  if(area<width*height*.0007&&!key.endsWith('letters'))flags.add(key+' hidden '+area)
  if(!sharp)return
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
 if(lod===0||!active(theme,f)){
   if(total)issue('distant template changed',total)
   continue
 }
 if(!total){issue('missing package');continue}
 if(lod===1||lod===2){
   for(const [eye,target,fov,kind] of poses[f]){
     const key='strainer-'+lod+'-'+kind
     const img=await plate({g,eye,target,fov,key})
     if(sharp&&lod===2)await sharp(img).jpeg({quality:94}).toFile(key+'.jpg')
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
   if(p.new && (p.low[1]<(5.095)||p.high[1]>height+.02||p.low[0]<-u-.00001||p.high[0]>u+.00001||p.low[2]<-v-.00001||p.high[2]>v+.00001))issue('envelope',label(p),[u,v,height])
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

 const largest=lod===1?2275:4250
 if(added.some(p=>g.finish[2*p.start+1]===70))issue('unwanted emission')
 for(const p of added){
   if(p.low[1]<9.091||p.high[1]>20.94||p.low[2]<24.267||p.high[2]>29.989||p.low[0]<-9.991||p.high[0]>16.2)
     issue('outside installation bounds',label(p),p.low,p.high)
   if(p.low[0]<2.63&&p.high[0]>-4.201&&p.high[1]>10.68)issue('central court obscured',label(p))
 }
 if(attachments<3)issue('insufficient attached load paths',attachments)
 if(total>largest)issue('mass',total,largest)
 console.log(tag,slices.length,'zones,',total,'extra of',g.idx.length/3,'triangles,',attachments,'independent bearings')
 anchors+=attachments
 cases++;fit+=added.length
}

if(!protectedSamples||!addedSamples||!samples)flags.add('missing sightline samples')
console.log({cases,fit,newFaces,anchors,samples,protectedSamples,addedSamples,issues:flags.size})
for(const s of [...flags].slice(0,120))console.log(s)
assert.equal(flags.size,0)
assert.equal(cases,2)
if(process.argv.some(x=>x.endsWith('.json')))await import('./strainerLens.mjs')
