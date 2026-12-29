// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/fairleadFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=776,H=436,gapPixels=5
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

// Optical depth and width of the Nami's two main running guides,
// alongside the unbroken press between each light and the wheel arch.
const poses=[
  [[-3.112,1.439,4.821],[-.111,.774,1.514],1.038],
  [[.002,.827,4.195],[0,.661,2.28],.807],
  [[-2.371,.976,3.024],[-.693,.662,1.955],1.101],
  [[-1.092,.886,3.043],[-.567,.608,2.378],1.127],
  [[.122,.497,3.338],[.136,.58,2.374],.944],
  [[-3.069,.84,1.531],[-.784,.639,1.869],1.307],
]
const mm=x=>+(x*1e3).toFixed(2)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,11,d)
    const {g}=work,idx=[]
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3)
      if(ids.some(j=>g.pos[3*j+2]>2.1))idx.push(...ids)
    }
    const shape={pos:g.pos,uv:g.uv,idx,finish:g.finish}
    const face=planes(shape,2),side=planes(shape,0)
    const front=(x,y)=>face(x,y).at(-1)
    let rays=0,led=0,amber=0
    const rise=[],cheek=[],weight=[],width=[],slope=[]
    for(const s of [-1,1]){
      for(let i=0;i<103;i++){
        const x=.3973+i*.0032
        const top=front(s*x,.7462)
        check(top?.mat===69,key,'crown',mm(x),JSON.stringify(top))
        if(top)rise.push(mm(2.445-top.d))
        rays++
        let n=0
        for(let j=0;j<49;j++){
          const y=.6427+j*.00148
          const h=front(s*x,y)
          check(h&&h.d>=2.398,key,'aperture',s,mm(x),mm(y),JSON.stringify(h))
          if(h?.band===5){
            check(abs(h?.d-2.445)<.00001,key,'diode depth',s,mm(x),mm(y))
            n++
          }
          rays++
        }
        width.push(mm(n*.00148))
        check(n>=12&&n<=17,key,'guide width',s,mm(x),n)
      }
      for(let i=0;i<=97;i++){
        const x=.5207+i*.00222
        const h=front(s*x,.5937)
        const band=x<.681?5:x>.71?9:0
        if(band){
          check(h?.band===band&&abs(h.d-2.445)<.00001,key,'signalling',mm(s*x),JSON.stringify(h))
          if(band===5)led++
          else amber++
        }
        rays++
      }
      for(let i=0;i<17;i++){
        const y=.5583+.008*i
        let prev
        for(let j=0;j<=86;j++){
          const x=.8204+j*.0005
          const h=front(s*x,y)
          check(h?.mat===69,key,'wing',mm(s*x),mm(y),JSON.stringify(h))
          if(h){
            if(!j)cheek.push(mm(2.445-h.d))
            if(prev)slope.push(mm(abs(h.d-prev.d)))
          }
          prev=h
          rays++
        }
      }
      for(let i=0;i<=100;i++){
        const z=2.37-i*.00231
        const h=side(.629,z).at(s<0?0:-1)
        check(h&&s*h.d>.802,key,'outer cheek',s,mm(z),JSON.stringify(h))
        if(h)weight.push(mm(s*h.d))
        rays++
      }
    }
    const span=v=>[min(...v),max(...v)]
    check(min(...rise)>0&&max(...rise)<44,key,'upper return',span(rise))
    check(min(...cheek)>0&&max(...cheek)<55,key,'outer return',span(cheek))
    check(max(...slope)<6,key,'fender step',span(slope))
    console.log(key,JSON.stringify({rays,triangles:g.idx.length/3,led,amber,upperMM:span(rise),cheekMM:span(cheek),
      guideMM:span(width),wingMM:span(weight),stepMM:max(...slope)}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('fairlead-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
