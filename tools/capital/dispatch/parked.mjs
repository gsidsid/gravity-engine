// Hosted Node 24. Inspect the actual ordered prototypes and the in-place
// vehicle stock in both regional pool yards. No scene or game launch.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
const { Yard, stand } = await library('../port/fabrication.ts')
const { prepareWorks } = await library('../port/prepared.ts')
const { turnaround } = await library('../urban/court.ts')
const { stationAccess } = await library('../metropolis/concourse/forecourt.ts')
const { taxiStalls, roadCenter, parking, cornerZ, radius, laneHalf, shuttleBay } =
  await library('../metropolis/concourse/access.ts')
const { forecourt } = await library('transfers/forecourt.ts')
const { axles, rolling, spec } = await library('../urban/fleet.ts')
const themes = (process.env.THEMES ?? 'alpine,ice,badlands').split(',')
const eps = .0001
const close = (a,b) => Math.abs(a-b)<eps
const minima = {}
let uploads = 0, checks = 0, patterns = 0
function gap(key,m) {
  minima[key] = Math.min(minima[key] ?? Infinity,m)
  assert(m>eps,key+' lost '+m+' metres')
}
function draw(part,fine) {
  if (!fine) return part.g
  const w = new Works()
  part.detail.create(w)
  return w
}
function upload(w,id) {
  assert(!w.uniforms.length && !w.smallEquipment,id+' vehicle state leaked')
  const gen=prepareWorks(w,false,true)
  let step=gen.next()
  while(!step.done) step=gen.next()
  const {data,optical,panel}=step.value
  assert(!optical && panel && data.indices.length,id+' split glazing batch')
  for(const lane of [data.position,data.normal,data.uv,data.color,panel])
    assert(lane.every(Number.isFinite),id+' invalid vertex after upload')
  for(let i=1;i<data.uv.length;i+=2)
    assert(data.uv[i]>-26,id+' trailing axle mask')
  uploads++
  return data
}
function fit(data,id,model,lod,x=0,z=0,inYard=false) {
  const {position:p,normal:n,uv}=data
  const [length,width,h]=spec[model], track=rolling[model][1], [a,b]=axles[model]
  const wheels=[Infinity,Infinity,Infinity,Infinity]
  let hw=0,hl=0,height=0,front=0,side=0,low=Infinity
  for(let i=0,j=0;i<p.length;i+=3,j+=2) {
    const u=p[i]-x, v=p[i+2]-z, y=p[i+1]
    if(inYard&&(Math.abs(u)>width*.5+eps||Math.abs(v)>length*.5+eps)) continue
    hw=Math.max(hw,Math.abs(u)); hl=Math.max(hl,Math.abs(v))
    height=Math.max(height,y); low=Math.min(low,y)
    if(Math.abs(Math.abs(u)-track)<.101 && Math.min(Math.abs(v-a),Math.abs(v-b),Math.abs(v+a),Math.abs(v+b))<.075){
      const k=(u<0?0:1)+(v<0?0:2)
      wheels[k]=Math.min(wheels[k],y)
    }
    const band=uv[j+1]
    assert(!(band<=-14&&band>=-15||band<=-16&&band>=-17||band<=-22&&band>=-23),id+' lit drive circuit')
    if(band<-11.001||band>-9.999||Math.abs(uv[j])<.25||Math.abs(uv[j])>.5) continue
    assert.equal(Math.floor((Math.abs(uv[j])-.25)*32),model,id+' wrong cab')
    if(uv[j]<0){
      assert(n[i]*u>0,id+' inward flank glass')
      side++
    }else{
      assert(n[i+2]*v>0,id+' inverted windshield')
      front++
    }
  }
  assert(hw<=width/2+eps && hl<=length/2+eps && height<=h+eps && low>=-eps,id+' size')
  assert(height>h-.03 && hl>length/2-.02 && hw>width/2-.04,id+' silhouette missing')
  assert(wheels.every(y=>close(y,0)),id+' tyre seat '+wheels)
  assert.equal(front,8*[2,4,8][lod],id+' windshield detail')
  assert(side>=4*[4,8,12][lod],id+' side glass')
  console.log(id,'tri',data.indices.length/3,'pane vertices',front+side,'body',hw,height,hl)
  checks++
  return {hw,height,hl}
}
function fixture(work,pose,above=-Infinity,below=Infinity) {
  const {pos}=work.g,m=stand([pose])
  let left=Infinity,right=-Infinity,start=Infinity,end=-Infinity
  for(let i=0;i<pos.length;i+=3) {
    const y=m[13]+pos[i+1]*m[5]
    if(y<above||y>below)continue
    const x=m[12]+pos[i]*m[0]+pos[i+2]*m[8]
    const z=m[14]+pos[i]*m[2]+pos[i+2]*m[10]
    left=Math.min(left,x);right=Math.max(right,x);start=Math.min(start,z);end=Math.max(end,z)
  }
  assert(Number.isFinite(left))
  return {left,right,start,end}
}

for(const theme of themes) {
  const yard=new Yard(new Works())
  for(const i of [0,2,1,7])
    turnaround(yard,[0,0,1,0,0,2,0],theme,i%2===0,i)
  const parts=[...yard.parts()], cars=parts.filter(p=>p.name.includes('local taxi'))
  assert.equal(cars.length,2,'two shared city prototypes')
  for(const fine of [0,1]){
    const fixtures=parts.filter(p=>/porch|seats/.test(p.name)).map(p=>fixture(draw(p,fine),p.poses[0],.025,2.02))
    assert.equal(fixtures.length,2)
    for(const car of cars) {
      const model=car.name.endsWith('1')?4:0, name=[theme,'street',model,fine].join('/')
      assert(!car.tracks&&car.poses.length===2&&car.detail.radius===57)
      const {hw,hl}=fit(upload(draw(car,fine),name),name,model,2*fine)
      for(const [x,y,z,a] of car.poses) {
        assert(close(y,0)&&close(z,-5.741)&&close(Math.abs(x),16.082)&&close(Math.cos(a*Math.PI/2),Math.sign(x)))
        gap('street stripe',1.461-.066-Math.abs(Math.abs(x)-16.093)-hw)
        gap('street end',4.034-.072-hl)
        for(const f of fixtures) gap('street furniture',Math.max(x-hw-f.right,f.left-x-hw,z-hl-f.end,f.start-z-hl))
      }
    }
  }
  // Full and partial assembly. The first training vehicle backs in.
  // Its lamp face and both side normals must reverse with the tyres.
  for(const [job,mode,end,targets] of [
    [1,2,0,[[3,-13.19,-35.892],[4,-35.21,-34.98]]],
    [6,1,1,[[0,-35.21,-35.892]]],
  ]) for(const lod of [0,1,2]){
    const name=[theme,'terminal',job,end,lod].join('/')
    const w=new Works()
    forecourt(w,theme,lod,job,mode,end)
    const data=upload(w,name)
    for(const [model,x,z] of targets){
      const {hw,hl}=fit(data,name+'/'+model,model,lod,x,z,true)
      gap('courtyard aisle',Math.abs(x)-hw-5)
      gap('courtyard lane',z-hl+44)
      if(z===-35.892) gap('courtyard stop',-30.861-.243-z-hl)
    }
  }
}

// Intercity traffic is a shared concession, so build both near and far
// variants once across all occupancy patterns. The road shuttle has its
// own changing cab and is never part of this order.
{
  const yard=new Yard(new Works())
  const expected=[[],[]]
  for(let seed=0;seed<1024;seed++) {
    const frame={x:0,z:0,base:0,turn:0,seed,design:'arcade'}
    const court={frame,site:frame,posts:[],path:[],branch:2}
    stationAccess(yard,{courts:[court],paths:[]},'near')
    const bays=taxiStalls(seed)
    for(const b of bays) expected[b.variant].push(b)
    patterns++
  }
  const parts=[...yard.parts()]
  const cars=parts.filter(p=>p.name.includes('local shuttle '))
  assert.equal(cars.length,2,'only two station prototypes')
  const utility=parts.find(p=>p.name.endsWith('charge posts'))
  assert(utility && utility.poses.length===patterns*8)
  for(const fine of [0,1]){
    const fixtureMesh=draw(utility,fine)
    const chargers=utility.poses.slice(0,8).map(p=>fixture(fixtureMesh,p))
    for(const car of cars) {
      const variant=+car.name.at(-1), model=variant?3:0
      const name='station/'+model+'/'+fine
      assert(!car.tracks && car.detail.radius===42)
      assert.equal(car.poses.length,expected[variant].length)
      const {hw,hl}=fit(upload(draw(car,fine),name),name,model,2*fine)
      for(const [j,[x,y,z,a]] of car.poses.entries()){
        const bay=expected[variant][j]
        assert(close(x,bay.x)&&close(z,bay.z)&&close(y,0)&&close(a,-2*bay.turn/Math.PI))
        assert(close(Math.abs(z-roadCenter),parking))
        gap('station stripe',4.278/2-.059-hw)
        gap('station stop',parking-hl-8.134-.136)
        gap('through road',cornerZ+radius-laneHalf-parking-hl)
        for(const f of chargers)
          gap('charger',Math.max(x-hw-f.right,f.left-x-hw,z-hl-f.end,f.start-z-hl))
        gap('reversible shuttle reserve',Math.abs(x-shuttleBay)-hw-1.784)
      }
    }
  }
}
console.log('parked',JSON.stringify({checks,uploads,patterns,minimumClearanceMetres:minima}))
