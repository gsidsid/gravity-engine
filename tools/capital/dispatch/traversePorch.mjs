// Hosted only. THEMES=alpine PLATES=1 node tools/capital/dispatch/traversePorch.mjs
// Full urban/fronts lane. Test the street entrance assembly on its own
// and with the original two seats, support beams and inner continuation.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,cross,dot,Y,unit}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {porch}=await library('fitout/traversePorch.ts')
const {arcade}=await library('fitout/supports.ts')
const {passageBeam}=await library('fitout/soffitPassage.ts')
const {traverse}=await library('fitout/traverse.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??892),height=Math.round(width*.72),cases=[4,0,11]
const flags=new Set(),max=[0,0,0],cost=[0,0,0]
let draws=0,seats=0,signs=0,rays=0,neon=0,lowest=20
let diffusers=0,lightRays=0,lensArea=0
const fmt=p=>p.map(n=>+n.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((u,i)=>(p.high[i]+u)*.5))+')'
const emit=(key,issue)=>flags.add(key+' '+issue)

const at=(p,j)=>p.slice(j*3,j*3+3)
async function plate({g,eye,target,fov,start,end,key}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const visible=new Uint8Array(w*h)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const fitted=j>=start&&j<end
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
  console.log(key,'unoccluded porch pixels',area)
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}

function stock(theme,id,d){
  const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,id,d)
  return {w,b,done}
}

// Probe the actual exposed triangles consumed by urban/illuminance.
// Test close to all three corners as well as the centroid. Through the
// lower edge of the body this catches both end clips and buried backs.
function lenses(key,d,g,finish){
  const {pos,norm,idx}=g,faces=[],light=[]
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3)
    const [a,b,c]=ids.map(i=>at(pos,i)),e=sub(b,a),f=sub(c,a)
    faces.push([a,e,f])
    if(!ids.some(i=>finish[2*i+1]===70))continue
    if(ids.some(i=>finish[2*i+1]!==70||norm[3*i+1]>-.86))emit(key,'back or rim illuminates '+fmt(a))
    if(d!==2)emit(key,'distant porch light')
    lensArea+=Math.hypot(...cross(e,f))*.5
    diffusers++
    light.push([a,b,c,at(norm,ids[0])])
  }
  if(d===2&&!light.length)emit(key,'missing diffuser')
  for(const [a,b,c,line] of light){
    for(const [u,v] of [[1/3,1/3],[.005,.005],[.99,.005],[.005,.99]]){
      const eye=a.map((x,k)=>x+u*(b[k]-x)+v*(c[k]-x))
      lightRays++
      for(const [p,e,f] of faces){
        const q=cross(line,f),det=dot(e,q)
        if(Math.abs(det)<1e-10)continue
        const r=sub(eye,p),i=dot(r,q)/det
        if(i<0||i>1)continue
        const k=cross(r,e),j=dot(k,line)/det
        if(j<0||j+i>1)continue
        const t=dot(k,f)/det
        if(t>.00001&&t<4){emit(key,'diffuser obstructed '+fmt(eye)+' by '+fmt(p));break}
      }
    }
  }
}

function inspect(theme,id,d){
  const {w,b,done}=stock(theme,id,d),g=w.g
  const {front,ceiling:h,v,plan}=b
  const key=theme+'/'+id+'/'+d
  porch(b)
  const parts=done(),tris=g.idx.length/3,n=parts.length
  const {pos,idx,norm}=g,{finish,uv}=g.content()
  const shape=sharp&&cases.includes(id)&&d===2?pos.slice():null
  lenses(key,d,g,finish)
  if(!tris||![pos,norm,finish,uv].every(ar=>ar.every(Number.isFinite)))emit(key,'buffer')
  if(tris>(d===2?1870:465))emit(key,'triangles '+tris)
  cost[d]+=tris
  max[d]=Math.max(max[d],tris)
  let m=0
  for(let j=0;j<idx.length;j+=3){
    while(m<n-1&&parts[m].end<=idx[j])m++
    const q=idx.slice(j,j+3),[a,c,f]=q.map(i=>at(pos,i))
    const normal=cross(sub(c,a),sub(f,a)),length=Math.hypot(...normal)
    if(!(length>1e-10)||q.some(i=>dot(normal,at(norm,i))>-.62*length))emit(key,'winding '+ref(parts[m]))
  }
  for(const p of parts){
    const l=p.low,r=p.high
    if(l[0]<-4.55||r[0]>4.55||l[2]<front-.041||r[2]>v-.519||r[1]>h+.046)
      emit(key,'outside '+ref(p)+' '+fmt(l)+' / '+fmt(r))
    lowest=Math.min(lowest,l[1])
    if(l[1]<5.095)emit(key,'clearance '+ref(p)+' '+l[1])
    p.method='porch/'+p.method
  }
  // Independent metal-to-metal contact, including locks and the two
  // different compression saddle profiles expected at each end.
  for(const q of islands(g,parts))emit(key,'loose '+q.length+' '+q.slice(0,4).map(ref))
  for(const s of [-1,1]){
    const x=4.469*s,z=front+.634*plan.porch
    if(!parts.some(({low,high})=>low[0]<x&&high[0]>x&&low[1]<h-.054&&
      high[1]>h-.082&&low[2]<z-.14&&high[2]>z+.14))emit(key,'missing seat '+s)
    const first=parts.length
    arcade(b,s,false)
    done()
    for(let i=first;i<parts.length;i++)parts[i].method='foot'+s+'/'+parts[i].method
    seats++
  }
  for(const q of islands(g,parts))emit(key,'seat connection '+q.length+' '+q.slice(0,4).map(ref))
  traverse(b)
  done()
  for(const s of [-1,1]){
    const first=parts.length
    passageBeam(b,s)
    done()
    for(let i=first;i<parts.length;i++){
      const p=parts[i],l=p.low,r=p.high
      // The reserved corner sign starts forward of the original fascia.
      if(r[2]>v+.0001||l[1]<5.095)
        emit(key,'wing '+ref(p)+' '+fmt(l)+' / '+fmt(r))
      if(r[1]>=7)neon++
    }
  }
  for(const clash of skins(g,parts))if(clash.includes('porch/'))emit(key,'overlap '+clash)
  draws++
  console.log(key,b.plan.street[0][0],tris,'triangles',n,'parts')
  return shape
}
async function assembled(theme,id,d,cells,boulevard,shape){
  const scene=new Works(),b=address(buildingWorks(scene,theme),theme,id,d)
  passage(b)
  const {v,front,ceiling:h}=b,{pos,idx,finish}=scene.g
  const key=theme+'/'+id+'/'+d+'/header'
  const row=id>=9?95:90,z=v-.108,y=h+.183
  const mark=[],faces=[]
  for(let i=0;i<idx.length;i+=3){
    const q=idx.slice(i,i+3),tri=q.map(j=>at(pos,j)),[a,c,f]=tri
    if(tri.every(p=>Math.abs(p[2]-z)<1e-5&&Math.abs(p[0])<1.23)&&q.every(j=>finish[2*j+1]===row))mark.push(tri)
    else if(tri.some(p=>p[2]>z+.00001)&&tri.some(p=>p[1]>=1.5)&&tri.some(p=>p[0]>-1.75)&&tri.some(p=>p[0]<1.75))
      faces.push([a,sub(c,a),sub(f,a)])
  }
  if(mark.length!==2)emit(key,'transit fascia lost '+mark.length)
  signs++
  for(const eye of [[0,1.65,v+5.31],[-7.73,1.68,v+3.52],[7.73,1.68,v+3.52],[0,2.96,v+14.73]]){
    for(let i=-10;i<=10;i++)for(let j=-3;j<=3;j++){
      const line=sub([i*.12,y+.09*j,z],eye)
      rays++
      for(const [a,e,f] of faces){
        const q=cross(line,f),det=dot(e,q)
        if(Math.abs(det)<1e-9)continue
        const v=sub(eye,a),t=dot(v,q)/det
        if(t<0||t>1)continue
        const k=cross(v,e),s=dot(k,line)/det
        if(s<0||s+t>1)continue
        const u=dot(k,f)/det
        if(u>0&&u<1-1e-6){emit(key,'header hidden from '+fmt(eye)+' by '+fmt(a));break}
      }
    }
  }
  if(!shape)return
  // Find only the newly fitted porch in the real passage geometry.
  // Count its visible area after z-buffering with all tenant stock,
  // retaining the actual column and opaque sign occluders in frame.
  let start=-1
  for(let p=0;p<=pos.length-shape.length;p+=3){
    if(pos[p]!==shape[0]||pos[p+1]!==shape[1]||pos[p+2]!==shape[2])continue
    if(shape.every((value,j)=>pos[p+j]===value)){start=p/3;break}
  }
  if(start<0)emit(key,'porch geometry missing from assembled passage')
  const end=start+shape.length/3
  const column=cases.indexOf(id),r=v-front
  const shots=[
    [[-8.582,1.65,v+4.37],[2.362,h-.964,v-.31],.986],
    [[-1.117,1.65,v+.87],[.541,h-.653,front+.26*r],1.173],
    [[6.704,1.65,v+1.99],[14.481,h-.877,front+.691*r],.981],
    // Along the frontage at walking height, then back from the lane.
    [[-9.57,1.65,v+.842],[3.183,h-1.81,v-1.641],.877],
    [[18.37,1.47,v+6.81],[-1.181,h-2.31,v-.817],.545],
  ]
  for(const [i,[eye,target,fov]] of shots.entries()){
    console.log(key,'camera',JSON.stringify({eye,target,fov}))
    const input=await plate({g:scene.g,eye,target,fov,start,end,key:key+'/'+i})
    const sheet=i<3?cells:boulevard
    sheet.push({input,top:(i%3)*(height+5),left:column*(width+5)})
  }
}
for(const theme of themes){
  const cells=[],boulevard=[]
  for(let id=0;id<12;id++)for(const d of [1,2]){
    const shape=inspect(theme,id,d)
    await assembled(theme,id,d,cells,boulevard,shape)
  }
  if(cells.length)await sharp({create:{width:width*3+10,height:height*3+10,channels:3,background:'#17191c'}})
    .composite(cells).jpeg({quality:94}).toFile('porch-'+theme+'.jpg')
  if(boulevard.length)await sharp({create:{width:width*3+10,height:height*2+5,channels:3,background:'#17191c'}})
    .composite(boulevard).jpeg({quality:94}).toFile('boulevard-'+theme+'.jpg')
}
console.log([...flags].slice(0,90))
console.log({draws,max,cost,lowest,seats,signs,neon,rays,diffusers,lightRays,lensArea,issues:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
