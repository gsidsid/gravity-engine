// The complete Ordo forecorner. Each stamping is built separately.
// Check that every exposed edge at the 2178 mm die station is paired,
// then inspect the same area with the optical cassette installed.
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=720,H=405,gapPixels=5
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

function compress(work){
  const p=work.g.pos
  for(const [start,end,v,u] of work.uniforms){
    if(abs(u-.343*.25)>1e-7||![-1.51,1.49].some(z=>abs(v+32+z)<1e-6))continue
    for(let i=start;i<end;i++){
      const q=i*3,y=p[q+1],z=p[q+2]+32+v
      if(y>=.0449)continue
      const cut=max(0,.343-Math.hypot(y-.343,z))
      const t=min(1,max(0,(cut-.008)/.025))
      p[q+1]+=max(0,.0119+cut-y)*(1-t*t*(3-2*t))
    }
  }
}

const mm=n=>+(1000*n).toFixed(3)
function street(center,[dx,dz],from,at,fov){
  const local=world=>{
    const [x,y,z]=sub(world,center)
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),.28125/Math.tan(fov/2)]
}

const {vehicle}=await library('../urban/fleet/schedule.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {ordoSide}=await library('mobility/motor/ordoSide.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
const {impactBar,frontLid}=await library('mobility/motor/ordoPress.ts')

const ref=[8948.429527314049,359.9885,6267.320858165864],bearing=[-.8756046910723188,.4830283894059947]
const poses=[
  street(ref,bearing,[8946.802290949538,361.297595,6262.804048304139],
    [8948.499575689335,360.88436,6267.282215894711],.866401471510347),
  street(ref,bearing,[8942.021816022947,361.4566258,6266.039968483259],
    [8948.359478938763,360.88436,6267.359500437016],.7041707823139687),
  [[-2.06,.575,2.185],[-.865,.56,2.121],.919],
  [[2.55,.82,3.09],[.83,.556,2.185],1.387],
  [[-1.48,.314,2.745],[-.863,.473,2.209],.811],
  [[-2.41,1.343,1.786],[-.74,.656,2.141],1.222],
]

function mates(theme,d,key){
  let pairs=0
  const mids=estateFrame.ribs.at(-1)[0]
  assert.equal(mids,2.178)
  for(const s of [-1,1]){
    const joint=new Map(),u=1e-6
    const side=p=>s*p[0]>.816-u&&abs(p[2]-mids)<u
    const body=(label,make)=>{
      const g=new Works()
      make(vehicle(g,theme,4,d))
      const {pos,idx}=g.g
      for(let k=0;k<idx.length;k+=3){
        const v=idx.slice(k,k+3).map(i=>point(pos,i))
        // Ignore the independent internal closing face on the wing.
        if(v.every(p=>abs(p[2]-mids)<u))continue
        for(let i=0;i<3;i++){
          const a=v[i],b=v[(i+1)%3]
          if(!side(a)||!side(b))continue
          const h=p=>p.map(z=>Math.round(z*1e6)).join('/')
          const pair=[h(a),h(b)],id=pair.slice().sort().join('~')
          if(!joint.has(id))joint.set(id,[])
          joint.get(id).push({label,sign:a[1]>b[1],lo:min(a[1],b[1]),hi:max(a[1],b[1])})
        }
      }
    }
    body('lid',b=>frontLid(b,estateFrame))
    body('bar',impactBar)
    body('side',b=>ordoSide(b,estateFrame,s,rib))
    const arcs=[]
    for(const [id,m] of joint){
      const [a,b]=m
      check(m.length===2&&m.some(x=>x.label==='side')&&a.label!==b?.label&&a.sign!==b?.sign,
        key,s,'unmatched link',id,JSON.stringify(m))
      arcs.push([a.lo,a.hi])
    }
    arcs.sort((a,b)=>a[0]-b[0])
    let last=.294
    for(const [a,b] of arcs){
      check(abs(a-last)<1e-6&&b>a,key,s,'discontinued seam',last,a,b)
      last=b
    }
    check(abs(last-.832)<1e-6&&arcs.length===[12,19,30][d],key,s,'short edge',last,arcs.length)
    pairs+=arcs.length
  }
  return {pairs}
}

// Check that the amber optical bead is one connected strip, then
// look at it from the normal of every facet. A continuous body behind
// disconnected emissive faces should not pass merely by being dark.
const {sin,cos}=Math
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

function guide(key,g){
  const {idx,uv,pos}=g
  let facets=0,bend=0,sightlines=0,peak=0
  for(const q of [-1,1]){
    const beads=new Map(),spans=[]
    for(let j=0;j<idx.length;j+=3){
      if(Math.floor((-4-uv[idx[j]*2+1])*.5)!==9)continue
      const tri=idx.slice(j,j+3).map(i=>point(pos,i))
      if(!tri.every(([x,y,z])=>x*q>.75&&z>2.2&&y>.575&&y<.655))continue
      const keys=[]
      for(const [x,y,z] of tri){
        const id=Math.round(1e6*q*x)+':'+Math.round(1e6*z)
        const v=beads.get(id)??{x,z,lo:y,hi:y,id}
        v.lo=min(v.lo,y)
        v.hi=max(v.hi,y)
        beads.set(id,v)
        if(!keys.includes(id))keys.push(id)
      }
      check(keys.length===2,key,'skew signal',q,keys.length)
      spans.push(keys)
    }
    const stock=[...beads.values()].sort((a,b)=>b.z-a.z||q*(a.x-b.x))
    check(stock.length>=8,key,'missing return',q,stock.length)
    for(const p of stock){
      peak=max(peak,abs((p.lo+p.hi)/2-.61875))
      check(p.hi-p.lo>.0188&&p.hi-p.lo<.0361,key,'weak bead',q,p.id)
    }
    let prior=0
    for(let j=1;j<stock.length;j++){
      const a=stock[j-1],b=stock[j]
      const m=spans.filter(v=>v.includes(a.id)&&v.includes(b.id))
      check(m.length===2,key,'split bead',q,a.id,b.id,m.length)
      const yaw=Math.atan2(a.z-b.z,(b.x-a.x)*q)*180/Math.PI
      check(yaw>=prior-.1&&yaw-prior<42,key,'turn step',q,j,yaw,prior)
      bend=max(bend,yaw-prior)
      prior=yaw
      facets++
      const eye=sight(g,max(0,min(yaw,90))*q,.126)
      for(const t of [.19,.47,.73]){
        const x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z)
        for(const y of [.612,.6185,.625]){
          const m=eye(x,y,z)
          check(m.label===9&&abs(m.delta)<.00002&&m.n>.87,key,'view',q,j,t,y,m.label,m.delta)
          sightlines++
        }
      }
    }
    check(prior>90,key,'return too short',q,prior)
  }
  check(peak<.0003,key,'axis drift',peak)
  return {facets,bend:+bend.toFixed(2),sightlines,drift:mm(peak)}
}

function skin(g,key){
  const near={pos:g.pos,idx:[],uv:g.uv,finish:g.finish}
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    if(ids.some(k=>abs(g.pos[3*k])>.798&&g.pos[k*3+2]>2.018))near.idx.push(...ids)
  }
  const hit=planes(near,0),top=planes(near,1),edge=planes(near,2)
  let rays=0,rise=0,jump=0,low=1,high=0,at=[]
  for(const s of [-1,1]){
    // Inboard of the amber guide, the visible wing must carry through
    // the top corner. A discontinuous lamp and its hollow are excluded
    // from the consecutive-step limit but not from the cover check.
    for(let i=0;i<89;i++){
      const y=.328+i*.005
      let before
      for(let j=0;j<=160;j++){
        const z=2.0695+j*.001
        const x=s*hit(y,z).at(s<0?0:-1)?.d
        rays++
        check(x>.822&&x<.952,key,s,'uncovered corner',mm(y),mm(z),mm(x))
        if(j&&(y<.513||y>.724)&&z<2.211)jump=max(jump,abs(x-before))
        before=x
      }
    }
    for(let j=0;j<81;j++){
      const z=2.1295+j*.001
      const p=top(z,s*.846).at(-1)
      check(p&&p.d>.765&&p.d<.853,key,s,'open shoulder',mm(z),p?.d)
      if(p){low=min(low,p.d);high=max(high,p.d)}
      rays++
    }
    // Check the bottom silhouette from outside rather than under the
    // hidden sump. Sample where the shoe hands off to the wheel guard.
    let before
    for(let j=0;j<=80;j++){
      const z=2.1095+j*.002
      let heel
      for(let y=.201;y<.346;y+=.002){
        const x=s*hit(y,z).at(s<0?0:-1)?.d
        rays++
        if(x>.823){heel=y;break}
      }
      if(heel!==undefined&&before!==undefined&&rise<abs(before-heel)){
        rise=abs(before-heel)
        at=[s,mm(z),mm(before),mm(heel)]
      }
      check(heel!==undefined,key,s,'open return',mm(z))
      before=heel
    }
    for(let j=0;j<12;j++){
      const y=.369+.011*j
      const z=edge(s*.839,y).at(-1)?.d
      check(z>2.219,key,s,'unsupported toe',y,z)
      rays++
    }
  }
  check(jump<.006,key,'step in sidewall',mm(jump))
  check(rise<.012,key,'free corner on shoe',mm(rise))
  return {rays,jump:mm(jump),rise:mm(rise),at,low:mm(low),high:mm(high)}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const w=new Works(),key=theme+'/'+d
    fleet(w,theme,4,d)
    const g=w.g,count=g.idx.length/3
    check(count<=[7900,29320,67560][d],key,'budget',count)
    console.log(key,JSON.stringify({count,...mates(theme,d,key),...skin(g,key),...guide(key,g)}))
    if(!sharp)continue
    compress(w)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('quarterturn-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
