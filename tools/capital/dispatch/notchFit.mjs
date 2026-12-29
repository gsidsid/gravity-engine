// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/notchFit.mjs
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

// Check the silhouette of the fully assembled return, both sides,
// including the original jump between heel and pressure outlet.
const poses=[
  [[3.264,1.1,-3.497],[.343,.631,-1.861],1.09],
  [[2.783,.719,-2.04],[.843,.574,-2.009],1.38],
  [[-.852,.79,-3.338],[-.597,.633,-2.298],1.01],
  [[-1.504,.726,-1.961],[-.864,.524,-2.16],.617],
  [[.204,.776,-4.816],[.006,.663,-1.937],1.04],
  [[-5.817,1.036,-.241],[0,.738,-.025],1.046],
]
const mm=x=>+(x*1e3).toFixed(2)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,10,d)
    const {g}=work,idx=[]
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3)
      if(ids.some(j=>g.pos[3*j+2]< -1.93))idx.push(...ids)
    }
    const shape={pos:g.pos,uv:g.uv,idx,finish:g.finish}
    const side=planes(shape,0)
    const ledges=[],jumps=[],lips=[]
    let modes=0,rays=0
    for(const y of [.2874,.3651,.4617,.5353,.6161,.6883,.7516]){
      let last=NaN
      for(let i=0;i<=172;i++){
        const z=-2.2824+i*.00187
        const line=side(y,z)
        const a=-line[0]?.d,b=line.at(-1)?.d
        if(!(a>.834&&b>.834&&abs(a-b)<.0002)){
          check(false,key,'open/asymmetric',mm(y),mm(z),mm(a),mm(b))
          continue
        }
        if(i&&Number.isFinite(last))jumps.push(abs(mm(a-last)))
        if(z> -2.2&&z< -2.04)ledges.push(mm(a))
        if(d&&abs(z+2.105-.037*(y-.519))<.0024)lips.push(line.at(-1).mat)
        if(z>-2.232&&[6,9].includes(line[0].band))modes++
        last=a;rays+=2
      }
    }
    check(min(...ledges)>853&&max(...ledges)<932,key,'heel excursion',min(...ledges),max(...ledges))
    check(max(...jumps)<(d?6:10),key,'wall step mm',max(...jumps))
    check(!modes,key,'brake lamp escaped aperture',modes)
    console.log(key,JSON.stringify({triangles:g.idx.length/3,rays,surfaceMM:[min(...ledges),max(...ledges)],
      worstStepMM:max(...jumps),materialsAtSplit:[...new Set(lips)],modes}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('notch-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
