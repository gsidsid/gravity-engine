// Node 24, hosted. Pass seatplan-*/live.json to include real ward placement.
// The inspection plate shows geometry and depth only. Final materials,
// lighting and weather must be judged in the client with the same cameras.
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import { Works, library, root } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { sub,dot,cross,unit }=await library('../vessel/geometry.ts')
const point=(arr,k)=>arr.slice(3*k,3*k+3)
const who=p=>p.method+'('+p.low.map((x,j)=>((x+p.high[j])/2).toFixed(3)).join(',')+')'
function clip(p,box){
  for(let j=0;j<6;j++){
    const side=j>>1,dist=v=>(v[side]-box[j])*(j%2?-1:1),out=[]
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length],f=dist(u),g=dist(v)
      if(f>=0)out.push(u)
      if((f<0)!==(g<0))out.push(u.map((a,i)=>a+(v[i]-a)*f/(f-g)))
    }
    if(!out.length)return false
    p=out
  }
  return true
}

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




const {inventory, furnish, furnishings}=await library('../urban/fittings.ts')
const {profile,silhouette}=await library('../urban/promenade/profiles.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes}=await library('layers/residency.ts')
const {forecourt}=await library('layers/forecourt.ts')
const flags=new Set(),record=[],cost=new Map(),pictures=[],phases=[]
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
function metres(t,scale,parts){
  for(let j=0;j<t.pos.length;j+=3){
    for(let i=0;i<3;i++){
      t.pos[j+i]*=scale[i];t.norm[j+i]/=scale[i]
    }
    const n=hypot(...point(t.norm,j/3));assert(n>0&&Number.isFinite(n))
    for(let i=0;i<3;i++)t.norm[j+i]/=n
  }
  for(const p of parts) {
    p.low.fill(Infinity);p.high.fill(-Infinity)
    for(let n=3*p.start;n<3*p.end;n++){
      p.low[n%3]=min(p.low[n%3],t.pos[n]);p.high[n%3]=max(p.high[n%3],t.pos[n])
    }
  }
}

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

function bake(w,level,key,triangles){
  const build=prepareWorks(w,false,level>0)
  let batch=build.next()
  while(!batch.done)batch=build.next()
  const {data:d}=batch.value, bytes=bufferBytes(batch.value)
  if(!Number.isFinite(bytes)||!bytes||!d.indices.length||d.indices.length!==triangles*3)note('invalid upload '+key)
  if(level>0&&!(d.indices instanceof Uint16Array))note('index promotion '+key)
  if(d.position.some(n=>!Number.isFinite(n))||d.normal.some(n=>!Number.isFinite(n)))note('invalid prepared geometry')
  if(bytes>[325000,958000,4100000][level])note('buffer size '+bytes)
  return bytes
}

// Intersect each inspection ray with the *first* exposed surface.
// A heat exchanger buried behind a flush panel cannot pass this check.
function relief(t,x,zSign) {
  const depths = []
  for(let f=0; f<=80; f++) {
    const y=.441 + f*.0147
    let best=-Infinity
    for(let j=0;j<t.idx.length;j+=3){
      const a=point(t.pos,t.idx[j]),b=point(t.pos,t.idx[j+1]),c=point(t.pos,t.idx[j+2])
      if(max(a[0],b[0],c[0])<x||min(a[0],b[0],c[0])>x||
        max(a[1],b[1],c[1])<y||min(a[1],b[1],c[1])>y)continue
      const [dx,dy,dz]=sub(b,a),[ux,uy,uz]=sub(c,a),area=dx*uy-dy*ux
      if(area*zSign>=-1e-12)continue
      const k=((x-a[0])*uy-(y-a[1])*ux)/area,h=(dx*(y-a[1])-dy*(x-a[0]))/area
      if(k<0||h<0||k+h>1)continue
      best=max(best,zSign*(a[2]+dz*k+uz*h))
    }
    if(!Number.isFinite(best))note('missed housing at '+fixed([x,y,zSign]))
    depths.push(best)
  }
  const mm=depths.map(v=>Math.round(1000*v))
  return {x,zSign,relief:max(...mm)-min(...mm),
    changes:mm.slice(1).filter((v,i)=>abs(v-mm[i])>8).length}
}
function inspect(t,parts,dims,level){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
  const keys=[-1,1].map(s=>[-3.36+s*.531,1.418,.749])
  const glass=[0,0]
  const phases=[-1,0,1].flatMap(j=>[-1,-.8,0,1].map(v=>[4.83*v,6.474-(.947+.133*j)*(1-v*v),-.116+j*.473]))
  const registered=phases.map(()=>0)
  for(let i=0;i<t.pos.length/3;i++){
    const p=point(t.pos,i)
    for(let j=0;j<3;j++){
      lo[j]=min(lo[j],p[j]);hi[j]=max(hi[j],p[j])
    }
    if(p[1]>5.3)for(const [j,q] of phases.entries()){
      if(abs(q[0]-p[0])<1e-6&&abs(hypot(...sub(p,q))-.019)<1e-6)registered[j]++
    }
    if (t.finish[i*2+1]===70) {
      const j=keys.findIndex(q=>sub(p,q).every((v,k)=>abs(abs(v)-[.237,.024,.0105][k])<1e-6))
      if(j<0)note('unmatched status pixel '+fixed(p))
      else glass[j]++
    }
  }
  if(min(...registered)<4)note('cable stations '+registered)
  if(min(...glass)<8)note('unregistered service aperture '+glass)
  for(const j of [0,1,2])if(!Number.isFinite(lo[j]+hi[j])||lo[j]<(j===1?0:-dims[j]*.5)-.00001||
    hi[j]>(j===1?dims[j]:dims[j]*.5)+.00001)note('bounds '+fixed(lo,5)+' to '+fixed(hi,5))
  if(abs(lo[1])>.00001)note('bearing '+lo[1])
  for(const x of [-4.83,-3.36,4.83]){
    if(!parts.some(p=>p.low[0]<x&&p.high[0]>x&&p.low[1]<1e-6))note('bearing at '+x)
  }
  for(const hit of skins(t,parts))note('overlap '+hit)
  // Raising the group ensures the floor cannot silently join two
  // disconnected masts. Each wire must also span its actual terminals.
  const shift=p=>[p[0],p[1]+11,p[2]]
  const raised={...t,pos:t.pos.map((x,i)=>i%3===1?x+11:x)}
  const draw=parts.map(p=>({...p,low:shift(p.low),high:shift(p.high),original:p}))
  for(const group of islands(raised,draw))
    note('joint '+group.length+' '+group.slice(0,4).map(p=>who(p.original)).join(' '))
  const bad=[]
  for(let k=0;k<t.idx.length;k+=3){
    const ids=t.idx.slice(k,k+3),tri=ids.map(j=>point(t.pos,j)),[a,b,c]=tri
    const face=cross(sub(b,a),sub(c,a)),mag=hypot(...face)
    if(!Number.isFinite(mag)||mag<1e-11||!(ids.reduce((s,i)=>s+dot(face,point(t.norm,i)),0)<0))
      bad.push([k/3,fixed(a),fixed(b),fixed(c)])
    if(min(a[1],b[1],c[1])<5.32&&clip(tri,[-2.11,4.55,0,5.32,-1,1]))note('blocked underneath '+fixed(a))
  }
  if(bad.length)note('reversed or degenerate '+bad.length+' '+JSON.stringify(bad.slice(0,4)))
  const rays=level?[relief(t,-3.694,-1),relief(t,-3.006,-1),relief(t,-3.834,1)]:[]
  if(level && (rays[0].relief<56 || rays[0].changes<4 || rays[1].relief<58 || rays[2].relief<53))
    note('no service depth '+JSON.stringify(rays))
  return {lo:fixed(lo),hi:fixed(hi),glass,cableStations:registered.length,rays}
}
const part='transformer pair'
const keys=['street outline supply','fixture '+part,'hardware '+part]
const views=[
  [[-1.865,1.54,-3.27],[-3.476,1.05,-.221],1.021],
  [[-1.76,4.089,-4.021],[-4.284,4.25,-.158],.679],
  [[-5.42,1.217,3.371],[-3.45,1.054,.234],1.041],
]
for(const [row,theme] of themes.entries()){
  const kit=inventory(theme),p=kit.entries.get(part)
  assert(p)
  const dims=[p.width,p.height,p.depth],kind=profile(p)
  assert.deepEqual(dims,[10.608,6.62,1.58])
  assert.deepEqual(p.clear,[.431,.31,1.141,.68])
  assert.equal(p.radius,235);assert.equal(kind,'supply')
  for(let level=0;level<3;level++){
    tag=theme+'/'+kind+'/'+level
    const key=keys[level],w=new Works(),parts=capture(w)
    if(!level)silhouette(w,theme,kind)
    else {p.build(w,level===2);forecourt(w,theme,p,level===2)}
    const mesh=raw(w.g),draws=parts(),triangles=mesh.idx.length/3
    const vertices=mesh.pos.length/3
    if(!triangles||triangles>[492,4820,13000][level])note('cost '+triangles)
    const bytes=bake(w,level,key,triangles)
    metres(mesh,level?[1,1,1]:dims,draws)
    cost.set(key,triangles)
    const detail=inspect(mesh,draws,dims,level)
    record.push({tag,key,triangles,vertices,bytes,...detail})
    await shot(phases,row,level,mesh,[-.85,2.429,-8.931],[-1,3.29,.09],.683)
    if(level===2)for(const [col,v] of views.entries())await shot(pictures,row,col,mesh,...v)
  }
}
await plate(phases,themes.length,3,'taproom.jpg')
await plate(pictures,themes.length,3,'taproom-detail.jpg')
console.log(JSON.stringify(record,null,1))
// Replay the original Range workyard camera. Other cities use a
// surveyed mounting near the port, with two clear setting-out views.
if(live){
  const theme=town[live.gate[6]],name=['range','copper','frost'][live.gate[6]]
  tag='site/'+name
  const city=streetPlan(live)
  interchanges(city)
  const kit=inventory(theme),poses=[],models=new Map(),visible=[]
  const from=[-3594.7628,337.65,940.79574],at=[-3597.167686493648,339.93,961.9500899298057]
  const search=name==='range'?from:[city.gate[0],city.gate[2],city.gate[1]]
  const candidates=city.wards.map(([x,z,u,v,y],i)=>
    ({i,d:max(0,hypot(x-search[0],z-search[2])-hypot(u,v))+abs(y-search[1])})).sort((a,b)=>a.d-b.d)
  const points=[]
  const direction=unit(sub(at,from)),right=unit(cross(direction,[0,1,0])),up=cross(right,direction)
  const project=p=>{
    const delta=sub(p,from),d=dot(delta,direction),f=382.5/Math.tan(.509)/d
    return fixed([680+f*dot(delta,right),382.5-f*dot(delta,up),d],1)
  }
  for(const {i,d} of candidates){
    if(name==='range'?d>90:points.length>=6)break
    const w=city.wards[i],[x,z,,,y,,c,s]=w
    const terrain=furnish(w,city,kit)
    for(const p of terrain){
      if(p.piece.id!==part)continue
      const u=x+p.x*c+p.z*s,h=y+p.y,v=z-p.x*s+p.z*c
      const r=[1,0,-1,0][p.turn],t=[0,1,0,-1][p.turn],C=c*r-s*t,S=c*t+s*r
      const pose=(a,b,d)=>[u+a*C+d*S,h+b,v-a*S+d*C]
      const cabinet=project(pose(-3.36,1.04,-.67)),hook=project(pose(-4.49,4.08,-.26))
      const rank=name==='range'?(cabinet[2]>0?hypot(cabinet[0]-727,cabinet[1]-491):1e7):d
      points.push({i,terrain,pose,cabinet,hook,rank})
    }
  }
  assert(points.length,'No ward with transformer '+tag)
  points.sort((a,b)=>a.rank-b.rank)
  const {i,pose,terrain,cabinet,hook,rank}=points[0]
  const [x,z,,,y,,c,s]=city.wards[i]
  const position=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
  const target=pose(0,0,0)
  let level=0
  const shim={
    part(key,make,transient=false){
      if(!models.has(key))models.set(key,{key,make,count:0,transient})
      return models.get(key)
    },
    request(m){
      if(!cost.has(m.key)||level===0||level===1&&m.key.startsWith('hardware '))return false
      m.mesh={getTotalIndices:()=>cost.get(m.key)*3}
      return true
    },
    visible(a,b,d){return !target||hypot(a-target[0],d-target[2],b-target[1]-3.31)<.01},
    stand(m,a,b,d,c,s,sx=1,sy=1,sz=1){
      if(!cost.has(m.key))return
      m.count++
      visible.push({key:m.key,x:a,y:b,z:d,c,s,sizes:[sx,sy,sz]})
    },
  }
  const draw=furnishings(shim,city,theme)
  function frame([x,y,z]){
    visible.length=0
    const eye={x,y,z}
    draw.begin();const seats=draw.visit(i,eye);draw.draw(eye)
    return seats
  }
  const {address,building}=await library('../urban/chart.ts')
  const rebuilt=city.wards[i]

  const objects=terrain.map(({x:a,z:b,y:h,turn,piece:p})=>{
    const [u,k,v]=position(a,h,b)
    const A=[1,0,-1,0][turn],B=[0,1,0,-1][turn]
    return [u,v,p.width/2,p.depth/2,k,p.height,c*A-s*B,c*B+s*A]
  })
  for(let j=rebuilt[8];j<rebuilt[8]+rebuilt[9];j++){
    const lot=address(city,j)
    if(lot[4])objects.push(building(rebuilt,lot))
  }
  // Intersect a sight ray with the real oriented room of each fixture,
  // including kiosk overhangs. A free camera eye alone is insufficient.
  function inside([x,z,u,v,y,h,c,s],origin,end,pad){
    const local=([a,b,d])=>[(a-x)*c-(d-z)*s,b-y,(a-x)*s+(d-z)*c]
    const start=local(origin),stop=local(end),low=[-u,0,-v],high=[u,h,v]
    let near=0,far=1
    for(let i=0;i<3;i++){
      const step=stop[i]-start[i],a=low[i]-pad-start[i],b=high[i]+pad-start[i]
      if(abs(step)<1e-7){if(a>0||b<0)return false;continue}
      near=max(near,min(a/step,b/step));far=min(far,max(a/step,b/step))
      if(near>far)return false
    }
    return true
  }

  console.log('site',name,{ward:i,origin:fixed(target),cabinet,hook,rank})
  if(name==='range'){
    if(rank>66||cabinet[2]<4||cabinet[2]>60)note('Recorded cabinet missed, error '+rank)
    poses.push({name:'range-feeder-workyard',from,at,fov:1.018,metric:true,wait:128})
  }
  let admissions=0
  for(const [n,r,lod] of [[0,5,0],[1,5,1],[2,4,2],[2,18.01,1],[2,91,1],[2,115,0],[2,234,0],[2,236,-1]]){
    level=n
    frame(pose(0,3.31,-r))
    const want=keys[lod]
    const q=visible[0]
    if(visible.length!==(want?1:0)||q?.key!==want)note('admission '+[n,r,q?.key,want])
    else if(want){
      if(hypot(...sub([q.x,q.y,q.z],target))>.001)note('registration '+r)
      if(lod===0)assert.deepEqual(q.sizes,[10.608,6.62,1.58])
      admissions++
    } else admissions++
  }
  const obstacles=objects.filter(([x,z,u,v])=>hypot(x-target[0],z-target[2])>.01&&hypot(x-target[0],z-target[2])<12+hypot(u,v))
  level=2
  for(const [j,key] of ['case','wires'].entries()){
    const [eye,focus]=views[j]
    const markers=j?[[-4.8,3.65,-.1],[-3.864,6.12,-.589],[-4.8,6.45,.23]]:
      [[-4.45,.22,-.62],[-4.38,1.77,-.65],[-2.78,1.10,-.69],[-2.31,1.78,-.64]]
    const aim=pose(...focus)
    for(const e of [eye,[eye[0]-.96,eye[1],eye[2]],[eye[0]+.36,eye[1]+.28,eye[2]-.72],
      [eye[0]-1.39,eye[1]+.32,eye[2]-.49]]){
      const origin=pose(...e)
      if(obstacles.some(o=>inside(o,origin,origin,.221)||inside(o,origin,aim,.03)||
        markers.some(k=>inside(o,origin,pose(...k),.026))))continue
      frame(origin)
      if(visible[0]?.key!==keys[2])continue
      poses.push({name:name+'-feeder-'+key,from:fixed(origin,6),at:fixed(aim,6),fov:j?.97:.928,metric:true,wait:164})
      break
    }
  }
  console.log('admissions',admissions,'shots',JSON.stringify(poses))
  if(!poses.some(v=>v.name.endsWith('case'))||!poses.some(v=>v.name.endsWith('wires')))note('No pair of clear views')
  writeFileSync('taproom-'+name+'.json',JSON.stringify(poses,null,2))
}
console.log('taproom',record.length,'models,',flags.size,'flags')
for(const flag of flags)console.log(flag)
if(flags.size)process.exitCode=1
