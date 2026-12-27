// Node 24, single command hall and two working lift wells. No scene or terrain.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {arrivals,shaftAxis}=await library('fabric/arrivals.ts')
const {hall}=await library('../urban/admiralty/hall.ts')
const {default:limit}=await library('../urban/admiralty/headroom.json')
const {tile}=await library('../port/kit.ts')
const roomSurvey=new Map()
const pretty=p=>p.method+' '+p.low.map((x,i)=>((x+p.high[i])*.5).toFixed(4)).join(',')
let failures=0
for(const [theme,survey] of Object.entries(limit))for(const lod of [0,1,2]){
  const w=new Works(), finish=capture(w), d=commandYard(w,theme,lod)
  arrivals(d)
  const g=w.g,{pos:p,norm:n,idx}=g,parts=finish()
  const h=new Works(),complete=capture(h)
  hall(commandYard(h,theme,lod))
  // Street pieces are built locally then translated as a batch.
  function locate(g,parts){
    for(const item of parts)for(let k=0;k<3;k++){
      let lo=Infinity,hi=-lo
      for(let i=3*item.start+k;i<3*item.end;i+=3){
        const x=g.pos[i]
        lo=Math.min(lo,x)
        hi=Math.max(hi,x)
      }
      item.low[k]=lo;item.high[k]=hi
    }
  }
  locate(g,parts)
  const assembly=complete()
  locate(h.g,assembly)
  const start=h.g.pos.findIndex((x,i)=>i%3===0&&x===p[0]&&p.slice(0,36).every((v,k)=>v===h.g.pos[i+k]))
  assert.ok(start>=0&&p.every((v,k)=>v===h.g.pos[start+k]),'missing installation')
  const travel=[],access=[],bad=[],roof=[],overlap=[],buried=[]
  // An independent 9.64 × 8.04 m swept volume. Scan the rest of the
  // real hall too, including every canopy return, sign and frame.
  const levels=[19.4,30.13,40.73]
  const rooms=w.faces.filter(f=>f.id===tile.ribbon)
  assert.ok(rooms.length>0,'missing occupied gallery')
  for(const {p:[a,b,c],normal} of rooms){
    assert.ok(normal[2]>.999&&b[0]-a[0]>2&&Math.abs(a[1]-c[1]-2.641)<1e-6)
    assert.ok(levels.some(y=>Math.abs(y+1.435-c[1])<1e-6))
  }
  if(!lod)roomSurvey.set(theme,rooms.map(f=>f.p))
  else assert.deepEqual(rooms.map(f=>f.p),roomSurvey.get(theme),'gallery LOD drift')
  const loaded=x=>x<0?(d.dry?1:0):d.ice?2:d.dry?0:1
  const intersects=(p,x,y,z,a,b,c)=>[x,y,z].every((x,i)=>p.high[i]>x&&p.low[i]<[a,b,c][i])
  for(const t of assembly){
    const own=t.start*3>=start&&t.end*3<=start+p.length
    if(own)t.method='arrival.'+t.method
    for(const x of [-shaftAxis,shaftAxis]){
      if(intersects(t,x-4.82,0,143.98,x+4.82,46.4,152.02)){
        const y=levels[loaded(x)]
        const car=t.low[1]>=y-.75&&t.high[1]<=y+4.92
        const rope=t.low[1]>=y+4.4&&t.low[2]>=147.9&&t.high[2]<=148.35
        if(!own||!(car||rope))travel.push(pretty(t))
      }
    }
    if(!own)continue
    // Check full 12 metre pedestrian crossings, central canopy and
    // 8 metre clear approach to the outer pressure leaves.
    for(const x of [-96,0,96])
      if(intersects(t,x-6,0,146.5,x+6,5.17,160))access.push(pretty(t))
    if(intersects(t,shaftAxis-4,0,154.34,shaftAxis+4,3.25,160))access.push(pretty(t))
  }
  for(const hit of skins(h.g,assembly))if(hit.includes('arrival.'))overlap.push(hit)
  islands(g,parts)
  const groups=new Map()
  for(const p of parts){
    let body=p
    while(parts[body.root]!==body)body=parts[body.root]
    if(!groups.has(body))groups.set(body,[])
    groups.get(body).push(p)
  }
  const detached=[...groups.values()].filter(group=>!group.some(p=>p.low[1]<.00012))
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
    const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
    const nx=uz*vy-uy*vz,ny=ux*vz-uz*vx,nz=uy*vx-ux*vy
    if(!(nx*n[a]+ny*n[a+1]+nz*n[a+2]>1e-14))bad.push(p.slice(a,a+3))
    if(Math.max(p[a+1],p[b+1],p[c+1])<1e-5&&ny>0)buried.push(p.slice(a,a+3))
  }
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    if(!(z<160&&y>=-1e-6&&survey.some(([a,b,u,v,h])=>Math.abs(a-x)<=u&&Math.abs(b-z)<=v&&y<=h)))roof.push([x,y,z])
  }
  // All six upper landing noses and both operating car sills must be
  // exactly present. No avatar-size approximation of a working deck.
  const sill=[]
  for(const x of [-shaftAxis,shaftAxis]){
    for(const y of levels){
      const deck=(t)=>Math.abs(t.high[1]-y)<1e-6&&t.low[0]<x-5&&t.high[0]>x+5
      const casting=parts.find(t=>deck(t)&&Math.abs(t.high[2]-143.798)<1e-6)
      const lip=parts.find(t=>deck(t)&&Math.abs(t.high[2]-143.928)<1e-6)
      if(!lip||!casting||Math.abs(lip.low[2]-casting.high[2])>1e-6)sill.push({x,y,lip:!!lip,casting:!!casting})
    }
    if(!parts.some(t=>Math.abs(t.high[1]-levels[loaded(x)])<1e-6&&t.low[2]===144&&t.high[2]===152&&t.low[0]<x-4&&t.high[0]>x+4))sill.push({x,car:true})
  }
  const loose=detached.map(P=>[P.length,pretty(P[0])])
  const errors={travel,access,sill,bad,buried,roof,overlap,loose}
  const count=Object.fromEntries(Object.entries(errors).map(([k,v])=>[k,v.length]))
  console.log(theme,lod,'gallery windows',rooms.length,'added triangles',idx.length/3,'total hall',h.g.idx.length/3,JSON.stringify(count))
  for(const [k,v] of Object.entries(errors))if(v.length){
    failures+=v.length
    console.log(k,JSON.stringify(v.slice(0,18)))
  }
}
assert.equal(failures,0)
