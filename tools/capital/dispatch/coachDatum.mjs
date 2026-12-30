// Hosted Ordo lamp and lid inspection. SHEET=1 also writes detail strips.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet,lamps}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=812,H=405,gap=4
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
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




const mm=x=>+(1e3*x).toFixed(3)
const poses=[
  [[.007,1.014,4.393],[0,.588,2.3],.867],
  [[1.307,.805,3.496],[.506,.61,2.352],1.18],
  [[2.166,.821,2.578],[.797,.632,2.167],1.28],
]
// A yawed, tilted orthographic sightline is sufficient to bound
// visibility around the corner. Resolve depth against the entire
// assembled nose, including the crest, bezels and folded shoulders.
function sight(g,yaw,grade=0){
  const s=sin(Math.PI*yaw/180),c=cos(Math.PI*yaw/180)
  const project=(x,y,z)=>{
    const d=s*x+c*z
    return [x*c-z*s,y-grade*d,d]
  }
  const faces=[]
  const {idx,uv,pos,norm}=g
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=idx[j+1],w=idx[j+2]
    if(max(pos[3*i+2],pos[3*k+2],pos[3*w+2])<1.848)continue
    if(min(pos[3*i+1],pos[3*k+1],pos[3*w+1])>1.169)continue
    const [a,b,t]=[i,k,w].map(p=>project(...point(pos,p)))
    const u=sub(b,a),v=sub(t,a),det=u[0]*v[1]-v[0]*u[1]
    if(abs(det)<1e-11)continue
    const code=Math.floor((-4-uv[2*i+1])*.5)
    const n=point(norm,i)
    faces.push({a,u,v,det,code,n:n[0]*s+n[1]*grade+n[2]*c,left:min(a[0],b[0],t[0]),right:max(a[0],b[0],t[0]),
      low:min(a[1],b[1],t[1]),high:max(a[1],b[1],t[1])})
  }
  return (x,y,z)=>{
    const [p,q,d]=project(x,y,z)
    let front=-Infinity,label,n
    for(const f of faces){
      if(f.right<p-1e-7||f.left>p+1e-7||f.low>q+1e-7||f.high<q-1e-7)continue
      const {u,v,a,det}=f
      const h=((p-a[0])*v[1]-(q-a[1])*v[0])/det
      const k=((q-a[1])*u[0]-(p-a[0])*u[1])/det
      if(h< -1e-8||k< -1e-8||h+k>1.00000001)continue
      const hit=a[2]+h*u[2]+k*v[2]
      if(hit<=front)continue
      front=hit;label=f.code;n=f.n
    }
    return {delta:front-d,label,n}
  }
}
function surfaces(g){
  const slices=[]
  for(let j=0;j<g.idx.length;j+=3){
    const [a,b,c]=g.idx.slice(j,j+3).map(i=>point(g.pos,i))
    if(max(a[2],b[2],c[2])<1.419||max(a[1],b[1],c[1])<.711)continue
    const u=sub(b,a),v=sub(c,a),k=u[0]*v[2]-u[2]*v[0]
    if(abs(k)<1e-12)continue
    slices.push({a,u,v,k,l:min(a[0],b[0],c[0]),r:max(a[0],b[0],c[0]),f:min(a[2],b[2],c[2]),h:max(a[2],b[2],c[2])})
  }
  return (x,z)=>{
    let top=-Infinity
    for(const {a,u,v,k,l,r,f,h} of slices){
      if(x<l-1e-7||x>r+1e-7||z<f-1e-7||z>h+1e-7)continue
      const p=x-a[0],q=z-a[2]
      const i=(p*v[2]-q*v[0])/k,j=(q*u[0]-p*u[2])/k
      if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue
      top=max(top,a[1]+i*u[1]+j*v[1])
    }
    return top
  }
}


function emission(key,g){
  let rays=0,lit=0,side=0,dark=0
  const guide=[]
  for(const q of [-1,1]){
    // Check physical aperture against the lamp survey, then check
    // visibility at tyre-height, driver-height and elevated approach.
    for(const [offset,grade] of [[0,0],[32,.19],[58,.387],[47,-.103]]){
      const ray=sight(g,offset*q,grade)
      const at=(x,y,tag,region)=>{
        const f=ray(q*x,y,2.445),ok=f.label===tag&&f.n>.42&&abs(f.delta)<.00001
        check(ok,key,region,q,offset,mm(x),mm(y),f.label,mm(f.delta))
        if(ok)lit++
        rays++
      }
      const [pilot,axis,plane]=lamps[4]
      check(plane===2.445,key,'front hard point moved',plane)
      for(const dx of [-.052,0,.052])for(const dy of [-.009,0,.009])
        at(pilot+dx,axis+dy,5,'surveyed low beam')
      for(const [x,r,y,t,band,region] of [
        [.212,.766,.659,.678,5,'guide'],
        [.326,.402,.583,.605,5,'spot'],
        [.481,.623,.579,.609,5,'dipped'],
        [.778,.817,.601,.637,9,'turn'],
      ]){
        const count=region==='guide'?71:region==='dipped'?21:13
        for(let i=0;i<count;i++){
          const a=x+(r-x)*(i+.491)/count
          for(const h of [y+.0008,(y+t)*.5,t-.0008])at(a,h,band,region)
          if(offset!==0)continue
          // Only the designed lens intervals can glow.
          for(const h of [y-.0017,t+.0017]){
            const f=ray(a*q,h,2.445)
            check(f.label!==undefined&&f.label!==5&&f.label!==9,key,'light leak or open pocket',q,mm(a),mm(h),f.label)
            dark++
          }
        }
      }
    }
    // The amber return must remain attached and visible from the
    // adjacent lane, outside the reflector, on the coarsest body too.
    const flank=sight(g,90*q)
    for(let i=0;i<17;i++)for(const h of [.6098,.618,.6272]){
      const z=2.45-.155-.031*(i+.5)/17
      const f=flank(.947*q,h,z)
      check(f.label===9&&f.n>.97&&abs(f.delta)<.00001,key,'return',q,mm(z),mm(f.delta),f.label)
      side++
    }
    for(let j=0;j<g.uv.length/2;j++){
      if(Math.floor((-4-g.uv[2*j+1])*.5)!==5)continue
      const [x,y,z]=point(g.pos,j)
      if(z<2.39||y<.64||q*x<.2)continue
      guide.push([q*x,y,z].map(mm))
    }
  }
  check(guide.length>=8&&guide.every(([x,y,z])=>(x===212||x===766)&&(y===659||y===678)&&z===2445),key,'guide displaced',guide.slice(0,5))
  return {rays,lit,side,dark}
}
function bonnet(key,g){
  const top=surfaces(g)
  let largestRise=0,worstStep=0,rays=0,lowest=Infinity,peak=0
  for(let i=0;i<=31;i++){
    const z=1.531+.703*i/31
    for(const q of [-1,1]){
      let last=top(0,z),low=last
      for(let j=1;j<=100;j++){
        const x=q*.008*j,y=top(x,z)
        check(Number.isFinite(y)&&y>.751&&y<1.001,key,'exposed shoulder',mm(x),mm(z),mm(y))
        largestRise=max(largestRise,y-low);worstStep=max(worstStep,abs(last-y))
        last=y;low=min(low,y);lowest=min(lowest,y);peak=max(peak,y);rays++
      }
    }
  }
  check(largestRise<.013,key,'extra hump',mm(largestRise))
  check(worstStep<.024,key,'panel edge',mm(worstStep))
  return {lidRays:rays,hump:mm(largestRise),step:mm(worstStep),lo:mm(lowest),hi:mm(peak)}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const full=new Works(),key=theme+'/'+d
    fleet(full,theme,4,d)
    const g=full.g
    console.log(key,JSON.stringify({tris:g.idx.length/3,...emission(key,g),...bonnet(key,g)}))
    if(!sharp)continue
    for(const [j,pose] of poses.entries()){
      const {data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j*(W+gap),top:(2-d)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:W*3+gap*2,height:H*3+gap*2,channels:3,background:'#181b1f'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('ordoDatum-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
