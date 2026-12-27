// Node 24. Geometry and street masks only. No scene, GPU or engine.
// node tools/capital/tenants/layers.mjs alpine,ice,badlands
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'

const {cityKit}=await library()
const {inventory}=await library('../urban/fittings.ts')
const {cross,sub,dot}=await library('../vessel/geometry.ts')
const {gates}=await library('layers/returns.ts')
const {layerSeats,roofCircuit}=await library('layers/index.ts')
const {lowerSeat,lowerServices}=await library('layers/lower.ts')
const checked=new Set()
const {winter:garden}=await library('../urban/galleries/winter.ts')
const {heat:exchange}=await library('../urban/galleries/heat.ts')
const {conduit}=await library('../urban/galleries/plant.ts')
const {arcade}=await library('../urban/galleries/arcade.ts')
const assets=new Map(cityKit.map(a=>[a.id,a]))
const point=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(' ')
const near=(x,y)=>Math.abs(x-y)<1e-6
const [climates='alpine,ice,badlands']=process.argv.slice(2)
let issues=0,runs=0
const errors=new Set()
function flag(...v){
  issues++
  const line=v.map(s=>typeof s==='string'?s:JSON.stringify(s)).join(' ')
  if(errors.size<62&&!errors.has(line))console.log(line)
  errors.add(line)
}
function members(gate){
  const A=[]
  for(const {id,at:[x,y,z],yaw} of gate.parts){
    const {placement:p,width,depth,height}=assets.get(id)
    const [side,rear,front,top]=p.clearance
    const l=width/2+side,f=depth/2+front,b=depth/2+rear
    const q={id,x:x+(yaw?(b-f)*.5:0),z:z+(yaw?0:(f-b)*.5),u:yaw?(b+f)*.5:l,v:yaw?l:(b+f)*.5}
    q.lo=y+(p.underside??0); q.hi=y+height+top
    assert(Math.abs(q.x)+q.u<=gate.width/2 && Math.abs(q.z)+q.v<=gate.depth/2,id+' overhang')
    if(p.mount==='roof'){
      assert.equal(y,gate.deck)
      assert(q.hi<=gate.height+gate.clear[3])
    }else if(p.mount==='suspended'){
      assert.equal(y+height,gate.soffit)
      assert(p.sockets.some(a=>a.at[1]===height&&a.normal[1]===1))
    }else{
      assert.equal(y,0)
      assert(q.hi<gate.soffit)
    }
    for(const h of A)
      if(Math.min(h.hi,q.hi)>Math.max(q.lo,h.lo)+.001&&Math.abs(h.x-q.x)<h.u+q.u-.001&&Math.abs(h.z-q.z)<h.v+q.v-.001)
        flag('stock clearance',q.id,h.id)
    A.push(q)
  }
  if(gate.id.endsWith('wash')){
    const flange=(s,key)=>{
      const {id,at}=gate.parts[s]
      const p=assets.get(id).placement.sockets.find(q=>q.name===key)
      return p.at.map((v,k)=>v+at[k])
    }
    assert.deepEqual(flange(4,'pressure-out'),flange(5,'pressure-in'))
  }
}
function model(theme,kit,gate,full){
  runs++
  const p=kit.entries.get(gate.id),title=theme+' '+gate.id+' '+(full?'near':'far')
  assert(p,title)
  assert.deepEqual(p.stock,gate.parts.map(q=>q.id))
  const w=new Works(),stop=capture(w),g=w.g
  if(full)p.build(w,false);else p.far(w)
  const parts=stop(),{pos:a,norm:n,idx}=g
  for(const q of parts){
    // Recompute operation extents after drawCityPlacement has rotated them.
    q.low.fill(Infinity);q.high.fill(-Infinity)
    for(let i=q.start*3;i<q.end*3;i++){
      const k=i%3
      q.low[k]=Math.min(q.low[k],a[i]);q.high[k]=Math.max(q.high[k],a[i])
    }
  }
  const hi=[gate.width/2,gate.height,gate.depth/2],lo=[-hi[0],0,-hi[2]]
  const ends=[0,0,0]
  let feet=0,min=Infinity,support=0
  for(let j=0;j<a.length;j+=3){
    const q=point(a,j/3),normal=point(n,j/3)
    if(!near(Math.hypot(...normal),1)||!q.every(Number.isFinite))flag(title,'invalid',q)
    min=Math.min(min,q[1])
    for(let k=0;k<3;k++)ends[k]=Math.max(ends[k],Math.abs(q[k]))
    if(near(q[1],0))feet++
    if(near(q[1],gate.deck)&&normal[1]<-.9)support++
  }
  if(min<lo[1]-.0001||ends.some((v,k)=>v>hi[k]+.0001)||feet<8)flag(title,'outside',min,fmt(ends))
  if(full&&!support)flag(title,'no roof contact')
  for(let i=0;i<idx.length;i+=3){
    const I=idx.slice(i,i+3),[x,y,z]=I.map(k=>point(a,k)),nn=cross(sub(y,x),sub(z,x))
    if(Math.hypot(...nn)<1e-10||I.reduce((r,k)=>r+dot(nn,point(n,k)),0)>=0){
      flag(title,'winding',fmt(x),fmt(y),fmt(z));break
    }
  }
  const fights=skins(g,parts)
  if(fights.length)flag(title,'coplanar',fights.length,fights.slice(0,16))
  const detach=islands(g,parts)
  if(detach.length)flag(title,'detached',detach.length,detach.slice(0,8).map(G=>[G.length,G[0].method,fmt(G[0].low),fmt(G[0].high)]))
  console.log(title,'triangles',idx.length/3,'extents',fmt(ends),'ground/roof',feet,support)
}

for(const gate of gates)members(gate)

// Clip each gallery triangle against the whole reserved volume of the
// installed fixture, not just its visible hardware or centre line.
function clip(inPts,k,sign,plane){
  const out=[]
  for(let i=0;i<inPts.length;i++){
    const a=inPts[i],b=inPts[(i+1)%inPts.length],u=(a[k]-plane)*sign,v=(b[k]-plane)*sign
    if(u>=0)out.push(a)
    if(u*v<0)out.push(a.map((t,j)=>t+(b[j]-t)*u/(u-v)))
  }
  return out
}
function probeWalk(theme,trade,role,lod){
  const test=new Works(),g=test.g
  ;({garden,exchange,conduit})[trade](test,theme,role,lod)
  arcade(test,theme,trade,role,lod)
  const triangles=[],floors=[]
  for(let j=0;j<g.idx.length;j+=3){
    const p=g.idx.slice(j,j+3).map(i=>point(g.pos,i))
    if(p.every(q=>near(q[1],-4.8))&&g.norm[g.idx[j]*3+1]>.98)floors.push(p)
    if(p.some(q=>q[2]<-3.5)&&p.some(q=>q[1]>-4.799))triangles.push(p)
  }
  const sits=(x,z)=>floors.some(q=>{
    const s=q.map(([a,,b],i)=>{
      const [c,,d]=q[(i+1)%3]
      return (x-a)*(d-b)-(z-b)*(c-a)
    })
    return Math.min(...s)>-1e-6||Math.max(...s)<1e-6
  })
  const seen=new Set()
  const spans={conduit:[8,10,11.54,13.12],exchange:[11.55,14,17,20.49,24,27],garden:[13.13,16,19,22,27]}
  for(const span of spans[trade])for(const sx of [.71,1,1.25])for(let seed=0;seed<96;seed+=2){
    const sz=span/16
    const q=lowerSeat(trade,role,seed,0,sx,sz,theme)
    if(!q)continue
    const {asset:a,x,z}=q,key=[a.id,span,sx].join(' ')
    if(seen.has(key))continue
    seen.add(key);runs++
    const [side,back,front,head]=a.placement.clearance
    const title=[theme,trade,role,lod,a.id].join(' ')
    const low=[(x-q.width*.5-side)/sx,q.y+.00001,(z-q.depth*.5-back)/sz]
    const high=[(x+q.width*.5+side)/sx,q.y+q.height+head,(z+q.depth*.5+front)/sz]
    for(const h of [-1,1])for(const d of [-1,1]){
      const u=(x+h*q.width/2)/sx,v=(z+d*q.depth/2)/sz
      if(!sits(u,v))flag(title,'unsupported',fmt([u,v]))
    }
    for(const tri of triangles){
      let pts=tri
      for(let k=0;k<3&&pts.length;k++)pts=clip(clip(pts,k,1,low[k]),k,-1,high[k])
      if(pts.length){flag(title,'walk obstruction',fmt(pts[0]),'range',fmt(low),fmt(high));break}
    }
    // Use the production dispatcher with a resident part. Verify the
    // reversed shoulder and c,s basis still locate one unscaled item.
    const placed=[],fake={
      visible:()=>true,part:(key,make)=>({key,make}),request:()=>true,stand:(...p)=>placed.push(p),
    }
    const install=lowerServices(fake,theme)
    install(trade,role,seed,0,432,19,123,0,-1,sx,sz,{x:432,y:18,z:123})
    install('cargo',role,seed,0,432,19,123,0,-1,sx,sz,{x:432,y:18,z:123})
    install(trade,role,seed,0,432,19,123,0,-1,sx,sz,{x:700,y:18,z:123})
    assert.equal(placed.length,1)
    const [body,...where]=placed[0]
    assert.equal(body.key,(q.bench?'outlet ':'fixture ')+a.id)
    assert.deepEqual(where,[432-z,19+q.y,123+x,0,-1])
    if(q.bench&&!checked.has(theme+a.id)){
      checked.add(theme+a.id)
      const w=new Works(),done=capture(w),g=w.g
      body.make(w)
      const items=done()
      for(const item of items){
        item.low.fill(Infinity);item.high.fill(-Infinity)
        for(let i=item.start*3;i<item.end*3;i++){
          item.low[i%3]=Math.min(item.low[i%3],g.pos[i])
          item.high[i%3]=Math.max(item.high[i%3],g.pos[i])
        }
        if(item.low[1]<-.00001||item.high[1]>q.height+.00001||
          Math.max(Math.abs(item.low[0]),item.high[0])>q.width/2+.00001||
          Math.max(Math.abs(item.low[2]),item.high[2])>q.depth/2+.00001)
          flag(title,'shelf envelope',fmt(item.low),fmt(item.high))
      }
      const contacts=islands(g,items),fights=skins(g,items)
      if(contacts.length)flag(title,'shelf detached',contacts.map(t=>fmt(t[0].low)))
      if(fights.length)flag(title,'shelf coplanar',fights)
      console.log(theme,'charging shelf',a.id,g.idx.length/3)
    }
  }
  console.log(theme,trade,role,lod,'walk cases',seen.size)
}
function survey(theme,kit){
  const work=new Set(),roofs=new Set(),lots=[]
  for(const sx of [-1,1])for(const sz of [-1,1])lots.push({x:sx*52,z:sz*61,u:21,v:28})
  let joined=0
  for(let use=4;use<=7;use++)for(let seed=0;seed<480;seed++){
    const w=[0,0,144,135,12,0,1,0,0,4,use,seed*4], seats=[]
    const place=(piece,x,z,turn)=>{
      const [side,back,front]=piece.clear,r=piece.width*.5+side,t=piece.depth*.5+Math.max(back,front)
      const u=turn%2?t:r,v=turn%2?r:t
      if(lots.some(q=>Math.abs(x-q.x)<q.u+u&&Math.abs(z-q.z)<q.v+v))return false
      assert(Math.abs(x)-u>12&&Math.abs(z)-v>12)
      assert(Math.abs(x)+u<144-4&&Math.abs(z)+v<135-4)
      assert(piece.floor)
      seats.push({piece,x,z,turn,y:0});work.add(piece.id)
      return true
    }
    layerSeats(kit.layers,w,lots,15,14,seats,place)
    assert(seats.length<=2)
    const again=[]
    layerSeats(kit.layers,w,lots,15,14,again,(piece,x,z,turn)=>{
      if(!place(piece,x,z,turn))return false
      again.push(seats.pop());return true
    })
    assert.deepEqual(again,seats)
    const prior=new Set()
    for(let j=0;j<4;j++){
      const r=roofCircuit(kit.layers,kit.plant,w,0,6.5,4.2,7.99,seed^(j*6731),seats)
      if(!r)continue
      if(r.seats.length>1)joined++
      assert(r.height<=7.99&&r.u<=6.5&&r.v<=4.2)
      for(const {x,z,piece:p} of r.seats){
        const [side,back,front]=p.clear
        assert(!prior.has(p.id),p.id+' duplicate')
        assert(Math.abs(x)+p.width*.5+side<=r.u+.0001,p.id)
        assert(-z+p.depth*.5+back<=r.v+.0001,p.id)
        assert(z+p.depth*.5+front<=r.v+.0001,p.id)
        prior.add(p.id);roofs.add(p.id)
      }
    }
  }
  assert(joined>0)
  assert(work.has('return wash')&&work.has('return drying'))
  console.log(theme,'surveyed jobs',work.size,'roof items',roofs.size,'joined',joined)
}
for(const theme of climates.split(',')){
  const kit=inventory(theme)
  for(const gate of gates)for(const full of [false,true])model(theme,kit,gate,full)
  survey(theme,kit)
  for(const trade of ['garden','exchange','conduit'])
    for(let i=0;i<3;i++)for(const lod of [1,2])probeWalk(theme,trade,i,lod)
}
console.log({runs,issues})
if(issues||!runs)process.exitCode=1
