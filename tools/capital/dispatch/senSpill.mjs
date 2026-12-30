// Node 24, hosted. Instrument the submitted bulb and tyre-contact
// streams against the same banked body matrix without a Babylon scene.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {root,library} from '../terrace/load.mjs'
const {coachSlot,chassis}=await library('mobility/workshop/identity.ts')
const {coupeHalf,coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {spec,lamps,axles,rolling}=await library('../urban/fleet/schedule.ts')
const {lampPair}=await library('../urban/fleet/rampLamp.ts')
const {fall}=await library('../land/curve.ts')
const read=path=>readFileSync(new URL(path+'.ts',root),'utf8')
const city=read('urban/carriageways')
assert.match(city,/if \(contactBed\) contact\.place\(matrix, 16 \* index, gauge, p\.bend, range, id, deflection, contactBed\)/)
assert.match(city,/else contact\.place\(matrix, 16 \* index, gauge, p\.bend, range, id, deflection\)/)
assert.match(city,/patch\.place\(matrix,k\*16,gauge,0,range,id\)/)
const compile=(src,deps,func)=>{
  const worker=stripTypeScriptTypes(src.replace(/^export /gm,''))
  return Function(...Object.keys(deps),worker+'\nreturn '+func)(...Object.values(deps))
}
const cut=(path,start,end)=>{
  const src=read(path),p=src.indexOf(start),q=end?src.indexOf(end,p):src.length
  assert(p>=0&&q>p,'changed source seam '+path)
  return src.slice(p,q)
}
const seat=compile(cut('urban/placements','export function place(','export function copyPlacement(')+
  cut('urban/carriageways','function seat(','function* batch('),{},'seat')
class Vector3 {
  static TransformCoordinatesFromFloatsToRef(x,y,z,{m},out){
    out.x=x*m[0]+y*m[4]+z*m[8]+m[12]
    out.y=x*m[1]+y*m[5]+z*m[9]+m[13]
    out.z=x*m[2]+y*m[6]+z*m[10]+m[14]
  }
}
const embers=read('light/embers').match(/export const EMBER = (\d+)/)
assert.ok(embers)
const EMBER=+embers[1]
const lampsOut=new Set(),particles=new Set(),frame={sunward:{y:-1},air:{sight_m:4100,precipitation:0}}
const pipe={frame,lamps:lampsOut,haze:{local:particles}}
const world={m:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}
const parent={getScene:()=>({}),getWorldMatrix:()=>world,onDisposeObservable:{addOnce(){}}}
const observer=compile(
  cut('citykit/mobility/motor/contactLight','function rise(')+
  cut('urban/carriageways/lighting','export function spill('),
  {Vector3,fall,lamps,EMBER,coachSlot,coupeLamps,lampPair,pipelineOf:()=>pipe},'spill')(parent)
const haze=[...particles][0]
const beams=[...lampsOut]
assert.equal(beams.length,4)
const alloc=cut('citykit/mobility/motor/contact','let capacity = 0','  return { place, commit,')
const uploaded={}
const mesh={subMeshes:[{}],setVerticesData(){},setIndices(){},
  updateVerticesData(k,v){uploaded[k]=v}}
const shadow=compile('function acquire(){'+alloc+'return {place,commit}}',
  {mesh,coupeHalf,chassis:spec,wheels:rolling,centers:axles},'acquire')()
let cases=0,matches=0,worst=0,localVesper=0,throughVesper=0
const compare=(a,b,where)=>{
  const diff=Math.hypot(...a.map((x,j)=>x-b[j]))
  worst=Math.max(worst,diff)
  assert(diff<.00016,where+' residual '+diff)
}
for(const local of [true,false])for(let i=1;i<=230;i++)for(let id=0;id<6;id++){
  const slot=coachSlot(id,i,!local)
  assert.equal(chassis(slot),id)
  const short=slot===17
  if(short){assert.ok(!local&&id===0&&coachSlot(0,i,false)===10);matches++}
  if(slot===10)local?localVesper++:throughVesper++
  const yaw=i*.618643,grade=.157*Math.sin(i*.211),bank=.12*Math.cos(i*.273)
  const p={x:17.71,y:9.592,z:-116.841,dx:Math.cos(yaw),dz:Math.sin(yaw),grade,bank,
    bend:.041*Math.cos(i),brake:i%3===1?1:0}
  const pose=new Float64Array(16)
  seat(pose,0,p)
  const point=(x,y,z)=>[0,1,2].map(k=>pose[k+12]+pose[k]*x+pose[k+4]*y+pose[k+8]*z)
  const curved=(x,y,z)=>{
    const a=point(x,y,z)
    a[1]-=fall(Math.hypot(a[0],a[2]))
    return a
  }
  frame.sunward.y=i&1?-1:1
  observer.update([{id,p,number:i,range:42,local:local?true:undefined}])
  const [x,h,nose,back]=short?[.552,.594,2.205,-2.205]:lamps[id]
  assert.equal(haze.count,4)
  for(const [end,z] of [nose+.085,back-.085].entries()){
    const lamp=beams[end]
    compare([lamp.from.x,lamp.from.y,lamp.from.z],curved(0,h,z),'light source')
    const guideY=slot===0?(end?.618:.6328):slot===4?(end?.611:.6954):short&&end?.605:h
    const guideZ=[0,4,10,11,17].includes(slot)?end?back-.018:nose+.018:z
    for(const [hand,offset] of [-x,x].entries()){
      const k=EMBER*(2*end+hand)
      compare([...haze.data.slice(k,k+3)],curved(offset,guideY,guideZ),'halo '+[id,slot,end])
      const dipped=i&1?1:.169
      const power=end?p.brake?96:4+dipped*8:630*dipped
      assert(Math.abs(haze.data[k+3]-power*(end?.794:1))<.001)
      assert.equal(haze.data[k+11],end&&!local&&[0,4,10,11,17].includes(slot)?.25:0)
    }
  }
  // Exercise both moving submissions. A bank/grade excludes reduction
  // of the patch height even with the contact-bed hint present.
  const load=id===0||id===4?.0119:0
  if(local)shadow.place(pose,0,id,p.bend,42,slot,load)
  else shadow.place(pose,0,id,p.bend,42,slot,load,1)
  shadow.commit()
  const x0=spec[id][1]*.5,z0=short?2.21:spec[id][0]*.5
  const [radius,track]=rolling[id],axes=axles[id]
  for(let j=0;j<4;j++){
    const k=j*4
    compare([...uploaded.car.slice(k,k+4)],[x0,z0,track,radius],'contact dimensions')
    compare([...uploaded.stations.slice(k,k+4)],[axes[0],axes[1],axes[2]??axes[1],p.bend],'axle')
    assert.equal(uploaded.contactBed[j],0)
    compare([...uploaded.position.slice(3*j,3*j+3)],point((j&1?1:-1)*(x0+.68),.008+load,(j&2?1:-1)*(z0+.68)),'contact patch')
  }
  cases++
}
assert.ok(localVesper===throughVesper+matches&&throughVesper>70&&matches>=11&&matches<=18)
assert.equal(coupeHalf,2.21)
observer.dispose()
assert.equal(lampsOut.size+particles.size,0)
console.log({cases,matches,localVesper,throughVesper,worstMetres:worst})
