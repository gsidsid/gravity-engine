// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/quarterFit.mjs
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
const poses=[
  [[-2.381,.795,-2.832],[-.886,.516,-.877],2.11],
  [[2.181,.733,.317],[.838,.566,-.953],1.43],
  [[-1.798,.562,-.953],[-.86,.535,-.909],.97],
  [[1.966,.291,-.323],[.863,.345,-.723],1.54],
  [[-3.756,1.249,1.586],[-.613,.715,-.288],1.077],
  [[-5.873,1.19,.273],[0,.764,.05],.96],
]
const mm=x=>+(1000*x).toFixed(3)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,10,d)
    const g=work.g,widths=[],depths=[],lip=[]
    let grid=0
    for(const q of [-1,1]){
      const idx=[]
      for(let i=0;i<g.idx.length;i+=3){
        const hit=g.idx.slice(i,i+3),v=hit.map(n=>point(g.pos,n))
        if(v.every(p=>q*p[0]<.806)||v.every(p=>p[1]<.30)||v.every(p=>p[1]>.86)||v.every(p=>p[2]<-1.15)||v.every(p=>p[2]>-.582))continue
        idx.push(...hit)
      }
      const side=planes({pos:g.pos,uv:g.uv,idx,finish:g.finish},0)
      const first=(y,z)=>side(y,z).at(q<0?0:-1)
      for(let a=0;a<90;a++)for(let j=0;j<92;j++){
        const z=-1.056+.0048*a,y=.343+.0049*j
        const p=first(y,z)
        check(p&&p.d*q>.822,key,'hole',q,y,z)
        grid++
      }
      if(!d)continue
      for(const y of [.365,.414,.479,.511,.592,.63,.689,.731]){
        const run=[]
        let active=false
        for(let z=-.765;z<-.616;z+=.0005){
          const p=first(y,z),dark=p?.mat===67
          if(dark&&!active)run.push([z,z])
          if(dark)run.at(-1)[1]=z
          active=dark
        }
        const w=run.map(([a,b])=>.5+mm(b-a))
        check(w.length===1&&w[0]>=2&&w[0]<=9,key,'shut',q,y,w.join('/'))
        widths.push(...w)
      }
      for(let i=0;i<16;i++){
        const z=-.961+.0075*i
        for(let j=0;j<3;j++){
          const y=.461+.044*j+.185*(z+.904)
          const vane=first(y,z),mouth=first(y+.022,z)
          if(!vane||!mouth){check(false,key,'vanes',q,z,j);continue}
          const h=q*(vane.d-mouth.d)
          check(h>.006&&h<.055,key,'relief',q,z,j,mm(h));depths.push(mm(h))
        }
      }
      for(let j=0;j<=20;j++){
        const z=-.968+j*.007
        const a=first(.421+.204*(z+.9),z),c=first(.526+.204*(z+.9),z)
        if(a&&c)lip.push(mm((a.d-c.d)*q))
      }
    }
    console.log(key,JSON.stringify({triangles:g.idx.length/3,grid,widths:[min(...widths),max(...widths)],
      vane:[min(...depths),max(...depths)],lip:[min(...lip),max(...lip)]}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('quarter-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
