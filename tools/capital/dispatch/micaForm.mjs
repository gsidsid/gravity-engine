// Additional hosted Mica inspection. Run after mica.mjs for registration,
// body envelope, skins, spin clearance and the emitting lamp polygons.
// Sample opaque first returns in the assembled display, including badges.
import { createRequire } from 'node:module'
import { Works, library, root } from '../terrace/load.mjs'
const {fleet,axles,rolling}=await library('../urban/fleet.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const W=856,H=531,gap=4
const point=(a,i)=>a.slice(i*3,i*3+3)
const xyz=p=>p.map(x=>+x.toFixed(4)).join(',')
const problems=new Set()
let draws=0,probes=0
function faces(g){
  const all=[]
  for(let i=0;i<g.idx.length;i+=3){
    const k=g.idx[i],id=g.idx.slice(i,i+3)
    const [a,b,c]=id.map(j=>point(g.pos,j)),u=sub(b,a),v=sub(c,a)
    const lo=a.map((x,i)=>Math.min(x,b[i],c[i])),hi=a.map((x,i)=>Math.max(x,b[i],c[i]))
    const band=Math.floor((-4-g.uv[2*k+1])*.5)
    const ink=g.shades.slice(k*4,k*4+3).reduce((m,x)=>(m<<8)+Math.round(x*255),0)
    all.push({a,u,v,lo,hi,m:g.finish[2*k+1],band,ink})
  }
  return all
}

// Positive projected distance towards +/-X, +Z or +Y. Ignore back faces:
// studio winding is clockwise. The slot is not allowed to disappear
// behind a misplaced outer skin even if that skin has correct clearance.
function cast(all,p,axis,s=1){
  const i=(axis+1)%3,j=(axis+2)%3
  let depth=-Infinity,front
  for(const t of all){
    const {a,u,v,lo,hi}=t
    if(lo[i]>p[i]||hi[i]<p[i]||lo[j]>p[j]||hi[j]<p[j])continue
    const D=u[i]*v[j]-u[j]*v[i]
    if(s*D>=-1e-11)continue
    const x=p[i]-a[i],y=p[j]-a[j],l=(x*v[j]-y*v[i])/D,m=(y*u[i]-x*u[j])/D
    if(l<-.000001||m<-.000001||l+m>1.000001)continue
    const z=s*(a[axis]+l*u[axis]+m*v[axis])
    if(z>depth){front=t;depth=z}
  }
  probes++
  return {depth,m:front?.m,band:front?.band,ink:front?.ink}
}

function form(theme,lod,g){
  const label=theme+'/'+lod
  const issue=(what,p,more)=>problems.add(label+' '+what+' '+xyz(p)+' '+JSON.stringify(more))
  const all=faces(g),front=all.filter(t=>t.hi[2]>1.7)
  const top=all.filter(t=>t.hi[1]>.81&&t.hi[2]>1.54)
  const [r,track]=rolling[1]
  let points=0,arches=0,flutes=0,depth=1
  for(const s of [-1,1]){
    for(const [x,y,band] of [[.437,.762,5],[.672,.763,5],[.775,.701,5],[.61,.609,9]]){
      const p=[s*x,y,0],hit=cast(front,p,2)
      if(hit.band!==band||Math.abs(hit.depth-2.065)>.0001)issue('lens',p,hit)
    }
    for(let i=0;i<=38;i++){
      const p=[s*(.154+.017*i),.721,0],hit=cast(front,p,2)
      if(!(hit.depth>1.992&&hit.depth<2.066)||(hit.band!==5&&![65,66,67,68,71].includes(hit.m)))
        issue('visor interruption',p,hit)
      points++
    }
    if(!lod)continue
    for(const [z,x] of [[1.615,.482],[1.704,.506],[1.918,.573]]){
      const p=[s*x,0,z]
      const lip=cast(top,p,1)
      const rib=cast(top,[s*(x+.065),0,z],1)
      if(lip.m!==67||rib.m!==69||!(rib.depth-lip.depth>.017))issue('service seam',p,{lip,rib})
      flutes++
    }
    const side=all.filter(t=>s>0?t.hi[0]>.65:t.lo[0]<-.65)
    for(const z of axles[1]){
      const wheel=side.filter(q=>q.hi[2]>z-.46&&q.lo[2]<z+.46&&q.hi[1]>0&&q.lo[1]<.84)
      const d=[]
      for(let i=-11;i<=11;i++){
        const a=i*Math.PI/24,p=[0,r+.47*Math.cos(a),z+.47*Math.sin(a)],hit=cast(side,p,0,s)
        if(!(hit.depth>track+.11))issue('exposed lip',p,hit)
        arches++
      }
      for(let i=0;i<90;i++){
        const a=i*Math.PI/45,p=[0,r+.395*r*Math.cos(a),z+.395*r*Math.sin(a)]
        const hit=cast(wheel,p,0,s)
        if(!(hit.depth>=track&&hit.depth<track+.12))issue('open hub',p,hit)
        d.push(hit.depth)
      }
      const pocket=Math.max(...d)-Math.min(...d)
      if(!(pocket>.05))issue('shallow recess',[s,z],pocket)
      depth=Math.min(depth,pocket)
    }
  }
  draws++
  console.log(label,{tri:g.idx.length/3,visor:points,arches,flutes,minHubReliefMM:lod?Math.round(depth*1000):null})
}

const views=[
  [[-3.738,1.36,4.979],[0,.812,.141],.965],
  [[-.442,1.217,5.841],[0,.843,1.474],1.449],
  [[-1.591,1.223,3.084],[-.379,.656,1.838],1.017],
  [[-2.481,.761,2.091],[-.722,.541,1.13],1.45],
  [[-2.566,1.35,.728],[-.595,.809,-.261],.757],
  [[2.819,1.384,1.877],[.788,1,.004],.795],
]
for(const theme of themes){
  const tiles=[]
  for(let lod=0;lod<3;lod++){
    const w=new Works()
    fleet(w,theme,14,lod)
    form(theme,lod,w.g)
    if(!sharp||lod!==2)continue
    for(const [j,[from,target,f]] of views.entries()){
      const {data}=image(w.g,from,target,f,2*W,2*H)
      const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gap),top:Math.floor(j/3)*(H+gap)})
    }
  }
  if(sharp){
    const create={width:3*W+2*gap,height:2*H+gap,channels:3,background:'#232527'}
    await sharp({create}).composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('mica-form-'+theme+'.jpg')
  }
}
console.log({draws,probes,issues:problems.size})
for(const q of [...problems].slice(0,72))console.log(q)
if((problems.size||!draws||!probes)&&process.env.STRICT!=='0')process.exitCode=1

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
