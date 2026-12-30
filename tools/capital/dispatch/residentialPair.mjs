// Hosted Node 24. Real street LODs, measured envelope, all wall finishes and
// bearing contacts. PLATES=1 for a 3 × 3 contact sheet of the near models.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {addressModel}=await library('../urban/models.ts')
const {dimensions}=await library('../urban/chart.ts')
const {sub,dot,cross,Y,unit}=await library('../vessel/geometry.ts')
const {tile}=await library('../port/kit.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??772),height=Math.round(width*.662)
const at=(p,j)=>p.slice(j*3,j*3+3),fmt=p=>p.map(k=>+k.toFixed(4)).join(',')
const ref=v=>v?.method+'('+fmt(v.low.map((x,i)=>(x+v.high[i])*.5))+')'
let failures=0,samples=0,total=0
function clip(path,axis,edge,dir){
 const out=[]
 for(let i=0;i<path.length;i++){
   const a=path[i],b=path[(i+1)%path.length],u=dir*(a[axis]-edge),v=dir*(b[axis]-edge)
   if(u>=0)out.push(a)
   if((u>=0)!==(v>=0))out.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)))
 }
 return out
}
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

for(const theme of themes){
 const panels=[],costs=[0,0,0],max=[0,0,0]
 for(const f of [0,1,2])for(const k of [0,1,2]){
  const [u,v,h]=dimensions(f,k),door=v-[3.71,4.06,6.54][f]
  let signed,shape
  for(const d of [0,1,2]){
    const tag=theme+'/'+f+'/'+k+'/'+d,w=new Works(),done=capture(w),g=w.g
    addressModel(w,theme,f,k,d,true)
    const parts=done(),{pos,norm,idx}=g,{finish,uv}=g.content()
    const flags=new Set(),flag=s=>flags.add(s)
    if(!idx.length||![pos,norm,uv,finish].every(r=>r.every(Number.isFinite)))flag('bad buffer')
    const glass=new Set(),rooms=[]
    for(const a of w.faces)if(a.id===tile.windows||a.id===tile.glazing||a.id===tile.ribbon){
      for(let i=0;i<4;i++)glass.add(a.at+i)
      if(a.id===tile.windows)rooms.push(a)
    }
    if(rooms.length<2)flag('aperture count '+rooms.length)
    if(d===2&&JSON.stringify(rooms.map(r=>r.p))!==signed)flag('window alignment')
    if(d===1)signed=JSON.stringify(rooms.map(r=>r.p))
    const primary=new Works()
    addressModel(primary,theme,f,k,d)
    const original=primary.faces.filter(a=>a.id===tile.windows).map(r=>r.p)
    if(JSON.stringify(original)!==JSON.stringify(rooms.map(r=>r.p)))flag('alternate window drift')
    const bound=[[-u,u],[0,h],[-v,v]],low=[1e6,1e6,1e6],high=low.map(x=>-x)
    // addressModel rescales the legacy L0 model and its panes after capture.
    for(const p of parts){
      if(!d){
        for(let k=0;k<3;k++){
          p.low[k]=Infinity;p.high[k]=-Infinity
          for(let i=p.start;i<p.end;i++){
            p.low[k]=Math.min(p.low[k],pos[3*i+k]);p.high[k]=Math.max(p.high[k],pos[3*i+k])
          }
        }
      }
      for(let i=0;i<3;i++){
        low[i]=Math.min(low[i],p.low[i]);high[i]=Math.max(high[i],p.high[i])
        if(p.low[i]<bound[i][0]-.0002||p.high[i]>bound[i][1]+.0002)
          flag('outside '+ref(p)+' '+fmt(p.low)+' '+fmt(p.high))
      }
    }
    if(high[1]<h-1.21)flag('short by '+(h-high[1]))
    if(d===2&&Math.abs(shape-high[1])>.55)flag('LOD height '+shape+' / '+high[1])
    shape=high[1]
    let j=0
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3),tri=ids.map(k=>at(pos,k)),[a,b,c]=tri
      while(j+1<parts.length&&ids[0]>=parts[j].end)j++
      const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
      if(!(area>1e-10)||ids.some(k=>dot(at(norm,k),n)>-.51*area))
        flag('wind '+ref(parts[j])+' '+fmt(a)+' '+fmt(b)+' '+fmt(c))
      if(d&&Math.max(a[2],b[2],c[2])>=door+.78){
        let t=tri
        for(const [axis,edge,dir] of [[1,2.32,-1],[1,.091,1],[2,door+.78,1],[0,-1.316,1],[0,1.316,-1]]){
          t=clip(t,axis,edge,dir)
          if(!t.length)break
        }
        samples++
        if(t.length)flag('entry '+ref(parts[j]))
      }
    }
    for(const issue of skins(g,parts))flag('overlap '+issue)
    for(const set of islands(g,parts))flag('loose '+set.length+' '+ref(set[0])+' '+fmt(set[0].low))
    const count=idx.length/3
    costs[d]+=count;max[d]=Math.max(max[d],count)
    console.log(tag,count,'tris',parts.length,'components',rooms.length,'room panes',fmt(low),fmt(high),flags.size,'flags')
    failures+=flags.size;total++
    for(const issue of [...flags].slice(0,+(process.env.LIMIT??20)))console.log(tag,issue)
    if(sharp&&d===+(process.env.LEVEL??2)){
      const front=process.env.CLOSE==='1',z=(front?13:Math.max(h*1.316,u*1.642))
      const eye=front?[-8.44,1.65,v+z]:[-u*1.23,h*1.1+v*1.98,v*1.1]
      const target=front?[-u*.12,6.5,v-3.63]:[0,h*.69,.3]
      const input=await plate({g,eye,target,fov:front?.934:.996,glass})
      panels.push({input,left:k*width,top:f*height})
    }
  }
 }
 console.log(theme,{costs,max})
 if(sharp)await sharp({create:{width:width*3,height:height*3,channels:3,background:'#c8c8c8'}})
   .composite(panels).jpeg({quality:94}).toFile('pair-'+theme+'.jpg')
}
console.log({total,samples,failures})
if(failures&&process.env.STRICT!=='0')process.exitCode=1
