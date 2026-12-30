// Hosted Node 24. Exact street datum, first-hit and bearing contact audit for the estate end returns.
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
const marks={eaveLeg:["eaveLeg"],eaveApron:["eaveApron"]}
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
 const g=name==="eaveLeg"?args[0].g:args[0].t,low=g.pos.length/3,i=g.idx.length
 fn(...args)
 if(g.idx.length>i)slices.push([low,g.pos.length/3,(g.idx.length-i)/3,name])
}
const {drawStreet}=await library('../view/streetModels.ts')
const {building,address}=await library('../urban/chart.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
hook.deregister()
const planPath=process.argv[2]
const points=[
 {theme:'badlands',wi:931,lot:10347,family:17,lod:1,name:'vesper',from:[869.390743530379,432.6784586,-6017.715643184189],at:[865.5298660742304,432.70423999999997,-6014.945033248433],fov:.8853715777941633},
 {theme:'badlands',wi:424,lot:4909,family:143,lod:2,name:'nami',from:[627.6573965246713,361.384868,5722.558586934958],at:[628.07443572168,360.88436,5727.578943412119],fov:.821912561660654},
 {theme:'ice',wi:1326,lot:15613,family:17,lod:1,name:'ordo',from:[-897.8135267070953,361.0493518,-6199.579179503695],at:[-899.6427737109599,360.88436,-6205.476174907222],fov:0.6645384999844482}
]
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
for(const theme of themes)for(const family of [17,143,16,35,45])for(const level of [0,1,2]){
 if(!level&&family!==17&&family!==143)continue
 const variant=family===35?1:0
 const l=clients[estateIndex(family)],u=l.size[0]-.6,seat=l.size[1]-2.85
 const tag=[theme,family,variant,level].join('/'),issue=(...a)=>flags.add(tag+' '+a.join(' '))
 const w=new Works(),g=w.g,done=capture(w),added=[]
 slices=[];cases++
 drawStreet(w,{theme,family,variant,level})
 const all=done()
 if(level===0){if(slices.length)issue('distant change');continue}
 const focus=family===17||family===143
 let legs=0,aprons=0,total=0,n=0
 for(const [,,cost,kind] of slices){
   if(kind==='eaveLeg')legs+=cost
   if(kind==='eaveApron'){aprons+=cost;n++}
   total+=cost
 }
 if(focus&&(!legs||family===17&&!n))issue('no shaft or apron')
 if(legs>(level===2?860:325)||aprons>(level===2?420:144)*n)issue('cost',legs,aprons,n)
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
   const role=slices.find(([a,b])=>p.start<b&&p.end>a)?.[3]
   const v0=z-seat,v1=Z-seat
   const inside=Math.min(Math.abs(x),Math.abs(X)),outside=Math.max(Math.abs(x),Math.abs(X))
   if(!Number.isFinite(x+y+z+X+H+Z)||y<.001||H>5.002||outside>u-.13)issue('outside reveal',label(p))
   if(role==='eaveLeg'){
     const d=l.use===0?.1295:0
     if(inside<u-1.394||v0<d-.06||v1>d+.531)issue('return',label(p))
   }else if(role==='eaveApron'){
     if(l.use||inside<5.94||outside>u-2.964||v0<.517||v1>1.804||
        H>.943&&y<3.361)issue('blocked door or glazing',label(p))
   }else issue('uncaptured',label(p))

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


 console.log(tag,l.name,'legs',legs,'aprons',aprons,n,'total',total,'of',g.idx.length/3,'connected',attachments)
 if(!focus)continue
 for(const p of poses)if(p.family===family&&p.lod===level&&p.theme===theme){
   await plate({...p,g,key:'against-'+p.name})
   views++
 }
 if(level===2){
   const x=-u+1.3
   await plate({g,eye:[x+.32,1.656,seat+5.126],target:[x+.123,2.331,seat+.25],fov:1.084,key:'foot-'+theme+'-'+family})
   if(family===17)await plate({g,eye:[x+5.01,1.52,seat+5.882],target:[x+9.61,2.317,seat+.706],fov:.99,key:'ledge-'+theme})
 }
}
if(views!==poses.length||!newFaces)flags.add('incomplete coverage')
console.log({cases,views,newFaces,issues:flags.size})
console.log([...flags].slice(0,32))
if(flags.size)process.exitCode=1
