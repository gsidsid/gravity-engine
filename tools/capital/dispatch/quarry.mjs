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
  const projected=[],owner=new Uint8Array(depth.length)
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
    let material=0
    if(spans.some(r=>ids.every(i=>i>=r.start&&i<r.end))){
      material=abs(g.pos[ids[0]*3])<first+.816?1:2
      if(material===2&&dry&&ids.every(i=>{
        const [x,y,z]=point(g.pos,i)
        return abs(abs(x)-seat+.337)<.709&&y>=5.249&&y<=5.599&&abs(z-face-2.3145)<.061
      }))material=3
    }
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
      owner[j]=material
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
  return {data,depth,owner}
}

const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')




const W=524,H=369,gap=5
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
const {abs,hypot,min,max}=Math,flags=new Set(),pictures=[]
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
  const call=url.endsWith('/fitout/soffitEstate.ts')?'freightBay(a,mid,pitch,hand,hot,hand===lease.direction)':null
  if(!call)return asset
  const s=Buffer.from(asset.source).toString(),owner='a.t'
  assert(s.includes(call),'missing installation '+call)
  return {...asset,source:s.replace(call,'globalThis.ballastMark('+owner+',()=>'+call+')')}
}})
const {addressModel}=await library('../urban/models.ts')
probe.deregister()
const {address}=await library('../urban/chart.ts')
const {plotPoint}=await library('access/routes.ts')
const {streetPlan}=await library('projectors/plan.ts')
const city=streetPlan(raw)
const poses=[]
const face=25-2.85
const end=51-2.7,pitch=end/3,first=end-pitch*.5
const dry=theme==='badlands'
const seat=first+pitch*(dry?.3335:.087)
const counts=[]
let sweepBoxes=0,comparisons=0,nearest=Infinity
const deep=(a,b)=>a.low.every((v,i)=>v<=b.high[i]+.003&&a.high[i]>=b.low[i]-.003)
const inside=p=>spans.some(z=>p.start>=z.start&&p.end<=z.end)
function route(g,old,hand,lo,hi){
  sweepBoxes++
  let checked=0
  for(const p of old){
    comparisons++
    nearest=min(nearest,hypot(...p.low.map((v,j)=>max(0,v-hi[j],lo[j]-p.high[j]))))
    if(!deep(p,{low:lo,high:hi}))continue
    for(const {a,b,c} of p.tris){
      checked++
      if(clip([a,b,c],[lo[0],hi[0],lo[1],hi[1],lo[2],hi[2]])){
        note('occupied working space '+hand+' '+who(p));break
      }
    }
  }
  return checked
}
function proof(w,all,lod){
  const g=w.g
  const installed=all.filter(inside)
  if(!installed.length){note('missing hinges');return}
  const areas=spans.map(({start,end})=>{
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
    for(let i=start*3;i<end*3;i++){
      low[i%3]=min(low[i%3],g.pos[i]);high[i%3]=max(high[i%3],g.pos[i])
    }
    return {low,high}
  })
  let optics=0,lines=0,triangles=0,swing=0
  const mates=all.filter(p=>areas.some(a=>deep(a,p))), near=new Set(mates)
  for(const p of installed){
    p.method='NEW '+p.method
    if(p.low[1]<5.103||p.high[1]>5.749||p.low[2]<face+.314||p.high[2]>face+(dry?2.462:2.105)
      ||(p.low[0]<39.46&&p.high[0]>-39.46)||max(abs(p.low[0]),abs(p.high[0]))>46.949)note('outside beam '+who(p))
  }
  const idx=[]
  for(let i=0,k=0;i<g.idx.length;i+=3){
    const a=g.idx[i],b=g.idx[i+1],c=g.idx[i+2]
    while(k<all.length&&a>=all[k].end)k++
    const p=all[k],fresh=inside(p)
    if(!fresh){
      if(g.pos[a*3+2]<face-1&&!near.has(p))continue
      // Every line from a street eye to the front fascia or a sign
      // below the lintel stays wholly beneath the underside.
      if(g.pos[a*3+1]>2.4&&max(g.pos[3*a+1],g.pos[3*b+1],g.pos[3*c+1])<=5.095&&g.norm[3*a+2]>.42)lines++
      if(g.finish[a*2+1]===70&&g.pos[3*a+1]<6.01){
        optics++
        if(areas.some(r=>deep(p,r)))note('lamp contact '+who(p))
      }
      if(!near.has(p))continue
    }else{
      const n=cross(sub(point(g.pos,c),point(g.pos,a)),sub(point(g.pos,b),point(g.pos,a)))
      if(!(hypot(...n)>1e-9&&dot(n,point(g.norm,a))>0))note('bad face '+who(p))
      if([a,b,c].some(j=>[70,71].includes(g.finish[2*j+1])))note('new glazing or lamp')
      triangles++
    }
    idx.push(a,b,c)
  }
  const local={pos:g.pos,idx}
  for(const hit of skins(local,mates))if(hit.includes('NEW '))note(hit)
  for(const group of islands(local,mates))if(group.every(inside))note('unseated '+who(group[0]))
  if(!(lines>25&&optics>4))note('few sign controls')
  if(triangles>[0,272,1360][lod])note('cost '+triangles)
  // Check the actual shell triangles throughout the release space.
  // Range swings the .682 m leaf through ninety degrees; Copper's
  // cartridge slides straight out once the two dogs are released.
  // "swing" counts only triangle pairs surviving the AABB checks.
  const sweep=all.filter(p=>!inside(p)&&p.low[1]<5.271&&p.high[1]>4.398&&p.high[2]>face+.455&&[-seat,seat].some(x=>x-1.053<p.high[0]&&x+1.053>p.low[0]))
  const mesh={pos:g.pos,idx:[]}
  for(let k=0,i=0;i<g.idx.length;i+=3){
    while(k<sweep.length&&g.idx[i]>=sweep[k].end)k++
    if(k===sweep.length)break
    if(g.idx[i]>=sweep[k].start)mesh.idx.push(g.idx[i],g.idx[i+1],g.idx[i+2])
  }
  if(sweep.length)islands(mesh,sweep)
  for(const s of [-1,1]){
    const x=seat*s
    if(dry){
      swing+=route(g,sweep,s,[x-1.046,5.247,face+2.231],[x+1.046,5.609,face+2.842])
    }else{
      // .747 m includes the lock return and pivot barrel clearance.
      const r=.747
      const arc=phi=>[5.207-r*Math.sin(phi),face+1.722-r*Math.cos(phi)]
      for(let i=0;i<18;i++){
        const beta=i*Math.PI/36
        const [low]=arc(beta+Math.PI/36),[,back]=arc(beta)
        swing+=route(g,sweep,s,[x-.836,low-.012,back-.012],[x+.836,5.194,face+1.828])
      }
    }
  }
  counts.push({lod,triangles,lines,optics,swing,parts:installed.length,mates:mates.length,areas})
}
const stations=[]
for(let wi=0;wi<city.wards.length;wi++){
  const w=city.wards[wi]
  for(let j=w[8];j<w[8]+w[9];j++){
    const lot=address(city,j)
    if(lot[5]===168)stations.push({w,j,lot})
  }
}
const assigned=stations.find(r=>r.j===(town?1640:2728))??stations[0]
assert(assigned,'no Hammer Yard')
const {w:[wx,wz,,,level,,c,s],j,lot}=assigned
const pose=([a,y,b])=>{
  const [x,z]=plotPoint(lot,a,b)
  return rounded([wx+c*x+s*z,level+y,wz-s*x+c*z],5)
}
function camera(key,from,at,fov){
  poses.push({name:nickname+'-girder-'+key,from:pose(from),at:pose(at),fov,wait:136,metric:true})
}
for(const lod of [0,1,2]){
  current=theme+'/'+lod
  const w=new Works(),all=capture(w)
  spans.length=0
  addressModel(w,theme,168,0,lod)
  if(!lod||town===2)assert(!spans.length,'unexpected geometry on distant or ice')
  else{
    assert.equal(spans.length,2)
    proof(w,all(),lod)
  }
  if(lod!==2)continue
  for(const [row,h] of [-1,1].entries()){
    const x=h*seat,m=h*first,z=face
    const target=dry?[x,5.412,z+2.344]:[x,5.171,z+1.132]
    const viewer=dry?[x-h*.817,1.653,z+5.284]:[x+1.331,1.653,z+2.694]
    const railEye=[m-h*.96,1.633,z+(dry?4.483:3.689)]
    const railLook=[m,dry?5.527:5.468,z+2.049]
    await shot(pictures,row,0,w.g,dry?[x-h*1.173,4.672,z+4.932]:[x-h*.712,3.307,z+2.93],target,.845)
    await shot(pictures,row,1,w.g,[m+h*.728,4.982,z+3.624],[m,5.527,z+2.061],.954)
    await shot(pictures,row,2,w.g,viewer,target,.782)
    for(const [part,eye,at,v] of [['bay',viewer,target,.881],['cover',railEye,railLook,.921]]){
      const {owner}=image(w.g,eye,at,.5*306/544/Math.tan(v/2),544,306)
      const counts=[0,0,0,0]
      for(const key of owner)counts[key]++
      console.log('closest depth pixels',h,part,{slip:counts[1],service:counts[2],blades:counts[3]})
      if(town===2)continue
      if(part==='bay'&&(counts[2]+counts[3]<600||(dry&&counts[3]<130)))note('hidden bay '+h)
      if(part==='cover'&&counts[1]<170)note('hidden cover '+h)
    }
    camera(h<0?'intake':'service',viewer,target,.881)
    camera(h<0?'mouth':'return',railEye,railLook,.921)
  }
}
await plate(pictures,2,3,'quarry.jpg')
if(town!==2)writeFileSync('quarryViews.json',JSON.stringify(poses,null,2))
console.log(JSON.stringify({theme,j,counts,sweepBoxes,comparisons,nearest,flags:flags.size},null,2))
if(flags.size){
  for(const f of [...flags].slice(0,45))console.log(f)
  process.exitCode=1
}
