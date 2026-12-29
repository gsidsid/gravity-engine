// Hosted only. THEMES=ice PLATES=1 node tools/capital/dispatch/wicketSurvey.mjs
// Compare true visibility of each apparatus alone and in its glazed frame.
// The aperture is surveyed from three views. Surface lift measures the
// workmanship under the lamp, not absolute shader or monitor luminance.
// Optional construction plates omit the animated glass and postprocess.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
const {rig}=await library('merchants/trades/kit.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {retail}=await library('merchants/trades/street.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const {min,max,abs,ceil,floor}=Math
const round=v=>+v.toFixed(5)
const {cloth}=await library('merchants/trades/cloth.ts')
const {dispatch}=await library('merchants/trades/dispatch.ts')
const tasks=['transfer','sorter','scale','parcel','luggage','basin','heat']
const records=[],flags=[]
const draw={cloth,dispatch}
function read(g,eye,target,width,height){
  const nx=88,ny=64,depth=new Float32Array(nx*ny).fill(-Infinity)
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




function seats(p){
  const w=p.right-p.left
  if(p.m.business==='spa'){
    const a=(w-.459)*.532,b=(w-.459)-a,x=(p.left+p.right)*.5
    return {
      basin:[x-.5*b-.047,1.752,.398,(a>4.26?a*.402:1.258)+1.191,1.898],
      heat:[x+.5*a+.047-.112*b,1.345,.47,.701*b,1.94],
    }
  }
  if(p.m.business!=='courier')return {}
  const near=d=>p.hand===1?p.left+d:p.right-d
  const room=w-3.746,d=room<4.484?room:2.913
  const scale=near(.641)
  const desk=near(.279+.5*min(2.706,w*.331)+.382)
  if(/^(TRAVEL|BAGS|BAGGAGE)$/.test(p.word))
    return {luggage:[(scale+desk)*.5,1.144,p.depth-.401,abs(scale-desk)+.71,.946]}
  return {
    transfer:[near(.238+d-.726),1.888,.485,1.332,1.535],
    parcel:[desk,1.141,p.depth-.372,.947,.643],
    scale:[scale,1.236,p.depth-.434,.539,.622],
    sorter:[near(w-1.796),1.339,.455,2.941,1.337],
  }
}
function inspect(p,lod,name){
  const [x,y,depth,width,height]=seats(p)[name]
  const axis=p.side*(p.start+x)
  const target=[axis,y,p.front+depth],z=p.front+p.depth
  const scene=new Works(),room=new Works(),before=[]
  const g=room.g,vertex=g.vertex.bind(g)
  g.vertex=(v,n,m,...rest)=>{
    const i=vertex(v,n,m,...rest)
    before[i]=m[0]
    return i
  }
  const cast=draw[p.use]
  cast(rig(room,p,lod))
  retail(scene,p.theme,p.index,p.side,lod)
  const pane=p.bays.find(m=>m.l<x&&x<m.r)
  const issue=str=>flags.push([p.theme,name,p.index,p.side,lod,str].join(' '))
  if(!pane)issue('crosses post at axis')
  const samples=[]
  for(const delta of [-.685,0,.685]){
    const eye=[axis+delta,1.65,z+2.704]
    const art=read(g,eye,target,width,height)
    const full=read(scene.g,eye,target,width,height)
    let visible=0,base=0,lift=0,readable=0,near=0
    const swatch=new Set()
    for(let i=0;i<art.seat.length;i++){
      const v=art.seat[i]
      if(v<0)continue
      const front=depth>1.565
      if((art.depth[i]>p.front+1.14)!==front){near++;continue}
      base++
      if(abs(art.depth[i]-full.depth[i])>.00016)continue
      visible++
      const coat=g.finish[v*2+1]
      if(coat===70)continue
      const d=before[v],a=g.tint[4*v],b=g.tint[4*v+1],c=g.tint[4*v+2]
      if(a+b+c>((d&255)+(d>>8&255)+(d>>16&255))/255+.079)lift++
      if(![65,66,71,75].includes(coat)&&a*.3+b*.59+c*.11>.43)readable++
      swatch.add(d)
    }
    const area=round(visible/art.seat.length),share=round(visible/max(base,1))
    const light=round(lift/max(visible,1)),paint=round(readable/max(visible,1))
    const foreground=round(near/art.seat.length)
    const observation={delta,area,share,foreground,light,paint,finishes:swatch.size}
    samples.push(observation)
    if(area<.094||share<.77||swatch.size<5||light<.043||paint<.037||foreground>.57)
      issue(JSON.stringify(observation))
  }
  const row={index:p.index,side:p.side,theme:p.theme,name,word:p.word,lod,
    triangles:g.idx.length/3,faces:scene.g.idx.length/3,samples}
  records.push(row)
  return {p,row,g:scene.g,target,width,height,z}
}

async function sheet(theme,scenes){
  const w=606,h=330,layers=[]
  for(const [i,role] of tasks.entries()){
    const item=scenes.get(role)
    if(!item)continue
    const {p,g,target,width,height,z}=item
    const [x]=target
    const left=i%2*w,top=(i>>1)*h
    const dist=2.704
    const from=[x+.39,1.65,z+dist]
    const focal=(dist+z-target[2])/max(width+.523,(height+.191)*w/h)
    const {data}=image(g,from,target,focal,w*2,h*2)
    const input=await sharp(data,{raw:{width:w*2,height:h*2,channels:3}})
      .resize(w,h).jpeg({quality:94}).toBuffer()
    layers.push({input,left,top})
  }
  // Composite front and back positions at walking height.
  const extra=scenes.get('transfer')
  if(extra){
    const {p,g,z}=extra
    const x=p.side*(p.start+(p.hand===1?p.left+1.647:p.right-1.647))
    const {data}=image(g,[x-.32,1.65,z+2.878],[x,1.51,z-1.182],.966,w*2,h*2)
    const input=await sharp(data,{raw:{width:w*2,height:h*2,channels:3}})
      .resize(w,h).jpeg({quality:94}).toBuffer()
    layers.push({input,left:w,top:3*h})
  }
  await sharp({create:{width:w*2,height:h*4,channels:3,background:'#1b2125'}})
    .composite(layers).jpeg({quality:93}).toFile('wicketSurvey-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const scenes=new Map()
  for(let index=0;index<businesses.length;index++)for(const side of [-1,1]){
    const p=tenancy(theme,index,side)
    if(!p||!draw[p.use])continue
    for(const name of Object.keys(seats(p)))for(const lod of [1,2]){
      const item=inspect(p,lod,name),role=item.row.name
      if(lod===1)continue
      const old=scenes.get(role)
      if(!old||p.w>old.p.w)scenes.set(role,item)
    }
  }
  for(const name of tasks){
    const rows=records.filter(q=>q.theme===theme&&q.name===name)
    if(!rows.length){flags.push(theme+' missing '+name);continue}
    const readings=rows.flatMap(q=>q.samples)
    const low=key=>min(...readings.map(s=>s[key]))
    console.log(theme,name,rows.length,'rooms, min exposure',low('area'),
      'framed fraction',low('share'),'task response',low('light'),'diffuse fraction',low('paint'),
      'max tris',max(...rows.map(q=>q.triangles)),scenes.get(name)?.p.word)
  }
  if(sharp)await sheet(theme,scenes)
}
writeFileSync('wicketSurvey.json',JSON.stringify({records,flags}))
console.log(records.length+' drawings',records.length*3*88*64+' rays',flags.length+' flags')
if(flags.length){console.log(flags.slice(0,24));process.exitCode=1}
