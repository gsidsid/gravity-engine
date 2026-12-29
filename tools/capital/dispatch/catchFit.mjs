// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/catchFit.mjs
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
// Use the full estate, with the wing and the real flanges in place.
const poses=[
  [[-.594,.935,-3.609],[0,.691,-2.402],.671],
  [[.021,.776,-3.108],[.327,.679,-2.382],.859],
  [[-1.005,.489,-3.172],[-.297,.784,-2.42],1.105],
  [[1.248,.939,-3.399],[.384,.749,-2.235],1.154],
  [[-.136,1.042,-4.328],[0,.661,-2.266],.826],
  [[3.471,1.516,-5.81],[0,.866,-.131],.908],
]
const mm=x=>+(x*1e3).toFixed(2)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,4,d)
    const g=work.g,side=planes(g,0),rear=planes(g,2)
    let seam=0,grip=0
    const sight=[],centres=[],surfaces=[],rims=[]
    for(const q of [-1,1]){
      if(d>0)for(let j=0;j<65;j++){
        const x=.166+j*.0058,y=.856+.02*(x-.108)
        const h=rear(x*q,y)[0],upper=rear(x*q,.895)[0]
        check(h?.mat===66||h?.mat===65,key,'grip interrupted',x*q,y,JSON.stringify(h))
        check(upper?.mat===72,key,'seal exposed over lip',x*q,JSON.stringify(upper))
        grip++
      }
      if(d===2){
        for(let i=0;i<60;i++)for(const [x,y] of [[.003+i*.0036,.463],[.255,.484+i*.004]]){
          const h=rear(x*q,y)[0]
          check(h?.mat===68||h?.mat===67,key,'seal discontinuous',x*q,y,JSON.stringify(h));seam++
        }
        for(const [x,y] of [[.244,.468],[.255,.647],[.255,.665],[.263,.747],[.277,.756]]){
          const h=rear(x*q,y)[0]
          check(h?.mat===68||h?.mat===67,key,'corner break',x*q,y,JSON.stringify(h));seam++
        }
      }
      for(const [x,y,band] of [[.552,.736,6],[.762,.611,9]]){
        const a=rear(x*q,y)[0]
        check(a?.band===band&&abs(a.d+2.445)<1e-6,key,'rear beam',x*q,y,JSON.stringify(a))
      }
      // Across the curved heel behind the last wheel. At the outer
      // guide, read the first face visible from across a street.
      for(let j=0;j<=30;j++){
        const z=-2.45+.149+.145*j/30
        const marker=side(.82,z).at(q<0?0:-1)
        const base=side(.705,z).at(q<0?0:-1)
        check(marker?.band===6,key,'guide covered',q,z,JSON.stringify(marker))
        check(base&&base.d*q>.86&&base.band!==6,key,'heel',q,z,JSON.stringify(base))
        if(!marker||!base)continue
        centres.push(mm(q*marker.d))
        surfaces.push(mm(q*base.d))
        sight.push(mm(q*(marker.d-base.d)))
      }
      // An optical extension or protruding hem past the return would
      // be exposed on both the upper and lower edges in this band.
      for(let i=0;i<12;i++)for(let j=0;j<25;j++){
        const z=-2.45+.375+.005*i,y=.549+.012*j
        const face=side(y,z).at(q<0?0:-1)
        if(face)rims.push(mm(q*face.d))
        check(face&&face.band!==6,key,'heel tip',q,z,y,JSON.stringify(face))
      }
    }
    console.log(key,JSON.stringify({seam,grip,triangles:g.idx.length/3,edge:[min(...centres),max(...centres)],heel:[min(...surfaces),max(...surfaces)],projection:[min(...sight),max(...sight)],lip:max(...rims)}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('catch-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
