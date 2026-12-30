// Node 24. THEMES=alpine SHEET=1 node tools/capital/dispatch/namiBrow.mjs
// Companion to namiFit.mjs for the live slot 11 meshes. In addition to
// the gauge and steering tests there, measure the new wing and intake
// on the submitted triangles, with the chassis and doors installed.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const {abs,min,max,hypot}=Math
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=382,H=230,gap=4
const fmt=v=>v.map(x=>+x.toFixed(5)).join(',')
const flags=new Set()
const band=(g,i)=>Math.floor((-4-g.uv[2*i+1])*.5)
const check=(pass,...message)=>{if(!pass&&flags.size<64)flags.add(message.join(' '))}
let samples=0,illumination=0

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
      const amount=[5,9].includes(band(g,i))?1.63:.45+.63*Math.max(0,.81*n[1]-.498*n[0]+.3*n[2])+.34*Math.max(0,view)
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




function survey(g,key,metric){
  const triangles=[]
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3)
    const a=point(g.pos,ids[0]),b=point(g.pos,ids[1]),c=point(g.pos,ids[2])
    if(max(a[2],b[2],c[2])<1.54)continue
    const u=sub(b,a),v=sub(c,a),n=cross(u,v),r=hypot(...n)
    check(r>1e-11&&ids.every(k=>dot(n,point(g.norm,k)) < -.501*r),key,'bad normal',fmt(a))
    const box=f=>a.map((x,k)=>f(x,b[k],c[k]))
    triangles.push({a,b,c,u,v,lo:box(min),hi:box(max),tag:band(g,ids[0]),stock:g.finish[2*ids[0]+1]})
  }
  function surfaces(axis,s,x,y){
    samples++
    const k=2-axis
    let hit=-Infinity,body=-Infinity,lit=-1
    for(const {a,u,v,lo,hi,tag,stock} of triangles){
      if(x<lo[k]||x>hi[k]||y<lo[1]||y>hi[1])continue
      const D=u[k]*v[1]-v[k]*u[1]
      if(abs(D)<1e-13)continue
      const h=x-a[k],w=y-a[1]
      const p=(h*v[1]-w*v[k])/D,q=(w*u[k]-h*u[1])/D
      if(p< -1e-8||q< -1e-8||p+q>1+1e-8)continue
      const d=s*(a[axis]+p*u[axis]+q*v[axis])
      if(stock===69)body=max(body,d)
      if(hit>=d)continue
      hit=d;lit=tag
    }
    return {hit,body,lit}
  }
  const top=(x,z)=>{
    let h=-Infinity
    for(const {a,u,v,lo,hi} of triangles){
      if(x<lo[0]||x>hi[0]||z<lo[2]||z>hi[2]||hi[1]<.724)continue
      const d=u[0]*v[2]-u[2]*v[0];if(abs(d)<1e-10)continue
      const t=((x-a[0])*v[2]-(z-a[2])*v[0])/d,s=((z-a[2])*u[0]-(x-a[0])*u[2])/d
      if(t>=-1e-7&&s>=-1e-7&&s+t<=1.0000001)h=max(h,a[1]+t*u[1]+s*v[1])
    }
    return h
  }
  let odd=0,gap=0,crown=0,drop=0,crest=null
  for(let x=.00231;x<=.8381;x+=.006){
    let last
    for(let j=0;j<=126;j++){
      const z=1.65291+j*.0055
      if(x>.803&&z>2.273)continue
      let l=top(-x,z),h=top(x,z);odd++
      if(!Number.isFinite(l+h)||min(l,h)<.802)gap++
      if(Number.isFinite(l+h))crown=max(crown,abs(h-l))
      if(j&&abs(last-h)>drop){drop=abs(last-h);crest=[x,z,last,h]}
      last=h
    }
  }
  const heights=[1.656,1.812,2.022,2.122,2.288].map(z=>top(.157,z))
  console.log('bonnet',key,odd,gap,'mirror',crown,'step',drop,crest,'trace',heights)
  check(!gap&&heights[0]-heights[4]<.092&&drop<.009,key,'bonnet',gap,drop,crest)
  // Follow five broadside lines across the entire blend, not just
  // through the last station. Reject holes, steps and a reverse taper.
  let join=0,resurge=0,deflection=0,depth=0
  for(const side of [-1,1]){
    for(const y of [.3681,.3939,.5128,.5379,.7057]){
      const trace=[]
      for(let j=0;j<77;j++){
        const z=1.9243+.004*j
        const {hit}=surfaces(0,side,z,y)
        check(hit>.841&&hit<.905,key,'cheek',side,z,y,hit)
        trace.push(hit)
        if(j&&abs(hit-trace[j-1])>.003)console.log('sweep',key,side,z,y,hit-trace[j-1])
        if(j)join=max(join,abs(hit-trace[j-1]))
      }
      resurge=max(resurge,max(...trace)-trace[0])
      for(let j=2;j<trace.length;j++)deflection=max(deflection,abs(trace[j]+trace[j-2]-2*trace[j-1]))
    }
    // The hatch seat must be independent of the light pods and the
    // press must return far enough to house a functioning heat exchanger.
    for(const x of [.045,.124,.187])for(const y of [.585,.627,.663]){
      const {hit,body}=surfaces(2,1,side*x,y)
      check(abs(body-2.412)<.0002&&abs(hit-body)<.0001,key,'charge panel',side,x,y,hit,body)
    }
    for(const x of [.057,.167,.295,.398]){
      const leading=surfaces(2,1,side*x,.2703).hit
      const duct=[]
      for(let j=0;j<32;j++)duct.push(surfaces(2,1,side*x,.31+j*.0032).hit)
      depth=max(depth,leading-min(...duct))
      check(leading>=2.406&&min(...duct)<2.318&&max(...duct)<2.402&&min(...duct)>2.26,
        key,'airfoil or edge',side,x,leading,min(...duct),max(...duct))
    }
    for(const [axis,s,lo,hi,y,k] of [[2,1,.349,.835,.6579,5],[2,1,.51,.69,.5948,5],
      [2,1,.716,.767,.5939,9],[0,side,2.197,2.287,.5957,9]]){
      for(let i=0;i<41;i++){
        const u=lo+(hi-lo)*(i+.316)/41
        const {lit,hit,body}=surfaces(axis,s,axis?side*u:u,y)
        const cover=axis===0?.885:u>.769?2.42:2.445
        check(lit===k&&hit>=cover-1e-5&&body<=hit&&hit-body<.11,key,'optic',axis,side,u,y,lit,hit,body)
      }
    }
  }
  check(join<.006&&resurge<.009&&deflection<.006,key,'wing sweep',join,resurge,deflection)
  Object.assign(metric,{profileStepMM:+(join*1000).toFixed(2),reboundMM:+(resurge*1000).toFixed(2),
    curvatureMM:+(deflection*1000).toFixed(2),throatMM:+(depth*1000).toFixed(2)})
  function visible(p,d){
    for(const {a,u,v,lo,hi} of triangles){
      if(d[2]>=0&&hi[2]<=p[2]+1e-8||d[2]<=0&&lo[2]>=p[2]-1e-8||
         d[0]>=0&&hi[0]<=p[0]+1e-8||d[0]<=0&&lo[0]>=p[0]-1e-8)continue
      const r=cross(d,v),det=dot(r,u)
      if(abs(det)<1e-12)continue
      const s=sub(p,a),q=cross(s,u),e=dot(s,r)/det,f=dot(d,q)/det,h=dot(v,q)/det
      if(e>=0&&f>=0&&e+f<=1&&h>1e-7&&h<1)return false
    }
    return true
  }
  // Measure the outermost active strips and the complete separate
  // repeater, including shallow oblique approaches from each lane.
  let face=0,returns=0
  for(const {a,b,c,tag} of triangles){
    if(tag!==5&&tag!==9)continue
    const s=Math.sign(a[0]),side=a[2]<2.31,top=tag===5&&a[1]>.63
    const mid=a.map((x,i)=>(x+b[i]+c[i])/3)
    const far=abs(mid[0])>.769&&mid[2]>2.31
    const low=top?.651:.585,high=top?.667:.604
    for(const p of [a,b,c])check(abs(p[1]-low)<1e-6||abs(p[1]-high)<1e-6,key,'tilted light',fmt(p))
    if(side)returns++;else face++
    for(const t of [mid,...[a,b,c].map(p=>p.map((x,i)=>x*.842+mid[i]*.158))])
    for(const u of (far?[0,2,5]:[-6,-2,0,2,6]))for(const y of [.55,1.25,2.1]){
      const eye=side?[s*5.8,y,2.26+u]:[s*u,y,8.47]
      check(visible(t,sub(eye,t)),key,'occluded',fmt(t),fmt(eye))
      illumination++
    }
  }
  check(face>=16&&returns===4,key,'unpowered faces',face,returns)
  Object.assign(metric,{front:face,side:returns})
}

const views=[
  [[0,.896,4.553],[0,.572,2.33],1.012],
  [[2.489,.873,2.714],[.725,.555,1.948],1.221],
  [[-2.956,1.851,4.274],[-.243,.679,1.373],.954],
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const kit=new Works(),record=capture(kit),key=theme+'/nami/'+d
    fleet(kit,theme,11,d)
    const g=kit.g,parts=record()
    const metric={triangles:g.idx.length/3}
    const overlaps=skins(g,parts),loose=islands(g,parts)
    const ref=p=>p.method+'('+fmt(p.low.map((x,i)=>(x+p.high[i])/2))+')'
    for(const err of overlaps)check(false,key,'overlap',err)
    for(const island of loose)check(false,key,'isolated',island.slice(0,4).map(ref).join(' '))
    survey(g,key,metric)
    console.log(key,JSON.stringify(metric))
    if(!sharp)continue
    for(const [i,pose] of views.entries()){
      const {data}=image(g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gap),top:(2-d)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gap)*3-gap,height:(H+gap)*3-gap,channels:3,background:'#171f24'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('wingForm-'+theme+'.jpg')
}
console.log([...flags],{samples,illumination,flags:flags.size})
if(flags.size)process.exitCode=1
