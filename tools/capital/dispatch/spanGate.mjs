// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/spanGate.mjs seatplan/live.json
// Mounting and luminous clearances plus the original terrace cameras.
// Photos use family 99 k3 at Frost, 100 k3 at Range, 101 k3 at Copper.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {tri,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=1360,height=765
const ranges={alpine:[194,2244,100],ice:[201,1981,99],badlands:[1798,22763,101]}
const cameras={
 ice:[[-3955.7316,337.716,1278.9108],[-3974.7208593876835,338.776,1286.1473757031401]],
 alpine:[[-4631.356,361.716,-382.1578],[-4642.976580094275,362.776,-365.4868036808672]],
 badlands:[[7039.5293,409.716,650.1208],[7026.749557267337,410.776,665.920742268469]]
}
const poses={}
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const at=(p,j)=>p.slice(j*3,j*3+3)
let slices=[]
let original=false
const marks={spanLanding:['spanLanding'],spanApron:['spanApron']}
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 for(const [file,names] of Object.entries(marks)){
   if(url!==new URL('citykit/garages/'+file+'.ts',root).href)continue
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
 if(original)return
 const g=args[0].t,low=g.pos.length/3,i=g.idx.length
 fn(...args)
 if(g.idx.length>i)slices.push([low,g.pos.length/3,(g.idx.length-i)/3,name,i,g.idx.length])
}
const {garage}=await library('garages/index.ts')
const {salesGarage}=await library('garages/salesGarage.ts')
const {property}=await library('garages/parcel.ts')
const {fastCharge}=await library('mobility/marques/registry.ts')
hook.deregister()
const flags=new Set()
const planPath=process.argv[2]
if(planPath?.endsWith('.json')){
 const {address,building}=await library('../urban/chart.ts')
 const {garagePlot}=await library('garages/plan.ts')
 const raw=JSON.parse(readFileSync(planPath,'utf8'))
 const city=raw.capital??raw.site?.capital??raw
 const theme=['alpine','badlands','ice'][city.gate[6]]
 const [j,i,f]=ranges[theme],w=city.wards[j],q=garagePlot(city,w)
 if(!q||q.i!==i||q.family!==f||q.variant!==3)throw Error(theme+' garage address changed '+j+'/'+i)
 const [x,z,,v,y,,c,s]=building(w,address(city,i))
 const inverse=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
 const [eye,target]=cameras[theme].map(inverse)
 if(Math.hypot(...sub(eye,[4.186,1.716,v+q.edge+.837]))>.001)throw Error('eye '+fmt(eye))
 console.log('terrace',theme,j,i,fastCharge(theme,f),fmt(eye),fmt(target))
 poses[theme]=[eye,target]
}
async function plate({g,v,eye,target,fov,key,theme,live}){
  const ss=1,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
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
    const role=slices.find(([s,e])=>j>=s&&j<e)?.[3]
    const tip=at(g.pos,j)
    const lit=g.finish[2*j+1]===70
    const group=role==='spanLanding'?(tip[2]>v-1.97?1:2):role==='spanApron'?(tip[0]<-9?3:4):lit?5:0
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
  const hits=new Array(6).fill(0)
  for(const k of visible)hits[k]++
  const [,bearing,tray,ramp,entrance,lights]=hits
  console.log(key,{bearing,tray,ramp,entrance,lights,through})
  if(live&&(!lights||bearing+tray<220||entrance<90))flags.add(key+' low street exposure')
  if(!live&&bearing+tray+ramp+entrance<1450)flags.add(key+' no service relief')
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
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).jpeg({quality:92,chromaSubsampling:"4:4:4"}).toFile(key+'.jpg')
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


const label=p=>p.method+'('+p.low.map((m,k)=>((m+p.high[k])*.5).toFixed(3)).join(',')+')'
const near=(a,b)=>a.low.every((x,k)=>x<=b.high[k]+.000077&&b.low[k]<=a.high[k]+.000077)

const rootPart=p=>p.root===p?p:p.root=rootPart(p.root)
let newFaces=0,lumens=0,cases=0,portraits=0,baseVertices=0,mates=0
const hitsByGroup=new Map()
function prior(w,draw,issue){
  const ref=new Works(),a=ref.g,b=w.g
  original=true
  try{draw(ref)}finally{original=false}
  if(JSON.stringify(ref.lamps)!==JSON.stringify(w.lamps))issue('lamp changes')
  const bands=slices.slice().sort((a,b)=>a[0]-b[0])
  const first=bands[0][0],last=bands.at(-1)[1],removed=last-first
  if(removed!==bands.reduce((p,[a,b])=>p+b-a,0))issue('unexpected insert')
  if(a.pos.length/3+removed!==b.pos.length/3)issue('host count')
  else {
    for(const [key,n] of [['pos',3],['uv',2],['norm',3],['finish',2],['tint',4]]) {
      const u=a[key],v=b[key]
      for(let i=0;i<u.length;i++){
        if(u[i]!==v[i+(i<n*first?0:n*removed)]){issue('host '+key,i);break}
      }
    }
    const start=bands[0][4],skip=bands.at(-1)[5]-start
    if(a.idx.length+skip!==b.idx.length)issue('index count')
    else for(let i=0;i<a.idx.length;i++){
      const left=a.idx[i],right=b.idx[i+(i<start?0:skip)]
      if(left!==right-(right<last?0:removed)){issue('index '+i);break}
    }
    baseVertices+=a.pos.length/3
  }
}
for(const theme of themes)for(const f of [99,100,101])for(const k of [1,2,3])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w),draw=q=>k===1?garage(q,theme,f,lod):salesGarage(q,theme,f,lod,k)
 slices=[]
 draw(w)
 const all=done(),{v}=property(f)
 cases++
 if(!lod){if(slices.length)issue('distant changes');continue}
 if(slices.length!==2){issue('missing stations',slices.length);continue}
 const cost=Object.fromEntries(slices.map(([,,n,name])=>[name,n]))
 const count=cost.spanLanding+cost.spanApron
 if(!count||count>(lod===1?500:4000))issue('budget',count)
 if(k===3&&f===ranges[theme][2]) {
   prior(w,draw,issue)
   console.log(tag,cost,count,'of',g.idx.length/3)
   const [eye,target]=poses[theme]||[[4.186,1.716,v+13.837],[-8.51,2.776,v-2.034]]
   const views=[['street',eye,target,1.018,true]]
   if(lod===2)views.push(
     ['landing',[2.133,2.717,v+9.482],[-.339,6.851,v-1.715],.517],
     ['bearing',[.031,4.814,v+4.507],[2.993,7.485,v-.889],.485],
     ['canopy',[1.543,5.617,v-.479],[-.487,8.243,v-5.749],.804],
     ['apron',[1.242,1.811,v+.196],[-.349,3.103,v-3.187],.896],
     ['ramp',[-13.428,1.736,v+.81],[-14.23,3.873,v-2.682],.79])
   for(const [kind,from,at,fov,live] of views){
     await plate({g,v,eye:from,target:at,fov,key:['spanGate',theme,kind,lod].join('-'),theme,live})
     portraits++
   }
 }
 const added=[]
 for(const p of all){
   p.new=slices.find(([a,b])=>p.start<b&&p.end>a)?.[3]
   p.root=p
   if(!p.new)continue
   added.push(p)
   p.method=p.new+'.'+p.method
   const [x,y,z]=p.low,[X,H,Z]=p.high
   if(!Number.isFinite(x+y+z+X+H+Z))issue('nonfinite',label(p))
   if(p.new==='spanLanding'){
     if(x< -3.98||X>3.89||z<v-11.144||Z>v-.083||y<5.995||H>8.79)issue('deck reserve',label(p))
     if(y<7.407&&(z<v-1.423||Math.min(Math.abs(x),Math.abs(X))<3.035))issue('upright reach',label(p))
     if(y<8.042&&z<v-2.041)issue('deck circulation',label(p))
   }else if(x<-9){
     if(x< -17.79||X> -10.726||z<v-2.439||Z>v-1.264||y<4.035||H>4.47)issue('shutter clearance',label(p))
   }else if(x< -2.782||X>2.782||z<v-7.4||Z>v-.863||y<3.3845||H>3.684)issue('underpass headroom',label(p))
   for(let i=p.start;i<p.end;i++) {
     const stock=g.finish[2*i+1]
     if(stock===70||stock===71||stock>=90||stock<64)issue('wrong stock',stock,label(p))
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
 for(const hit of skins({pos:g.pos,idx},collision))if(hit.includes('spanLanding.')||hit.includes('spanApron.'))issue('overlap',hit)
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

 function obstructs(from,to){
   const d=sub(to,from)
   for(const p of added){
     if(p.low.some((a,i)=>a>Math.max(from[i],to[i])||p.high[i]<Math.min(from[i],to[i])))continue
     if(p.tris.some(({a,b,c})=>{const t=ray([a,b,c],from,d);return t>0&&t<=1}))return p
   }
 }
 mates+=attachments
 if(attachments<3)issue('few attachment points',attachments)
 function inspect(name,from,to){
   const clipped=obstructs(from,to)
   if(clipped)issue('occulted',name,label(clipped),fmt(from),fmt(to))
   hitsByGroup.set(name,(hitsByGroup.get(name)||0)+1)
   lumens++
 }
 for(const eye of [[4.186,1.716,v+13.837],[.151,1.518,v+8.819],[-4.78,1.735,v+14.19]]){
   for(let j=-6;j<=6;j++)
     inspect('crossbeam',eye,[.744+j*.266,8.051,v-1.706])
   if(lod===2)for(const x of [-3.434,3.402])for(const y of [6.615,7.033,7.465])
     for(const a of [-.037,0,.037])inspect('upright',eye,[x+a,y,v-.361])
   for(let j=-6;j<=6;j++)inspect('throughway',eye,[j*.337,3.384,v-1.32])
 }
 for(const h of [1.181,1.73,2.22])for(const x of [-2.06,.104,2.36]){
   for(const k of [-1,1]){
     const eye=[x-14.26,h,v+4.163],q=k*1.557-14.26
     for(const a of [-.577,-.267,0,.267,.577])inspect('approach',eye,[q+a,4.108,v-2.337])
   }
   for(let j=0;j<5;j++)inspect('passage',[x,h,v-4.787],[x*.84,3.384,(v-1.32)*(1-.5*j)])
 }
 for(let j=-7;j<=7;j++)for(const y of [5.704,6.817,7.247])
   inspect('centre',[j*.218,y,v+.026],[j*.218,y,v-6.37])
 for(const src of w.lamps) {
   const [x,y,z]=src.at
   if(y!==7.911&&y!==3.331)continue
   for(const a of [-1.14,0,1.14])inspect('light cone',src.at,[x+a,y<4?.04:4.2,z-.688])
 }
}
console.log({cases,newFaces,mates,lumens,baseVertices,portraits,rays:Object.fromEntries(hitsByGroup),issues:flags.size})
for(const line of [...flags].slice(0,72))console.log(line)
if(flags.size)process.exitCode=1
