// Hosted only. THEMES=alpine PLATES=1 node tools/capital/dispatch/matinee.mjs
// Verify the actual installed lease at two detail levels and standing height.
// Physical screening only. The studio board omits moving film glass and post.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const {rig}=await library('merchants/trades/kit.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {retail}=await library('merchants/trades/street.ts')
const {picture}=await library('merchants/trades/matineeFilm.ts')
const {mounting}=await library('merchants/trades/matineeStage.ts')
const {signature}=await library('merchants/lettering.ts')
const {housing,frontage,shopfront}=await library('../urban/estates/front.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const {max,min,abs,floor,ceil}=Math
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const round=x=>+x.toFixed(5)
const proof=[],flags=[]
let rayCount=0
function read(g,eye,target,width,height){
  const nx=48,ny=40,depth=new Float32Array(nx*ny).fill(-Infinity)
  const seat=new Int32Array(nx*ny).fill(-1)
  const X=nx/width,Y=ny/height,R=eye[2]-target[2]
  const x0=eye[0]-target[0]+width*.5,y0=eye[1]-target[1]+height*.5
  const screen=new Float64Array(g.pos.length)
  for(let i=0;i<screen.length;i+=3){
    const z=1/(eye[2]-g.pos[i+2])
    screen[i]=((g.pos[i]-eye[0])*z*R+x0)*X
    screen[i+1]=((g.pos[i+1]-eye[1])*z*R+y0)*Y
    screen[i+2]=z
  }
  for(let j=0;j<g.idx.length;j+=3){
    const a=g.idx[j]*3,b=g.idx[j+1]*3,c=g.idx[j+2]*3
    const x=screen[a],y=screen[a+1]
    const xmin=max(0,floor(min(x,screen[b],screen[c]))),xmax=min(nx,ceil(max(x,screen[b],screen[c])))
    if(xmin>=xmax)continue
    const ymin=max(0,floor(min(y,screen[b+1],screen[c+1]))),ymax=min(ny,ceil(max(y,screen[b+1],screen[c+1])))
    if(ymin>=ymax)continue
    const ux=screen[b]-x,uy=screen[b+1]-y,vx=screen[c]-x,vy=screen[c+1]-y
    const det=ux*vy-uy*vx
    if(det>=-.0000001)continue
    for(let iy=ymin;iy<ymax;iy++)for(let ix=xmin;ix<xmax;ix++){
      const dx=ix+.5-x,dy=iy+.5-y
      const u=(dx*vy-dy*vx)/det,v=(dy*ux-dx*uy)/det
      if(u<0||v<0||u+v>1)continue
      const z=eye[2]-1/((1-u-v)*screen[a+2]+u*screen[b+2]+v*screen[c+2])
      const i=ix+iy*nx
      if(z>depth[i]){depth[i]=z;seat[i]=a/3}
    }
  }
  return {depth,seat}
}

const at=(a,b)=>a.slice(b*3,b*3+3)
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(at(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    // Skip sign triangles behind this diagnostic lens. Surface measurements
    // use the independent positive-Z depth survey above.
    if(min(a[2],b[2],c[2])<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=at(g.norm,i),view=-dot(n,f)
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

function exposure(p,lod){
  const w=new Works(),check=new Works(),room=new Works()
  const b=rig(room,p,lod),frame=picture(p)
  const x=b.at(b.mid,0,0)[0],z=p.front+p.depth
  const title=b.at(frame.title,frame.y,frame.z)
  const [mask,gear]=mounting(b,frame.show)
  const target=b.at((p.hand===1?p.bays[0]:p.bays.at(-1)).l+
    (p.bays[0].r-p.bays[0].l)*.5,1.342,p.depth-.458)
  const fail=issue=>flags.push([p.theme,p.index,p.m.name,frame.show,mask,gear,lod,issue].join(' '))
  if(clients[p.index].use===0)housing(w,p.theme,p.index,lod)
  else if(lod===2)frontage(w,p.theme,p.index)
  else shopfront(w,p.theme,p.index)
  retail(room,p.theme,p.index,p.side,lod)
  signature(check,p.m,title,frame.width,frame.height,.009,0,'name')
  const caps=[]
  for(let j=0;j<check.g.idx.length;j+=3){
    const [a,c,d]=check.g.idx.slice(j,j+3).map(i=>at(check.g.pos,i))
    if([a,c,d].some(v=>abs(v[2]-title[2])>.00002))continue
    caps.push(a.map((q,i)=>(q+c[i]+d[i])/3))
  }
  if(caps.length<5)fail('missing credit')
  // Find every original face through the complete application geometry.
  // A plate can be attached yet unreadable. Test the exact centre of each
  // glyph triangle with all casing, dividers, equipment and lintels in place.
  const {pos,idx}=w.g
  const eyes=[-.34,0,.34].map(u=>[title[0]+u,1.65,z+3.41])
  const cover=eyes.map(()=>new Set())
  let faces=0
  for(let i=0;i<idx.length;i+=3){
    const a=at(pos,idx[i]),c=at(pos,idx[i+1]),d=at(pos,idx[i+2])
    const near=min(a[2],c[2],d[2]),far=max(a[2],c[2],d[2])
    if(far<title[2]-.00007||near>z+3.42)continue
    if(min(a[1],c[1],d[1])>2.48||max(a[1],c[1],d[1])<1.643)continue
    if(min(a[0],c[0],d[0])>title[0]+.57||max(a[0],c[0],d[0])<title[0]-.57)continue
    if(far<=title[2]+.0001){
      if(near>=title[2]-.0001)faces++
      continue
    }
    const u=sub(c,a),v=sub(d,a)
    for(const [k,eye] of eyes.entries()){
      const f=sub(eye,a),q=cross(f,u),det=dot(v,q)
      for(let j=0;j<caps.length;j++){
        const dir=sub(caps[j],eye),h=cross(dir,v),scale=dot(u,h)
        if(abs(scale)<1e-12)continue
        const distance=det/scale
        if(distance<.00002||distance>.999988)continue
        const s=dot(f,h)/scale,t=dot(dir,q)/scale
        if(s>=0&&t>=0&&s+t<=1)cover[k].add(j)
      }
    }
  }
  if(faces!==caps.length)fail('credit source '+caps.length+' found '+faces)
  if(cover.some(q=>q.size))fail('obscured '+cover.map(q=>q.size).join('/')+' of '+caps.length)
  rayCount+=caps.length*eyes.length
  const front=[target[0]+.087,1.65,z+2.613]
  const pixels=read(w.g,front,target,1.36,1.313)
  const fill=pixels.depth.reduce((a,d)=>a+(d>z-.737&&d<z-.173),0)/pixels.depth.length
  rayCount+=pixels.depth.length
  if(fill<.103)fail('equipment too small '+round(fill))
  const detail=room.g.idx.length/3
  const r={theme:p.theme,index:p.index,word:p.word,side:p.side,name:p.m.name,film:frame.show,
    mask,gear,lod,faces,occlusion:cover.map(q=>q.size),aperture:round(fill),triangles:detail}
  proof.push(r)
  console.log(p.theme,p.index,p.word,p.m.name,frame.show,mask,gear,lod,detail,'caps',faces,
    'blocked',r.occlusion.join('/'),'machine',r.aperture)
  return {p,frame,g:room.g,front,target,x,z,title,r}
}
async function board(theme,shots){
  const W=618,C=514,E=276,H=266,layers=[]
  for(const [i,{p,frame,g,front,target,x,z,title}] of shots.entries()){
    const span=p.right-p.left
    const head=p.side*p.hand
    const lens=[x+head*span*.072,1.65,z+max(4.923,span*.771)]
    const hero=[x+head*(p.bays.length===3?.122:.44),1.65,z+2.682]
    const views=[[lens,[x,1.588,z-.37],.745,W,0],[hero,[x,1.949,p.front+.252],4.358/(frame.w+.52),C,W],
      [front,target,1.604,E,W+C]]
    for(const [eye,aim,focal,width,left] of views){
      const {data}=image(g,eye,aim,focal,width*2,H*2)
      const input=await sharp(data,{raw:{width:width*2,height:H*2,channels:3}}).resize(width,H).jpeg({quality:92}).toBuffer()
      layers.push({input,left,top:i*H})
    }
  }
  await sharp({create:{width:W+C+E,height:H*shots.length,channels:3,background:'#1c1d22'}})
    .composite(layers).jpeg({quality:94}).toFile('matinee-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const shots=[]
  for(let i=0;i<clients.length;i++)for(const side of [-1,1]){
    const p=tenancy(theme,i,side)
    if(p?.m.business!=='theatre')continue
    const a=exposure(p,1),b=exposure(p,2)
    if(a.r.film!==b.r.film||a.r.gear!==b.r.gear||a.r.faces!==b.r.faces)
      flags.push(theme+' unstable '+i)
    shots.push(b)
  }
  const unique=k=>new Set(shots.map(s=>s.r[k])).size
  console.log({theme,films:unique('film'),masks:unique('mask'),gear:unique('gear')})
  if(shots.length<8||unique('film')<8||unique('gear')<5||unique('mask')<4)flags.push(theme+' repeated screening')
  if(sharp&&shots.length)await board(theme,shots)
}
writeFileSync('matinee.json',JSON.stringify({proof,flags,rayCount},null,2))
console.log(proof.length+' leases and detail combinations, '+rayCount+' rays, '+flags.length+' flags')
if(flags.length){console.log(flags.slice(0,32));process.exitCode=1}
