// Node on the hosted test runner. Optional mission plan. In Snowport,
// placement is solved again from the actual 362 cinema camera. The
// near plate simulates full white coverage on ordinary horizontal faces
// and draws the real bench heat mask from the finished portFace buffer.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
const {sub,cross,dot,unit,Y}=await library('../vessel/geometry.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {profile,silhouette}=await library('../urban/promenade/profiles.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {bufferBytes}=await library('layers/residency.ts')
const plan=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):null
const city=plan&&(plan.capital??plan.site?.capital??plan)
const themes=city?[['alpine','badlands','ice'][city.gate[6]]]:(process.env.THEMES||'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=1360,height=765
const flags=new Set()
const at=(p,j)=>p.slice(j*3,j*3+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const bend=([x,y,z])=>[x,y-(x*x+z*z)/2e6,z]
function survey(kit){
  const from=[-1590.251147951095,481.65,-3794.691966515155]
  const eye=bend(from),target=bend([-1600.8983889693213,484.17,-3812.169719795234]),fov=1.018
  const f=unit(sub(target,eye)),r=unit(cross(f,Y)),up=cross(r,f),k=height*.5/Math.tan(fov*.5)
  const live=streetPlan(city)
  interchanges(live)
  for(const [i,w] of live.wards.entries()){
    const [x,z,u,v,y,,c,s]=w,dx=from[0]-x,dz=from[2]-z
    if(Math.abs(y-from[1])>4||Math.abs(dx*c-dz*s)>u+11||Math.abs(dx*s+dz*c)>v+11)continue
    for(const seat of furnish(w,live,kit)){
       if(seat.piece.id!=='shade bench 0')continue
       const a=x+seat.x*c+seat.z*s,b=z-seat.x*s+seat.z*c
       const ca=[1,0,-1,0][seat.turn],sa=[0,1,0,-1][seat.turn],C=c*ca-s*sa,S=c*sa+s*ca
       const project=([px,py,pz])=>bend([a+C*px+S*pz,y+seat.y+py,b-S*px+C*pz])
       const p=sub(project([1.311,.4915,.211]),eye),d=dot(p,f)
       if(d<=.1||d>=10)continue
       const h=width*.5+k*dot(r,p)/d,t=height*.5-k*dot(up,p)/d
       if(h<770||h>1020||t<550||t>700)continue
       console.log('362i hardware shade bench 0',{ward:i,position:[a,y+seat.y,b],turn:seat.turn,pixel:[h,t]})
       return {eye,target,fov,project,live:true,key:'rest-362'}
    }
  }
  flags.add('no matching 362i bench')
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
    const role=g.group[j]
    const tip=at(g.pos,j)
    const group=role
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
    // Long slats can extend past the eye. Clip them at the camera
    // instead of dropping a complete seat-wide triangle.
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
      const level=g.finish[2*x+1]===70?1.26:.636+.52*Math.max(0,dot(normal,sun))-.145*dot(normal,f)
      if(g.snow&&normal[1]>.72&&!g.warm[x])return [204,213,218].map(v=>v*level)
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
  console.log(key,"pixels on sitting pads, cold returns or nose, support feet, back & grips",hits.slice(1).map(v=>v/(ss*ss)),through)
  const minimum=live?[0,220,60,80,130]:[0,920,200,900,950]
  for(let i=1;i<5;i++)if(hits[i]<minimum[i]*ss*ss)flags.add(key+' low coverage on role '+i+' ('+hits[i]+')')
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
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(1152).jpeg({quality:84}).toFile(key+'.jpg')
}



function read(w,scale,theme,variant,d){
 const id=[theme,variant,d].join('/')
 const {pos,norm,idx,tint,finish}=w.g
 const n=pos.length/3
 const g={pos:pos.slice(),norm:norm.slice(),idx:idx.slice(),tint:tint.slice(),finish:finish.slice(),
   group:new Uint8Array(n),snow:theme==='ice',warm:new Uint8Array(n)}
 const build=prepareWorks(w,false,d>0)
 let step=build.next()
 while(!step.done)step=build.next()
 const mesh=step.value
 if(!mesh.panel||mesh.panel.length!==4*n)throw Error('missing bench material channels')
 let hot=0,cold=0,occupied=0,pad=0,left=0,right=0
 for(let j=0;j<n;j++){
   for(let k=0;k<3;k++){
     g.pos[3*j+k]*=scale[k]
     g.norm[3*j+k]/=scale[k]
   }
   const a=Math.hypot(...at(g.norm,j))
   for(let k=0;k<3;k++)g.norm[3*j+k]/=a
   const [x,y,z]=at(g.pos,j)
   const heat=g.warm[j]=+(mesh.panel[4*j]<-.5)
   if(heat&&(!g.snow||y<.4369||y>.49151||x<.62699||x>1.96101||z<-.30201||z>.33901||
      mesh.panel[4*j]!==-1||mesh.panel[4*j+2]!==g.finish[2*j+1]))
       flags.add(id+' heat outside duty')
 }
 for(let i=0;i<g.idx.length;i+=3){
   const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(k=>at(g.pos,k))
   const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3
   const area=Math.hypot(...cross(sub(b,a),sub(c,a)))/2
   const top=[a,b,c].every(p=>Math.abs(p[1]-.4915)<1e-6)
   const warm=ids.every(k=>g.warm[k])
   if(top){
     const centre=x>.627&&x<1.961
     if(g.snow&&warm!==centre)flags.add(id+' heated margin mismatch')
     if(!g.snow&&warm)flags.add(id+' unintended heating')
     if(warm)hot+=area
     else cold+=area
     // Slats on the temperate and arid seats span the full seat.
     // Each rectangular top contributes two equal triangle areas.
     if(g.snow){if(centre)occupied+=area}
     else occupied+=area*(1.334/1.859)
     pad+=area
   }
   if(x>.381&&Math.abs(y)<.00001){
      if(x<1.294)left+=area
      else right+=area
   }
   if(x<.364||y>1.013||Math.abs(z)>.558)continue
   const group=top?(x>.627&&x<1.961?1:2):!g.snow&&y>.369&&y<.444&&z>.345?2:y<.411?3:y>.49?4:0
   if(group)for(const k of ids)g.group[k]=group
 }
 if(g.snow&&(hot<.7||hot>.86||cold<.214||cold>.282))flags.add(id+' warm area '+hot+' cold margins '+cold)
 if(pad<.92||occupied<.652||left<.14||right<.14)flags.add(id+' inadequate seating or footing area')
 console.log(id,'tri',g.idx.length/3,'bytes',bufferBytes(mesh),'top,warm,unheated,left,right m²',fmt([pad,hot,cold,left,right]))
 return g
}
for(const theme of themes){
 const kit=inventory(theme)
 const live=theme==='ice'&&city?survey(kit):null
 for(const v of [0,1]){
   const p=kit.entries.get('shade bench '+v)
   for(let d=0;d<3;d++){
     const w=new Works()
     if(d){p.build(w,d===2);forecourt(w,theme,p,d===2)}
     else silhouette(w,theme,profile(p))
     const g=read(w,d?[1,1,1]:[p.width,p.height,p.depth],theme,v,d)
     if(d<2)continue
     if(!v&&live)await plate({...live,g})
     await plate({g,key:'rest-'+theme+'-'+v,eye:v?[2.44,1.51,2.17]:[3.761,1.095,.778],
       target:[1.241,.501,.017],fov:.683})
   }
 }
}
console.log('issues',flags.size,[...flags])
if(flags.size)process.exitCode=1
