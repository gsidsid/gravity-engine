// F92, all three sites. Keep original shell, curtain and cookware
// allowances. Isolate the fitted machine against observed area and
// face counts for the retired housing on that very edition.
// Hosted installation survey. Test newly drawn mechanical faces, in the
// actual issued template, against both each other and the signed envelope.
import assert from 'node:assert/strict'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const entries=['courtWalk','courtBay'].map(name=>[name,'a[0].t',92,0,name])
globalThis.horizonTrace=new WeakMap()
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const themes=(process.env.THEMES||'badlands,ice,alpine').split(',')
const active=()=>true
// Keep the actual #287 lens. The closer views check the lift, docket,
// powered instrument and transfer surface without taking the roof off.
const poses={92:[
  [[.19,1.617,-1.946],[-4.41,1.576,.814],.899,'counter'],
  [[-1.971,1.643,-1.231],[-4.641,1.452,-.163],.742,'cook'],
  [[-2.516,1.616,1.456],[-4.676,1.587,1.985],.72,'lift'],
  [[-2.13,1.63,-.15],[-4.738,1.628,-1.005],.806,'power'],
  [[1.21,1.661,-16.67],[-1.711,2.822,8.95],1.04,'main'],
]}
let slices=[],service=[]
globalThis.watchService=(name,fn,args)=>{
  const t=args[0].t,from=t.pos.length/3,tris=t.idx.length/3
  fn(...args)
  service.push({name,from,to:t.pos.length/3,n:t.idx.length/3-tris})
}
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
 if(url===new URL('citykit/fitout/passReturn.ts',root).href){
   let source=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   for(const name of ['crockery','curtain','drums','steriliser','separator','bath']){
     const repl=source.replace('function '+name+'(', 'function actual_'+name+'(')
     assert.notEqual(repl,source)
     source=repl+'\nfunction '+name+'(...args){globalThis.watchService("'+name+'",actual_'+name+',args)}\n'
   }
   return {...f,source}
 }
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
const {courtPlan}=await library('fitout/courtWalk.ts')
const {casePlan}=await library('fitout/supportsCase.ts')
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
let cases=0,fit=0,newFaces=0,anchors=0
for(const theme of themes)for(const [,,f,k] of entries.slice(0,1))for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[];service=[]
 addressModel(w,theme,f,k,lod)
 const all=done()
 const [u,v,height]=dimensions(f,k)??dimensions(f,0)
 const total=slices.reduce((s,[,,n])=>s+n,0)
 if(lod!==2||!active(theme,f)){
   if(total||service.length)issue('distant template changed',total)
   continue
 }
 if(!total){issue('missing package');continue}
 if(sharp){
   for(const [eye,target,fov,kind] of poses[f]){
     const key='rangehood-'+theme+'-'+f+'-'+kind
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
   if(p.new && (p.low[1]<-1e-5||p.high[1]>6.195||p.low[0]<-5.479||p.high[0]>5.479||p.low[2]<-19.89||p.high[2]>18.599))issue('envelope',label(p),[u,v,height])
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
 // Verify an actual shared saddle with the previously installed
 // extraction trunk. Contact with a background wall cannot pass this.
 const feed=added.find(p=>p.high[0]>-3.007&&p.high[0]<-3.005&&p.low[1]>5.77&&p.low[1]<5.79)
 const duct=collision.find(q=>!q.new&&q.low[1]>5.53&&q.low[0]<-3.1&&
   q.high[0]>-2.48&&q.low[2]<-10&&q.high[2]>10)
 if(!feed||!duct||!feed.tris.some(t=>duct.tris.some(u=>contact(t,u))))
   issue('branch missed trunk',feed&&label(feed),duct&&label(duct))
 const largest=10980
 const assembled=g.idx.length/3
 const indirect=Boolean(sharp)&&process.env.INDIRECT==='1'
 const pos=indirect?Float32Array.from(g.pos):undefined
 const {data,panel}=inspectSite(w,added,slices,theme,issue,tag)
 if(indirect){
   for(const [eye,target,fov,kind] of poses[f].slice(0,2)){
     const key='warmth-'+theme+'-'+f+'-'+kind
     const img=await plate({g:{idx:data.indices,pos,tint:data.color},eye,target,fov,key,panel})
     await sharp(img).jpeg({quality:95}).toFile(key+'.jpg')
   }
 }
 // Baselines measured in kerbrinseunits29 from the released drawings.
 // Only crockery, curtain and the roller bed can use the new allowance.
 const [priorTris,priorVertices]={alpine:[602,1024],ice:[436,800],badlands:[662,1080]}[theme]
 const priorMachine={alpine:778,ice:166,badlands:732}[theme]
 const activeMachine={alpine:'bath',ice:'steriliser',badlands:'separator'}[theme]
 const machine=service.find(s=>s.name===activeMachine)
 const original=service.filter(s=>['crockery','curtain','drums'].includes(s.name))
 const addedTriangles=original.reduce((n,s)=>n+s.n,0)-priorTris
 const addedVertices=original.reduce((n,s)=>n+s.to-s.from,0)-priorVertices
 assert.equal(service.length,4);assert.equal(original.length,3);assert(machine)
 const increment=machine.n-priorMachine
 const count=machine.to-machine.from
 if(total-addedTriangles-increment>largest)issue('original scope mass',total-addedTriangles-increment,largest)
 if(increment>1800||increment<350||count>4300)issue('machine budget',increment,count)
 console.log(tag,'machine',JSON.stringify({machine,priorMachine,increment,count,portion:increment/assembled}))
 for(let i=machine.from;i<machine.to;i++){
   if(panel[4*i]!==-2||panel[4*i+1]>0||panel[4*i+2]===70)issue('machine lamp contract',i)
 }
 if(addedTriangles>4000||addedVertices>3000||addedTriangles<1200)
   issue('scullery budget',addedTriangles,addedVertices)
 console.log(tag,'increment',JSON.stringify({addedTriangles,addedVertices,service}))
 console.log(tag,slices.length,'zones,',total,'extra of',assembled,'triangles,',attachments,'independent bearings')
 anchors+=attachments
 cases++;fit+=added.length
}
if(themes.some(t=>t==='alpine'||t==='badlands'))assert(cases>0&&newFaces>0)
console.log({cases,fit,newFaces,anchors,issues:flags.size})
for(const s of [...flags].slice(0,240))console.log(s)
if(flags.size)process.exitCode=1


// Test the original door, existing glass, hanging shop identities and
// every working aperture after rotation. Only new surfaces can occlude.
function inspectSite(w,parts,ranges,theme,issue,tag){
 const b=address(w,theme,2,2),plan=courtPlan(b)
 const {pos,finish}=w.g
 let area=0,obstacles=0
 const faces=[]
 for(const p of parts){
   if(p.high[1]<=.02001){
     for(const {n} of p.tris)if(n[1]<0)area-=n[1]*.5
   }else{
     const branch=p.low[1]>5.77&&p.high[0]<=-3.005&&p.low[2]>.39&&p.high[2]<1.201
     if(p.low[0]<3.2&&p.high[0]>-3.2&&!branch)issue('in walking route',label(p))
     if(p.high[1]>.31&&(p.low[2]<plan.lo-.001||p.high[2]>plan.hi+.001))issue('outside return',label(p))
     if(p.high[2]>plan.door-1.777&&p.low[1]<2.29)issue('door route',label(p))
     faces.push(...p.tris)
     obstacles++
   }
 }
 const full=8.264*(b.front-b.back-2*3.296+2*.307)
 if(Math.abs(area-full)>.001)issue('covered area',area,full)
 let rays=0
 function test(origin,target,kind){
   const dir=sub(target,origin)
   rays++
   for(const {a,b,c,low,high} of faces){
     if(low[1]>Math.max(origin[1],target[1])||high[1]<Math.min(origin[1],target[1]))continue
     const v=sub(c,a),u=sub(b,a),h=cross(dir,v),det=dot(u,h)
     if(Math.abs(det)<1e-9)continue
     const t=sub(origin,a),x=dot(t,h)/det
     if(x<0||x>1)continue
     const m=cross(t,u),e=dot(m,dir)/det
     if(e<0||x+e>1)continue
     const q=dot(m,v)/det
     if(q>.00001&&q<.99999){issue('occluded',kind,fmt(origin),fmt(target),fmt(a));break}
   }
 }
 for(const s of [-1,1]){
   const mark=casePlan(b,plan.wide,s,b.plan.hall[s<0?0:1],true)
   for(const off of [-2.479,0,2.479]){
     for(const h of [.53,1.096,1.65,2.327,3.03])for(let i=-5;i<=5;i++){
        const z=plan.display+i*1.082
        test([s*.76,1.65,z+off],[s*4.273,h,z],'shop glass')
     }
     for(const h of [.199,.993,1.732,2.236])for(let j=-2;j<=2;j++){
        const z=plan.door+j*.644
        test([s*.76,1.65,z+off],[s*4.943,h,z],'entrance')
     }
     for(const h of [-.5,0,.5])for(let j=-5;j<=5;j++){
        const z=plan.display+s*mark.x+(mark.size-.733)*j*.1
        test([s*.61,1.65,plan.display+off],[s*(b.side-mark.z-.023),mark.y+h*mark.type,z],'shop sign')
     }
   }
 }
 let apertures=0
 const visible=(p,limit=.00021)=>{
   let n=0
   for(let i=0;i<pos.length;i+=3){
     if(finish[2*i/3+1]!==70)continue
     if(Math.abs(pos[i]-p.x)>limit||Math.abs(pos[i+1]-p.y)>.00021||Math.abs(pos[i+2]-p.z)>limit)continue
     n++
   }
   return n
 }
 for(const p of plan.roof){
   if(!visible({x:p.x+1.264,y:p.y,z:p.z+.0765}))issue('roof optical drift',p.z)
   else apertures++
 }
 for(const [i,p] of plan.lamps.entries()){
   const t=i<4?[.005,.819,.005,.922][i]:p.up?p.half/.892+.075:1.241
   if(!visible(p,t))issue('optical drift',i,JSON.stringify(p))
   else apertures++
 }
 // The original task-light outlets and both new switch lenses must
 // be exposed at the intended stations. No emissive material hidden
 // behind the parts can make up the required count.
 const levers=[[3.941+.238,1.139,.332,.322],[5.487-.021,1.779,-.5495,.234]]
 for(const [u,y,d,width] of levers){
   const point={x:d+.009-b.side,y:y+.012,z:plan.station-u-width*.5}
   if(visible(point)!==1)issue('unseated lamp',point.x,point.y,point.z)
 }
 const base=ranges[0][0],signed=pos.slice(3*base,3*ranges.at(-1)[1])
 const prep=prepareWorks(w,false,true)
 let next
 do { next=prep.next() }while(!next.done)
 const {panel}=next.value
 let hot=0,cool=0,peak=0,litFloor=0,day=0
 for(const [begin,end] of ranges)for(let i=begin;i<end;i++){
   if(panel[4*i+2]===70){day++;continue}
   if(panel[4*i]!==-2)issue('shelter',i)
   const gain=panel[4*i+1]
   if(!Number.isFinite(gain))issue('nonfinite',i)
   if(gain<0)hot++
   if(gain>0)cool++
   if(gain&&signed[(i-base)*3+1]<.021){
     peak=Math.max(peak,Math.abs(gain))
     litFloor++
   }
 }
 if(hot<200||cool<200||peak<.08||peak>.60||litFloor<300||day!==40)issue('transfer',hot,cool,peak,litFloor,day)
 console.log(tag,{area,apertures,hot,cool,peak,litFloor,day,obstacles,rays})
 return next.value
}
