// Hosted passage fixture. Pass optional live.json for exact garage addresses.
// PLATES=1 also exports a small visual proof. Pixel counts are always checked.
import {readFileSync} from 'node:fs'
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??728),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
let slices=[]
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 for(const name of ['passagePlant','chargeReturn']){
   if(url!==new URL('citykit/garages/'+name+'.ts',root).href)continue
   const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
   const edit=src.replace('export function '+name+'(', 'function cast_'+name+'(')
     .replace('  standpipe(b)\n','  globalThis.cutStart=b.t.pos.length/3;standpipe(b);globalThis.cutEnd=b.t.pos.length/3;\n')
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
const {garageBoxes}=await library('garages/contacts.ts')
const {sideDoor}=await library('garages/salesPlan.ts')
const {property}=await library('garages/parcel.ts')
hook.deregister()
function clips(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((x>=0)!==(y>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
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

const flags=new Set()
const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,v,eye,target,fov,key,kind}){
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
    const group=!fitted?0:tip[1]>=3.36?1:v-tip[2]<15.2?2:3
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
      visible[index]=group
      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const hits=[0,0,0,0]
  for(const id of visible)hits[id]+=1/(ss*ss)
  const [,overhead,pump,wall]=hits
  console.log(key,{overhead,pump,wall,through})
  if(kind==='head'&&overhead<width*height*.008)flags.add(key+' ceiling occlusion')
  if((kind==='entry'||kind==='head')&&pump<width*height*.001)flags.add(key+' riser out of view')
  if(kind==='station'&&(pump<width*height*.14||through?.[0]!=='new'))flags.add(key+' riser behind wall')
  if(kind==='relay'&&(wall<width*height*.012||through?.[0]!=='new'))flags.add(key+' cabinet behind wall')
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
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).jpeg({quality:87}).toFile(key+'.jpg')
}


// Matched by tunnelViews.mjs against each original terrace pose.
// Sales k3 has an occupied glazed bay on the other side of the wall.
const addresses={alpine:[194,2244,100],ice:[201,1981,99],badlands:[1798,22763,101]}
const planPath=process.argv[2]
if(planPath?.endsWith('.json')){
 const {address,building}=await library('../urban/chart.ts')
 const {garagePlot}=await library('garages/plan.ts')
 const raw=JSON.parse(readFileSync(planPath,'utf8'))
 const city=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][city.gate[6]]
 const [j,i,f]=addresses[theme],w=city.wards[j],q=garagePlot(city,w)
 if(!q||q.i!==i||q.family!==f||q.variant!==3)throw Error(theme+' garage address changed '+j+'/'+i)
 const [x,z,,v,y,,c,s]=building(w,address(city,i))
 const hit=[x+.824*c+(v-.39)*s,y+1.689,z+(v-.39)*c-.824*s]
 const target={alpine:[-4644.1666,361.689,-375.11514],ice:[-3970.30579,337.689,1277.76955],
  badlands:[7026.59129,409.689,656.92663]}[theme]
 const miss=Math.hypot(...sub(hit,target))
 if(miss>.001)throw Error(theme+' entry transform '+miss)
 console.log('confirmed #332 entrance',{theme,j,i,f,miss})
}
let cases=0,newFaces=0,doorways=0,lamps=0,dryStocks=0,views=0
for(const theme of themes)for(const f of [99,100,101])for(const k of [1,2,3])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 if(k===1)garage(w,theme,f,lod)
 else salesGarage(w,theme,f,lod,k)
 const all=done(),{u,v,h}=property(f)
 const stock=new Float32Array(g.pos.length/3*4)
 w.chartStock?.(g.pos,stock)
 for(const [a,b,,name] of slices)for(let j=a;j<b;j++){
   if(stock[4*j]!==-2)issue('uncovered',name)
   dryStocks++
 }
 const returns=slices.filter(a=>a[3]==='chargeReturn')
 if(returns.length!==1)issue('missing dry return')
 slices=slices.filter(a=>a[3]==='passagePlant')
 cases++
 if(!lod){
   if(slices.length)issue('LOD0 plant')
   continue
 }
 if(slices.length!==1){issue('missed services');continue}
 const total=24+slices[0][2] // two extra returns cast around the cut-out
 if(total>[0,304,2890][lod])issue('budget',total)
 const fixtures=all.filter(p=>Math.abs(p.high[0]-2.0595)<1e-5&&Math.abs(p.low[1]-3.3845)<1e-5)
 if(fixtures.length!==5)issue('strip missing',fixtures.length)
 const rgb={alpine:0xbadadc,ice:0xe4eff0,badlands:0xffe5c5}[theme]
 for(const p of fixtures){
   const tint=g.tint.slice(4*p.start,4*p.start+3).reduce((x,c)=>x*256+Math.round(c*255),0)
   if(tint!==rgb)issue('strip colour',tint.toString(16))
 }
 const sources=w.lamps.filter(p=>p.at[0]===0&&p.at[1]===3.331)
 if(sources.length!==(lod===2?3:0))issue('source count')
 for(const p of sources)if(p.mode!==-1||p.size!==1.786||p.color!==rgb||
   ![-v+1.32,0,v-1.32].includes(p.at[2]))issue('source mismatch',JSON.stringify(p))
 const [j,i,live]=addresses[theme]
 if(k===3&&lod===2&&f===live){
   const poses=[
    [[.824,1.689,v-.39],[-3.468,1.66,v-6.071],.723,'entry'],
    [[1.244,1.632,v+2.112],[-2.078,3.437,v-4.583],.697,'head'],
    [[-.884,1.58,v-13.2],[-3.391,1.232,v-(f===101?12.563:13.759)],1.048,'station'],
    [[.02,1.627,v-12.4],[3.3,2,v-16.066],.843,'relay']
   ]
   console.log(theme,'#332 throughway',j,i)
   for(const [eye,target,fov,kind] of poses){
     await plate({g,v,eye,target,fov,kind,key:'passage-'+theme+'-'+kind});views++
   }
 }
 const added=[]
 for(const p of all){
   p.new=slices.some(([a,b])=>p.start<b&&p.end>a)
   p.root=p
   if(p.new){
     p.method='plant.'+p.method
     added.push(p)
   }
   p.low.fill(Infinity);p.high.fill(-Infinity)
   for(let i=p.start*3;i<p.end*3;i++){
     p.low[i%3]=Math.min(g.pos[i],p.low[i%3])
     p.high[i%3]=Math.max(g.pos[i],p.high[i%3])
   }
   if(!p.new)continue
   const [x,y,z]=p.low,[X,H,Z]=p.high
   if(!Number.isFinite(x+y+z+X+H+Z)||x< -4.034||X>3.497||y<.005||H>3.684||z< -v||Z>v)issue('envelope',label(p))
   // The cast-in valve occupies one cut-out. The long chase also keys
   // into the west side, but only by 38 mm, in the rear rail contract.
   p.riser=p.start>=globalThis.cutStart&&p.end<=globalThis.cutEnd
   if(p.riser&&(v-Z<11.71||v-z>15.15))issue('unleased riser',label(p))
   if(!p.riser&&(x< -3.385||X>3.385)&&
      (x< -3.423||X>3.423||y<1.29||v-Z<15.34||v-z>v*2-1.37))issue('unleased wall equipment',label(p))
   if(y<3.36&&x<3.38&&X> -3.38){
     if(v-Z<15.34||Math.min(Math.abs(x),Math.abs(X))<3.288)issue('public way or cross door',label(p))
   }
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
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('plant.'))issue('overlap',hit)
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

 // Probe the signed walk, the EV operator cross path and both payment
 // porches including the showroom side access with the real boxes.
 const survey=Array.from(garageBoxes([0,0,u,v,0,h,1,0,f],true,k),o=>o.box)
 function clear(name,l,r,d,e,h=2.28){
   const box=[[l,r],[.119,h],[v-e,v-d]]
   for(const p of added){
     if(box.some(([x,X],i)=>p.low[i]>X||p.high[i]<x))continue
     if(p.tris.some(({a,b,c})=>clips([a,b,c],box)))issue(name,label(p))
   }
   for(const [x,z,a,b,y,H] of survey){
     if(y>h||y+H<.119||x-a>r||x+a<l||z-b>v-d||z+b<v-e)continue
     issue(name,'survey',fmt([x,z,a,b,y,H]))
   }
   doorways++
 }
 clear('public way',-3.28,3.28,0,v*2,3.356)
 clear('EV',-4.764,-.15,1.214,2.854)
 clear('ticket',.12,6.152,1.411,2.815)
 if(k!==1)clear('salon',.05,7.516,sideDoor-1.143,sideDoor+1.143)
 for(const z of [-v+1.32,(-v+1.32)/2,0,(v-1.32)/2,v-1.32]){
   const lamp=fixtures.find(q=>Math.abs(q.low[2]+.1055-z)<1e-5)
   if(!lamp||g.finish[lamp.start*2+1]!==70)issue('lens',z)
   for(const x of [-2.03,0,2.03])for(const eye of [[2.912,1.18,v+9.183],[-3.247,1.76,-v+.4],[3.18,1.486,z-.449]]){
     const dest=[x,3.3839,z],dir=sub(dest,eye)
     for(const p of added){
       if(p.low.some((a,i)=>a>Math.max(eye[i],dest[i])||p.high[i]<Math.min(eye[i],dest[i])))continue
       if(p.tris.some(({a,b,c})=>{const t=ray([a,b,c],eye,dir);return t>=0&&t<=1}))issue('screened lens',label(p))
     }
     lamps++
   }
 }
 const cut=added.filter(p=>p.riser&&p.high[0]<-3.38)
 if(cut.length<(lod===1?6:16)||Math.min(...cut.map(p=>p.low[0]))> -3.971)issue('missing socket')
 if(attachments<2)issue('mount count',attachments)
 const heads=added.filter(p=>Math.abs(p.low[1]-3.38)<.0001)
 if(heads.length!==(lod===2?8:0))issue('sprinkler heads',heads.length)
 if(k===3)console.log(tag,'triangles',total,'of',g.idx.length/3,'ties',attachments,'socket',cut.length)
}
console.log({cases,newFaces,doorways,lamps,dryStocks,views,issues:flags.size})
console.log([...flags].slice(0,40))
if(flags.size||!cases||views!==themes.length*4)process.exitCode=1
