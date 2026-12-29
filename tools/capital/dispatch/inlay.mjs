// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/inlay.mjs
// Reproject the physical relief into the furnished room from opposite
// sides of the entrance. A frontal exterior sample checks every settee.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const {bench}=await library('tenants/workbench.ts')
const {portrait}=await library('merchants/diningPortrait.ts')
const {cover,restaurant}=await library('merchants/diningStreet.ts')
const {diningRoom}=await library('merchants/diningPlan.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const {min,max,abs,ceil,floor}=Math
const round=v=>+v.toFixed(4)
const proof=[],flags=[]
const fail=(p,lod,note)=>flags.push([p.theme,p.index,p.side,p.word,lod,note].join(' '))

// A 48 x 40 visibility test with perspective-correct depth. Each sample
// retains the winning surface stock and raw finish for the host report.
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
function entry(g,relief,p,lod,offset){
  const x=p.side*p.door
  const eye=[x+offset,1.65,p.front+p.depth+3.14],axis=[x,1.387,p.front+.195]
  const tile=read(relief,eye,axis,1.73,1.593),room=read(g,eye,axis,1.73,1.593)
  let visible=0,masked=0
  const marks=new Set()
  for(let i=0;i<tile.depth.length;i++){
    if(tile.depth[i]<p.front+.181)continue
    if(abs(tile.depth[i]-room.depth[i])<.00009){
      visible++
      const k=room.seat[i]
      marks.add(g.finish[2*k]+'-'+g.finish[2*k+1])
    }else masked++
  }
  const area=round((visible+masked)/tile.depth.length)
  const seen=round(visible/max(visible+masked,1))
  if(area<.116||seen<.76)fail(p,lod,'relief area '+area+' seen '+seen+' at '+offset)
  return {area,seen,finishes:marks.size}
}
function reverse(g,p,lod,q){
  const x=p.side*q.x,d=p.front+p.depth
  const w=min(q.w-.309,2.634)
  const {depth,seat}=read(g,[x,1.65,d+2.976],[x,.961,d-.138],w-.129,.428)
  const samples=[],finishes=new Set()
  for(let i=0;i<depth.length;i++)if(depth[i]>d-.281&&depth[i]<d-.061){
    samples.push(depth[i])
    const k=seat[i]
    finishes.add(g.finish[2*k]+'-'+g.finish[2*k+1])
  }
  const range=samples.length?round(max(...samples)-min(...samples)):0
  const share=round(samples.length/depth.length)
  if(share<.42||range<.011||finishes.size<2)fail(p,lod,'flat or hidden settee at '+q.x+' '+[share,range,finishes.size])
  return {share,range,finishes:finishes.size}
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



const sashes=['tea','coffee','bread','steam','bistro','grill']
async function plates(theme,groups){
  const stack=[],width=510,height=284
  for(const [index,role] of sashes.entries()){
    const item=groups.get(role)
    if(!item)continue
    const {p,g,settle}=item
    const z=p.front+p.depth,d=p.side*p.door
    const x=p.side*(settle?.x??p.seats[0].x)
    const shots=[
      [[d+.166*p.side,1.65,z+2.983],[d,1.404,p.front+.209],.976],
      [[x-.516*p.side,1.65,z+2.561],[x,1.077,z-.242],.876],
    ]
    for(const [col,[a,t,f]] of shots.entries()){
      const {data}=image(g,a,t,f,2*width,2*height)
      const input=await sharp(data,{raw:{width:width*2,height:height*2,channels:3}}).resize(width,height).jpeg({quality:93}).toBuffer()
      stack.push({input,top:index*height,left:col*width})
    }
  }
  if(stack.length)await sharp({create:{width:width*2,height:height*sashes.length,channels:3,background:'#343537'}})
    .composite(stack).jpeg({quality:92}).toFile('inlay-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const groups=new Map()
  let exposed=1,minimum=1,seats=0,jobs=0
  for(let index=0;index<businesses.length;index++)for(const sign of [-1,1]){
    const p=diningRoom(theme,index,sign)
    if(!p)continue
    for(const lod of [1,2]){
      const room=new Works(),art=new Works()
      restaurant(room,theme,p.index,p.side,lod)
      portrait(bench(art,theme,lod,[0,0,p.front],[0,0,1]),p)
      const shots=[-.44,.44].map(dx=>entry(room.g,art.g,p,lod,dx))
      const covers=p.seats.filter((q,i)=>cover(p,i)==='settle')
      const backs=covers.map(q=>reverse(room.g,p,lod,q))
      for(const q of shots)exposed=min(q.seen,exposed)
      for(const q of backs)minimum=min(q.share,minimum)
      jobs++;seats+=backs.length
      proof.push({theme,index,sign,lod,role:p.sash,word:p.word,art:art.g.idx.length/3,shots,backs})
      const old=groups.get(p.sash)
      if(lod===2&&(!old||!old.settle&&covers.length))groups.set(p.sash,{p,g:room.g,settle:covers[0]})
    }
  }
  if(groups.size!==sashes.length||!seats)flags.push(theme+' missing venues')
  console.log(theme,{jobs,exposed,minimum,seats},sashes.map(s=>s+' '+groups.get(s)?.p.word))
  if(sharp)await plates(theme,groups)
}
writeFileSync('inlay.json',JSON.stringify({proof,flags}))
console.log(proof.length+' rooms, '+flags.length+' flags')
if(flags.length){console.log(flags.slice(0,26).join('\n'));process.exitCode=1}
