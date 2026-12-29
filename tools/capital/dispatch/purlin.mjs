// Node 24, hosted. Shift the stock body to its physical abutment before
// proving every cover, retainer and low head touches the original casting.
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'

// Clip triangles which cross the near plane. The survey cameras are
// often indoors. Dropping a whole triangle when one corner is behind
// the camera can delete a ceiling, wall or entire pavement cell.
function cropped(mesh,eye,forward){
  const n=mesh.pos.length/3,depth=new Float64Array(n)
  for(let i=0;i<n;i++)depth[i]=dot(sub(point(mesh.pos,i),eye),forward)-.047
  const t={pos:Array.from(mesh.pos),norm:Array.from(mesh.norm),tint:Array.from(mesh.tint),
    finish:Array.from(mesh.finish),idx:[]}
  const add=(i,j)=>{
    const d=depth[i]/(depth[i]-depth[j])
    const key=t.pos.length/3
    for(const [name,size] of [['pos',3],['norm',3],['tint',4],['finish',2]]){
      const data=t[name]
      for(let k=0;k<size;k++)data.push(data[i*size+k]*(1-d)+data[j*size+k]*d)
    }
    return key
  }
  for(let k=0;k<mesh.idx.length;k+=3){
    const a=mesh.idx[k],b=mesh.idx[k+1],c=mesh.idx[k+2]
    if(depth[a]>=0&&depth[b]>=0&&depth[c]>=0){t.idx.push(a,b,c);continue}
    if(depth[a]<0&&depth[b]<0&&depth[c]<0)continue
    const p=[a,b,c],ring=[]
    for(let j=0;j<3;j++){
      const l=p[j],r=p[(j+1)%3]
      if(depth[l]>=0)ring.push(l)
      if((depth[l]<0)!==(depth[r]<0))ring.push(add(l,r))
    }
    for(let j=2;j<ring.length;j++)t.idx.push(ring[0],ring[j-1],ring[j])
  }
  return t
}
function image(source,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const g=cropped(source,from,f)
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,197)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001||a[2]<=0||b[2]<=0||c[2]<=0)continue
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
      if(depth[k+j]+.13<depth[k])ao+=.037
      if(depth[k+j*6]+.81<depth[k])ao+=.022
      if(depth[k+j*23]+2.8<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')





const {viaductBearing,viaductBody}=await library('../urban/viaducts.ts')
const {section}=await library('../urban/viaducts/sections.ts')
const {fitSpan,seat}=await library('../urban/viaducts/gussets.ts')
const {sills}=await library('../urban/terraces.ts')
const {crossplate,guardEnds}=await library('mobility/promenade/crossplate.ts')
const {promenade,rail,divider}=await library('mobility/passage.ts')
const {streetPlan}=await library('projectors/plan.ts')

const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes}=await library('layers/residency.ts')

const flags=new Set(),record=[],pictures=[]
const {abs,min,max,hypot}=Math
const source=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):undefined
const live=source?.capital??source?.site?.capital??(source?.wards?source:undefined)
const town=['alpine','badlands','ice']
const themes=live?[town[live.gate[6]]]:(process.env.THEMES||'alpine,ice,badlands').split(',')
const fixed=(p,n=3)=>p.map(x=>+x.toFixed(n))
let tag
const note=s=>flags.add(tag+' '+s)
function raw(g){
  return {pos:g.pos.slice(),idx:g.idx.slice(),norm:g.norm.slice(),tint:g.tint.slice(),finish:g.finish.slice()}
}

const W=532,H=372,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const ends=[-1,1]
const mat=(m,x,y,z)=>[m[12]+m[0]*x+m[8]*z,m[13]+y+m[9]*z,m[14]+m[2]*x+m[10]*z]
const photo={from:[-10492.369,773.79,-1301.527],at:[-10491.697,772.015,-1304.32],fov:.85}
const pose=(view,mode)=>({name:'frost-joint-'+mode,...view,metric:true,wait:82})
function pixels(camera){
  const {from,at,fov}=camera,F=unit(sub(at,from)),R=unit(cross(F,[0,1,0])),U=cross(R,F)
  return p=>{
    const q=sub(p,from),k=dot(q,F),f=382.5/Math.tan(.5*fov)/k
    return [680+dot(q,R)*f,382.5-dot(q,U)*f,k]
  }
}
// Resolve the recorded black band against both exact affine bearer
// frames. The sight line through the dark divider is a second landmark.
function locate(input) {
  const city=streetPlan(input),axes=new Float32Array(4*city.walks.length)
  sills(city,axes)
  const full=new Float32Array(16*city.walks.length),project=pixels(photo),candidates=[]
  for(const [i,q] of city.walks.entries()){
    if(q[7]!==0||abs(q[1]-772)>10||hypot(q[0]-photo.from[0],q[2]-photo.from[2])>250)continue
    const b=fitSpan(q,i,axes,full),a=full.subarray(16*i,16*i+16)
    for(const sign of ends)for(const d of ends){
      const m=new Float32Array(16)
      seat(m,sign===-1&&b?b:a,0,sign)
      const xyz=(x,y,z)=>mat(m,d*x,y,z)
      const plate=project(xyz(7.299,.018,.139))
      const cap=project(xyz(6.42,.616,0))
      if(plate[2]<0||cap[2]<0)continue
      const error=hypot(plate[0]-672,plate[1]-436,cap[0]-965,cap[1]-301)
      candidates.push({i,q,sign,d,m,xyz,plate,cap,error})
    }
  }
  const hit=candidates.sort((a,b)=>a.error-b.error)[0]
  assert(hit,'lost photographed bridge')
  const {i,q,sign,m,d,xyz,cap,plate,error}=hit
  console.log('camera',{i,row:fixed(q),sign,d,cap:fixed(cap),plate:fixed(plate),error})
  if(error>88||abs(m[9])>.0001)note('registration '+[error,m[9]])
  const shots=[pose(photo,'entry')]
  for(const [n,eye,at,f] of [
    ['buffer',[7.158,.847,-1.243],[6.433,.476,.076],.792],
    ['saddle',[7.789,.726,-.885],[7.738,.027,.203],.856],
    ['road',[4.78,.969,-2.398],[5.15,.142,.196],.91],
  ])shots.push(pose({from:fixed(xyz(...eye),6),at:fixed(xyz(...at),6),fov:f},n))
  writeFileSync('purlin-frost.json',JSON.stringify(shots,null,2))
  return m
}
tag='site'
const active=live&&live.gate[6]===2&&!process.argv[2].includes('alternate')?locate(live):null
// Compare positive-area contacts both with and without the end casting.
// The cap itself is selected from the real installed 100 m body, not a
// bounding box drawn to make a detached end fitting look supported.
function contact(body,s,detail){
  const w=new Works(),captureParts=capture(w)
  crossplate(w,s,detail)
  guardEnds(w,s,detail)
  const mark=w.g.pos.length/3
  for(let j=0;j<body.idx.length;j+=3){
    const v=body.idx.slice(j,j+3).map(k=>point(body.pos,k))
    if(v.some(q=>q[2]!==-50)||!v.some(q=>q[1]>0))continue
    w.g.face(v.map(([x,y])=>[x,y,0]),s.frame,[0,0,-1])
  }
  const mesh=raw(w.g),parts=captureParts()
  const contacts=parts.findIndex(p=>p.start>=mark)
  assert(contacts>0)
  // A single original casting, independently anchored at both sides.
  // Each newly manufactured piece must reach one of its triangles or
  // another seated part. The plate itself seats on the deck below it.
  for(const hit of skins(mesh,parts))note('overlap '+hit)
  const floor=w.g.pos.length/3
  w.g.face([[-9,0,0],[-9,0,.289],[9,0,.289],[9,0,0]],s.frame,[0,1,0])
  const ties=raw(w.g)
  ties.pos=ties.pos.map((v,j)=>j%3===1?v+8:v)
  const base={method:'deck',start:mark,end:floor+4,low:[-10,8,-.001],high:[10,9.2,.29]}
  const considered=parts.slice(0,contacts).map(p=>({...p,low:p.low.map((v,j)=>j===1?v+8:v),
    high:p.high.map((v,j)=>j===1?v+8:v),original:p}))
  for(const group of islands(ties,considered.concat(base)))
    note('joint '+group.length+' '+group.slice(0,3).map(p=>p.original?who(p.original):'deck').join(' '))
  return contacts
}
const interval=(x,l,r)=>x>=l-1e-6&&x<=r+1e-6
function inspection(w,s,detail) {
  const bake=prepareWorks(w,false,true)
  let out=bake.next()
  while(!out.done)out=bake.next()
  const bytes=bufferBytes(out.value)
  const {data:{position:n,indices:idx,normal},panel}=out.value
  const hot=s.theme==='ice'
  const plates=[]
  let peak=0,walk=0,road=0,well=1,zSlope=0,steps=0,heads=0,heated=0,underside=0,vertical=0
  for(let k=0;k<idx.length;k+=3){
    const ids=[idx[k],idx[k+1],idx[k+2]]
    const [a,b,c]=ids.map(id=>point(n,id))
    const h=cross(sub(b,a),sub(c,a))
    if(!(hypot(...h)>1e-13)||!ids.every(id=>dot(h,point(normal,id))<0))note('triangle '+k/3+' at '+fixed(a))
    const low=min(a[1],b[1],c[1]), high=max(a[1],b[1],c[1])
    if(high>.047) {
      if(hot&&ids.some(id=>panel[4*id]<-.5))note('heated guard '+k/3)
      continue
    }
    if(low<-.00001)continue
    // prepared.ts reserves the melt channel strictly for walkable faces.
    // The lower ends of the countersunk bolts are buried in the plate.
    // Require every exposed upward point to be heated and verify the
    // reverse property on the shank and downward-facing buried caps.
    const on=ids.map(id=>panel[4*id]<-.5)
    if (hot) {
      if(!ids.every((id,j)=>(normal[3*id+1]>.7)===on[j]))note('heat channel '+k/3)
      if(on.every(Boolean))heated++
      else if(h[1]>0)underside++
      else if(h[1]===0)vertical++
    }
    if(abs(h[1])<1e-12||h[1]>=0)continue
    if(hot&&!on.every(Boolean))note('cold upward threshold '+k/3)
    const l=min(a[0],b[0],c[0]), r=max(a[0],b[0],c[0])
    const minZ=min(a[2],b[2],c[2]), maxZ=max(a[2],b[2],c[2])
    const stock=panel[4*ids[0]+2]
    const face={a,u:sub(b,a),v:sub(c,a),normal:h,stock,l,r,minZ,maxZ}
    plates.push(face)
    if(maxZ-minZ>=.033&&r-l>.055)zSlope=max(zSlope,abs(h[2]/h[1]))
    if(high>.0047)heads++
    if(maxZ>.278001||minZ<-.00001)note('escape '+fixed(a))
    peak=max(peak,high)
    if(l<-6.721||r>6.721)walk=max(walk,high)
    else road=max(road,high)
  }
  function surface(x,z){
    let result,found=-Infinity
    for(const {a,u,v,normal,stock,l,r,minZ,maxZ} of plates){
      if(!interval(x,l,r)||!interval(z,minZ,maxZ))continue
      const h=-normal[1]
      const i=((x-a[0])*v[2]-(z-a[2])*v[0])/h,j=((z-a[2])*u[0]-(x-a[0])*u[2])/h
      if(i< -1e-5||j< -1e-5||i+j>1.00001)continue
      const y=a[1]+i*u[1]+j*v[1]
      if(y>found){found=y;result={y,stock}}
    }
    return result
  }
  for(const d of ends)for(const x of [.021,.128,.424,1.511,2.35,3.19,4.931,5.839,5.975,
    6.775,6.843,7.067,7.212,7.296,7.389,7.441,7.49,7.909,8.53,8.61,8.75,8.917]) {
    let prior=0
    for(let j=0;j<=278;j++){
      const z=j*.001
      const q=surface(x*d,z)
      if(!q){note('gap '+fixed([d*x,z]));continue}
      if(q.y>.0057||q.y<-.00001)note('height '+fixed([d*x,z,q.y],5))
      if(abs(q.y-prior)>.0018)note('step '+fixed([d*x,z,q.y,prior],5))
      if(interval(x,7.183,7.415)&&q.stock!==79)note('tactile break '+x+' '+q.stock)
      if((j===0||j===278)&&abs(q.y)>1e-5)note('end '+x+' '+z+' '+q.y)
      prior=q.y
      if(j===139)well=min(well,q.y)
      steps++
    }
  }
  if(peak>.0057||walk<.004||road<.004||!plates.length||well<.0028||zSlope>.105||detail&&!heads)
    note('form '+JSON.stringify({peak,walk,road,well,zSlope,heads}))
  if(idx.length/3>(detail?8450:302))note('cost '+idx.length/3)
  return {steps,peak,walk,road,well,zSlope,heated,underside,vertical,heads,triangles:idx.length/3,bytes}
}
function assembled(body,bearing){
  const src=raw(body)
  src.pos=src.pos.map((v,j)=>j%3===2?(v+50)*.17477:v)
  const n=src.pos.length/3
  for(const k of ['pos','norm','tint','finish'])src[k]=src[k].concat(bearing[k])
  src.idx=src.idx.concat(bearing.idx.map(i=>i+n))
  return src
}
for(const [row,theme] of themes.entries()){
  const s=section(9.8,0,theme)
  for(const detail of [false,true]){
    tag=theme+'/'+Number(detail)
    const w=new Works(),body=new Works()
    viaductBearing(w,9.8,0,theme,detail)
    viaductBody(body,9.8,0,theme,detail)
    const seats=contact(body.g,s,detail)
    const g=assembled(body.g,w.g)
    const report=inspection(w,s,detail)
    record.push({tag,seats,...report})
    if(!detail)continue
    const near=[
      [[7.68,1.79,-2.351],[7.29,.019,.517],.825],
      [[7.158,.847,-1.243],[6.433,.476,.076],.701],
      [[7.801,.603,-.851],[7.694,.018,.174],1.049],
    ]
    if(active){
      const det=active[0]*active[10]-active[8]*active[2]
      const local=p=>{
        const q=sub(p,mat(active,0,0,0)),z=(active[0]*q[2]-active[2]*q[0])/det
        return [(q[0]*active[10]-q[2]*active[8])/det,q[1]-z*active[9],z]
      }
      near[0]=[local(photo.from),local(photo.at),.5*H/W/Math.tan(photo.fov*.5)]
    }
    for(const [col,view] of near.entries())await shot(pictures,row,col,g,...view)
  }
}
await plate(pictures,themes.length,3,'purlin.jpg')
console.log(JSON.stringify(record,null,2))
console.log('purlin flags',flags.size)
for(const f of [...flags].slice(0,40))console.log(f)
if(flags.size)process.exitCode=1
