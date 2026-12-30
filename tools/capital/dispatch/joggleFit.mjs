// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/joggleFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=852,H=432,gapPixels=5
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

// Straight side elevations, hardware at the door and both ends in
// production detail. The lower pairs repeat profile and rear at LOD 0/1.
const poses=[
  [[-9.26,.741,0],[0,.741,0],1.658],
  [[.002,.653,-5.703],[0,.635,-1.877],1.488],
  [[3.903,1.255,-4.988],[0,.752,-.684],1.199],
  [[3.776,.554,-.124],[.83,.552,-.094],1.036],
  [[.006,.615,4.794],[0,.593,1.782],1.076],
  [[.841,.667,-3.939],[.499,.604,-2.358],1.236],
]
const mm=x=>+(x*1e3).toFixed(3)
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,10,d)
    const {g}=work,{pos,idx,uv,finish}=g
    const nose=[],tail=[],door=[]
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3)
      if(ids.some(j=>pos[3*j+2]<-2.146))tail.push(...ids)
      if(ids.some(j=>pos[3*j+2]>2.146))nose.push(...ids)
      if(ids.some(j=>abs(pos[3*j])>.821&&abs(pos[3*j+2])<1.27&&pos[3*j+1]<.812))door.push(...ids)
    }
    const face=(a,ids)=>planes({pos,uv,finish,idx:ids},a)
    const front=face(2,nose),back=face(2,tail),side=face(0,door)
    let rays=0,radial=0
    const shoulder=[],rocker=[],profile=[],channels=[]
    // Radial lip stations, both metal band and outer paint return.
    // Check all four wheel openings, including the simplified drawing.
    for(const s of [-1,1]){
      for(const wheel of [-1.51,1.49])for(const r of [.379,.408]){
        const n=[10,16,32][d],found=new Set()
        for(let i=0;i<pos.length;i+=3){
          if(s*pos[i]<.794)continue
          const h=pos[i+1]-.343,z=pos[i+2]-wheel
          if(h<-.00001||abs(Math.hypot(z,h)-r)>.00001)continue
          const step=Math.atan2(max(0,h),-z)*n/Math.PI
          if(abs(Math.round(step)-step)<.0001)found.add(Math.round(step))
        }
        check(found.size===n+1,key,'noncircular lip',s,wheel,r,found.size)
        radial+=found.size
      }

      const outside=(y,z)=>{
        const sample=side(y,z).at(s<0?0:-1)
        rays++
        if(!sample)check(false,key,'uncovered side',s,mm(y),mm(z))
        return sample?s*sample.d:0
      }
      for(let j=0;j<=100;j++){
        const z=-.6237+j*.0159
        const m=outside(.7558,z),h=outside(.1973,z)
        shoulder.push(m);rocker.push(h)
        check(abs(m-.943)<.0008,key,'shoulder',s,mm(z),mm(m))
        check(abs(h-.952)<.001,key,'scuff strip',s,mm(z),mm(h))
        const lower=outside(.401,z),cove=outside(.447,z)
        check(lower-cove>.008,key,'lost door return',s,mm(z),mm(lower-cove))
        if(j%5===0){
          // Measure actual vertical relief at the upper folding tangent.
          let crest=0,level=0
          for(let k=0;k<=18;k++){
            const y=.7412+k*.0015,x=outside(y,z)
            if(x>crest){level=y;crest=x}
          }
          profile.push(level)
        }
      }
      for(let i=0;i<=22;i++){
        const z=-.94+.0794*i
        const toe=outside(.199,z)
        check(toe>.949,key,'sill break',s,mm(z),mm(toe))
      }
      // A straight eye line through the two light guides, measured
      // after nuts, blade endings and the forward cooling shelf.
      for(const [sign,a,b,low,high,band] of [
        [1,.252,.697,.584,.604,5],[1,.714,.766,.584,.604,9],
        [-1,.281,.693,.583,.605,6],[-1,.712,.768,.583,.605,9],
        [-1,.31,.768,.624,.634,6],
      ]){
        const sample=(x,y)=>{
          rays++
          return sign>0?front(s*x,y).at(-1):back(s*x,y)[0]
        }
        const edges=[],n=Math.ceil((b-a)*115)
        for(let j=0;j<=n;j++){
          const x=a+.0006+(b-a-.0012)*j/n
          for(const y of [low+.00035,(low+high)*.5,high-.00035]){
            const hit=sample(x,y)
            check(hit?.band===band&&abs(hit.d-sign*2.445)<.00005,
              key,'lens plane',s,sign,mm(x),mm(y),hit?.band,hit?.d)
          }
          for(const [y,v] of [[low,-1],[high,1]]){
            const beyond=sample(x,y+v*.00035)
            check(beyond?.band!==band,key,'dipping lens',s,sign,mm(x),mm(y))
            if(beyond)edges.push(abs(beyond.d-sign*2.445))
          }
        }
        for(const x of [a-.0007,b+.0007])for(const y of [low+.0005,high-.0005]){
          check(sample(x,y)?.band!==band,key,'unclosed lamp end',s,sign,mm(x),mm(y))
        }
        if(s>0)channels.push({direction:sign,band,span:mm(b-a),axis:mm((low+high)*.5),depth:mm(max(...edges))})
      }
    }
    const dm=v=>mm(max(...v)-min(...v))
    check(dm(profile)<.01&&dm(shoulder)<.01&&dm(rocker)<.01,key,'bow',dm(profile),dm(shoulder),dm(rocker))
    console.log(key,JSON.stringify({triangles:idx.length/3,rays,radial,shoulderRise:dm(profile),
      shoulderBow:dm(shoulder),rockerBow:dm(rocker),channels}))
    if(!sharp)continue
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('joggle-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
