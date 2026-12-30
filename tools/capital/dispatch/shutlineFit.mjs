// Hosted street audit. Cast the actual two outer skins, with the assembled
// hardware in place. Measure perspective error in pixels in a 1264-wide
// #356b frame. A constant-Z weld can still make a hook on a deep return.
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

function planes(g,a){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(abs(p[0]),abs(q[0]),abs(r[0]))<.75||max(p[2],q[2],r[2])<-.809||min(p[2],q[2],r[2])>1.03||min(p[1],q[1],r[1])>.807||max(p[1],q[1],r[1])<.19)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    const i=idx[n]*4,colour=g.tint.slice(i,i+3).map(v=>Math.round(v*255)).join('/')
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

const {flanks}=await library('mobility/workshop/gtFlanks.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const poses=[
  street([8635.26330866152,359.9885,6454.1953414577565],[.8756046910723188,-.4830283894059947],
    [8629.862935866724,361.90953071999996,6452.970347304946],[8635.193260286234,360.622712,6454.233983728909],.8352581521299529),
  [[2.41,1.14,-2.439],[.86,.535,-.594],1.456],
  [[-2.87,1.307,3.86],[-.033,.632,.21],.634],
  [[-2.277,1.21,.539],[-.86,.563,-.56],1.174],
  [[2.018,.68,.053],[.842,.54,-.044],.437],
  [[-1.89,.732,1.519],[-.771,.524,.886],1.141]
]
function projection([origin,at,focal]){
  const f=unit(sub(at,origin)),r=unit(cross(f,[0,1,0])),u=cross(r,f)
  return p=>{
    const v=sub(p,origin),scale=1264*focal/dot(v,f)
    return [scale*dot(v,r),scale*dot(v,u)]
  }
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,17,d)
    const {g}=work,count=g.idx.length/3,cast=planes(g,0)
    const flow=[],seam=[],grip=[]
    const project=projection(poses[0])
    check(count<=[6000,26000,62000][d],key,'budget',count)
    let ripple=0,twist=0,worst=1
    for(const s of [-1,1]){
      const ext=(y,z)=>{
        const run=cast(y,z)
        return s>0?run.at(-1):run[0]
      }
      // Include the kick at the spring line. Test continuous steel
      // across both jambs and profile drift under grazing projection.
      for(const z of [-.626,.915]){
        const line=[]
        for(let i=0;i<=124;i++){
          const y=.273+i*.0038
          const face=ext(y,z)
          if(!face){check(false,key,'open',s,mm(y),mm(z));continue}
          const x=s*face.d
          check(x>.794&&x<.91,key,'opening backing',s,mm(y),mm(z),mm(x))
          if(d){
            check(face.mat===67&&face.colour.startsWith('17/24/'),key,'seal missing',s,z,mm(y),face.colour,face.mat)
            seam.push(x)
          }
          if(z<0)line.push([x,y,z])
        }
        if(line.length>1){
          const out=line.map(project)
          const a=out[0],b=out.at(-1),dx=b[0]-a[0],dy=b[1]-a[1]
          for(const [x,y] of out)ripple=max(ripple,abs((x-a[0])*dy-(y-a[1])*dx)/Math.hypot(dx,dy))
          const throwX=line.map(p=>p[0])
          flow.push(mm(max(...throwX)-min(...throwX)))
        }
      }
      // Track the die on both sides of the trailing door cut. Away
      // from the hem itself the vertical gradients should agree.
      for(let i=0;i<69;i++){
        const y=.282+.0053*i
        const slice=(y,z)=>s*(ext(y,z)?.d??0)
        const inspect=z=>slice(y+.004,z)-slice(y-.004,z)
        const a=inspect(-.656)/.008,b=inspect(-.591)/.008
        twist=max(twist,abs(a-b))
        worst=min(worst,(1+a*b)/Math.sqrt((1+a*a)*(1+b*b)))
      }
      if(!d)continue
      const bare=new Works()
      const {seat}=flanks(vehicle(bare,theme,0,d),s,true)
      for(let n=0;n<39;n++){
        const z=-.503+n*.0052
        const y=.6978,thickness=s*((ext(y,z)?.d??0)-seat(z,y,0)[0])
        grip.push(mm(thickness))
        check(thickness>.006&&thickness<.016,key,'buried or detached pull',s,mm(z),mm(thickness))
      }
      // The centre of the pull ends 107 mm before the jamb. The two
      // recessed edges on the handle must both meet the parent die.
      for(const z of [-.516,-.504,-.347,-.289]){
        for(const y of [.663,.72]){
          const x=s*((ext(y,z)?.d??0)-seat(z,y,0)[0])
          check(abs(x)<.0002,key,'hardware overran die',s,z,y,mm(x))
        }
      }
    }
    check(ripple<3.45,key,'rear shut ripple px',ripple)
    check(worst>.976,key,'twisted shoulder',twist,worst)
    check(max(...flow)<35,key,'excess draw mm',flow)
    check(seam.length===(d?500:0),key,'missing samples',seam.length)
    console.log(key,JSON.stringify({count,ripple:+ripple.toFixed(3),flow,cut:seam.length,
      pull:grip.length?[min(...grip),max(...grip)]:[],worst:+worst.toFixed(6),twist:+twist.toFixed(4)}))
    if(!sharp)continue
    compress(work)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('shutlineFit-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
