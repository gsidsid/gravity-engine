// Node 24, hosted only. A low, unambiguous look at the issued sled,
// a standing approach and the opposite seal. Optional seatplan yields PLAN.
import {registerHooks,createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,root,library} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const {capture}=await import('../terrace/check.mjs')
const {tri,contact}=await import('../infrastructure/contact.mjs')
const themes=(process.env.THEMES||'ice,badlands,alpine').split(',')
const flags=new Set()
const slices=[]
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
globalThis.pickup=(op,a)=>{
  const g=a.t,first=g.pos.length/3,start=g.idx.length
  op(a)
  if(g.idx.length>start)slices.push([first,g.pos.length/3,start,g.idx.length])
}
const hook=registerHooks({load(url,c,next){
  const file=next(url,c)
  if(url!==new URL('citykit/fitout/slipWalls.ts',root).href)return file
  const src=typeof file.source==='string'?file.source:new TextDecoder().decode(file.source)
  const edited=src.replace('function returnSled(', 'function castReal(')
  assert.notEqual(src,edited)
  return {...file,source:edited+'\nfunction returnSled(a){return globalThis.pickup(castReal,a)}\n'}
}})
const {addressModel}=await library('../urban/models.ts')
hook.deregister()
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
const {garagePlot}=await library('garages/plan.ts')
const {galleryWalls}=await library('glazing/passageCase.ts')
const {side}=galleryWalls(9)
const views=[
  ['collection',[-2.323,1.626,5.948],[-3.734,.353,4.543],.764],
  ['trough',[-1.05,1.646,8.53],[-4.206,.831,4.271],.91]
]
function cameraPlan(){
  if(!process.argv[2])return
  const contents=JSON.parse(readFileSync(process.argv[2],'utf8'))
  const raw=contents.capital??contents.site?.capital??contents,city=streetPlan(raw)
  const town=city.gate[6],prefix=['range','copper','frost'][town]
  if(town===0)return
  const candidates=[]
  for(const w of city.wards){
    for(let i=w[8];i<w[8]+w[9];i++){
      const a=address(city,i)
      if(a[5]!==99||a[6]!==0||!a[4]||garagePlot(raw,w)?.i===i)continue
      const [x,z,,length,y,,c,s]=building(w,a)
      const place=([u,h,d])=>[x+c*u+s*d,y+h,z+c*d-s*u]
      const score=town===1&&i===15444?-1:Math.hypot(x-city.gate[0],z-city.gate[1])
      candidates.push({score,place,i,length})
    }
  }
  if(!candidates.length){console.log(prefix,'no matching passage');return}
  const {place,i,length}=candidates.sort((a,b)=>a.score-b.score)[0]
  const poses=views.map(([name,eye,target,fov])=>{
    assert(Math.abs(eye[0])<3.2&&Math.abs(eye[2])<length-2.9&&eye[1]>1.59)
    return {name:prefix+'-sled-'+name,from:place(eye),at:place(target),fov,metric:true,wait:166}
  })

  writeFileSync('sled-'+prefix+'.json',JSON.stringify(poses.slice(0,3),null,2))
  console.log(prefix,'site',i,poses.map(v=>v.name))
}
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

cameraPlan()
for(const theme of themes){
 const w=new Works(),g=w.g,end=capture(w)
 slices.length=0
 addressModel(w,theme,99,0,2)
 const parts=end()
 if(theme==='alpine'){
   assert(!slices.length)
   continue
 }
 assert.equal(slices.length,1)
 const [a,b,u,v]=slices[0]
 const area=g.pos.slice(3*a,3*b)
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<area.length;i++){
   lo[i%3]=Math.min(lo[i%3],area[i]);hi[i%3]=Math.max(hi[i%3],area[i])
 }
 // The feet compress the seal 0.5 mm into the twenty mm topping.
 // Prove two separate contacts on the host floor, not just on the wall.
 assert(lo[0]>-4.183&&hi[0]<-3.46&&lo[1]>.0189&&hi[1]<.612&&lo[2]>3.96&&hi[2]<5.26,JSON.stringify({lo,hi}))
 const floor=[],feet=[],racks=[],wall=[]
 for(let i=0;i<g.idx.length;i+=3){
   const ids=g.idx.slice(i,i+3)
   if(ids.some(j=>g.pos[3*j+1]>.873))continue
   const f=tri(...ids.map(j=>at(g.pos,j)))
   if(i>=u&&i<v){
     if(f.low[1]<.0199)feet.push(f)
     if(f.low[0]<-3.985)racks.push(f)
   }else if(f.high[0]>=lo[0]&&f.low[0]<=hi[0]&&f.high[2]>=lo[2]&&f.low[2]<=hi[2]){
     if(Math.abs(f.low[1]-.02)<1e-5&&Math.abs(f.high[1]-.02)<1e-5)floor.push(f)
     if(f.high[1]>.08&&f.low[0]<-3.985)wall.push(f)
   }
 }
 for(const s of [-1,1]){
   assert(feet.some(t=>s*(t.low[2]-4.59)>.25&&floor.some(p=>contact(t,p))),theme+' unseated foot '+s)
 }
 assert(racks.some(t=>wall.some(p=>contact(t,p))),theme+' missing wall anchor')
 console.log(theme,'occupied',fmt(lo),fmt(hi),'toes',feet.length,'anchors',racks.length,'triangles',(v-u)/3,'assembly parts',parts.length)
 if(sharp)for(const [code,eye,target,fov] of views){
   const key='sled-'+theme+'-'+code
   const img=await plate({g,eye,target,fov,key})
   await sharp(img).jpeg({quality:96}).toFile(key+'.jpg')
 }
}
console.log('issues',flags.size,[...flags])
if(flags.size)process.exitCode=1
