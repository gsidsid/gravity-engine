// Node 24. Inspect the real installation, its fitted seats and optical keys
// independently from the whole-building regression in terrace/halls.mjs.
// node tools/capital/tenants/gallery.mjs 356 012 alpine,ice,badlands
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'

const {sounding,baseline,eclipse}=await library('showrooms/survey.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {drawing}=await library('showrooms/stock.ts')
const {installation}=await library('showrooms/installation.ts')
const {paving,level,dais,layout}=await library('showrooms/paving.ts')
const {luminaires}=await library('showrooms/lights.ts')
const [houses='356',levels='012',climates='badlands',probe='skincontact']=process.argv.slice(2)
const near=(x,y)=>Math.abs(x-y)<1e-6
const fmt=p=>p.map(x=>+x.toFixed(4)).join(' ')
const point=(a,i)=>a.slice(i*3,i*3+3)
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const eyes={3:[-20.3,10.9,31.6],5:[21.7,9.8,41.9],6:[-23.4,10.1,32.9]}
const inside=([x,y,z],a,b,c)=>{
  if(!near(y,a[1])||!near(y,b[1])||!near(y,c[1]))return false
  const half=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0])
  const w=[half(a,b),half(b,c),half(c,a)]
  return Math.max(...w)<1e-7||Math.min(...w)>-1e-7
}
function hit(o,v,a,b,c){
  const e=sub(b,a),f=sub(c,a),delta=sub(o,a),g=cross(v,f),det=dot(e,g)
  if(Math.abs(det)<1e-6)return false
  const h=cross(delta,e),u=dot(delta,g)/det,w=dot(v,h)/det,t=dot(f,h)/det
  return u>=0&&w>=0&&u+w<=1&&t>1e-5&&t<1-1e-5
}

let total=0,issues=0
for(const h of [sounding,baseline,eclipse])if(houses.includes(String(h.id))){
  for(const theme of climates.split(','))for(const l of levels){
    const lod=Number(l)
    const test=new Works(),mock=drawing(buildingWorks(test,theme),theme,h,lod)
    const {bay,x,z}=layout(mock)
    paving(mock)
    const floorEnd=mock.t.pos.length/3,floorCost=mock.t.idx.length/3
    luminaires(mock)
    const structureEnd=mock.t.pos.length/3,structureCost=mock.t.idx.length/3-floorCost
    const w=new Works(),g=w.g,stop=capture(w),d=drawing(buildingWorks(w,theme),theme,h,lod)
    installation(d)
    const parts=stop(),{pos:p,norm:n,uv,tint,finish}=g.content(),idx=g.idx
    const fail=(...args)=>{issues++;console.log(h.id,theme,lod,...args)}
    const pointAt=i=>point(p,i)
    // station() rotates the cutaway, instrument and cradle AFTER emission.
    for(const part of parts){
      part.low.fill(Infinity);part.high.fill(-Infinity)
      for(let j=part.start*3;j<part.end*3;j++){
        const k=j%3
        part.low[k]=Math.min(part.low[k],p[j]);part.high[k]=Math.max(part.high[k],p[j])
      }
    }
    const held=[],floors=[],glass=[],positions=new Set()
    const targets=[],eye=eyes[h.id].slice();eye[1]+=h.floor
    const counts=[0,0,0],light=[0,0,0]
    let up=0,down=0,ship=0,side=0,bad=0,vis=0,key=0
    const rightCode=h.id===3?43:h.id===5?44:45
    for(let i=0;i<p.length/3;i++){
      const [a,b,c]=pointAt(i),normal=point(n,i),v=uv[i*2+1]
      assert([a,b,c,v,uv[i*2],...normal,...tint.slice(4*i,4*i+4)].every(Number.isFinite))
      assert(Math.abs(Math.hypot(...normal)-1)<.00001)
      if(Math.abs(a)>h.x+.0001||Math.abs(c)>h.z+.0001||b<h.floor-.201||b>h.soffit+.18)bad++
      if(i<structureEnd)continue
      const group=Math.abs(a)<x?0:a<0?1:2
      const foot=h.floor+(group===0?dais:level)
      if(group===0){
        if(Math.abs(a)>(h.turn?22:18)+1e-6||Math.abs(c)>(h.turn?18:22)+1e-6||b>foot+13.5001)bad++
        if(i%29===0)targets.push(pointAt(i))
      }
      if(b<foot-.00001)bad++
      if(near(b,foot)){
        const id=fmt(pointAt(i))
        if(!positions.has(id)){
          held.push(pointAt(i));counts[group]++;positions.add(id)
        }
      }
      if(v<-43&&v>-46){
        assert.equal(Math.floor(-v),rightCode)
        light[group]++
        if(group===0&&Math.abs(normal[1])<.35){
          ship++
          key+=-v-rightCode
          side+=Number(-v-rightCode>.31)
        }
      }
    }
    for(let j=0;j<idx.length;j+=3){
      const ids=idx.slice(j,j+3),[a,b,c]=ids.map(pointAt)
      const nn=cross(sub(b,a),sub(c,a))
      const mag=Math.hypot(...nn)
      const sign=ids.reduce((r,i)=>r+dot(nn,point(n,i)),0)
      if(mag<1e-10||sign>=0){fail('degenerate or reversed',fmt(a),fmt(b),fmt(c));break}
      if(ids[0]>=structureEnd)continue
      if(ids[0]<floorEnd&&near(point(n,ids[0])[1],1)){
        if(near(a[1],h.floor+level)||near(a[1],h.floor+dais))floors.push([a,b,c])
        if(finish[2*ids[0]+1]===70)up+=mag/2
      }else if(ids[0]>=floorEnd){
        if(near(point(n,ids[0])[1],-1)&&finish[2*ids[0]+1]===70)down+=mag/2
        if(Math.min(a[1],b[1],c[1])<=h.floor+15)glass.push([a,b,c])
      }
    }
    const missing=held.filter(q=>!floors.some(([a,b,c])=>inside(q,a,b,c)))
    if(missing.length)fail('unsupported feet',missing.length,missing.slice(0,6).map(fmt))
    for(const a of targets){
      const v=sub(a,eye)
      if(glass.some(t=>hit(eye,v,...t)))vis++
    }
    if(vis)fail('column occludes ship from gallery camera',vis,targets.length)
    if(bad)fail('outside envelope',bad)
    if(counts.some(n=>!n)||light.some(n=>!n)||up<35||down<30||key<ship*.19)fail('lighting or feet')
    if(probe.includes('skin')){
      const overlap=skins(g,parts)
      if(overlap.length)fail('coplanar',overlap.length,overlap.slice(0,10))
    }
    if(probe.includes('contact')){
      const detached=islands(g,parts).filter(group=>!group.some(part=>part.high[1]>=h.soffit-.001))
      if(detached.length)fail('loose components',detached.length,detached.slice(0,8).map(group=>{
        const a=group[0]
        return [group.length,a.method,fmt(a.low),fmt(a.high)]
      }))
    }
    total++
    console.log(h.id,theme,lod,'floor, rig, full tris',floorCost,structureCost,idx.length/3,
      'feet samples',counts,'m² optics up/down',+up.toFixed(1),+down.toFixed(1),
      'mean hull side key',+(key/ship).toFixed(3),'lit >.31',+(side/ship).toFixed(3),
      'clear camera rays',targets.length-vis,'/',targets.length)
  }
}
console.log({total,issues})
if(issues||!total)process.exitCode=1
