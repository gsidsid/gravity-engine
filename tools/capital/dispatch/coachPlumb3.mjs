// THEMES=ice SHEET=1 node tools/capital/dispatch/coachPlumb3.mjs
// Hosted on the production 4 chassis. Local views of flight 257's
// broadside and three-quarter angles plus the actual load paths.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet,lamps}=await library('../urban/fleet.ts')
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




const {vehicle}=await library('../urban/fleet/schedule.ts')
const {landau}=await library('mobility/motor/pressworkEstate.ts')
const {salon}=await library('mobility/motor/salon.ts')
const {roadGlass}=await library('mobility/motor/roadGlass.ts')
const mm=x=>+(x*1000).toFixed(2)
const {estatePosts:posts,estateFrame}=await library('mobility/motor/estate.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
function sight(center,heading,eye,target,fov){
  const loc=p=>{
    const [x,y,z]=sub(p,center),[dx,dz]=heading
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [loc(eye),loc(target),H*.5/(W*Math.tan(fov*.5))]
}
const poses=[
 sight([8948.429527314049,360.014,6267.320858165864],[-.8756046910723188,.4830283894059947],
  [8946.802290949538,361.323095,6262.804048304139],[8948.499575689335,360.90986000000004,6267.282215894711],.866401471510347),
 sight([7792.870508996972,360.014,6910.314000187269],[.8756046910723182,-.4830283894059956],
  [7790.397669927271,361.74588420000003,6916.156091151289],[7792.8004606216855,360.90986000000004,6910.3526424584215],.791608476069291),
 [[-.026,.811,-4.126],[0,.636,-2.29],.736],
 [[2.083,1.116,-3.661],[.568,.715,-2.268],1.261],
 [[-2.831,2.525,-1.663],[0,1.346,-.5],.841],
 [[-1.28,.832,-3.053],[-.638,.723,-2.36],.994],
]
function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,facing:det>0})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}
check(roadGlass.includes('vec4(.933,1.566,.841,.109)'),'belt off optical chart')
check(roadGlass.includes('mix(1.532,1.566,u)')&&roadGlass.includes('mix(.953,.943,u)'),'rear pane off optical chart')
for(const at of ['abs(hit.z+.149)','abs(hit.z+1.258)','mix(.949,.636,t)'])check(roadGlass.includes(at),'post missing',at)
const low=posts.map(([z])=>rib(estateFrame,z)[6]-.011)
for(const i of [1,2])check(posts[i][0]===posts[i][1],'raked centre post',posts[i])
for(const i of [1,2,3])check(posts[i][3]===1.566,'bowed roof',i)
for(const [i,h] of [.953,.943,.933,.933,.933].entries())check(abs(h-low[i])<1e-7,'sill',i,low[i])
// First hit in the fully trimmed model must belong to the active circuit.
// Check each edge and the lens centre separately, not just the strip area.
function panel(g,key,d){
  const tail=[]
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3)
    if(ids.some(i=>g.pos[3*i+2]<-2.1&&g.pos[3*i+1]>.481&&g.pos[3*i+1]<.988))tail.push(...ids)
  }
  const rear=planes({pos:g.pos,uv:g.uv,idx:tail},2)
  let probes=0,mask=0
  const [pilot,axis,,target]=lamps[4]
  for(const s of [-1,1])for(const dx of [-.05,0,.05])for(const dy of [-.009,0,.009]){
    const a=rear(s*(pilot+dx),axis+dy)[0]
    check(a?.band===6&&abs(a.d-target)<.000001,key,'rear hard point',s,dx,dy,a?.band,a?.d)
    probes++
  }
  const shade=(x,y)=>{
    probes++
    return rear(x,y)[0]?.band
  }
  for(const s of [-1,1])for(let i=0;i<113;i++){
    const x=.3434+i*.004
    const lock=d&&x>.617&&x<.624
    for(const [h,r,band] of [[.736,.009,6],[.594,.013,x>.637?9:6]]){
      if(lock){
        check(![6,9].includes(shade(s*x,h)),key,'gasket leak',s,x,h)
        continue
      }
      for(const k of [-.88,0,.88]){
        const lit=shade(s*x,h+k*r)
        check(lit===band,key,'lost lamp',s,mm(x),mm(h+k*r),lit,band)
      }
      for(const k of [-1.31,1.31]){
        const dark=shade(s*x,h+k*r)
        check(dark!=null&&![6,9].includes(dark),key,'crosslight',s,mm(x),mm(h+k*r),dark)
        mask++
      }
    }
  }
  // A positive projected XY area faces -Z under the mesh convention.
  // Only count the outer wall of the quarter. The other face of the
  // lens, or an internal floor panel, cannot close a gap in silhouette.
  let shoulder=0
  for(const s of [-1,1])for(let i=0;i<=63;i++)for(let j=0;j<=32;j++){
    const x=s*(.7902+i*.002),y=.7701+.00225*j
    const hit=rear(x,y).find(p=>p.facing)
    check(hit&&hit.d< -2.205,key,'open return',mm(x),mm(y),hit?.d)
    shoulder++
  }
  return {probes,mask,shoulder}
}
// landau now supplies BOTH the glass crown and the entire load carrier.
// Separate the two at the aft cleat, as in strakeClip. Keep the first
// face of the metal out of the aperture calculation, and vice versa.
function split(top,key){
  const mark=top.pos.findIndex((n,i)=>i%3===2&&abs(n+1.507)<1e-6)
  if(mark<2)throw Error(key+' no aft cleat')
  const boundary=(mark-2)/3,idx=[[],[]]
  for(let i=0;i<top.idx.length;i+=3){
    const tri=top.idx.slice(i,i+3),slot=+(tri[0]>=boundary)
    check(tri.every(i=>+(i>=boundary)===slot),key,'rack crossing',tri)
    idx[slot].push(...tri)
  }
  return idx.map(q=>({pos:top.pos,uv:top.uv,idx:q}))
}
const channel=z=>{
  const i=posts.findIndex(p=>p[1]>=z)
  const [,a,x]=posts[i-1],[,b,y]=posts[i]
  return x+(z-a)*(y-x)/(b-a)-.104
}
function edges(z,d){
  const stations=[
    [-1.491,1.655,1.678],[-1.47,1.669,1.706],[-1.423,1.699,1.738],
    [-1.375,1.711,1.754],[-1.334,1.714,1.758],[.487,1.714,1.758],
    [.508,1.711,1.754],[.545,1.7,1.736],[.585,1.673,1.704],[.602,1.656,1.677],
  ].filter((_,i)=>d===2||!(d?[1,8]:[1,3,6,8]).includes(i))
  const i=stations.findIndex(p=>p[0]>=z)
  const [a,l,u]=stations[i-1],[b,m,v]=stations[i],t=(z-a)/(b-a)
  const lo=l+(m-l)*t,hi=u+(v-u)*t
  return [1.73,1.74,1.748].map(y=>lo+(y-1.714)/.044*(hi-lo))
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const full=new Works(),cabin=new Works(),key=theme+'/'+d
    fleet(full,theme,4,d)
    // The seat stencil is independent of detail, even on distant cars
    // where the concealed physical foam isn't tessellated.
    salon(vehicle(cabin,theme,4,2))
    const chairs=planes(cabin.g,1,1.1)
    const side=planes(full.g,0)
    const roof=[],keying=[],gap=[],view=[]
    let checks=0,stays=0
    if(d){
      // A and D pillars retain the enamel stock of the car, on both
      // sides. Include colours and finish in the positional comparison,
      // so an accidental accent colour cannot count as a painted stay.
      const stamp=(g,i)=>[
        ...point(g.pos,i),...g.tint.slice(i*4,i*4+4),...g.finish.slice(i*2,i*2+2)
      ].map(v=>Math.round(v*1e6)).join(',')
      const found=new Set()
      for(let j=0;j<full.g.pos.length/3;j++)if(full.g.pos[3*j+1]>.86)
        found.add(stamp(full.g,j))
      for(const s of [-1,1])for(const i of [0,4]){
        const test=new Works(),b=vehicle(test,theme,4,d)
        const [z,c,x,h]=posts[i],[,,,,,w]=rib(estateFrame,z)
        b.t.beam(b.ink,[s*(x-.015),h,c],[s*(w-.015),low[i],z],.047,.064,.011)
        const n=test.g.pos.length/3
        check(n>=32,key,'post edges',s,i,n)
        for(let j=0;j<n;j++)check(found.has(stamp(test.g,j)),key,'post or pigment',s,i,j)
        stays++
      }
    }
    for(const s of [-1,1]){
      const head=new Works()
      landau(vehicle(head,theme,4,d),s,posts)
      const [tray,rack]=split(head.g,key)
      const vertical=planes(tray,1),mount=planes(rack,1),track=planes(rack,0)
      // Assert each post is an actual station on the running model.
      for(const [,z,w,h] of posts){
        const p=full.g.pos
        let found=false
        for(let i=0;i<p.length;i+=3)if(abs(p[i]-s*w)<1e-5&&abs(p[i+1]-h)<1e-5&&abs(p[i+2]-z)<1e-5){found=true;break}
        check(found,key,'missing head',s,w,h,z)
      }
      for(const z of [-1.045,-.09])for(const x of [.247,.337,.423]){
        const y=vertical(z,s*x)[0]?.d,b=chairs(z,s*x).at(-1)?.d
        gap.push(mm(y-b))
        check(y-b>.103&&b>1.35,key,'rest',s,z,x,b,y)
      }
      // Each rolled shoe bites 2.3 mm at the apex of a 30 mm
      // channel. Probe the two edges of the shoe as well as its seat.
      for(const z of [-1.319,-.208,.466]){
        for(const k of [-.017,.008,.022])for(const dx of [-.003,0,.003]){
          const x=channel(z+k)+dx
          const hi=vertical(z+k,s*x).at(-1)?.d
          const lo=mount(z+k,s*x)[0]?.d
          keying.push(mm(hi-lo))
          check(hi-lo>=.00025&&hi-lo<.008,key,'saddle miss',s,z,k,dx,hi,lo)
        }
      }
      for(let i=0;i<=128;i++){
        const z=-1.716+2.456*i/128
        const hits=vertical(z,s*.008)
        const y=hits.at(-1)?.d,l=hits[0]?.d
        roof.push(mm(y))
        check(y-l>.054&&y-l<.134,key,'header',s,z,l,y)
      }
      // Follow the formed ends as well as the long horizontal gauge.
      for(let j=0;j<=70;j++){
        const z=-1.436+1.998*j/70
        for(const y of edges(z,d)){
          const h=track(y,z).at(s<0?0:-1)
          check(h&&h.d*s>.635&&h.d*s<.705,key,'rail section',s,z,y,h?.d)
          checks++
        }
      }
      // Inset sampling on the three large openings. Ignore the fixed
      // mirror and scanner in the short front triangle.
      for(let bay=0;bay<3;bay++){
        let clear=0,total=0
        const a=posts[bay],b=posts[bay+1]
        for(const v of [.27,.39,.51,.63,.75]){
          const z0=a[0]+(a[1]-a[0])*v,z1=b[0]+(b[1]-b[0])*v
          for(const u of [.247,.368,.48,.583,.711]){
            const h0=low[bay],h1=low[bay+1]
            const l=h0+(h1-h0)*u,y=l+(a[3]+(b[3]-a[3])*u-l)*v
            const p=side(y,z0+(z1-z0)*u).at(s<0?0:-1)
            if(p?.band===3&&p.d*s>.529)clear++
            total++
          }
        }
        view.push(clear)
        check(clear>=total*.85,key,'glazing',s,bay,clear,total)
      }
    }
    const optical=panel(full.g,key,d)
    const apex=max(...roof)
    check(apex>1680&&apex<1699,key,'apex',apex)
    console.log(key,JSON.stringify({apex,keying:min(...keying),headroom:min(...gap),view,stays,checks,optical,triangles:full.g.idx.length/3}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(full.g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('ordoPlumb-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
