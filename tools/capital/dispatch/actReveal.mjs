// Hosted installation survey. Test newly drawn mechanical faces, in the
// actual issued template, against both each other and the signed envelope.
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const entries=[
  ['eveningBill','a[0].t',94,0,'eveningBill'],
  ['sponsorRibbon','a[0].t',72,0,'sponsorRibbon'],
  ['sponsorRibbon','a[0].t',93,0,'loomFolio']
]
globalThis.horizonTrace=new WeakMap()
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const themes=(process.env.THEMES||'badlands,ice,alpine').split(',')
const active=(theme,f)=>f===94||f===72&&theme==='alpine'||f===93&&theme==='badlands'
const poses={
 94:[
   [[-15.11,1.65,25.715],[5.35,4.17,25.44],1.018,'cinema'],
   [[-6.768,9.861,23.418],[5.76,13.28,19.83],.753,'blade'],
 ],
 128:[
   [[-18.74,1.2,41.07],[-19.306,.913,36.347],.864539276,'car'],
   [[-20.219,1.65,27.681],[-19.694,6.417,17.981],.636,'wash'],
 ],
 82:[
   [[55.26,1.2,54.07],[54.694,.913,49.347],.864539276,'car'],
   [[47.128,1.654,40.336],[41.759,8.043,31.935],.636,'bakery'],
 ],
 72:[
   [[21.11,1.65,52.29],[.65,4.17,52.56],1.018,'cinema'],
   [[-36.87,13.143,53.16],[-48.4,15.42,29.36],.74,'stand'],
 ],
 93:[
   [[21.11,1.65,42.28],[.65,4.17,42.55],1.018,'cinema'],
   [[-10.122,5.435,35.011],[-4.35,12.273,19.61],.61,'folio'],
 ],
}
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
 if(lod===0||!active(theme,f)){
   if(total)issue('distant template changed',total)
   continue
 }
 if(!total){issue('missing package');continue}
 if(sharp&&lod===2){
   for(const [eye,target,fov,kind] of poses[f]){
     const key='avenue-'+theme+'-'+f+'-'+kind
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
 const largest=f===94?5000:2200
 const lit=added.flatMap(p=>[p.start]).filter(i=>g.finish[i*2+1]===70)
 if(!lit.length)issue('no optical faces')
 const atlas=added.filter(p=>g.uv[p.start*2+1]<-40&&g.uv[p.start*2+1]>-41)
 if(f!==94&&atlas.length!==1)issue('missing sponsor glass',atlas.length)
 if(f!==94&&atlas.length===1){
   const pane=atlas[0],left=pane.low[0]+.225,right=pane.high[0]-.225,bottom=pane.low[1]+.225,top=pane.high[1]-.225
   let back=Infinity
   for(const q of all){
     if(q===pane||q.high[0]<=left||q.low[0]>=right||q.high[1]<=bottom||q.low[1]>=top||q.low[2]>pane.high[2]+.11)continue
     back=Math.min(back,pane.low[2]-q.high[2])
   }
   console.log(tag,'display reveal',back,'metres')
   if(!Number.isFinite(back)||back<.115)issue('screen blocked or no housing',back)
 }
 if(total>largest)issue('mass',total,largest)
 console.log(tag,slices.length,'zones,',total,'extra of',g.idx.length/3,'triangles,',attachments,'independent bearings')
 anchors+=attachments
 cases++;fit+=added.length
}
if(themes.some(t=>t==='alpine'||t==='badlands'))assert(cases>0&&newFaces>0)
console.log({cases,fit,newFaces,anchors,issues:flags.size})
for(const s of [...flags].slice(0,240))console.log(s)
if(flags.size)process.exitCode=1

// Optional real-address depth mask. Modules are still instrumented in
// the loader cache, so the observer sees the same active draws.
if(process.argv.some(x=>x.endsWith('.json')))await import('./corniceLens.mjs')
