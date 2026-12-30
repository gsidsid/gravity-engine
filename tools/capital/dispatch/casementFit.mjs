// Hosted Node 24. Production window survey, bearings, triangle cost and road-height screen capture.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const mission=process.argv[2]||''
const themes=mission.includes('spaceport')?['alpine']:mission.includes('snowport')?['ice']:mission.includes('dustport')?['badlands']:(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=1264,height=711
const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
const at=(p,j)=>p.slice(j*3,j*3+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
let slices=[],newFaces=0,cases=0
const roles={pressureBar:1,copingJoint:2,intake:3,movement:4}
const marks={'cladding/pressureJoint':['pressureBar','copingJoint','movement'],'stackskin/serviceIntake':['intake']}
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 if(url===new URL('citykit/stackskin/estateBays.ts',root).href){
   let src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const q=src.replace('const equipped = ', 'const equipped = !globalThis.plain && ')
   if(q===src)throw Error('No service bypass')
   return {...f,source:q}
 }
 for(const [file,names] of Object.entries(marks)){
   if(url!==new URL('citykit/'+file+'.ts',root).href)continue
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
 const g=args[0].site.g.g,low=g.pos.length/3,i=g.idx.length
 if(globalThis.plain) {
   if(name==='movement')return args[0].wall(...args.slice(1,6))
   if(name==='copingJoint')return false
   throw Error('uncoated control diverged')
 }
 const result=fn(...args)
 if(g.idx.length>i && !(name==='movement'&&g.idx.length-i===6))
    slices.push([low,g.pos.length/3,(g.idx.length-i)/3,name])
 return result
}
const {drawStreet}=await library('../view/streetModels.ts')
const {building,address}=await library('../urban/chart.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
hook.deregister()
const planPath=process.argv[2]
const points=[{"name":"sumi","from":[8637.452246294166,361.45274428,6448.490384563237],"at":[8635.333357036807,360.622712,6454.156699186604],"fov":0.640116268709156,"theme":"badlands","wi":3548,"lot":46146,"family":140,"lod":2},{"name":"sumi-profile","from":[8634.016809468892,361.27761272,6449.813592088769],"at":[8635.333357036807,360.622712,6454.156699186604],"fov":0.8413201072723709,"theme":"badlands","wi":3548,"lot":46146,"family":140,"lod":2},{"name":"sumi-tail","from":[8629.862935866724,361.90953071999996,6452.970347304946],"at":[8635.193260286234,360.622712,6454.233983728909],"fov":0.8352581521299529,"theme":"badlands","wi":3548,"lot":46146,"family":140,"lod":2},{"name":"lyric","from":[8637.452246294166,361.45274428,6448.490384563237],"at":[8635.333357036807,360.622712,6454.156699186604],"fov":0.640116268709156,"theme":"badlands","wi":3548,"lot":46147,"family":25,"lod":1}]
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
const poses=[]
if(planPath?.endsWith('.json')){
 const raw=JSON.parse(readFileSync(planPath,'utf8')),city=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][city.gate[6]]
 for(const p of points)if(p.theme===theme&&themes.includes(theme)){
   const {wi,lot}=p,w=city.wards[wi],[x,z,,,y,,c,s,f]=building(w,address(city,lot))
   if(f!==p.family||lot<w[8]||lot>=w[8]+w[9])throw Error('address '+lot)
   poses.push({...p,eye:bend(p.from),target:bend(p.at),live:true,
     project:([u,v,t])=>bend([x+c*u+s*t,y+v,z-s*u+c*t])})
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
    const group=roles[role]||0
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
  for(const g of visible)hits[g]++
  console.log(key,"pixels on bar, course, intake, joint",hits.slice(1),through)
  if(hits.slice(1).reduce((a,b)=>a+b,0)<(live?420:3600))flags.add(key+' small visible area '+hits)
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

const survey=w=>JSON.stringify([w.faces.map(({id,p,normal})=>[id,p,normal]),w.lamps])
let views=0,primary=0,maxIncrease=0,mapped=0
for(const theme of themes)for(const family of [140,25,42,166,17,21,35])for(const level of [0,1,2]){
 if(!level&&family!==140&&family!==25)continue
 const variant=0
 const l=clients[estateIndex(family)],[u,v,H]=l.size
 const tag=[theme,family,variant,level].join('/'),issue=(...a)=>flags.add(tag+' '+a.join(' '))
 const w=new Works(),g=w.g,control=new Works(),added=[]
 const args={theme,family,variant,level}
 globalThis.plain=true
 drawStreet(control,args)
 globalThis.plain=false
 const done=capture(w)
 slices=[];cases++
 drawStreet(w,args)
 const all=done()
 const delta=(g.idx.length-control.g.idx.length)/3
 const parts={}
 for(const [,,cost,role] of slices)parts[role]=(parts[role]||0)+cost
 if(!level&&(slices.length||delta))issue('distant asset changed')
 if((level===2&&delta>3200)||(level===1&&delta>870)||delta>control.g.idx.length/3*.068)issue('cost',delta,g.idx.length/3)
 if(survey(w)!==survey(control))issue('published glazing or lighting changed')
 if(!level)continue
 if(family===140&&theme==='badlands'&&(!parts.pressureBar||!parts.copingJoint||!parts.intake))issue('missing hero part')
 maxIncrease=Math.max(maxIncrease,delta)
 console.log(tag,l.name,'change',delta,'of',g.idx.length/3,parts)
 for(const p of all){
   const which=slices.find(([a,b])=>p.start<b&&p.end>a)
   p.new=!!which
   p.root=p
   if(!p.new)continue
   p.method='joint.'+which[3]+'.'+p.method
   added.push(p)
   const [x,y,z]=p.low,[X,h,Z]=p.high
   if(!Number.isFinite(x+y+z+X+h+Z)||y<5.99||h>H+.025||Math.max(-x,X)>u||Math.max(-z,Z)>v)
     issue('outside envelope',label(p))
   for(let i=p.start;i<p.end;i++){
     if(g.finish[2*i+1]===70)issue('new emitter',label(p))
     if(g.uv[i*2+1]>2)mapped++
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
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('joint.'))issue('overlap',hit)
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


 if(added.length&&!attachments)issue("no surveyed bearing")
 for(const p of poses)if(p.family===family&&p.lod===level&&p.theme===theme){
   await plate({...p,g,key:'profile-'+p.name})
   views++
 }
 if(level===2&&family===140){
   await plate({g,eye:[1.84,53.42,24.05],target:[-1.34,54.88,10.7],fov:.748,key:'plate-'+theme})
   primary++
 }
}
if(views!==poses.length||!primary||!newFaces||!mapped)flags.add('incomplete coverage')
console.log({cases,views,primary,newFaces,maxIncrease,mapped,issues:flags.size})
console.log([...flags].slice(0,32))
if(flags.size)process.exitCode=1
