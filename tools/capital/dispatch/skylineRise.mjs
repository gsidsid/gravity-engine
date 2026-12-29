// Hosted Node 24. THEMES=alpine PLATES=1 node tools/capital/dispatch/skylineRise.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands,contact} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {estate}=await library('../urban/estates/index.ts')
const {drawing:site}=await library('../urban/estates/drawing.ts')
const {estateIndex}=await library('../urban/estates/ledger.ts')
const {stratum}=await library('../urban/strata.ts')
const {drawing:district}=await library('../urban/strata/station.ts')
const {arenaBlade,roofSigns}=await library('fitout/skylineRise.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const flags=new Set(),max=[0,0,0],cost=[0,0,0]
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const ref=v=>v.method+'('+fmt(v.low.map((n,k)=>(n+v.high[k])/2))+')'
let draws=0,lowest=99
const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,start,end,key}){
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
    const fitted=j>=start&&j<end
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
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return g.tint.slice(x*4,x*4+3).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth
      if(index===center)through=[fitted?'sign':'host',fmt(eye.map((p,k)=>p+f[k]/depth)),fmt(tip)]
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
  console.log(key,'unoccluded rig pixels',area,'from',fmt(eye),'target',fmt(target),'hit',through)
  if(area<width*height*.001)flags.add(key+' hidden '+area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}
const shots={
  72:[
    ['cinema',[21.11,1.65,52.29],[.65,4.17,52.56],1.018],
    ['arena',[-21.831,1.668,28.214],[-31.64,7.641,27.468],.606]
  ],
  132:[
    ['restaurant',[40.91,1.65,27.7],[20.97,2.91,21.60],1.018],
    ['siskin',[21.761,1.642,20.55],[7.19,11.721,17.15],.698],
    ['shelf',[-2.806,7.651,15.749],[7.19,11.695,16.503],.848]
  ],
  168:[
    ['workyard',[-11.72,1.65,36.07],[-31.44,3.93,28.04],1.018],
    ['forge',[-25.463,1.666,25.674],[-38.391,11.244,22.172],.787],
    ['works',[-25.493,1.659,33.912],[-35.266,11.304,21.733],.726]
  ]
}
// Keep the complete hooked prototype in the photographs. For contact
// work, extract only host pieces near the sign. Recompute bounds *after*
// transformed shop components have been placed in the site frame.
function model(full,first,added){
  const {pos,idx}=full
  const low=[Infinity,Infinity,Infinity],high=low.map(c=>-c)
  for(let j=first*3;j<pos.length;j++){
    low[j%3]=Math.min(low[j%3],pos[j]);high[j%3]=Math.max(high[j%3],pos[j])
  }
  const parts=[],index=[]
  let cursor=0
  for(const p of added){
    p.low=[Infinity,Infinity,Infinity];p.high=p.low.map(c=>-c)
    for(let j=p.start*3;j<p.end*3;j++) {
      p.low[j%3]=Math.min(p.low[j%3],pos[j]);p.high[j%3]=Math.max(p.high[j%3],pos[j])
    }
    const keep=low.every((c,k)=>p.low[k]<=high[k]+.01&&p.high[k]>=c-.01)
    if(keep)parts.push(p)
    while(cursor<idx.length&&idx[cursor]<p.end){
      if(keep)index.push(idx[cursor],idx[cursor+1],idx[cursor+2])
      cursor+=3
    }
  }
  return {parts,g:{pos,idx:index},low,high}
}
for(const theme of themes){
  const frames=[]
  for(const f of [72,132,168])for(const d of [1,2]){
    const key=theme+'/'+f+'/'+d,fail=why=>flags.add(key+' '+why)
    const w=new Works(),end=capture(w),owner=buildingWorks(w,theme)
    const rig=new Works(),address=buildingWorks(rig,theme)
    const b=f===72?district(address,theme,4,d):site(address,theme,estateIndex(f),d)
    if(f===72){arenaBlade(b);stratum(owner,theme,4,d)}
    else {roofSigns(b);estate(owner,theme,estateIndex(f),d)}
    const data=w.g
    const first=(data.pos.length-rig.g.pos.length)/3
    const stop=data.pos.length/3
    if(first>=stop||!rig.g.idx.length||rig.lamps.length||rig.faces.length)fail('invalid insertion')
    if(rig.g.pos.some((v,i)=>!Number.isFinite(v)||Math.abs(data.pos[first*3+i]-v)>.00001))fail('hook mismatch')
    const {parts,g,low,high}=model(data,first,end())
    for(const p of parts)if(p.start>=first) {
      p.method='blade/'+p.method
      if(p.low[0]<-b.u||p.high[0]>b.u||p.low[2]<-b.v||p.high[2]>b.v||p.low[1]<5.94||p.high[1]>b.height)
        fail('outside '+ref(p)+' '+fmt(p.low)+' .. '+fmt(p.high))
      // On terraces, retain a true 2.0 m head and a 1.5 m walk inside
      // the already installed rail, behind the sign hardware.
      if(f!==72&&p.low[1]<8&&p.high[2]>b.v-2.68) fail('walk '+ref(p))
      lowest=Math.min(lowest,p.low[1])
    }
    for(const hit of skins(g,parts))if(hit.includes('blade/'))fail('overlap '+hit)
    islands(g,parts)
    // A new sign must not clip an older shelf or sunshade. Keep
    // the floor and soffit shoes, plus the forge wall coupler.
    const hosts=parts.filter(p=>p.start<first)
    for(const p of parts)if(p.start>=first){
      if(f===72&&p.low[1]>9.376||f!==72&&p.high[1]<6.48)continue
      if(f===168&&p.low[0]<-38&&p.low[2]<19.3&&p.low[1]>12.61)continue
      for(const h of hosts) {
        if(p.low.some((u,k)=>u>h.high[k]+.00013||p.high[k]<h.low[k]-.00013))continue
        if(p.tris.some(a=>h.tris.some(b=>contact(a,b))))fail('interference '+ref(p)+' / '+ref(h))
      }
    }
    const groups=new Map()
    for(const p of parts){
      let a=p
      while(a!==parts[a.root])a=parts[a.root]
      if(!groups.has(a))groups.set(a,[])
      groups.get(a).push(p)
    }
    for(const bunch of groups.values())if(bunch.every(p=>p.start>=first))
      fail('unmounted '+bunch.length+' '+bunch.slice(0,4).map(ref).join(' '))
    const t=rig.g
    for(let j=0;j<t.idx.length;j+=3){
      const ids=t.idx.slice(j,j+3),[p,q,r]=ids.map(i=>at(t.pos,i))
      const n=cross(sub(q,p),sub(r,p)),size=Math.hypot(...n)
      if(!(size>1e-10)||ids.some(i=>dot(n,at(t.norm,i))>-.6*size))fail('winding '+fmt(p))
    }
    const tri=t.idx.length/3
    max[d]=Math.max(max[d],tri);cost[d]+=tri;draws++
    console.log(key,{tri,vertices:stop-first,host:data.idx.length/3,low:fmt(low),high:fmt(high)})
    if(!sharp||d!==2)continue
    for(const [name,eye,target,fov] of shots[f]){
      const input=await plate({g:data,eye,target,fov,start:first,end:stop,key:name})
      frames.push({input,left:width*(frames.length%2),top:height*Math.floor(frames.length/2)})
    }
  }
  if(sharp)await sharp({create:{width:width*2,height:height*4,channels:3,background:'#282728'}})
    .composite(frames).jpeg({quality:96}).toFile('skyline-rise-'+theme+'.jpg')
}
console.log({draws,max,cost,lowest,issues:flags.size},[...flags].slice(0,60))
if(flags.size)process.exitCode=1
