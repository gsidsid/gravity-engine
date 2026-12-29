// Hosted Node24. Same fitted DINING shell and #294 footprint as passFit.
// Keep geometry and per-face stock equal and compare the actual chart
// to a build with only the wash-hood occlusion bypassed.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'ice,badlands,alpine').split(',')
const flags=new Set()
const slices=[]
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const hook=registerHooks({load(url,c,next){
 const file=next(url,c)
 if(url!==new URL('citykit/fitout/passReturn.ts',root).href)return file
 const src=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
 let edited=src.replace('export function washShadow(', 'function shadow(')
 assert.notEqual(src,edited)
 edited+='\nexport function washShadow(...args){return globalThis.bypass?1:shadow(...args)}\n'
 for(const name of ['crockery','drums','curtain','steriliser','separator','bath']){
   const replacement=edited.replace('function '+name+'(', 'function build_'+name+'(')
   assert.notEqual(edited,replacement)
   edited=replacement+'\nfunction '+name+'(r,...a){return globalThis.observe("'+name+'",build_'+name+',r,...a)}\n'
 }
 return {...file,source:edited}
}})
globalThis.observe=(name,task,r,...args)=>{
 const lo=r.t.pos.length/3,f=r.t.idx.length/3
 task(r,...args)
 if(!globalThis.bypass)slices.push([lo,r.t.pos.length/3,name,r.t.idx.length/3-f])
}
const {addressModel}=await library('../urban/models.ts')
const {address:site}=await library('../urban/fronts/site.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {courtPlan}=await library('fitout/courtWalk.ts')
const {courtLamps}=await library('fitout/courtBay.ts')
const {returnPlan}=await library('fitout/passReturn.ts')
hook.deregister()
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
const {contact,tri}=await import('../infrastructure/contact.mjs')
function inspection(b){
 const lay=courtPlan(b),order=returnPlan(b)
 const p=(x,h,d)=>[d-b.side,h,lay.station-x]
 const near=p(-3.64,1.611,2.726)
 return [
   ['return',near,p(-3.64,1.441,-.233),.669],
   ['tray',p(order.a-.611,1.651,1.604),p(order.a,1.227,order.z),.615],
   ['valve',p(order.washer+(b.ice?-.699:.616),1.633,1.545),p(order.washer,1.517,-.05),.697],
   ['boundary',p(-.887,1.63,5.48),p(-.145,1.568,-.081),.98],
 ]
}
function cameraPlan(views,theme){
 if(!process.argv[2])return
 const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
 const city=streetPlan(source.capital??source.site?.capital??source)
 if(['alpine','badlands','ice'][city.gate[6]]!==theme)return
 const name=['range','copper','frost'][city.gate[6]],available=[]
 for(const w of city.wards)for(let i=w[8];i<w[8]+w[9];i++){
   const a=address(city,i)
   if(a[5]!==92||a[6]!==0||!a[4])continue
   const [x,z,,length,y,,c,s]=building(w,a)
   const place=([u,h,d])=>[x+c*u+s*d,y+h,z+c*d-s*u]
   const score=name==='range'&&i===2693?-1:Math.hypot(x-city.gate[0],z-city.gate[1])
   available.push({i,length,place,score})
 }
 if(!available.length){console.log(name,'no court retained');return}
 const {i,length,place}=available.sort((a,b)=>a.score-b.score)[0]
 const plan=views.map(([shot,eye,target,fov])=>{
   assert(Math.abs(eye[0])<3.2&&Math.abs(eye[2])<length-2.9&&eye[1]>=1.6)
   return {name:name+'-rinse-'+shot,from:place(eye),at:place(target),metric:true,fov,wait:166}
 })
 console.log('cameras',name,i,plan.map(q=>q.name))
 writeFileSync('rinse-'+name+'.json',JSON.stringify(plan,null,2))
}
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,key,panel,control}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h),change=new Float32Array(w*h)
  const center=(h>>1)*w+(w>>1)
  let through
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f),panel?panel[4*i+1]-control[4*i+1]:0])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const part=slices.findIndex(([s,e])=>j>=s&&j<e),fitted=part>=0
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
    const corners=polygon.map(([x,y,d,e])=>[w*.5+k*x/d,h*.5+k*y/d,1/d,e/d])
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
      visible[index]=part+1
      if(panel)change[index]=Math.abs((a[3]*(1-i-j)+b[3]*i+c[3]*j)/depth)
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
  const area=visible.reduce((a,b)=>a+(b>0),0)/(ss*ss)
  const counts=slices.map((p,l)=>[p[2],visible.reduce((a,b)=>a+(b===l+1),0)/(ss*ss)])
  const delta=change.reduce((a,b)=>a+(b>.0078),0)/(ss*ss)
  if(panel&&delta<width*height*.001)flags.add(key+' no measurable visible shadow')
  console.log('portions',Object.fromEntries(counts),'changed',delta)
  console.log(key,'unoccluded service pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(area<width*height*.001)flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}

function bake(w){
 const prep=prepareWorks(w,false,true)
 let next
 do {next=prep.next()}while(!next.done)
 return next.value
}
for(const theme of themes){
 slices.length=0
 globalThis.bypass=true
 const old=new Works()
 addressModel(old,theme,92,0,2)
 const before=bake(old)
 globalThis.bypass=false
 const w=new Works(),g=w.g
 addressModel(w,theme,92,0,2)
 const b=site(w,theme,2,2),lay=courtPlan(b)
 const views=inspection(b)
 cameraPlan(views,theme)
 assert.equal(slices.length,4)
 const group=(name)=>{
   const [l,h]=slices.find(p=>p[2]===name)
   const faces=[]
   for(let j=0;j<g.idx.length;j+=3)if(g.idx[j]>=l&&g.idx[j]<h)
     faces.push(tri(...g.idx.slice(j,j+3).map(i=>at(g.pos,i))))
   return faces
 }
 // Uninterrupted task light. PassFit verifies luminous vertices; this
 // additionally verifies a direct path through air from the entire
 // underside into the room and oblique views across the service opening.
 const slot=courtLamps(false)[1]
 const obstacles=slices.flatMap(([,,name])=>group(name))
 let lightRays=0
 const test=(a,d)=>{
   lightRays++
   const ray=sub(d,a)
   for(const f of obstacles){
     if(f.low.some((v,k)=>v>Math.max(a[k],d[k])||f.high[k]<Math.min(a[k],d[k])))continue
     const u=sub(f.b,f.a),v=sub(f.c,f.a),h=cross(ray,v),det=dot(u,h)
     if(Math.abs(det)<1e-11)continue
     const w=sub(a,f.a),i=dot(w,h)/det
     if(i<0||i>1)continue
     const q=cross(w,u),j=dot(ray,q)/det
     if(j<0||i+j>1)continue
     const p=dot(v,q)/det
     if(p>1e-7&&p<.9999999)throw Error('service lamp buried '+fmt(a)+' from '+fmt(d)+' by '+fmt(f.a))
   }
 }
 for(let j=-24;j<=24;j++){
   const z=lay.station-slot.x+slot.w*j/49
   for(const off of [-.068,-.038,0,.038,.066]){
     const a=[slot.z-b.side+off,slot.y,z]
     test(a,[a[0],1.898,z])
     if(off>.06)for(const step of [-.6,0,.6])
       test(a,[2.66-b.side,1.63,z+step])
   }
 }
 console.log('uncovered diffuser',slot.w,'clear rays',lightRays)
 const roller=group('drums'),tray=group('crockery')
 const touches=new Set()
 for(const f of roller)for(const q of tray){
    if(f.high[1]>1.149&&f.low[1]<1.152&&q.low[1]<1.153&&q.high[1]>1.15&&contact(f,q)){
      for(const p of [f.a,f.b,f.c])if(Math.abs(p[1]-1.153)<.0004)
        touches.add(p[0].toFixed(4))
    }
 }
 console.log(theme,'construction',slices.map(([,,name,n])=>[name,n]),'drums in contact',Array.from(touches))
 assert(touches.size>=3,'tray must actually touch three driven roller crowns')
 if(sharp)for(const [shot,eye,target,fov] of views){
   const key='rinse-'+theme+'-'+shot
   const img=await plate({g,eye,target,fov,key})
   await sharp(img).jpeg({quality:95}).toFile(key+'.jpg')
 }
 const pos=Float32Array.from(g.pos)
 const after=bake(w)
 for(const field of ['position','indices','color','normal']){
   const p=before.data[field],q=after.data[field]
   if(p||q)assert(p.length===q.length&&p.every((v,i)=>v===q[i]),'occlusion changed '+field)
 }
 const {panel,data}=after,control=before.panel
 assert.equal(panel.length,control.length)
 let count=0,delta=0
 const zones={}
 for(let i=0;i<panel.length;i++)if(panel[i]!==control[i]){
   const k=Math.floor(i/4),[x,y,z]=at(pos,k)
   const gain=panel[i]-control[i],depth=x+b.side,u=lay.station-z
   const inside=Math.abs(u+3.63)<1.491&&y>.9999&&y<1.784&&depth>=-1.19&&depth<.44
   assert(i%4===1&&panel[i-1]===-2&&panel[i]<=0&&gain>0&&inside,
      'off target or gain above source '+fmt([x,y,z,u,depth,control[i],panel[i]]))
   const label=slices.find(([l,h])=>k>=l&&k<h)?.[2]??'underlay'
   zones[label]=(zones[label]??0)+1
   count++;delta=Math.max(delta,gain)
 }
 console.log(theme,'signed lamp attenuation',count,'peak',delta,zones)
 assert(zones.drums>7&&delta>.03,'no visible roller attenuation')
 if(sharp)for(const [shot,eye,target,fov] of views.slice(0,2)){
   const key='shade-'+theme+'-'+shot
   const img=await plate({g:{pos,idx:data.indices,tint:data.color},panel,control,eye,target,fov,key})
   await sharp(img).jpeg({quality:95}).toFile(key+'.jpg')
 }
}
console.log('issues',flags.size,[...flags])
if(flags.size)process.exitCode=1
