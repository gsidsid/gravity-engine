// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/wellFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=678,H=378,gapPixels=5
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

// Test every body that actually shares these two axle spines. Use the
// release tyre and shell, and the real inner circumference at each LOD.
const {chariotFrame}=await library('mobility/motor/chariot.ts')
const {estateFrame}=await library('mobility/motor/estate.ts')
const {vesper}=await library('mobility/workshop/marqueVesper.ts')
const {nami}=await library('mobility/workshop/marqueNami.ts')
const {d7}=await library('mobility/workshop/marqueD7.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const frames=[[0,chariotFrame],[4,estateFrame],[9,estateFrame],[10,vesper.frame],[11,nami.frame],[12,d7.frame]]
const poses=[
  [[-2.02,.513,-1.178],[-.801,.563,-1.51],1.23],
  [[2.182,.387,1.13],[.765,.524,1.49],1.35],
  [[-3.193,.436,-.871],[-.69,.422,-1.47],1.16],
]
const mm=x=>+(1000*x).toFixed(3)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const [slot,frame] of frames)for(const d of [0,1,2]){
    const work=new Works(),key=[theme,slot,d].join('/')
    fleet(work,theme,slot,d)
    const g=work.g,b=vehicle(new Works(),theme,chassis(slot),d)
    const wall=b.track-b.halfTyre-.53*b.r,height=b.model===4?.654:.629
    const segments=d===2?32:d===1?16:10
    let rays=0,crown=0
    const relief=[]
    for(const q of [-1,1])for(const axle of b.axles){
      // Collect only elastic faces entirely behind the steering volume.
      // The tyre itself or a second body wall mustn't plug a failed ray.
      const idx=[],vertices=new Set()
      // Other retainers and apertures also use the same elastic stock
      // 67, inside the same 52 mm band. A liner triangle has to touch
      // the actual spine seat; verify its outer chord independently.
      const atSeat=([x,y,z])=>abs(q*x-wall+.044)<1e-6&&abs(y-height+.117)<1e-6&&abs(z-axle)<1e-6
      for(let i=0;i<g.idx.length;i+=3){
        if(g.finish[2*g.idx[i]+1]!==67)continue
        const ids=g.idx.slice(i,i+3)
        const p=ids.map(n=>point(g.pos,n))
        if(!p.some(atSeat))continue
        const edge=p.filter(v=>!atSeat(v))
        check(edge.length===2&&edge.every(([x,y,z])=>abs(q*x-wall)<1e-6&&abs(Math.hypot(z-axle,y-b.r)-frame.arch)<1e-6),key,'floating liner chord',q,axle,ids[0])
        check(ids.every(n=>q*g.norm[n*3]>.52),key,'normal',q,axle,ids[0])
        idx.push(...ids)
        for(const n of ids)vertices.add(n)
      }
      check(idx.length>0,key,'no liner',q,axle)
      crown+=idx.length/3
      const chord=i=>[b.r+frame.arch*Math.sin(i*Math.PI/segments),axle-frame.arch*Math.cos(i*Math.PI/segments)]
      let required=0
      for(let i=0;i<segments;i++)required+=+(max(chord(i)[0],chord(i+1)[0])>height-.033)
      check(idx.length===3*required,key,'panel count',q,axle,idx.length/3,required)
      for(const [pitch,yaw] of [[0,0],[.19,.46],[-.16,.39],[.126,-.42],[-.18,-.32]]){
        // Measure the interior via a shear through the wheel plane. Cast
        // inside the actual faceted lip, avoiding imaginary true-circle
        // stations that would sit above the chord on the distant model.
        const pos=[]
        for(const n of vertices){
          const [x,y,z]=point(g.pos,n)
          pos[n*3]=x
          pos[n*3+1]=y-(wall-q*x)*pitch
          pos[n*3+2]=z-(wall-q*x)*yaw
        }
        const beam=planes({pos,uv:g.uv,finish:g.finish,idx},0)
        let seen=0
        for(let j=1;j<=segments;j++){
          const [a,u]=chord(j-1),[c,v]=chord(j)
          for(const step of [.058,.17,.293,.49,.62,.846,.948]){
            const z=u+(v-u)*step,high=a+(c-a)*step
            for(const depth of [.0005,.002,.005,.012,.021,.033,.047,.058,.067,.081,.094]){
              const y=high-depth
              if(y<height+.003)continue
              const first=beam(y,z).at(q<0?0:-1)
              const gap=wall-q*first?.d
              check(gap>=-.00001&&gap<.0441,key,'liner gap',q,axle,mm(y),mm(z),pitch,yaw)
              if(first)relief.push(mm(gap))
              seen++;rays++
            }
          }
        }
        check(seen>15,key,'too few sight lines',q,axle)
      }
    }
    console.log(key,JSON.stringify({triangles:g.idx.length/3,crown,rays,setback:[min(...relief),max(...relief)]}))
    if(!sharp||d!==2)continue
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:frames.findIndex(v=>v[0]===slot)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*frames.length-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('well-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
