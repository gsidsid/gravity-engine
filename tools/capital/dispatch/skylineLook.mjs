// Hosted Node 24. THEMES=alpine PLATES=1 node tools/capital/dispatch/skylineLook.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {traverse}=await library('fitout/traverse.ts')
const {passageBeam}=await library('fitout/soffitPassage.ts')
const {skyline,sling}=await library('fitout/skyline.ts')
const {blade}=await library('fitout/skylineStreet.ts')
const {shopWindow}=await library('glazing/passageCase.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??949),height=Math.round(width*.5625)
const flags=new Set(),max=[0,0,0],cost=[0,0,0]
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const ref=v=>v.method+'('+fmt(v.low.map((n,k)=>(n+v.high[k])/2))+')'
let draws=0,lowest=99,sightlines=0
// Cast from a pedestrian beside the entrance to the centre and four
// corners of the sign's active field. World vertices include the real
// insulated canopy, its hangers, end caps and the production columns.
function street(g,first,rig,issue){
  const {s,x,y,z,w,d}=rig,k=x<0?-1:1
  const eye=[x+k*(s===1&&x<8?-5.862:3.587),1.659,z-.272]
  const rays=[]
  for(const h of [-.263,0,.263])for(const u of [-.341,0,.341]){
    const end=[x+.198*Math.sign(eye[0]-x),y+d*h,z+w*u]
    rays.push(sub(end,eye))
  }
  sightlines+=rays.length
  const seen=new Set(),{idx,pos}=g
  const l=Math.min(x,eye[0]),r=Math.max(x,eye[0])
  for(let i=0;i<idx.length;i+=3){
    if(idx[i]>=first)break
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    if(Math.min(pos[a],pos[b],pos[c])>r||Math.max(pos[a],pos[b],pos[c])<l||
      Math.min(pos[a+1],pos[b+1],pos[c+1])>y+d*.5||Math.max(pos[a+1],pos[b+1],pos[c+1])<1.65||
      Math.min(pos[a+2],pos[b+2],pos[c+2])>z+w*.5||Math.max(pos[a+2],pos[b+2],pos[c+2])<z-w*.5)continue
    const p=at(pos,idx[i]),ab=sub(at(pos,idx[i+1]),p),ac=sub(at(pos,idx[i+2]),p)
    const t=sub(eye,p),q=cross(t,ab)
    for(const d of rays){
      if(seen.has(d))continue
      const h=cross(d,ac),det=dot(ab,h)
      if(Math.abs(det)<1e-8)continue
      const u=dot(t,h)/det,v=dot(d,q)/det,dist=dot(ac,q)/det
      if(u<0||v<0||u+v>1||dist<=0||dist>=1)continue
      issue('blocked '+fmt(d)+' at '+fmt(eye.map((x,k)=>x+d[k]*dist)))
      seen.add(d)
    }
  }
}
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
for(const theme of themes){
  const frames=[]
  for(let id=0;id<12;id++)for(const d of [1,2]){
    const key=theme+'/'+(id+90)+'/'+d
    const issue=msg=>flags.add(key+' '+msg)
    const w=new Works(),end=capture(w),b=address(buildingWorks(w,theme),theme,id,d)
    const g=w.g
    traverse(b)
    for(const s of [-1,1])passageBeam(b,s)
    const first=g.pos.length/3,front=g.idx.length,lights=w.lamps.length
    end()
    skyline(b)
    const count=g.pos.length/3-first,tri=(g.idx.length-front)/3
    const parts=end()
    if(w.lamps.length!==lights)issue('extra lamp')
    for(const p of parts)if(p.start>=first){
      p.method='rig/'+p.method
      const a=p.low,c=p.high
      if(a[0]<-b.u||c[0]>b.u||a[2]<b.back||c[2]>b.v||a[1]<3.75||c[1]>b.ceiling+.002)
        issue('outside '+ref(p)+' '+fmt(a)+' .. '+fmt(c))
      lowest=Math.min(lowest,a[1])
    }
    for(const hit of skins(g,parts))if(hit.includes('rig/'))issue('overlap '+hit)
    for(const bunch of islands(g,parts))
      if(bunch.every(v=>v.start>=first))issue('unmounted '+bunch.length+' '+bunch.slice(0,4).map(ref).join(' '))
    for(let j=front;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),[a,m,n]=ids.map(i=>at(g.pos,i))
      const normal=cross(sub(m,a),sub(n,a)),size=Math.hypot(...normal)
      if(!(size>1e-10)||ids.some(i=>dot(normal,at(g.norm,i))>-.60*size))issue('winding '+fmt(a))
    }
    max[d]=Math.max(max[d],tri);cost[d]+=tri;draws++
    console.log(key,{tri,vertices:count})
    const fixture=blade(b)
    if(fixture){
      const {x,s}=fixture
      const {store,wide}=shopWindow(b.edge-b.side,s)
      const center=s*(b.edge+b.side)*.5+store
      // Heater and shade surround extend 326 mm beyond their glazing.
      if(Math.abs(x-center)<wide*.5+.326+.231)issue('inside display canopy')
    }
    const shoot=sharp&&d===2&&[2,4,9].includes(id)
    if(!shoot&&!fixture)continue
    const full=new Works(),site=address(buildingWorks(full,theme),theme,id,d)
    passage(site)
    const finish=full.g.pos.length/3
    if(fixture)street(full.g,finish-count,fixture,issue)
    if(!shoot)continue
    const {x,y,z}=id===4?blade(b):{x:sling(b).cx,y:sling(b).y,z:sling(b).z-.314}
    const shots=id===4?[
      ['cinema',[-15.11,1.65,25.71],[5.35,4.17,25.44],1.018],
      ['theatre',[x-5.862,1.659,z-.272],[x,y-.244,z],.801]
    ]:id===2?[
      ['main',[1.21,1.661,-16.67],[-1.76,2.822,8.94],1.04],
      ['tram',[1.42,1.635,z-5.1],[x,y+.04,z],.804]
    ]:[
      ['arches',[-1.71,1.661,11.67],[2.01,2.822,-7.10],1.04],
      ['works',[-1.053,1.647,z+6.065],[x*.32,y-.073,z],.795]
    ]
    for(const [name,eye,target,fov] of shots) {
      const input=await plate({g:full.g,eye,target,fov,start:finish-count,end:finish,key:name})
      frames.push({input,left:width*(frames.length%2),top:height*Math.floor(frames.length/2)})
    }
  }
  if(sharp)await sharp({create:{width:width*2,height:height*3,channels:3,background:'#282728'}})
    .composite(frames).jpeg({quality:95}).toFile('skyline-'+theme+'.jpg')
}
console.log({draws,max,cost,lowest,sightlines,issues:flags.size},[...flags].slice(0,80))
if(flags.size)process.exitCode=1
