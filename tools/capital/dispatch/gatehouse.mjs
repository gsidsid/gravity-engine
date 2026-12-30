// Hosted: optional city plan argument, PLATES=1 writes two small crops.
// Compare the sightlines at the same camera used in flight 338.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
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
const marks={portal:['exitSpan','levelLight'],identity:['chargerMark','vacancy']}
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
 const g=args[0].t,low=g.pos.length/3,i=g.idx.length
 fn(...args)
 if(g.idx.length>i)slices.push([low,g.pos.length/3,(g.idx.length-i)/3,name])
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
 console.log('#338',theme,j,i,fastCharge(theme,f),fmt(eye),fmt(target))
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
    const lit=g.finish[2*j+1]===70,front=g.norm[j*3+2]>.998
    const group=role==='chargerMark'?(lit&&front&&Math.abs(v-tip[2]-.009)<1e-4?
      (theme==='ice'&&tip[0]<-8.8?6:1):7):
      role==='exitSpan'?(lit&&front?2:8):
      role==='vacancy'?(lit&&front?3:0):
      role==='levelLight'&&lit?4:
      lit&&front&&tip[0]>5.31&&tip[0]<5.8&&tip[1]>3.25&&tip[1]<3.5?5:0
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
  const hits=new Array(9).fill(0)
  const name=[Infinity,-Infinity,Infinity,-Infinity]
  let pole=0
  for(let i=0;i<w*h;i++){
    const n=visible[i]
    hits[n]++
    if(n!==1)continue
    const x=i%w,y=Math.floor(i/w)
    name[0]=Math.min(name[0],x);name[1]=Math.max(name[1],x)
    name[2]=Math.min(name[2],y);name[3]=Math.max(name[3],y)
    // Frost's steel pole and sign band in the actual 1360x765 frame.
    // Conservatively cover the whole observed silhouette in front
    // of the charging name. Do not render a new pole in the test.
    if(live&&theme==='ice'&&((x>=623&&x<=655&&y>260&&y<380)||
        (x>=633&&x<=704&&y>=268&&y<=282)))pole++
  }
  const [,brand,way,count,light,pay,seal,field,grille]=hits
  console.log(key,{brand,way,count,light,pay,seal,field,grille,pole,name,through})
  if(brand<50||way<11)flags.add(key+' hierarchy '+brand+'/'+way)
  if(live&&(pole||!light||!count||!field||!grille))flags.add(key+' sightline '+pole)
  if(!live&&!pay)flags.add(key+' missing payment')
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

function ray([a,b,c],p,d){
  const u=sub(b,a),v=sub(c,a),t=sub(p,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-12)return
  const X=dot(t,k)/det
  if(X< -1e-9||X>1+1e-9)return
  const q=cross(t,u),Y=dot(d,q)/det
  if(Y< -1e-9||X+Y>1+1e-9)return
  return dot(v,q)/det
}


let cases=0,backs=0,strips=0,eyes=0
for(const theme of themes)for(const f of [99,100,101])for(const k of [1,2,3])for(const lod of [0,1,2]){
 const tag=[theme,f,k,lod].join('/')
 const issue=(...args)=>flags.add(tag+' '+args.join(' '))
 const w=new Works(),g=w.g,done=capture(w)
 slices=[]
 if(k===1)garage(w,theme,f,lod)
 else salesGarage(w,theme,f,lod,k)
 const all=done(),{u,v}=property(f)
 cases++
 if(!lod){if(slices.length)issue('distant change');continue}
 const fit=new Set(),roles={}
 const housing=[],caps=[]
 for(const [start,end,cost,name] of slices)roles[name]=(roles[name]||0)+cost
 let triCost=0
 for(const n of ['chargerMark','exitSpan','vacancy','levelLight']){
   if(!roles[n])issue(n+' not drawn')
   triCost+=roles[n]
 }
 if(triCost>(lod===1?8400:11500)||roles.levelLight>1750)issue('cost',JSON.stringify(roles))
 let start=0
 for(const p of all){
   const role=slices.find(([a,b])=>p.start>=a&&p.end<=b)?.[3]
   while(start<g.idx.length&&g.idx[start]<p.start)start+=3
   if(!role)continue
   p.role=role
   fit.add(p)
   const a=p.start,lit=g.finish[a*2+1]===70
   if(role==='levelLight')continue
   while(start<g.idx.length&&g.idx[start]<p.end){
     const [i,j,k]=g.idx.slice(start,start+3)
     const t=[i,j,k].map(q=>at(g.pos,q))
     if(lit&&p.method==='face'&&g.norm[i*3+2]>.999){
       const close={chargerMark:.009,exitSpan:.082,vacancy:.042}[role]
       if(t.every(r=>Math.abs(v-r[2]-close)<1e-5)){
         caps.push({role,c:t[0].map((x,i)=>(x+t[1][i]+t[2][i])/3)})
       }
     }else housing.push({role,p,t})
     start+=3
   }
 }
 for(const role of ['chargerMark','exitSpan','vacancy']){
   const letters=caps.filter(q=>q.role===role)
   if(!letters.length)issue(role+' no readable caps')
   for(const {c} of letters){
     const behind=housing.some(({role:id,p,t})=>{
       if(id!==role||c[0]<p.low[0]||c[0]>p.high[0]||c[1]<p.low[1]||c[1]>p.high[1])return false
       const f=ray(t,c,[0,0,-1])
       return f>.0001&&f<({chargerMark:.0661,exitSpan:.0371,vacancy:.0361}[role])
     })
     if(!behind)issue('unsupported '+role,fmt(c))
     backs++
   }
 }
 const n=Math.ceil((2*v-3.412)/8.2)
 const lenses=[...fit].filter(p=>p.role==='levelLight'&&g.finish[p.start*2+1]===70)
 const emit=w.lamps.filter(l=>l.at[1]===7.911)
 if(emit.length!==(lod===1?0:Math.ceil(n/2)*2))issue('ceiling source count',emit.length)
 if(lenses.length!==(n+1)*3)issue('missing luminaires',lenses.length)
 let area=0
 for(const p of lenses){
   const [x,y,z]=p.low,[X,H,Z]=p.high
   if(Math.abs(y-8.0515)>.00001||Math.abs(H-8.1045)>.00001||x<-u||X>u)issue('wrong lens envelope')
   area+=(X-x)*(Z-z)
   strips++
 }
 for(const a of emit){
   const [x,,z]=a.at,p=lenses.find(p=>Math.abs(x*2-p.low[0]-p.high[0])<1e-5&&Math.abs(z*2-p.low[2]-p.high[2])<1e-5)
   if(!p){issue('floating lamp',x,z);continue}
   const tint=g.tint.slice(4*p.start,4*p.start+3).reduce((x,c)=>x*256+Math.round(c*255),0)
   if(a.color!==tint||a.mode!==-1||a.size!==2.27)issue('bulb mismatch')
 }
 const fraction=area/(3*(n+1)*3.471*.29)
 if(fraction<.24||fraction>.65)issue('aperture fraction',fraction)
 if(k===3)console.log(tag,'added parts',roles,'lit area ratio',+fraction.toFixed(3))
 if(k!==3||ranges[theme][2]!==f||lod!==2)continue
 // Full-cadence and paid stalls undergo the normal garage/sales proofs
 // separately. Verify the exact #338 template here, including contact.
 for(const p of fit)p.method='portal.'+p.method
 for(const hit of skins(g,all))if(hit.includes('portal.'))issue(hit)
 for(const group of islands(g,all))if(group.some(p=>fit.has(p)))
   issue('loose',group.length,group[0].method,fmt(group[0].low))
 const [eye,target]=poses[theme]||[[4.186,1.716,v+13.837],[-8.51,2.776,v-2.034]]
 await plate({g,v,eye,target,fov:1.018,key:'gate-'+theme,theme,live:true})
 await plate({g,v,eye:[.449,1.702,v+13.334],target:[-2.213,4.08,v-.426],fov:.801,key:'lintel-'+theme,theme,live:false})
 eyes+=2
}
console.log({cases,backs,strips,eyes,issues:flags.size})
console.log([...flags].slice(0,36))
if(flags.size||eyes!==themes.length*2||cases!==themes.length*27)process.exitCode=1
