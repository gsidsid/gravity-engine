// THEMES=ice SHEET=1 node tools/capital/dispatch/rakeFit.mjs
// Hosted on the production 4 chassis. Local views of flight 231's
// broadside and three-quarter angles plus the actual load paths.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=804,H=451,gapPixels=5,step=Math.PI*2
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




const {vehicle}=await library('../urban/fleet/schedule.ts')
const {estateHardware,landau}=await library('mobility/motor/pressworkEstate.ts')
const {salon}=await library('mobility/motor/salon.ts')
const {roadGlass}=await library('mobility/motor/roadGlass.ts')
const mm=x=>+(x*1000).toFixed(2)
const posts=[
  [-2.103,-1.766,.694,1.481],[-1.258,-1.272,.742,1.543],
  [-.149,-.257,.747,1.566],[.949,.579,.706,1.538],[1.385,.763,.644,1.492],
]
const poses=[
  [[-6.427,1.197,.261],[0,.879,.06],.977],
  [[4.217,1.4681,4.993],[0,.855,.08],.766],
  [[-4.733,1.583,-5.124],[0,.872,-.123],.894],
  [[3.984,2.995,-1.618],[.093,1.434,-.493],1.116],
  [[-2.38,2.379,1.719],[-.319,1.392,.216],1.108],
  [[-1.641,.374,2.361],[-.781,.376,1.007],.786],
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
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}
check(roadGlass.includes('vec4(.901,1.566,.841,.109)'),'B head off chart')
check(roadGlass.includes('mix(1.481,1.543,u)'),'rear glass off chart')
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const full=new Works(),top=new Works(),trim=new Works(),cabin=new Works(),key=theme+'/'+d
    fleet(full,theme,4,d)
    const head=vehicle(top,theme,4,d)
    for(const s of [-1,1])landau(head,s,posts)
    estateHardware(vehicle(trim,theme,4,d))
    // The seat stencil is independent of detail, even on distant cars
    // where the concealed physical foam isn't tessellated.
    salon(vehicle(cabin,theme,4,2))
    const vertical=planes(top.g,1),mount=planes(trim.g,1,1.2),chairs=planes(cabin.g,1,1.1)
    const side=planes(full.g,0)
    const roof=[],keying=[],gap=[],view=[]
    for(const s of [-1,1]){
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
      for(const [z,x] of [[-1.319,.641],[-.208,.655],[.466,.615]]){
        for(const k of [-.017,.008,.022]){
          const hi=vertical(z+k,s*x).at(-1)?.d
          const lo=mount(z+k,s*x)[0]?.d
          keying.push(mm(hi-lo))
          check(hi-lo>.007,key,'saddle miss',s,z,k,hi,lo)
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
            const h0=[.978,.953,.891,.909][bay],h1=[.978,.953,.891,.909][bay+1]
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
    for(let i=0;i<=128;i++){
      const z=-1.716+2.456*i/128
      const hits=vertical(z,.008)
      const y=hits.at(-1)?.d,l=hits[0]?.d
      roof.push(mm(y))
      check(y-l>.054&&y-l<.134,key,'header',z,l,y)
    }
    const apex=max(...roof)
    check(apex>1680&&apex<1699,key,'apex',apex)
    console.log(key,JSON.stringify({apex,keying:min(...keying),headroom:min(...gap),view}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(full.g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('rake-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
