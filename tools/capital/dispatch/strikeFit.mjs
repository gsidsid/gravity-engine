// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/strikeFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=804,H=451,gapPixels=5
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
    triangles.push({red:Math.round(g.tint[4*idx[n]]*255),mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat,red} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat,red})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

// Recheck the charge seal every two degrees at 0.2–0.3 mm pitch.
// Evaluate nearest-surface continuity against the complete assembled
// shoulder, including charging controls, then ray-test the real camera.
const centre=[9842.667437864913,552.9885,7697.196982840501]
const [dx,dz]=[-.8026674304591764,.5964268572759474]
function local(world){
  const [x,y,z]=sub(world,centre)
  return [x*dz-z*dx,y,x*dx+z*dz]
}
const eye=local([9839.197244021054,554.2776127200001,7694.245501440274])
const poses=[[eye,[-.879,.6,-.892],5.45],
  [[-1.944,.727,-1.142],[-.884,.602,-.889],2.19]]
const mm=x=>Math.round(1000*x*100)/100
const rayClear=(a,w,tri)=>{
  const d=sub(w,a)
  for(const [o,u,v] of tri){
    const p=cross(d,v),det=dot(p,u)
    if(abs(det)<1e-11)continue
    const h=sub(a,o),s=dot(p,h)/det
    if(s< -1e-7||s>1.0000001)continue
    const b=cross(h,u),t=dot(d,b)/det
    if(t< -1e-7||s+t>1.0000001)continue
    const k=dot(v,b)/det
    if(k>.00001&&k<.99999)return false
  }
  return true
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,17,d)
    const g=work.g,idx=[],tri=[],width=[],lift=[]
    check(g.idx.length/3<=(d===2?62000:26000),key,'budget',g.idx.length/3)
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),v=ids.map(j=>point(g.pos,j))
      if(v.every(p=>p[0]>-.774)||v.every(p=>p[1]<.457)||v.every(p=>p[1]>.922))continue
      const [a,c,b]=v
      if(!v.every(p=>p[0]>-.84))tri.push([a,sub(c,a),sub(b,a)])
      if(v.every(p=>p[2]<-1.031)||v.every(p=>p[2]>-.728))continue
      idx.push(...ids)
    }
    const sample=planes({idx,pos:g.pos,uv:g.uv,tint:g.tint,finish:g.finish},0)
    // Trace both long edges on the painted wing. Test straightness in
    // both inspection photos and in the side elevation. A mathematically
    // vertical mask may still bend visibly over a character crease.
    for(const side of [-1,1]){
      const centres=[]
      for(let i=0;i<=36;i++){
        const y=.566+i*.002,v=[]
        for(let j=0;j<=86;j++){
          const z=-.887+side*(.071+.0002*j),p=sample(y,z)[0]
          if(p?.mat===67&&p?.red===17)v.push([p.d,y,z])
        }
        check(v.length>22&&v.length<57,key,'missing shear',side,y,v.length)
        if(v.length)centres.push(v[v.length>>1])
      }
      if(centres.length!==37)continue
      const straight=(coords)=>{
        const A=coords[0],B=coords.at(-1)
        const [dx,dy]=[B[0]-A[0],B[1]-A[1]]
        return max(...coords.map(([x,y])=>abs((x-A[0])*dy-(y-A[1])*dx)/Math.hypot(dx,dy)))
      }
      const error=poses.map(([camera,tar,f])=>{
        const look=unit(sub(tar,camera)),right=unit(cross(look,[0,1,0])),up=unit(cross(right,look))
        return straight(centres.map(p=>{
          const u=sub(p,camera),k=f*W/dot(u,look)
          return [k*dot(u,right),k*dot(u,up)]
        }))
      })
      const zError=mm(straight(centres.map(p=>[p[2],p[1]])))
      const xError=mm(straight(centres.map(p=>[p[0],p[1]])))
      console.log(key,{side,zError,xError,bowPixels:error})
      check(zError<.39&&xError<2.45,key,'die drift',side,zError,xError)
      check(max(...error)<1.36,key,'projection',side,error)
    }
    let rays=0,clear=0
    for(let i=0;i<180;i++){
      const a=(i+.073)*Math.PI/90,dy=.061*Math.cos(a),dz=.087*Math.sin(a)
      const ring=[]
      let band
      for(let j=0;j<=240;j++){
        const r=.681+.0032*j,y=.602+r*dy,z=-.887+r*dz
        const hits=sample(y,z),hit=hits[0]
        rays++
        if(!hit||hit.mat!==67||hit.red!==17){band=null;continue}
        if(!band){band=[];ring.push(band)}
        const seat=hits.find(h=>h.mat===69)
        band.push([hit.d,y,z,seat?seat.d-hit.d:-1])
      }
      check(ring.length===1,key,'broken seal',2*i,ring.map(p=>p.length))
      if(!ring.length)continue
      const strip=ring[0],p=strip[strip.length>>1]
      width.push(mm(Math.hypot(dy,dz)*.0032*strip.length))
      lift.push(mm(p[3]))
      if(rayClear(p.slice(0,3),eye,tri))clear++
    }
    check(clear>=176,key,'camera obstruction',clear)
    check(min(...width)>3.68&&max(...width)<14,key,'width',min(...width),max(...width))
    check(min(...lift)>.35&&max(...lift)<7,key,'gasket stand',min(...lift),max(...lift))
    console.log(key,JSON.stringify({count:g.idx.length/3,rays,clear,
      widthMM:[min(...width),max(...width)],liftMM:[min(...lift),max(...lift)]}))
    if(!sharp)continue
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:(2-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:W*2+gapPixels,height:H*2+gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('strikeFit-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
