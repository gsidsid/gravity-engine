// Hosted Node 24. Exact street datum, first-hit and bearing contact audit for the cross-street reveals and tower bays.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=1456,height=819
const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
const at=(p,j)=>p.slice(j*3,j*3+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
let slices=[],newFaces=0,cases=0
const marks={eaveJamb:['eaveCheek','eaveJamb'],eaveSocket:['eaveSocket'],eaveLintel:['eaveLintel']}
let issue
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 for(const [file,names] of Object.entries(marks)){
   if(url!==new URL('citykit/fitout/'+file+'.ts',root).href)continue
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
 const [frame,q,e,h,service]=args
 const g=name==='eaveCheek'?frame.d.t:name==='eaveLintel'?frame.g.g:frame.t
 const start=g.pos.length/3,i=g.idx.length
 fn(...args)
 if(g.idx.length===i)return
 slices.push([start,g.pos.length/3,(g.idx.length-i)/3,name])
 // Check the joinery where it was built, before the flank quarter turn.
 // The two signed tangents of the splayed door give its clear width.
 for(let j=start;j<g.pos.length/3;j++){
   const [x,y,z]=at(g.pos,j)
   if(!Number.isFinite(x+y+z)||y<.001)issue(name,'invalid vertex',fmt([x,y,z]))
   if(name==='eaveJamb'){
     if(Math.abs(x-q)>.499*e||z<-.031||z>.21||y>frame.h)issue('jamb envelope',fmt([x,y,z]))
   }else if(name==='eaveCheek'){
     if((x-h)*q<-.000001||z>=0||z<frame.z||y>frame.cap-.15)issue('door tangent',fmt([x,y,z]))
   }else if(name==='eaveSocket'){
     const [, ,d]=frame.at(0,0,0)
     if(Math.abs(x-q)>.915||z-d>1.019||z-d<-.52||y>h)issue('wider than heel',fmt([x,y,z]))
   }else{
     if(Math.abs(x-q)>h*.5||z-e<-.14||z-e>1.217||y>5.383)issue('fascia',fmt([x,y,z]))
     const sign=(frame.index+args[5])%2===0?1:-1
     const jx=q+sign*(h*.5-2.617)
     if(!service&&y<2.96&&Math.abs(x-jx)<1.11&&Math.abs(x-jx)>.085)
       issue('pinched aperture',fmt([x,y,z]))
   }
 }
}
const {drawStreet}=await library('../view/streetModels.ts')
const {building,address}=await library('../urban/chart.ts')
hook.deregister()
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
let live
if(process.argv[2]?.endsWith('.json')){
 const raw=JSON.parse(readFileSync(process.argv[2],'utf8')),city=raw.capital??raw.site?.capital??raw
 if(city.gate[6]===2&&themes.includes('ice')){
   const [x,z,,,y,,c,s,f]=building(city.wards[81],address(city,838))
   if(f!==62)throw Error('Ferry address mismatch')
   live={live:true,eye:bend([4453.815019176278,481.347242,-2016.6218144674099]),target:bend([4456.85853881624,480.70423999999997,-2011.288912476308]),fov:.6616049995268748,
      key:'ferry-336',project:([u,v,t])=>bend([x+c*u+s*t,y+v,z-s*u+c*t])}
 }
}
async function plate({g,eye,target,fov,key,live=false,project=p=>p}){
  const ss=1,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(project(at(g.pos,i)),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const role=slices.find(([s,e])=>j>=s&&j<e)?.[3]
    const tip=at(g.pos,j)
    const group=role?(tip[1]<1.31?1:tip[1]<3.454?2:3):0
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
  const hits=new Array(4).fill(0)
  for(const g of visible)hits[g]++
  console.log(key,hits.slice(1),through)
  if(hits[1]+hits[2]+hits[3]<(live?420:4800))flags.add(key+' small visible area '+hits)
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

let views=0
const choices=process.env.FAMILIES?.split(',').map(Number)??[62,75,143,17,55,64]
for(const theme of themes)for(const family of choices)for(const level of [0,1,2]){
 if(level===0&&family!==62)continue
 const tag=[theme,family,level].join('/')
 issue=(...a)=>flags.add(tag+' '+a.join(' '))
 const w=new Works(),g=w.g,done=capture(w),added=[]
 slices=[];cases++
 drawStreet(w,{theme,family,variant:0,level})
 const all=done()
 if(level===0){if(slices.length)issue('distant change');continue}
 const total={},capacity={eaveSocket:405,eaveJamb:62,eaveCheek:178,eaveLintel:219}
 for(const [,,cost,kind] of slices){
   total[kind]=(total[kind]||0)+cost
   if(cost>capacity[kind])issue('cost',kind,cost)
 }
 if(!total.eaveCheek||(level===1&&!total.eaveJamb))issue('missing surfaces')
 if(family>=52&&family<68&&level===1&&!total.eaveLintel)issue('missing doors')
 if(theme==='ice'&&family===62&&!total.eaveSocket)issue('missing heated column')
 for(const p of all){
   p.new=slices.some(([a,b])=>p.start<b&&p.end>a)
   p.root=p
   if(p.new){
     p.method='return.'+p.method
     added.push(p)
   }
   p.low.fill(Infinity);p.high.fill(-Infinity)
   for(let i=p.start*3;i<p.end*3;i++){
     p.low[i%3]=Math.min(g.pos[i],p.low[i%3])
     p.high[i%3]=Math.max(g.pos[i],p.high[i%3])
   }
   if(!p.new)continue
   const [x,y,z]=p.low,[X,H,Z]=p.high
   if(!Number.isFinite(x+y+z+X+H+Z)||y<.001||H>13)issue("extent",label(p))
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
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('return.'))issue('overlap',hit)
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

 console.log(tag,JSON.stringify(total),'total',g.idx.length/3,'connected',attachments)
 if(family===62&&level===1){
   if(live&&theme==='ice'){await plate({...live,g});views++}
   await plate({g,eye:[-63.47,1.67,12.21],target:[-53.217,2.119,11.404],fov:.856,key:'cross-'+theme})
   await plate({g,eye:[-56.991,1.624,35.877],target:[-50.603,2.712,22.198],fov:.76,key:'outer-'+theme})
 }
}
if(live&&choices.includes(62)&&views!==1)flags.add('absent replay')
console.log({cases,newFaces,views,issues:flags.size})
console.log([...flags].slice(0,35))
if(flags.size)process.exitCode=1
