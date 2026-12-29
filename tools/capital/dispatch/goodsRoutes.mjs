// Exercise road and hand delivery eligibility in the real address order,
// on both the central list and its compressed continuation.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const city=JSON.parse(readFileSync(process.argv[2])).capital
const theme=['alpine','badlands','ice'][city.gate[6]]
const {address,building}=await library('../urban/chart.ts')
const {commissionsForStreet}=await library('../urban/commons/commission.ts')
const {courtParking,courtDrive}=await library('courtyards/parcels.ts')
const {postalVans}=await library('courtyards/postSurvey.ts')
const {goodsDraw}=await library('courtyards/goodsDraw.ts')
const {goodsSeats}=await library('courtyards/goodsPlan.ts')
const {driveReady,circulation,plotPoint}=await library('access/routes.ts')
const {way}=await library('../urban/pavement/surface.ts')
const {forecourt}=await library('garages/parking.ts')
const {plazaPlan}=await library('projectors/survey.ts')
const {retired}=await library('projectors/plan.ts')
const source=readFileSync(new URL('urban/capital.ts',root),'utf8')
assert.match(source,/goodsDraw\(streets,\s*theme,\s*templates\)/)
assert.match(source,/goods\(i,\s*stakes,\s*distance,\s*level,\s*driveReady\(city,\s*w,\s*i\)\)/)
const N=city.houses.length+(city.frontage?.length??0)
const templates=new Uint16Array(N),stakes=new Float32Array(16*N)
const active=[],jobs=new Set(),cameras=new Map()
const streets={
  part(key,make){jobs.add(key);return key},
  request(key){return true},
  stand(key,x,y,z,c,s){active.push({key,x,y,z,c,s})},
}
const serve=goodsDraw(streets,theme,templates)
const park=forecourt(city),choose=commissionsForStreet(),plaza=plazaPlan(city)
let eligible=0,accepted=0,rejected=0,odd=0,vans=0,wheels=0,hand=0,walked=0,prom=0
const missing=[]
for(const [wi,w] of city.wards.entries()){
  for(let i=w[8];i<w[8]+w[9];i++){
    if(retired(plaza.at.get(w),i))continue
    const a=address(city,i),f=a[5]
    if(f<82||f>89)continue
    const k=choose(w,a),slot=courtDrive(f,k),id=f*4+k
    const postal=postalVans(city).get(i)
    if(!slot&&!postal)continue
    templates[i]=id
    const [x,z,,,y,,c,s]=building(w,a),off=i*16
    stakes.set([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1],off)
    const approved=driveReady(city,w,i),net=circulation(city,w)
    const paths=net.paths.filter(p=>p.address===i)
    const pass=paths.filter(p=>p.kind==='drive')
    active.length=0
    park.begin()
    const show=serve(i,stakes,46,2,approved)
    if(show)park.offer(stakes,i,f,k)
    const cars=park.visible({x,y,z})
    const cells=goodsSeats(theme,f,k,approved)
    assert.equal(active.length,cells.length)
    for(const [j,q] of cells.entries()){
      const t=active[j]
      assert(t.key.endsWith(q.kind+'/2'))
      assert(Math.hypot(t.x-x-c*q.x-s*q.z,t.y-y-q.y,t.z-z+s*q.x-c*q.z)<.003)
      if(!approved&&!cameras.has(q.kind)){
        const eye=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c].map(a=>+a.toFixed(4))
        const dir=Math.sign(slot.x-q.x)
        cameras.set(q.kind,{name:({alpine:'range',ice:'frost',badlands:'copper'})[theme]+'-'+q.kind,
          from:eye(q.x+1.47*dir,1.493,q.z+2.54),at:eye(q.x,.799,q.z),fov:.818,metric:true,wait:164})
      }
    }
    if(postal){
      assert(!approved&&show&&pass.some(p=>p.source==='post')&&cars.length===1)
      assert.equal(cars[0].id,6)
      vans++
      continue
    }
    eligible++
    const [u,v]=plotPoint(a,slot.x,slot.end)
    const cross=!!(a[7]&1)
    if(approved){
      assert(!cross&&show&&pass.length===1&&pass[0].source==='commons')
      assert.deepEqual(pass[0].steps,[[u,v],[u,Math.sign(v)*way]])
      assert(net.openings.some(o=>o.x===u&&o.side===Math.sign(v)&&o.edge===Math.abs(v)&&o.half>=slot.half))
      assert.equal(cars.length,courtParking(f,k).length)
      for(const car of cars)assert(Math.abs(car.y-y-.044)<.001)
      wheels+=cars.length
      accepted++
    }else{
      rejected++;if(cross)odd++
      assert(!show&&pass.length===0&&cars.length===0)
      const walk=paths.find(p=>p.kind==='walk'&&p.steps[0][0]===u&&p.steps[0][1]===v)
      if(walk){walked++;if(cross)prom++}
      else if(missing.length<9)missing.push([wi,i,w[10],f,k,a[7],u,v])
      assert(active.length&&active.every(t=>!t.key.includes('charging')&&!t.key.includes('wheel-stop')))
      hand+=active.length
    }
  }
}
console.log({theme,eligible,accepted,rejected,odd,vans,wheels,hand,walked,prom,
  misses:rejected-walked,missing,parts:jobs.size})
assert(accepted>0&&rejected>0&&prom>0&&vans===3&&accepted+rejected===eligible&&jobs.size<=6)
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify([...cameras.values()]))
