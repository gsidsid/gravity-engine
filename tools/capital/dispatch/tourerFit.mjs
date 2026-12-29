// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/tourerFit.mjs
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

// Sample first returns through the *assembled* hatch, including fleet
// badging and the loaded suspension. A rear lamp may clear its own
// reflector in isolation but disappear behind a painted quarter.
const poses=[
  [[2.542,1.216,-4.719],[.12,.839,-1.524],.978],
  [[.024,.819,-4.163],[0,.632,-2.253],.788],
  [[2.682,.818,-2.878],[.753,.733,-1.961],1.073],
  [[-.932,.808,-3.195],[-.563,.697,-2.354],1.018],
  [[.151,.537,-3.216],[.013,.625,-2.362],.792],
  [[-5.843,1.114,-.923],[0,.852,-.184],1.019],
]
const mm=x=>+(x*1e3).toFixed(2)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,4,d)
    const {g}=work,idx=[]
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3)
      if(ids.some(j=>g.pos[3*j+2]<-2.07))idx.push(...ids)
    }
    const shape={pos:g.pos,uv:g.uv,idx,finish:g.finish}
    const rear=planes(shape,2),side=planes(shape,0)
    let rays=0,paint=0,amber=0,stop=0,bandWidth=[],lip=[],slices=0
    for(const s of [-1,1]){
      for(let k=0;k<=112;k++){
        const x=.3434+k*.004,upper=[],lower=[]
        const gap=d&&x>.617&&x<.624
        for(let j=0;j<137;j++){
          const y=.5683+.002*j,h=rear(s*x,y)[0]
          const lit=h?.band===6||h?.band===9
          rays++
          check(h&&h.d< -2.24,key,'hole',s,mm(x),mm(y))
          if(!lit)continue
          if(h.band===9)amber++
          else stop++
          if(y>.709)upper.push(y)
          else lower.push(y)
          check(!gap,key,'lock jammed',s,mm(x),mm(y))
          if(y<=.709)check(h.band===(x>.637?9:6),key,'wrong lens',mm(x),mm(y),h.band)
        }
        if(gap)continue
        const width=upper.length*2
        check(width>=16&&width<=20,key,'light signature',s,mm(x),width)
        check(lower.length>=3&&lower.length<=21,key,'indicator or return',s,mm(x),lower.length*2)
        bandWidth.push(width)
      }
      for(let i=0;i<105;i++){
        const z=-2.2997+i*.0014
        const h=side(.82,z).at(s<0?0:-1),base=side(.697,z).at(s<0?0:-1)
        check(h?.band===6&&base?.mat===72,key,'quarter',s,mm(z),JSON.stringify(h),JSON.stringify(base))
        if(base?.mat===72)paint++
        if(h&&base)lip.push(mm(s*(h.d-base.d)))
        rays+=2
      }
      for(let i=0;i<25;i++)for(let j=0;j<8;j++){
        const x=s*(.0003+i*.0082),y=.504+j*.0156
        const mark=rear(x,y)[0]
        check(mark?.mat===72&&abs(mark.d+2.401)<.0005,key,'plate frame',s,mm(x),mm(y),JSON.stringify(mark))
        rays++
      }
      if(!d)continue
      for(let i=0;i<102;i++){
        const x=.0009+i*.00546,y=.856+.02*(x-.108)
        const gap=rear(x*s,y)[0]
        check(gap?.mat===65||gap?.mat===66,key,'lift rail',s,mm(x),JSON.stringify(gap))
        rays++
      }
      for(let i=0;i<20;i++){
        const y=.4831+i*.004
        const joint=rear(s*.6205,y)[0]
        check(joint?.mat===68||joint?.mat===67,key,'jamb',s,mm(y),JSON.stringify(joint))
        slices++
        rays++
      }
    }
    console.log(key,JSON.stringify({triangles:g.idx.length/3,vertices:g.pos.length/3,rays,stop,amber,paint,slices,
      stopWidthMM:[min(...bandWidth),max(...bandWidth)],rollMM:[min(...lip),max(...lip)]}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('tourer-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
