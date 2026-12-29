// Hosted ROTHE front hardware survey. SHEET=1 THEMES=alpine
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=960,H=540,gap=5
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
const {ordoLights}=await library('mobility/motor/longroofLights.ts')
const mm=v=>+(1000*v).toFixed(3)
let rays=0

// One cut through the skins as actually drawn. The subsequent rays
// query the exposed surface, including fittings, lips and crest.
function side(g,axis,sign=1){
  const pieces=[]
  const t=2-axis
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>point(g.pos,i))
    if(max(a[2],b[2],c[2])<1.98||min(a[1],b[1],c[1])>.815)continue
    const i=ids[0],mat=g.finish[2*i+1],band=Math.floor((-4-g.uv[2*i+1])*.5)
    const u=sub(b,a),v=sub(c,a),det=u[t]*v[1]-v[t]*u[1]
    if(abs(det)<1e-13)continue
    if(point(g.norm,i)[axis]*sign<-.001)continue
    pieces.push({a,u,v,det,mat,band,l:min(a[t],b[t],c[t]),r:max(a[t],b[t],c[t]),
      h:min(a[1],b[1],c[1]),k:max(a[1],b[1],c[1])})
  }
  return (h,y)=>{
    let out={d:-Infinity,mat:-1,band:-1}
    for(const w of pieces){
      if(h<w.l-1e-9||h>w.r+1e-9||y<w.h-1e-9||y>w.k+1e-9)continue
      const {a,u,v,det,mat,band}=w
      const i=((h-a[t])*v[1]-(y-a[1])*v[t])/det
      const k=((y-a[1])*u[t]-(h-a[t])*u[1])/det
      if(i< -1e-7||k< -1e-7||i+k>1.0000001)continue
      const d=sign*(a[axis]+i*u[axis]+k*v[axis])
      if(d>out.d)out={d,mat,band}
    }
    rays++
    return out
  }
}

// The negative V band supplies lamp duty. U must run continuously
// along each entire guide, once per side independent of tessellation.
function chart(g,q,name){
  for(const type of [5,9]){
    const strip=[]
    for(let i=0;i<g.pos.length/3;i++){
      if(g.pos[3*i]*q<=0||abs(g.pos[i*3+2]-2.445)>1e-6)continue
      if(Math.floor((-g.uv[i*2+1]-4)*.5)!==type)continue
      strip.push([q*g.pos[i*3],(g.uv[2*i]-.018)/.192])
    }
    const a=min(...strip.map(p=>p[0])),b=max(...strip.map(p=>p[0]))
    check(b-a>(type===5?.418:.05),name,'short guide',q,type,b-a)
    const err=max(...strip.map(([x,u])=>abs((x-a)/(b-a)-u)))
    check(err<1e-5,name,'sector reset',q,type,err)
  }
}

function fascia(theme,d,body){
  const g=body.g,front=side(g,2),name=theme+'/Vesper/'+d
  let top=0,beam=0,deep=0,fender=Infinity,step=0
  for(const q of [-1,1]){
    chart(g,q,name)
    // A headlight must be recessed between two metal lips. A flat
    // projecting pod at the correct chart coordinate still fails.
    for(const [x,y,crown] of [[.342,.593,.661],[.423,.594,.664],[.552,.594,.671],
       [.606,.595,.672],[.662,.596,.674],[.736,.592,.676]]){
      const op=front(q*x,y),upper=front(q*x,crown),lower=front(q*x,.465)
      check(op.band===(x>.71?9:5)&&abs(op.d-2.445)<1e-5,name,'control',x,y,JSON.stringify(op))
      check(lower.mat===69&&upper.mat===69,name,'unpainted surround',q*x,upper.mat,lower.mat)
      const a=op.d-upper.d,b=op.d-lower.d
      check(a>0&&a<.033&&b>0&&b<.041,name,'stand off',q*x,mm(a),mm(b))
      top=max(top,a);beam=max(beam,b)
    }
    const flank=side(g,0,q)
    // All the way around the front turn. There must be a real cheek
    // across the radiator height, with no missing lower half.
    for(const y of [.282,.31,.344,.371,.414,.449,.48]){
      let last
      for(let i=0;i<=44;i++){
        const z=2.087+i*.006,h=flank(z,y)
        check(h.d>.79&&h.d<.933,name,'cheek',q,mm(z),mm(y),mm(h.d))
        fender=min(fender,h.d)
        if(last!==undefined)step=max(step,abs(last-h.d))
        last=h.d
      }
    }
    // Measure depth to the visible cooler blades and through the
    // gaps to the stationary duct wall. Test both signs of the axis.
    for(const x of [.07,.198,.332,.418]){
      const lip=front(q*x,.464).d
      let minDepth=Infinity,maxDepth=-Infinity
      for(let i=0;i<39;i++){
        const gap=lip-front(q*x,.282+i*.003).d
        maxDepth=max(maxDepth,gap)
        minDepth=min(minDepth,gap)
      }
      check(minDepth>.023&&maxDepth<.235&&maxDepth>.045,name,'duct',x,mm(minDepth),mm(maxDepth))
      deep=max(deep,maxDepth)
    }
  }
  check(step<.035,name,'discontinuity',mm(step))
  console.log(name,{brow:mm(top),blade:mm(beam),duct:mm(deep),minCheek:mm(fender),maxStep:mm(step)})
}

function returnCheck(theme,d,body){
  const name=theme+'/Ordo/'+d,kit=new Works()
  ordoLights(vehicle(kit,theme,4,d),1)
  const {pos,idx}=kit.g
  let aft=Infinity,sewn=0
  for(const q of [-1,1]){
    const half=side(body.g,0,q)
    // Fit the last cut back to the outer, visible crease. All the
    // cap edges beyond the body must be shared with the bucket.
    const edges=new Map()
    for(let i=0;i<idx.length;i+=3){
      const p=idx.slice(i,i+3).map(j=>point(pos,j))
      for(let k=0;k<3;k++){
        const a=p[k],b=p[(k+1)%3]
        if(a[0]*q>.81)aft=min(aft,a[2])
        if(max(q*a[0],q*b[0])<.899||abs(a[2]-2.124)>1e-7||abs(b[2]-2.124)>1e-7)continue
        const key=[a,b].map(v=>v.map(x=>Math.round(x*1e7)).join(',')).sort().join('/')
        edges.set(key,(edges.get(key)??0)+1)
      }
    }
    check(edges.size>=(d===0?3:10),name,'no visible closure',q,edges.size)
    for(const [edge,n] of edges){
      check(n===2,name,'unsealed return',edge,n)
      sewn++
    }
    if(d>0)for(const z of [2.17,2.19,2.205]){
      const a=half(z,.663)
      check(a.d>.948&&a.mat===69,name,'buried marker',q,z,JSON.stringify(a))
    }
  }
  check(aft>=2.12399&&aft<=2.125,name,'lip trails lamp',mm(aft))
  console.log(name,{aft:mm(aft),sewn})
}

// The first two poses use the surveyed vectors, projection and focus
// of flight 233 Copper. Remaining poses check all four terminations.
function eye(x,y,z,fov){
  const a=.8756046910723179,b=-.4830283894059965
  return [[b*x-a*z,y,a*x+b*z],[0,.71574,.08],H/(2*W*Math.tan(fov*.5))]
}
const poses=[
  [10,...eye(2.3867793,1.3128624,-5.7997336,.6592443)],
  [10,...eye(2.8476446,1.076406,3.8230996,.86308866)],
  [10,[.081,.775,4.692],[0,.513,2.346],1.064],
  [10,[1.377,.814,3.009],[.648,.511,2.289],.945],
  [4,[1.864,1.127,3.013],[.726,.817,2.166],1.087],
  [4,[-1.962,.736,1.916],[-.866,.659,2.203],1.47],
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const draw={4:new Works(),10:new Works()}
    for(const id of [4,10])fleet(draw[id],theme,id,d)
    fascia(theme,d,draw[10])
    returnCheck(theme,d,draw[4])
    if(!sharp||d<2)continue
    for(const [i,[id,...pose]] of poses.entries()){
      const {data}=image(draw[id].g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:(W+gap)*(i%2),top:(H+gap)*Math.floor(i/2)})
    }
  }
  if(sharp)await sharp({create:{width:W*2+gap,height:H*3+2*gap,channels:3,background:'#212830'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('cornice-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size,rays})
if(flags.size)process.exitCode=1
