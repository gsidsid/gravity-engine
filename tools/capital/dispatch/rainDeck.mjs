// Hosted f90 and f114 roof survey. Test all seven cut plans independently,
// locate each face in the actual address and check its final weather stock.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {drawStreet}=await library('../view/streetModels.ts')
const {dimensions}=await library('../urban/chart.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {finish}=await library('../view/slices.ts')
const {roofStudy}=await library('../urban/daylight/relief.ts')
const {courtDeck,pressDeck}=await library('fitout/rainDeck.ts')
const {plans}=await library('../urban/fronts/plans.ts')
const {sub,dot,cross,Y,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??720),height=Math.round(width*.72)
const at=(p,j)=>p.slice(j*3,j*3+3),fmt=p=>p.map(k=>+k.toFixed(5)).join(',')
let failures=0,samples=0,total=0
async function plate({g,eye,target,fov,glass}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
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
      return (glass.has(x)?[.178,.245,.276]:g.tint.slice(x*4,x*4+3)).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth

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
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}


const key=q=>q.map(fmt).sort().join(' ')
function cuts(f,ice,dry){
 if(f===90)return plans[0].courses.map(([,l,r,a,c,,h,k])=>{
  const s=ice?.667:dry?.537:.586
  return [l+s,r-s,a+s,c-s,h,k-(2-Math.SQRT2)*s,plans[0].courts?.find(x=>x[2]===h)]
 })
 return [[-81.46,-36.8,39.8,15],[-35,19.8,53.4,18],[21.3,77.28,44.3,15]].map(([l,r,h,z])=>
   [l+1.23,r-1.23,-30.63,z+.61,h,3.17,(l+r)/2+(h>50?0:l<0?-6:9),h>50?5.61:-18.73,l<-40?1:-1])
}
function inside(p,a,b,c){
 const e=(a,b)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0])
 return e(a,b)>0&&e(b,c)>0&&e(c,a)>0
}
for(const theme of themes){
 const panels=[],ice=theme==='ice',dry=theme==='badlands'
 for(const f of [90,114])for(const level of [0,1,2]){
  const tag=theme+'/'+f+'/'+level
  const flag=(...a)=>{if(++failures<22)console.log(tag,...a)}
  const cutsHere=cuts(f,ice,dry),pieces=new Map()
  let A=0
  for(const [l,r,a,c,h,k,...equipment] of cutsHere){
    const g=new Works(),b={g,ice,dry,mid:level>0,fine:level>1}
    const rim=[[l+k,h,c],[r-k,h,c],[r,h,c-k],[r,h,a+k],[r-k,h,a],[l+k,h,a],[l,h,a+k],[l,h,c-k]]
    if(f===90)courtDeck(b,rim,...equipment)
    else pressDeck(b,rim,...equipment)
    const {pos,norm,idx}=g.g,triangles=[]
    const area=(r-l)*(c-a)-2*k*k
    let emitted=0
    const bound=(x,z)=>Math.min(x-l,r-x,z-a,c-z)>=-1e-7&&Math.min(x-l,r-x)+Math.min(z-a,c-z)>=k-1e-7
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3),pts=ids.map(j=>at(pos,j)),[a,b,d]=pts
      const n=cross(sub(b,a),sub(d,a)),length=Math.hypot(...n)
      if(!Number.isFinite(length)||length<1e-9||ids.some(j=>dot(at(norm,j),n)>-.997*length))flag('normals',key(pts))
      if(pts.some(([x,y,z])=>!bound(x,z)||y<h-.127||y>h+1e-6))flag('outside',key(pts))
      const face=key(pts)
      if(pieces.has(face))flag('duplicate',face)
      pieces.set(face,{ids:undefined,hot:g.heated?.some(([lo,hi])=>lo<=ids[0]&&ids[0]<hi)&&norm[3*ids[0]+1]>.7,area:-n[1]/2})
      if(n[1]<-1e-9)triangles.push(pts)
      else if(n[1]>1e-9)flag('underside',face)
      emitted-=n[1]/2
    }
    if(Math.abs(emitted-area)>.00001)flag('area',emitted,area)
    for(let x=l+.07635;x<r;x+=.2937)for(let z=a+.12031;z<c;z+=.2776){
      if(!bound(x,z))continue
      let hits=0
      const p=[x,h,z]
      for(const tri of triangles)if(inside(p,...tri))hits++
      if(hits!==1)flag('coverage',hits,fmt(p))
      samples++
    }
    A+=area;total++
  }
  const w=new Works(),roof=roofStudy(f,0,...dimensions(f,0))
  drawStreet(w,{theme,family:f,variant:0,level,roof})
  const {pos,idx,norm}=w.g
  const faceY=cutsHere.map(a=>a[4])
  let gutters=0
  for(let j=0;j<idx.length;j+=3){
    const h=pos[3*idx[j]+1]
    if(!faceY.some(y=>h>=y-.13&&h<y+.00001))continue
    const ids=idx.slice(j,j+3),face=key(ids.map(i=>at(pos,i))),mapped=pieces.get(face)
    if(mapped){
      if(mapped.ids)flag('duplicate in actual address',face)
      mapped.ids=ids
    }else if(f===90&&ice&&norm[3*ids[0]+1]>.7&&w.heated?.some(([lo,hi])=>ids[0]>=lo&&ids[0]<hi))gutters++
  }
  if(f===90&&ice&&gutters<64)flag('frozen drain',gutters)
  if(sharp){
    const lens=f===90?[[28,65.5,49],[0,19,0],.762]:[[64,155.4,115],[0,43,-6],.79]
    const input=await plate({g:w.g,eye:lens[0],target:lens[1],fov:lens[2],glass:new Set()})
    panels.push({input,left:level*width,top:(f===90?0:height)})
  }
  const stock=finish(prepareWorks(w,false,true)).panel
  let heated=0,mapped=0
  for(const [face,{ids,hot,area}] of pieces){
    if(!ids){flag('not emitted',face);continue}
    if(ids.some(j=>!!hot!==(stock[4*j]===-1)))flag('wrong warmth',face)
    if(hot)heated+=area
    if(ids.every(j=>stock[4*j+1]<-2-level&&stock[4*j+1]>-2.25-level))mapped+=area
  }
  const warm=heated/A,cover=mapped/A
  if(warm>(level?.15:.166)||ice&&f===114&&warm<.046)flag('excess trace or unserved',warm)
  if(cover<.51)flag('roof survey missing',cover)
  if(pieces.size>[205,458,900][level])flag('count',pieces.size)
  console.log(tag,'tris',pieces.size,'coverage',cover.toFixed(3),'trace',warm.toFixed(3),'gutters',gutters)
 }
 if(sharp)await sharp({create:{width:width*3,height:height*2,channels:3,background:'#c8c8c8'}})
  .composite(panels).jpeg({quality:94}).toFile('rainDeck-'+theme+'.jpg')
}
console.log({total,samples,failures})
if(failures&&process.env.STRICT!=='0')process.exitCode=1
