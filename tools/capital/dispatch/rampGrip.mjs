// Hosted gradient and seating check. Optional single ramp plate/mission.
import {registerHooks,createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=744,height=419,flags=new Set(),slices=[]
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const hook=registerHooks({load(url,c,next){
 const f=next(url,c)
 if(url!==new URL('citykit/garages/rampWear.ts',root).href)return f
 let source=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
 for(const name of ['roadWear','turningWear','climbRail']){
   const edit=source.replace('export function '+name+'(', 'function cast_'+name+'(')
   if(edit===source)throw Error(name+' not captured')
   source=edit+'\nexport function '+name+'(b,...a){return globalThis.noteWear("'+name+'",cast_'+name+',b,...a)}\n'
 }
 return {...f,source}
}})
globalThis.noteWear=(name,fn,b,...args)=>{
 const g=b.t,low=g.pos.length/3,i=g.idx.length
 fn(b,...args)
 slices.push([low,g.pos.length/3,i,g.idx.length,name])
}
const {garage}=await library('garages/index.ts')
const {rampX,rampHalf,step}=await library('garages/plan.ts')
const {yard}=await library('garages/yard.ts')
const {landing}=await library('garages/parcel.ts')
hook.deregister()
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,key}){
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

let cases=0,stations=0,samples=0,curves=0
for(const theme of themes)for(const f of [99,100,101])for(const lod of [0,1,2]){
 const tag=[theme,f,lod].join('/')
 function test(good,...msg){if(!good&&flags.size<56)flags.add(tag+' '+msg.join(' '))}
 const w=new Works(),g=w.g,b=yard(w,theme,f,lod),v=b.v
 slices.length=0
 garage(w,theme,f,lod)
 cases++
 if(!lod){
   test(slices.length===0,'distant wear geometry')
   continue
 }
 test(slices.length===3,'missing ranges')
 const tris=slices.reduce((n,e)=>n+(e[3]-e[2])/3,0)
 test(tris<(lod===1?1450:4050),'cost',tris)
 const tone=(i,base)=>1-g.tint[i*4]/((base[0]>>16&255)/255)
 const count=lod===1?4:8,cols=count*2+3,n=lod===1?7:14
 const [start,finish]=slices.find(q=>q[4]==='roadWear')
 const rows=(finish-start)/(2*cols)
 test(Number.isInteger(rows)&&rows>8,'station grid',rows)
 for(const [lo,hi,j,k,name] of slices){
   if(name!=='climbRail')test(w.heated?.some(([l,h])=>l<=lo&&h>=hi),'unheated',name)
   for(let q=j;q<k;q+=3){
     const ids=g.idx.slice(q,q+3),[a,r,c]=ids.map(i=>at(g.pos,i))
     const normal=cross(sub(r,a),sub(c,a)),len=Math.hypot(...normal)
     test(len>1e-8&&ids.every(i=>dot(at(g.norm,i),normal)<-.62*len),'winding',name,fmt(a))
   }
 }
 const tones=new Set()
 let vehicle=0
 for(let s=0;s<2;s++)for(let row=0;row<rows;row++){
   const p=start+(s*rows+row)*cols,z=g.pos[p*3+2]
   const y=z>b.start?step(v-z):b.run(z)
   const l=s?rampX+.144:rampX-rampHalf+.402
   const r=s?rampX+rampHalf-.402:rampX-.144
   test(Math.abs(g.pos[p*3]-l)<1e-6&&Math.abs(g.pos[(p+cols-1)*3]-r)<1e-6,'paint seam')
   let previous=-1e6
   for(let i=p;i<p+cols;i++){
      const [X,Y,Z]=at(g.pos,i),q=tone(i,b.asphalt)
      test(X>previous+.005&&Math.abs(Z-z)<1e-6&&Math.abs(y-Y)<1e-6,'grade',i)
      test(q>-.173&&q<.36,'density',q)
      previous=X
      tones.add(Math.round(q*255))
      samples++
   }
   for(const offset of [p+1,p+2+count]){
     const levels=Array.from({length:count},(_,i)=>tone(offset+i,b.asphalt))
     test(levels[0]===0&&levels.at(-1)===0,'hard track edge')
     test(Math.max(...levels)>.03&&levels.filter(x=>x>.018).length>=2,'absent wear',levels)
     vehicle=Math.max(vehicle,...levels)
   }
   stations++
 }
 test(tones.size>14&&vehicle>.123,'flattened tone',tones.size,vehicle)
 const [arc,arcEnd]=slices.find(q=>q[4]==='turningWear')
 test(arcEnd-arc===4*(n+1)*count,'missing turning paths')
 for(let wheel=0;wheel<4;wheel++){
   let last=-1e3,peak=0,max=0
   for(let j=0;j<=n;j++){
     const p=arc+(wheel*(n+1)+j)*count
     const d=at(g.pos,p),a=at(g.pos,p+count-1)
     const x=(d[0]+a[0])*.5
     peak=Math.max(peak,Math.hypot(...sub(d,a)))
     test(x>last,'folded arc',wheel,j)
     last=x
     for(let i=p;i<p+count;i++){
       const [X,Y,Z]=at(g.pos,i),q=tone(i,b.stone)
       test(X>rampX-rampHalf&&X<-6.43&&Z>-v+.91&&Z<b.end-.591,'arc clearance',fmt([X,Y,Z]))
       test(Math.abs(Y-landing-.005)<1e-6,'mesh standoff')
       if(i===p||i===p+count-1||j===0||j===n)test(q===0,'sharp corner')
       max=Math.max(max,q)
       samples++
     }
   }
   test(peak>.91&&max>.137,'missing turning fan',peak,max)
   curves++
 }
 if(sharp&&lod===2&&f===({ice:99,alpine:100,badlands:101})[theme]){
    const key='climb-'+theme
    const img=await plate({g,eye:[-11.511,1.676,v+4.79],target:[-15.444,2.47,v-4.137],fov:.871,key})
    await sharp(img).jpeg({quality:86}).toFile(key+'.jpg')
 }
 console.log(tag,'tris',tris,'rows',rows,'densities',tones.size,'peak',vehicle.toFixed(3))
}
console.log({cases,stations,curves,samples,issues:flags.size},[...flags])
if(flags.size||!cases)process.exitCode=1
