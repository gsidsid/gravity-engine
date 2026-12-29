// Hosted only. THEMES=alpine PLATES=1 node tools/capital/dispatch/scotiaFit.mjs
// Actual full frontages after all fit-out, port UV packaging and preparation.
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const entries=['arcadeStock'].map(name=>[name,'a[0].t',92,0,name])
globalThis.horizonTrace=new WeakMap()
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const themes=(process.env.THEMES||'badlands,ice,alpine').split(',')
const active=(_,f)=>f===92||f===99
const poses={
 92:[
   [[1.21,1.661,-16.67],[-1.711,2.822,8.95],1.04,'main'],
   [[-.311,1.626,-14.378],[-.671,5.576,-8.977],.957,'tray'],
   [[2.379,1.61,10.721],[4.347,.584,12.891],.952,'shoe'],
 ],
 99:[
   [[-1.71,1.661,11.67],[1.924,2.822,-7.16],1.04,'main'],
   [[-.733,1.67,11.432],[-.768,4.819,7.575],.95,'tray'],
   [[-2.738,1.609,8.175],[-4.312,.849,6.111],.958,'shoe'],
 ]
}
let changes=new Map()
globalThis.changed=(b,first,part,fn)=>{
 const {t}=b,{uv,finish}=t.content()
 const offset=t.flats[first]?.[0]??t.pos.length/3, end=t.pos.length/3
 const before=uv.slice(offset*2,end*2)
 fn(b,first,part)
 for(let i=offset;i<end;i++){
   const k=2*(i-offset)
   assert.equal(before[k],uv[i*2],'fabric substrate modified')
   if(before[k+1]===uv[i*2+1])continue
   const zone=(before[k+1]-uv[i*2+1]-128)/16
   assert(Number.isInteger(zone)&&zone>=0&&zone<=9&&zone%2===(b.id===9?1:0))
   assert(!changes.has(i),'overlapping wear zones')
   changes.set(i,[before[k],before[k+1],finish[2*i+1],zone,part])
 }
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
 for(const [name,read,,,func] of entries){
   if(url!==new URL('citykit/fitout/arcadeStock.ts',root).href)continue
   const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const source=src.replace('export function '+func+'(', 'function fitted(')
     .replace('function coat(', 'function paintStock(')
   assert.notEqual(src,source)
   return {...f,source:source+'\nfunction coat(b,j,part){globalThis.changed(b,j,part,paintStock)}\nexport function '+func+'(...a){globalThis.watchRoof('+read+',fitted,a)}\n'}
 }
 return f
}})
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {address}=await library('../urban/fronts/site.ts')
hook.deregister()
const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,key,panel}){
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
    const fitted=changes.has(j)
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
      if(panel){
        // Isolated signed prepared irradiance. No sky, weather,
        // deferred reflections or direct lamp list enter this image.
        const heat=panel[4*x]===-2?panel[4*x+1]:0
        const tone=heat<0?[1,.704,.414]:[.76,.907,1]
        const grade=panel[4*x+2]===70?.75:.003+.76*Math.abs(heat)
        return Array.from(g.tint.slice(x*4,x*4+3),(y,j)=>255*y*Math.pow(grade*tone[j],.4545))
      }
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
let cases=0,fit=0,newFaces=0,anchors=0,unlined=0,untouched=0,display=0,stocked=0
for(const theme of themes)for(let f=90;f<102;f++)for(const lod of [0,1,2]){
 const k=0
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,expected=lod===2&&active(theme,f),done=expected?capture(w):()=>[]
 changes=new Map()
 slices=[]
 addressModel(w,theme,f,k,lod)
 const all=done()
 const [u,v,height]=dimensions(f,k)??dimensions(f,0)
 const total=slices.reduce((s,[,,n])=>s+n,0)
 if(!expected){
   if(changes.size)issue("spurious chart")
   check(w,theme,f,lod,issue,tag)
   unlined++
   if(total)issue('distant template changed',total)
   continue
 }
 if(!total){issue('missing package');continue}
 if(sharp){
   for(const [eye,target,fov,kind] of poses[f]){
     const key='plaster-'+theme+'-'+f+'-'+kind
     const img=await plate({g,eye,target,fov,key})
     await sharp(img).jpeg({quality:94}).toFile(key+'.jpg')
   }
 }
 const b=address(w,theme,f-90,lod),door=(b.front+b.back)*.5+.2845*(b.front-b.back)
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
   if(p.new){
      const x=Math.max(Math.abs(p.low[0]),Math.abs(p.high[0]))
      if(p.low[1]>4.6){
        if(p.low[1]<b.ceiling-.305||p.high[1]>b.ceiling+.021||
           x>2.245||p.low[2]<b.back+.22||p.high[2]>b.front-.22)issue('tray',label(p),[u,v,height])
      }else if(p.high[1]<.05){
        if(x>4.267||Math.min(Math.abs(p.low[0]),Math.abs(p.high[0]))<4.13||p.low[1]<-.00001||p.low[2]<b.back+3||p.high[2]>b.front-3)issue("gasket run",label(p))
      }else if(x>4.353||x<4.19||p.low[1]<.092||p.high[1]>.404||
        (p.low[2]<door+1.629&&p.high[2]>door-1.629))issue('door clear',label(p))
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
 let probes=0
 const cove=added.filter(p=>p.high[1]<.05)
 const edge=f===99?3.019:3.296
 const z0=b.back+edge, z1=b.front-edge
 // Test the full movement joint including the two ends of each sill.
 // Require real, upward-facing installed metal or gasket in every sample.
 for(const s of [-1,1])for(let step=0;step<=93;step++)for(let j=0;j<29;j++){
   const z=step<91?z0+(z1-z0)*(step+.5)/91:door+(step-92)*1.616
   const x=s*(4.132+.128*(j+.5)/29)
   let y=-Infinity
   for(const p of cove){
     if(x<p.low[0]||x>p.high[0]||z<p.low[2]||z>p.high[2])continue
     for(const {a,b,c,n} of p.tris){
       if(n[1]>=0)continue
       const v=sub(b,a),u=sub(c,a)
       const det=v[0]*u[2]-u[0]*v[2]
       const l=((x-a[0])*u[2]-(z-a[2])*u[0])/det
       const r=((z-a[2])*v[0]-(x-a[0])*v[2])/det
       if(l<-.000001||r<-.000001||l+r>1.000001)continue
       y=Math.max(y,a[1]+l*v[1]+r*u[1])
     }
   }
   if(!(y>.008&&y<.046))issue('unclosed',x,y,z)
   if(step>=91&&j===4&&y<.03)issue('missing swage',x,y,z)
   probes++
 }
 console.log(tag,'gasket picks',probes)
 const largest=2050
 const assembled=g.idx.length/3
 const optical=w.lamps.length
 check(w,theme,f,lod,issue,tag)
 if(total>largest)issue('mass',total,largest)
 if(attachments<7)issue('missing bearings',attachments)
 console.log(tag,total,'added /',assembled,'triangles',attachments,'attachments',optical,'lights')
 anchors+=attachments
 cases++;fit+=added.length
}
assert.equal(cases,2*themes.length)
assert(newFaces>0&&untouched>0&&stocked>0)
console.log({cases,unlined,fit,newFaces,anchors,untouched,display,stocked,issues:flags.size})
for(const s of [...flags].slice(0,120))console.log(s)
if(flags.size)process.exitCode=1

function check(w,theme,f,lod,issue,tag){
 const prep=prepareWorks(w,false,true)
 let next
 do { next=prep.next() }while(!next.done)
 const {panel,data:{uv,indices}}=next.value
 const count=Array(5).fill(0),zones=new Int8Array(uv.length/2).fill(-1)
 let wrong=0,lost=0,near=0,heat=0,panels=0,mag=0,peak=0,uncovered=0
 for(let i=0;i<zones.length;i++){
   const u=uv[2*i],v=uv[2*i+1],stock=panel?.[4*i+2]
   const active=((stock>=64&&stock<=68)||stock===72||stock===74)
   const old=changes.get(i)
   if(u<=-6.59&&u>=-7.41&&stock===71)display++
   const sheet=Math.floor((7-v)/16),base=v+16*sheet
   const mask=v< -121&&v> -273.05&&u<-.5&&active&&
     (Math.abs(base+1)<.01||base>4.05&&base<6.95)
   if(!old){
     if(mask)wrong++
     else untouched++
     continue
   }
   const [x,y,kind,zone,source]=old
   if(!mask||Math.fround(x)!==u||Math.floor(-u-.5)!==Math.floor(-x-.5)||
      stock!==kind||sheet-8!==zone||Math.abs(y-base)>.00002){
     if(lost<5)console.log('uv mismatch',i,{u,v,stock,old,sheet,base})
     lost++
     continue
   }
   const material=Math.floor(zone/2)
   if(material===0||material===4&&source==='heel'){
     if(panel[4*i]!==-2)uncovered++
     const a=panel[4*i+1]
     if(a){
       heat++
       if((a>0)!==(theme==='alpine'))issue('wrong lamp sign')
       peak=Math.max(peak,Math.abs(a))
     }
   }
   if(y>4)panels++
   mag=Math.max(mag,Math.abs(y-base))
   zones[i]=zone
   count[material]++
   stocked++
 }
 for(let j=0;j<indices.length;j+=3){
   const z=zones[indices[j]]
   if(z!==zones[indices[j+1]]||z!==zones[indices[j+2]])near++
 }
 if(wrong||lost||near||uncovered)issue('aliases',wrong,'lost',lost,'mixed charts',near,'shelter',uncovered)
 if(changes.size){
   if(count.some(q=>!q)||heat<100||peak>.106||panels<32)issue('coverage',count,heat,panels,peak)
   console.log(tag,{count,heat,peak,panels,mag})
 }
}
