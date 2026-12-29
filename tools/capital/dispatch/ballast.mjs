// Hosted in Node 24 with the active city plan. Keep start / end spans
// around the two installations, leaving the geometry functions unchanged.
// A geometry-only depth plate supplements the actual client photographs.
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




const W=473,H=412,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const source=JSON.parse(readFileSync(process.argv[2],'utf8'))
const raw=source.capital??source.site?.capital??source
const town=raw.gate[6], theme=['alpine','badlands','ice'][town]
const site=['spaceport','dustport','snowport'][town]
const nickname=['range','copper','frost'][town]
const {abs,hypot,min,max}=Math,flags=new Set(),pictures=[],zones=new Map()
const spans=[]
let current=''
function note(message){flags.add(current+' '+message)}
const rounded=(a,n=3)=>a.map(x=>+x.toFixed(n))
const measure=(start,m)=>({start,end:m.pos.length/3,tri:m.idx.length/3})
globalThis.ballastMark=(m,fn)=>{
  const a=measure(m.pos.length/3,m)
  fn()
  const b=measure(a.start,m)
  if(b.end>b.start)spans.push({...b,tri:b.tri-a.tri})
}
const {registerHooks}=await import('node:module')
const probe=registerHooks({load(url,context,next){
  const asset=next(url,context)
  const call=url.endsWith('/fitout/supports.ts')?'arcadeFoot(frame)':
    url.endsWith('/fitout/gallery.ts')?'ballastSill(b,side,start,pitch,bays,near)':null
  if(!call)return asset
  const s=Buffer.from(asset.source).toString(),owner=call.startsWith('arcade')?'b.t':'b.g.g'
  assert(s.includes(call),'missing installation '+call)
  return {...asset,source:s.replace(call,'globalThis.ballastMark('+owner+',()=>'+call+')')}
}})
const {address}=await library('../urban/chart.ts')
const {address:front}=await library('../urban/fronts/site.ts')
const {arcade}=await library('fitout/supports.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {frontage,shopfront}=await library('../urban/estates/front.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {clients,firstAddition,estateIndex}=await library('../urban/estates/ledger.ts')
const {estateSpan}=await library('fitout/windowPlan.ts')
probe.deregister()
const {streetPlan}=await library('projectors/plan.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {plotPoint,circulation}=await library('access/routes.ts')
const city=streetPlan(raw)
const stock=inventory(theme)
const peak=[0,0,0,0]
let contacts=0,parts=0,patches=0,tris=0,hosts=0

// Keep the actual supporting stone, fascia and frame, and every part
// entering the affected volume. Filter warnings only for old-old pairs.
function fit(w,all,tag,lod,f){
  current=tag+'/'+lod
  const pier=f>=90&&f<102
  const g=w.g
  if(theme==='ice'){
    if(spans.length)note('changed frost geometry')
    return
  }
  if(!spans.length){note('no hardware');return}
  const added=p=>spans.some(s=>p.start>=s.start&&p.end<=s.end)
  const newParts=all.filter(added)
  const affected=spans.map(({start,end})=>{
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
    for(let i=start*3;i<end*3;i++){
      low[i%3]=min(low[i%3],g.pos[i]);high[i%3]=max(high[i%3],g.pos[i])
    }
    return {low,high}
  })
  const mates=all.filter(p=>affected.some(r=>p.low.every((a,j)=>a<r.high[j]+.006&&p.high[j]>r.low[j]-.006)))
  for(const p of newParts){
    p.method='NEW '+p.method
    if(p.low[1]<-.0001||p.high[1]>(pier?.57:.544))note('out of band '+who(p))
    if(p.low[0]<3.2&&p.high[0]>-3.2)note('public walk '+who(p))
  }
  const idx=[]
  let k=0
  for(let i=0;i<g.idx.length;i+=3){
    const a=g.idx[i],b=g.idx[i+1],c=g.idx[i+2]
    while(k<mates.length&&a>=mates[k].end)k++
    if(k===mates.length)break
    if(a<mates[k].start)continue
    idx.push(a,b,c)
    if(!mates[k].method.startsWith('NEW '))continue
    const u=sub(point(g.pos,b),point(g.pos,a)),v=sub(point(g.pos,c),point(g.pos,a))
    const n=cross(v,u)
    if(!(hypot(...n)>1e-8&&dot(point(g.norm,a),n)>0))note('triangle '+who(mates[k]))
    if([a,b,c].some(j=>[70,71].includes(g.finish[j*2+1])))note('unexpected optic')
  }
  const local={pos:g.pos,idx}
  for(const hit of skins(local,mates))if(hit.includes('NEW '))note(hit)
  for(const group of islands(local,mates)){
    const free=group.filter(added)
    if(free.length===group.length)note('loose '+free.length+' '+who(free[0]))
    else contacts+=free.length
  }
  const count=spans.reduce((v,b)=>v+b.tri,0)
  const n=(pier?0:2)+lod-1
  peak[n]=max(count,peak[n])
  if(count>[260,1230,690,2090][n])note('cost '+count)
  const bounds=affected.map(({low:l,high:h})=>({x:(l[0]+h[0])/2,u:(h[0]-l[0])/2,
    z:(l[2]+h[2])/2,v:(h[2]-l[2])/2,y:h[1]}))
  if(lod===2)zones.set(f,bounds)
  patches+=affected.length
  hosts+=mates.length-newParts.length
  parts+=newParts.length
  tris+=count
  if(f===94||f===168)console.log(current,{newTris:count,attachmentTested:mates.length,
    zones:bounds.map(r=>rounded([r.x,r.z,r.u,r.v,r.y]))})
}
const photoSites=new Map()
for(let f=90;f<102;f++)for(const lod of [1,2]){
  const w=new Works(),labels=capture(w),b=front(buildingWorks(w,theme),theme,f-90,lod)
  spans.length=0
  if(f===94)passage(b)
  else for(const s of [-1,1])for(const outer of [false,true])arcade(b,s,outer)
  fit(w,labels(),'arcade '+f,lod,f)
  if(f===94&&lod===2){
    const x=-(b.side+.821),z=b.front+b.plan.porch*.634
    const row=[
      [[x-2.035,1.154,z+1.216],[x-.39,.443,z],.87],
      [[x+1.889,.968,z+.693],[x+.412,.452,z-.008],.912],
      [[x-1.41,1.437,z+3.211],[x,.854,z],1.204],
    ]
    for(const [j,[eye,target,lens]] of row.entries())await shot(pictures,0,j,w.g,eye,target,lens)
    photoSites.set(f,row)
  }
}

for(const [i,l] of clients.entries()){
  const legacy=estateIndex(firstAddition),f=i<legacy?16+i:firstAddition+i-legacy
  if(l.use!==3)continue
  const {start,width,clear,bays}=estateSpan(i)
  const pitch=clear/bays
  if(pitch<2.995||clear<5.9)continue
  for(const lod of [1,2]){
    const w=new Works(),labels=capture(w),g=buildingWorks(w,theme)
    spans.length=0
    if(lod===2)frontage(g,theme,i)
    else shopfront(g,theme,i)
    fit(w,labels(),'gallery '+f+' '+l.name,lod,f)
    if(f===168&&lod===2){
      const startX=start+width+.166,rack=Math.floor(bays/2)
      const x=-(startX+(rack+.5)*pitch),fin=x+pitch*.5,z=l.size[1]-2.85+.8895
      const row=[
        [[x+1.247,1.206,z+2.482],[x-.075,.482,z],.79],
        [[fin-.917,.922,z+1.771],[fin,.372,z+.536],.822],
        [[-x-1.623,1.274,z+2.713],[-x,.524,z],.852],
      ]
      for(const [j,[eye,target,lens]] of row.entries())await shot(pictures,1,j,w.g,eye,target,lens)
      photoSites.set(f,row)
    }
  }
}
await plate(pictures,2,3,'ballast.jpg')
const seats=[],angles=[],seen=new Set()
const cos=[1,0,-1,0],sin=[0,1,0,-1]
function room({x,z,y,turn,piece:p}){
  const [side,back,front]=p.clear
  const a=p.width*.5+side,b=(p.depth+back+front)*.5,d=(front-back)*.5
  return {name:p.id,x:x+d*sin[turn],z:z+d*cos[turn],u:turn%2?b:a,v:turn%2?a:b,y}
}
const touch=(a,b)=>abs(a.x-b.x)<a.u+b.u+.02&&abs(a.z-b.z)<a.v+b.v+.02
let placed=0,clear=0,book=0
const preferred={spaceport:{94:2447,168:2728},dustport:{}}
for(const [id,w] of city.wards.entries()){
  const [wx,wz,,,floor,,c,s,first,count,use]=w
  if(use<4)continue
  let occupied,paths
  for(let j=first;j<first+count;j++){
    const a=address(city,j),[,,width,depth,,f,k,t]=a
    if(k!==0||!zones.has(f))continue
    current=site+' ward '+id+' j'+j+' f'+f
    paths??=circulation(raw,w).clear
    if(!occupied){
      occupied=furnish(w,city,stock).map(room)
      book+=occupied.length
    }
    for(const z of zones.get(f)){
      const [x,y]=plotPoint(a,z.x,z.z)
      const r={x,z:y,u:t%2?z.v:z.u,v:t%2?z.u:z.v}
      if(abs(z.x)+z.u>width||abs(z.z)+z.v>depth)note('outside lease')
      for(const other of paths)if(touch(r,other))note('path overlap '+JSON.stringify(other))
      for(const other of occupied)if(other.y<z.y&&touch(r,other))note('furniture '+other.name)
      placed++
      clear+=paths.length
    }
    if(!photoSites.has(f))continue
    const pose=([u,y,v])=>{
      const [x,z]=plotPoint(a,u,v)
      return rounded([wx+x*c+z*s,floor+y,wz-x*s+z*c],5)
    }
    seats.push({id,j,f,a,c,s,wx,wz,floor})
    const entries=photoSites.get(f)
    for(const [col,[eye,target]] of entries.entries()){
      const [x,z]=plotPoint(a,eye[0],eye[2])
      const occupiedBy=occupied.filter(q=>q.y<2&&touch(q,{x,z,u:.226,v:.226}))
      if(occupiedBy.length)continue
      const key=f===94?['call','leader','bracket'][col]:['duct','foot','freight'][col]
      angles.push({id,j,f,key,from:pose(eye),at:pose(target),fov:col===1?.906:1.036})
    }
  }
}
const photos=[]
const distance=(r,eye)=>{
  const x=(eye[0]-r.wx)*r.c-(eye[2]-r.wz)*r.s,z=(eye[0]-r.wx)*r.s+(eye[2]-r.wz)*r.c
  return hypot(x-r.a[0],z-r.a[1],r.floor+1.65-eye[1])
}
const prefer=preferred[site]??{}
if(site==='dustport'){
  const chosen=seats.filter(r=>r.f===94).sort((a,b)=>distance(a,[1072.8922,361.65,5514.84349])-distance(b,[1072.8922,361.65,5514.84349]))[0]
  if(chosen)prefer[94]=chosen.j
}
for(const {j,f,key,from,at,fov} of angles.sort((a,b)=>Number(prefer[b.f]===b.j)-Number(prefer[a.f]===a.j))){
  if(seen.has(key))continue
  seen.add(key)
  photos.push({name:nickname+'-base-'+key,from,at,metric:true,wait:136,fov})
  console.log('pose',key,j,f)
}
if(town!==2){
  assert(placed>0&&book>0&&clear>0&&photos.length===6)
  writeFileSync('ballastViews.json',JSON.stringify(photos,null,2))
}else assert(!zones.size&&!parts)
console.log({theme,peak,assemblies:zones.size,patches,tris,hosts,parts,placements:placed,book,clear,flags:flags.size})
if(flags.size){
  for(const s of [...flags].slice(0,52))console.log(s)
  process.exitCode=1
}
