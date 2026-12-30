// Hosted production nose. Locate the bright ring in the actual car,
// derive its normal and inspect the socket at centre, face and washer.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=570,H=320,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}


const mm=n=>+(1000*n).toFixed(3)
const {impactBar}=await library('mobility/motor/ordoPress.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {mul,add}=await library('../vessel/geometry.ts')
const rgb=(g,i)=>g.tint.slice(i*4,i*4+3).reduce((a,c)=>256*a+Math.round(c*255),0)
const mid=p=>mul(p.reduce(add,[0,0,0]),1/p.length)
const radius=(a,b)=>Math.hypot(...sub(a,b))
const move=(a,b,x)=>add(a,mul(b,x))
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const w=new Works(),b=vehicle(w,theme,4,2),g=w.g
  impactBar(b)
  const tiles=[]
  for(const [j,q] of [-1,1].entries())for(const [c,x] of [.616,.85].entries()){
    const key=theme+'/'+(x*q)
    const ring=new Map()
    for(let i=0;i<g.pos.length/3;i++){
      const p=point(g.pos,i)
      if(abs(p[0]-q*x)>.014||abs(p[1]-.491)>.023||rgb(g,i)!==0x918f88)continue
      ring.set(p.map(n=>Math.round(n*1e6)).join('/'),p)
    }
    check(ring.size===30,key,'ring',ring.size)
    if(ring.size!==30)continue
    const arc=[...ring.values()],o=mid(arc)
    const top=arc.filter(p=>radius(p,o)<.00815)
    const rim=arc.filter(p=>radius(p,o)>.00815)
    check(top.length===18&&rim.length===12,key,'rim roundness',top.length,rim.length)
    const normal=unit(sub(mid(top),mid(rim))),centre=move(mid(top),normal,-.00245)
    const right=unit(cross([0,1,0],normal)),up=cross(normal,right)
    const into=p=>[dot(p,right),dot(p,up),dot(p,normal)]
    const local={pos:[],idx:[],finish:g.finish,uv:g.uv}
    for(let i=0;i<g.pos.length/3;i++)local.pos.push(...into(sub(point(g.pos,i),centre)))
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3)
      if(ids.some(k=>abs(local.pos[k*3])<.064&&abs(local.pos[k*3+1])<.045))local.idx.push(...ids)
    }
    const trace=planes(local,2)
    const floor=trace(0,0).at(-1)
    check(abs(floor.d-.00082)<.00003,key,'socket floor',mm(floor.d))
    let high=0,low=1,seat=1,wall=1,maxDeviation=0
    for(let i=0;i<48;i++){
      const t=(i+.27)*Math.PI/24
      for(const r of [.0057,.0091]){
        const a=trace(r*Math.cos(t),r*Math.sin(t))
        const paint=a.findLast(p=>p.mat===b.ink[2])?.d
        if(!Number.isFinite(paint)){check(false,key,'missing paint',r,i);continue}
        const z=a.at(-1).d
        high=max(high,z-paint)
        low=min(low,z-paint)
        if(r<.007)wall=min(wall,z-floor.d)
        seat=min(seat,.0038+paint)
        maxDeviation=max(maxDeviation,abs(paint))
      }
    }
    check(high<.0038&&low>.0001,key,'proud or buried',mm(high),mm(low))
    check(wall>.0015&&seat>.0018,key,'no hex or backing',mm(wall),mm(seat))
    check(normal[2]>.77&&normal[1]<-.16&&q*normal[0]>(x<.8?.003:.31),key,'angle',normal)
    console.log(key,{high:mm(high),low:mm(low),seat:mm(seat),depth:mm(wall),variation:mm(maxDeviation),axis:normal.map(mm)})
    if(!sharp)continue
    const cam=move(move(move(centre,normal,.139),up,.036),right,c===1?q*.085:-q*.029)
    const {data}=image(g,cam,centre,.85,W*2,H*2)
    const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
    tiles.push({input,left:c*(W+gapPixels),top:j*(H+gapPixels)})
  }
  if(sharp&&tiles.length)await sharp({create:{width:W*2+gapPixels,height:H*2+gapPixels,channels:3,background:'#192126'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('flushkey-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
