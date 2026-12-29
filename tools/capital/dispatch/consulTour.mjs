// THEMES=alpine SHEET=1 node tools/capital/dispatch/consulTour.mjs
// Production model, forward, rear and side paint coverage on real roads.
// Companion to consul.mjs, consulTop and consulForm.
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
  const {pos,idx,uv,shades}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(abs(p[a]),abs(q[a]),abs(r[a]))<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const rgb=shades.slice(4*idx[n],4*idx[n]+3).reduce((h,c)=>(h<<8)+Math.round(c*255),0)
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({p,b,c,det,band,rgb,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,rgb} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,rgb,facing:det>0})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

const {consulLine,consulRails}=await library('mobility/workshop/consulPlan.ts')
const {roadGlass}=await library('mobility/motor/roadGlass.ts')
const {lamps}=await library('../urban/fleet/schedule.ts')
const mm=x=>+(x*1000).toFixed(2)
const poses=[
  [[10,1.075,.076],[0,.816,-.02],1.339],
  [[-5.51,1.487,4.819],[0,.786,.167],.921],
  [[5.026,1.51,-6.072],[0,.821,-.184],.913],
  [[.775,.775,5.29],[0,.617,2.754],.955],
  [[1.846,1.152,3.976],[.586,.743,2.745],1.054],
  [[-.924,.851,-4.894],[0,.62,-2.73],.824],
]
for(const [j,p] of consulRails.entries()){
  check(p[1]===.984&&p[4]===1.482,'window rail',p)
  if(j===2||j===3)check(p[0]===p[3],'pillar rake',p)
  for(const index of [0,3])check(roadGlass.includes('vec3('+p.slice(index,index+3).map(x=>x.toFixed(6)).join(',')+')')||j===0,'missing optical station',j,index)
}
function first(sensor,s,x,h){
  return sensor(x,h).filter(a=>a.facing===(s<0)).at(s>0?-1:0)
}
function sash(g,key){
  const ray=planes(g,0,.57),panes=[]
  let inlay=0
  for(const s of [-1,1]){
    for(let j=1;j<=3;j++){
      const a=consulRails[j],c=consulRails[j+1]
      let lit=0
      for(const u of [.279,.332,.5,.665,.724])for(const v of [.294,.407,.512,.615,.715]){
        const z=(1-v)*(a[0]*(1-u)+c[0]*u)+v*(a[3]*(1-u)+c[3]*u)
        const hit=first(ray,s,.984+.498*v,z)
        if(hit?.band===3&&s*hit.d>.624)lit++
      }
      check(lit>=21,key,'window',s,j,lit)
      panes.push(lit)
    }
    for(let i=0;i<=80;i++){
      const z=-2.455+4.91*(i+.038)/80.076
      if([-1.313,.144,1.277].some(d=>abs(z-d)<.017))continue
      for(const y of [.896,.907,.918]){
        const hit=first(ray,s,y,z)
        check(hit?.rgb===consulLine&&s*hit.d>1,key,'shoulder',s,mm(y),mm(z),JSON.stringify(hit))
        inlay++
      }
    }
  }
  return {panes,inlay}
}
function signals(g,key){
  const ray=planes(g,2,2.68),lights=[]
  const [gap,h,front,rear]=lamps[3]
  for(const s of [-1,1]){
    const z=s>0?front:rear
    let probes=0,shades=0
    for(const q of [-1,1]){
      const span=(x,y,w,d,band)=>{
        for(const e of [-1.39,-.856,0,.856,1.39]){
          const a=q*(x+w*e),b=y+e*d
          const hit=first(ray,s,a,b)
          if(abs(e)<1){
            check(hit?.band===band&&abs(hit.d-z)<.00001,key,'bulb',band,s,mm(a),mm(b),JSON.stringify(hit))
            probes++
          }else{
            check(hit&&hit.d*s>2.795&&![5,6,9].includes(hit.band),key,'mask',s,mm(a),mm(b),JSON.stringify(hit))
            shades++
          }
        }
      }
      // The banked car's point source and the continuous strip must
      // coincide on this body as well as on the fleet matrix.
      span(gap,h,0,s>0?.011:.016,s>0?5:6)
      for(let j=0;j<=48;j++){
        const u=j/48
        span(.399+.478*u,h,0,s>0?.011:.016,s>0?5:6)
        span(.399+.478*u,s>0?.5825:.764,0,s>0?.0045:.009,s>0?5:6)
        span(.931,(s>0?.587:.639)+.118*u,.013,0,9)
      }
    }
    lights.push({z,probes,shades})
  }
  return lights
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const full=new Works(),key=theme+'/'+d
    fleet(full,theme,13,d)
    console.log(key,JSON.stringify({triangles:full.g.idx.length/3,...sash(full.g,key),guides:signals(full.g,key)}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(full.g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('consulTour-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
