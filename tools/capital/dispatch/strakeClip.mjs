// Hosted only. THEMES=alpine SHEET=1 node tools/capital/dispatch/strakeClip.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {estatePosts}=await library('../citykit/mobility/motor/estate.ts')
const {landau}=await library('../citykit/mobility/motor/pressworkEstate.ts')
const {salon}=await library('../citykit/mobility/motor/salon.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=642,H=360,gapPixels=5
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
    const i=idx[n]*4,colour=g.tint.slice(i,i+3).map(v=>Math.round(v*4096)).join('/')
    triangles.push({colour,mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat,colour} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat,colour})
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
const poses=[
  street([9040.572574312615,509.9885,8038.264781445029],[-.6255611306684318,.780175154562636],
    [9037.347316715852,511.297595,8034.708493640663],[9040.622619203068,510.88436,8038.202367432665],.8664014715108437),
  [[2.448,1.766,-.147],[.603,1.659,-.412],.702],
  [[-1.743,1.929,-1.98],[-.623,1.699,-1.302],1.966],
  [[1.438,1.88,.75],[.637,1.681,.469],1.884],
  [[1.686,1.725,-.749],[.647,1.696,-.208],2.486],
  street([2968.795575996064,407.9885,6215.565972942559],[-.9602220533227376,-.27923754817836666],
    [2971.869171582949,409.0493518,6220.986461821345],[2968.87239376033,408.88436,6215.588311946413],.6645384999845411)
]
const track=z=>{
  const j=estatePosts.findIndex(p=>p[1]>=z)
  const [,a,x]=estatePosts[j-1],[,b,y]=estatePosts[j]
  return x+(z-a)*(y-x)/(b-a)-.104
}
function slices(g,predicate){
  const idx=[]
  for(let i=0;i<g.idx.length;i+=3){
    const tri=g.idx.slice(i,i+3)
    if(predicate(tri))idx.push(...tri)
  }
  return {pos:g.pos,finish:g.finish,uv:g.uv,tint:g.tint,idx}
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const host=new Works(),key=theme+'/'+d
    fleet(host,theme,4,d)
    const {g}=host,cost=g.idx.length/3
    check(cost<=[7900,29320,67560][d],key,'budget',cost)
    const frame=slices(g,tri=>tri.some(i=>g.pos[i*3+1]>1.605))
    const view=planes(frame,0),top=planes(frame,1)
    const seats=new Works()
    salon(vehicle(seats,theme,4,d))
    const roofTop=max(...frame.idx.map(i=>g.pos[3*i+1]))
    let crown=0,seatHits=0,headroom=Infinity,socket=0,seatLo=1,seatHi=0,glass=1,minGap=1,light=0,lock=0
    check(roofTop>=1.810&&roofTop<1.816,key,'max height',roofTop)
    for(const s of [-1,1]){
      // Draw the production roof a second time in isolation. Split at
      // the first aft cleat to look underneath it at the same positions
      // on the actual compound gutter, on both sides of the estate.
      const roof=new Works()
      landau(vehicle(roof,theme,4,d),s,estatePosts)
      const r=roof.g
      const marker=r.pos.findIndex((n,i)=>i%3===2&&abs(n+1.507)<1e-6)
      check(marker>=2,key,'missing mount')
      if(marker<2)continue
      const threshold=(marker-2)/3
      const tray=slices(r,tri=>tri.every(i=>i<threshold))
      const extras=slices(r,tri=>tri.every(i=>i>=threshold))
      const body=planes(tray,1),hanger=planes(extras,1)
      // First vertices on the actual seats and the rolled painted
      // cheek stay outboard of the glass. The shade/crossbars are
      // deliberately over the opening, above 1.72 m.
      for(let i=threshold;i<r.pos.length/3;i++){
        const [x,y,z]=point(r.pos,i)
        if(y>=1.715)continue
        glass=min(glass,s*x-track(z)+.045)
      }
      for(const z of [-1.448,-1.39,-1.319,-1.272,-1.228,-.262,-.216,-.149,.396,.455,.548,.591]){
        for(const offset of [-.003,0,.003]){
          const x=s*(track(z)+offset)
          const roof=body(z,x).at(-1)?.d,base=hanger(z,x)[0]?.d
          const bite=roof-base
          check(bite>=.00025&&bite<.008,key,s,'gutter contact',z,offset,mm(bite))
          seatLo=min(seatLo,bite);seatHi=max(seatHi,bite)
          socket++
        }
      }
      // Count the assembled passages, allowing the low glass edge to
      // vary through the camber and retaining the clear strap eye.
      for(const [u,v] of [[-1.153,-.337],[-.076,.325]]){
        for(let i=0;i<=42;i++){
          const z=u+i*(v-u)/42
          for(const w of [-.018,0,.018]){
            const x=s*(.637+w)
            const gap=hanger(z,x)[0]?.d-body(z,x).at(-1)?.d
            check(gap>.051&&gap<.097,key,s,'dark slot',z,w,mm(gap))
            minGap=min(minGap,gap)
          }
          check(!view(1.698,z).length,key,s,'closed daylight',z)
          light++
        }
      }
      for(let j=-3;j<=3;j++){
        const z=-.208+.005*j
        for(const y of [1.764,1.77,1.776]){
          check(!view(y,z).length,key,'eye blocked',z,y)
          check(view(1.801,z).some(q=>q.d*s>.635),key,'eye open at top',s,z)
          lock++
        }
      }
      // All three load axes continue into the assembled rail. The
      // cross-car attachments differ according to region and LOD.
      for(const z of [-1.319,-.208,.466]){
        const upper=top(z,s*.637).at(-1)?.d
        check(upper>=1.74&&upper<1.816,key,'support',s,z,upper)
      }
      {
        const attachments=theme==='badlands'?[-1.121,-.781,-.463]:[-1.319,.466]
        for(const z of attachments){
          const core=theme==='alpine'?s*.637:0
          const cap=top(z,core).at(-1)?.d
          check(cap>(theme==='badlands'?1.75:1.779),key,'carrier',s,z,cap)
          if(theme==='alpine'){
            for(const v of [-.011,0,.011]){
              check(!view(1.783,z+v).length,key,'lashing blocked',v,z)
              check(view(1.796,z+v).some(p=>p.d*s>.633),key,'broken cleat',v,z)
            }
          }
          if(d===2&&(theme!=='badlands'||z>-.47)){
            const width=theme==='alpine'?.037:theme==='ice'?.049:.043
            const size=theme==='alpine'?.038:theme==='ice'?.057:.035
            const x=.637+width,h=1.739+size*.435
            const sample=view(h,z-.009).map(p=>s*p.d)
            const lift=max(...sample)-x
            check(lift>.0031&&lift<.0057,key,'release projection',z,mm(lift))
            check(sample.some(y=>y<x&&y>x-.0055),key,'release gap',s,z,sample)
          }
        }
      }
      for(let i=0;i<seats.g.pos.length/3;i++){
        const [x,y,z]=point(seats.g.pos,i)
        if(s*x<.1||s*x>.59||y<1.14||z< -1.258||z>.337)continue
        const clear=body(z,x)[0]?.d-y
        check(clear>.148,key,'headrest clearance',s,x,y,z,clear)
        headroom=min(headroom,clear)
        crown=max(crown,y)
        seatHits++
      }
    }
    check(glass>.0085,key,'pad enters glass',mm(glass))
    check(!d||seatHits>=8,key,'missing seats',seatHits)
    console.log(key,JSON.stringify({cost,height:mm(roofTop),gutterRays:socket,seatLo:mm(seatLo),seatHi:mm(seatHi),
      light,daylight:mm(minGap),lock,glass:mm(glass),seatHits,crown:mm(crown),clearance:d?mm(headroom):null}))
    if(!sharp)continue
    compress(host)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('strakeClip-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
