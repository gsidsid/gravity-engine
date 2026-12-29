// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/waistFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=724,H=424,gapPixels=5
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

// The shelf, gutters, thermal blades and repeater are sampled after
// the entire vehicle has been built. No material proxies.
const poses=[
  [[3.19,1.289,5.502],[.132,.608,1.294],1.423],
  [[2.438,.401,2.664],[.492,.509,2.196],1.22],
  [[-1.369,.674,3.816],[-.207,.501,2.354],.97],
  [[.326,1.74,3.364],[.142,.744,1.83],.838],
  [[.014,.392,3.62],[.012,.491,2.396],.687],
  [[1.334,.702,3.004],[.704,.581,2.341],1.05],
]
const mm=x=>+(x*1000).toFixed(2)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,10,d)
    const {g}=work,idx=[],hood=[]
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),v=ids.map(n=>point(g.pos,n))
      if(v.some(p=>p[2]>2.186)&&!v.every(p=>p[1]>.773))idx.push(...ids)
      if(v.some(p=>p[2]>1.206)&&v.some(p=>p[1]>.635))hood.push(...ids)
    }
    const face=planes({pos:g.pos,uv:g.uv,idx,finish:g.finish},2)
    const deck=planes({pos:g.pos,uv:g.uv,idx:hood,finish:g.finish},1)
    const front=(x,y)=>face(x,y).at(-1)
    const top=(x,z)=>deck(z,x).at(-1)
    let rays=0,crest=0,wing=0,light=0
    const gaps=[],grooves=[],stands=[]
    for(const q of [-1,1]){
      // Look up the actual paint land outside the brass and pin set.
      for(let j=0;j<=20;j++)for(let m=0;m<=36;m++){
        const x=q*(.113+j*.0027),y=.620+.0024*m
        const t=front(x,y)
        check(t?.mat===69&&abs(t.d-2.412)<1e-5,key,'stamp',x,y,t?.d)
        crest++
      }
      for(const x of [.32,.44,.578,.671,.736]){
        const trace=[]
        for(let j=0;j<=107;j++){
          const y=.57+j*.0005,t=front(x*q,y)
          if(t?.band===(x>.7?9:5))trace.push(t.d)
        }
        check(trace.length>=16&&trace.every(t=>abs(t-2.445)<.00001),key,'leading station',q,x,trace.length)
        light+=trace.length
      }
      for(let m=0;m<=78;m++){
        const z=1.319+m*.01275
        for(const x of [.345,.46,.537,.597,.648,.71,.768,.804]){
          const u=top(q*x,z),v=top(q*x,z+.003)
          check(u&&v&&u.d>.664&&u.d<.918,key,'bonnet gap',mm(q*x),mm(z),u?.d)
          if(u&&v)gaps.push(mm(abs(u.d-v.d)))
          rays++
        }
      }
      for(const x of [.071,.203,.327,.481]){
        const spans=[]
        for(let j=0;j<156;j++){
          const h=.26+j*.001,u=front(q*x,h)
          check(u&&u.d>=2.188&&u.d<2.438,key,'cooler hole',x,h,u?.d)
          if(u)spans.push(u.d)
        }
        const variation=mm(max(...spans)-min(...spans))
        if(d)check(variation>44,key,'blocked slats',q,x,variation)
        stands.push(variation)
      }
      if(!d)continue
      for(let m=0;m<22;m++){
        const z=1.417+m*.041
        let n=0
        for(let i=0;i<=158;i++){
          const t=top(q*(.504+i*.001),z)
          if(t?.mat===67)n++
        }
        check(n>=5&&n<=7,key,'rolled gutter',q,mm(z),n)
        grooves.push(n)
      }
      for(let i=0;i<41;i++){
        const x=.769+i*.0028,y=.596+i*.00034
        const p=front(x*q,y)
        check(p&&p.d>2.24,key,'marker backing',q,mm(x))
        wing++
      }
    }
    console.log(key,JSON.stringify({triangles:g.idx.length/3,rays,crest,light,wing,
      maxTransitionMM:max(...gaps),gutterMM:[min(...grooves),max(...grooves)],
      coolingMM:[min(...stands),max(...stands)]}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('waist-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
