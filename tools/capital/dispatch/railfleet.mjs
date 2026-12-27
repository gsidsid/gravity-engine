// Hosted, no graphics context. Optional arguments are live.json files or
// plan folders. A source-only run also covers asymmetric terminals,
// negative clock times and both bridge approach headings.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { Works, library } from '../terrace/load.mjs'
const { timetable, portService, orient, pickup, saloon, cab, platen, streetMouth, noseStop, truck } =
  await library('../urban/fleet/servicePath.ts')
const { lines } = await library('mobility/lines.ts')
const { airport } = process.env.WITH_A1 ? await library('mobility/arterial.ts') : {}
const { portRail } = await library('mobility/portway.ts')
const { railStock } = await library('../urban/fleet/serviceStock.ts')
const { liftX } = await library('interline/bayframe.ts')
const { axles,spec } = await library('../urban/fleet/schedule.ts')
const { campAxles,campSpec } = await library('../urban/fleet/bodyworkCampFrame.ts')
const matrix = new Float32Array(16)
const near=(a,b,t=1e-6)=>Math.abs(a-b)<=t
const fmt=a=>a.map(x=>+x.toFixed(6)).join(',')
let tested=0,roads=0,trains=0,observed=0,maxGap=0,maxRail=0,maxDeck=0,bad=0,ordinal=0
let p1=0,p1samples=0,realPlans=0
// Test the assembled runtime body, not only the public +X workshop
// drawing. Its glass has to resolve a long horizontal train interior
// while the instanced carriage sill still faces the actual platform.
function stockCheck() {
  let bodies=0,panes=0
  const line={x:172,z:-61,dx:.8,dz:-.6,length:384}
  for(const theme of ['alpine','badlands','ice'])for(const detail of [0,1,2])
    for(const model of [cab,saloon,truck]) {
      const w=new Works()
      railStock(w,theme,detail,model)
      const {pos,norm,uv}=w.g
      const failures=new Set()
      const facing=model===cab ? -1 : 1
      orient(matrix,0,line,{x:-112,z:8,y:-416,facing,slope:0,model})
      let end=-Infinity,start=Infinity,top=-Infinity,base=Infinity,half=0
      let windows=0,inside=Infinity,outside=-Infinity
      for(let i=0;i<pos.length;i+=3){
        const a=pos[i],b=pos[i+1],c=pos[i+2]
        const x=matrix[0]*a+matrix[8]*c,z=matrix[2]*a+matrix[10]*c
        const run=(x*line.dx+z*line.dz)*facing
        const side=(z*line.dx-x*line.dz)*facing
        if(!near(run,model===truck?a:c,1e-5)||!near(side,model===truck?c:-a,1e-5))
          failures.add('body basis')
        start=Math.min(start,run);end=Math.max(end,run)
        top=Math.max(top,b);base=Math.min(base,b)
        half=Math.max(half,Math.abs(side))
        const j=2*i/3
        if(uv[j]<0&&uv[j]>-.25&&uv[j+1]<=-10&&uv[j+1]>=-11){
          if(Math.abs(a)<2.1||Math.abs(norm[i])<.99999)failures.add('glass axes')
          inside=Math.min(inside,c)
          outside=Math.max(outside,c)
          windows++
        }
      }
      if(model!==truck) {
        if(!near(start,-11,1e-5)||!near(end,11,1e-5))failures.add('couplers')
        if(windows<16||outside-inside<10)failures.add('glazing width')
      } else if(!near(base,0,.001))failures.add('bogie contact')
      if(half>2.75||base<-.001||top>5.7)failures.add('clearance')
      if(failures.size)console.log('stock',theme,detail,model,fmt([start,end,base,top,half,inside,outside]),[...failures])
      bad+=failures.size; bodies++;panes+=windows
    }
  console.log('runtime stock assemblies',bodies,'signed glass vertices',panes)
}
stockCheck()
function portCheck(line,name) {
  const {trains,lanes}=portService(line),errors=new Set()
  const test=(ok,reason)=>{if(!ok)errors.add(reason)}
  const service=trains[0].cycle
  const stops=[-145,-123,-101,-79]
  test(lanes.length===0&&trains.length===2,'service count')
  test(near(Math.hypot(line.dx,line.dz),1),'track basis')
  const L=line.length
  for(const train of trains) {
    const {offset,duration,cycle,wait}=train
    test(wait>=20&&near(cycle,service),'clock or dwell')
    const frame=t=>{
      const cars=[],bogies=[]
      train.sample(t,-156,L,p=>cars.push(p),p=>bogies.push(p))
      test(cars.length===4&&bogies.length===8,'partial train')
      test(cars[0].brake+cars[3].brake===1,'cab markers')
      const mid=train.center(t)
      test(mid>=-112-1e-6&&mid<=L-64+1e-6,'overrun')
      for(const [i,p] of cars.entries()) {
        test(near(p.x,mid-33+22*i),'pitch')
        test(p.z===train.s*8&&p.y===line.y&&p.slope===0,'rail seating')
        test(p.model===(i===0||i===3 ? cab : saloon),'stock')
        test((p.brake===0||p.brake===1)&&p.facing===(i===0?-1:1),'cab')
        orient(matrix,0,line,p)
        const dx=matrix[12]-line.x,dz=matrix[14]-line.z
        test(near(dx*line.dx+dz*line.dz,p.x,.05)&&
          near(dz*line.dx-dx*line.dz,p.z,.05)&&near(matrix[13],line.y,.005),'gate transform')
        for(const j of [-1,1]){
          const b=bogies[2*i+(j===1?1:0)]
          test(near(b.x-p.x,j*7.08)&&near(b.y,line.y)&&b.z===p.z&&b.number===i,'bogie pose')
          test(near(Math.abs(b.z)+2.7225,10.7225)&&Math.abs(b.z)+2.7225<10.81,'edge')
          if(near(mid,-112)) {
            const door=p.x+j*5.324
            test(near(p.x,stops[i])&&door>-165&&door< -57,'door seating')
          }
        }
        p1samples++
      }
    }
    for(const sign of [-1,1]) {
      const a=offset+sign*wait*.5, b=a+duration
      frame(a);frame(b)
      test(near(train.center(a),-112),'lost station dwell')
      const center=train.center(b)
      test(near(center-44,L-108)&&near(center+44,L-20),'outside shield')
    }
    for(let j=-120;j<=480;j++) {
      const t=offset+cycle*j/480
      frame(t)
      const v=(train.center(t+.001)-train.center(t-.001))*500
      const lead=t>=offset&&t<offset+duration ? 1 : -1
      test(Math.abs(v)<47.001,'speed')
      test(v*lead>-.001||Math.abs(v)<.001,'wrong-way motion')
    }
  }
  let opposing=0
  for(let i=0;i<721;i++) {
    const t=service*i/721
    const [u,v]=trains.map(train=>train.center(t+.01)-train.center(t-.01))
    if(u*v<-.000001)opposing++
    test(u*v<.000001,'parallel motion')
  }
  test(opposing>40,'no passing train')
  console.log('P1',name,'length',L,'cycle',+service.toFixed(2),'opposing',opposing,'issues',[...errors])
  bad+=errors.size;p1++
}
function check(line,name) {
  const plan=timetable(line,ordinal++), {grade,lanes}=plan, L=line.length
  const errors=new Set()
  const test=(ok,reason)=>{if(!ok)errors.add(reason)}
  const pose=p=>{
    orient(matrix,0,line,p)
    test(matrix.every(Number.isFinite),'invalid matrix')
    test(near(matrix[12],line.x+p.x*line.dx-p.z*line.dz,.05)&&
      near(matrix[14],line.z+p.x*line.dz+p.z*line.dx,.05)&&near(matrix[13],p.y,.01),'placement')
    const dot=(a,b)=>matrix[a]*matrix[b]+matrix[a+1]*matrix[b+1]+matrix[a+2]*matrix[b+2]
    for(const axis of [0,4,8]) for(const other of [0,4,8])
      test(near(dot(axis,other),+(axis===other),2e-6),'scale or skew')
    const k=p.model<platen ? 8 : 0
    test((matrix[k]*line.dx+matrix[k+2]*line.dz)*p.facing>.98,'facing')
    observed++
  }
  let clearance=Infinity, wheel=0, rail=0, gap=0, mismatch=0, sprung=0
  for (const lane of lanes) {
    const {road,offset,cycle,origin,end}=lane
    for (const j of [-1,0,2]) {
      let prev=-Infinity
      // Compare vehicle and platen surfaces on every part of the stroke,
      // including the first and last wheel crossing each sill.
      const samples=[]
      for (let i=0;i<=107;i++) {
        const q=i/107
        samples.push(-lane.before*q,road.duration*q,road.duration+lane.after*q)
        samples.push(lane.clear*q,road.duration-lane.clear*q)
      }
      for(const age of [...new Set(samples)].sort((a,b)=>a-b)) {
        const p=lane.vehicle(j,age), time=offset+j*cycle+age
        pose(p)
        const [l,w,h]=p.model<pickup ? spec[p.model] : campSpec[p.model-pickup]
        const wheels=p.model<pickup ? axles[p.model] : campAxles[p.model-pickup]
        test(p.z===lane.side && p.facing===Math.sign(p.z),'lane')
        test(l<=8&&w<=3.48&&h<=3.85,'platen loading gauge')
        test(p.wheel>=prev-1e-6,'wheel rewind')
        prev=p.wheel
        const a=lane.platform(origin,time), b=lane.platform(end,time)
        for (const platform of [a,b]) {
          test(platform.z===p.z,'wrong bay hand')
          const dx=Math.abs(p.x-platform.x)
          if(dx<4.766+l/2) {
            mismatch=Math.max(mismatch,Math.abs(p.y-platform.y))
            test(near(p.y,platform.y,1e-5),'lift mismatch')
          }
        }
        if(age<0 || age>road.duration) {
          const at=age<0 ? origin : end
          const q=at ? L-p.x : p.x
          test(q>=streetMouth-1e-5 && q<=liftX+1e-5,'outside street')
          if(!near(q,liftX))test(near(p.y,line.level[at]),'street elevation')
          if(near(q,streetMouth))test(q-l/2> -33.78,'back wall')
        } else {
          for(const u of wheels) {
            const dx=p.facing*u/Math.hypot(1,p.slope)
            wheel=Math.max(wheel,Math.abs(p.y+p.slope*dx-grade.y(p.x+dx)))
          }
        }
        if(age-cycle>=-lane.before) {
          const next=lane.vehicle(j+1,age-cycle)
          const length=next.model<pickup ? spec[next.model][0] : campSpec[next.model-pickup][0]
          clearance=Math.min(clearance,(p.x-next.x)*p.facing-(length+l)/2)
        }
      }
    }
    roads++
  }
  for(const train of plan.trains) {
    for(let j=0;j<=224;j++) {
      const cars=[], trucks=[]
      train.sample(train.offset+train.cycle*j/224,-45,L+45,p=>cars.push(p),p=>trucks.push(p))
      test(cars.length===4,'split consist')
      test(trucks.length===8,'missing running gear')
      test(cars[0].brake+cars[3].brake===1,'cab markers')
      for(const [i,b] of trucks.entries()) {
        pose(b)
        const p=cars[Math.floor(i/2)]
        test(b.model===truck && b.number===p.number && b.z===p.z,'wrong bogie')
        test(near(grade.arc(b.x)-grade.arc(p.x),i%2 ? 7.08 : -7.08),'kingpin')
        for(const x of [-1.13,1.13]) {
          const u=x/Math.hypot(1,b.slope)
          rail=Math.max(rail,Math.abs(b.y+14+b.slope*u-grade.y(b.x+u)))
          sprung=Math.max(sprung,Math.abs(b.y+b.slope*u-p.y-p.slope*(b.x+u-p.x)))
        }
      }
      for (const [i,p] of cars.entries()) {
        pose(p)
        test(p.z===train.s*8 && p.facing===(i===0 ? -1 : 1),'train heading')
        test(p.model===(i===0||i===3 ? cab : saloon),'car order')
        if(i) {
          const prev=cars[i-1]
          const tip=(u,s)=>u.x+11*s/Math.hypot(1,u.slope)
          const a=tip(prev,1),b=tip(p,-1)
          gap=Math.max(gap,Math.hypot(a-b,prev.y+(a-prev.x)*prev.slope-p.y-(b-p.x)*p.slope))
        }
      }
      if(j===0||j===224)test(near(cars[0].x,noseStop),'landward stop')
      if(j===112)test(near(cars[3].x,L-noseStop),'seaward stop')
    }
    trains++
  }
  // A restricted camera sweep must produce the same vehicles as the
  // exhaustive schedule, without reconstructing a route's whole queue.
  for(const time of [-23.91,0,12.42,132.2,22277.1]) {
    const span=(a,b)=>{
      const keys=[]
      plan.sample(time,a,b,p=>{
        if(p.x<a||p.x>b)return
        keys.push(fmt([p.x,p.y,p.z,p.number,p.model]))
      })
      return keys.sort()
    }
    const full=span(-40,L+40)
    for(const center of [0,L*.168,L*.53,L]) {
      const a=center-1150,b=center+1150
      const actual=span(a,b)
      const expected=full.filter(s=>{const x=+s.split(',')[0];return x>=a&&x<=b})
      test(JSON.stringify(actual)===JSON.stringify(expected),'range cut')
    }
  }
  test(clearance>0,'following clearance')
  test(wheel<.047,'steering seat')
  test(rail<.003,'rail seat')
  test(sprung<.23,'suspension travel')
  test(gap<.048,'coupling')
  maxDeck=Math.max(maxDeck,wheel)
  maxRail=Math.max(maxRail,rail)
  maxGap=Math.max(maxGap,gap)
  console.log(name,'mode',line.mode,'km',+(L/1000).toFixed(2),'platform error, road, rail, joints m',
    fmt([mismatch,wheel,rail,gap]),'suspension m',+sprung.toFixed(4),
    'minimum gap m',+clearance.toFixed(2),'issues',[...errors])
  bad+=errors.size; tested++
}
for (const [j,mode] of [1,2,3,2].entries()) {
  const profile=Array.from({length:33},(_,i)=>156+Math.max(0,Math.min(1,(i-3)/26))*38)
  const a=j*1.792
  check({x:62,z:-275,dx:Math.cos(a),dz:Math.sin(a),length:2356,level:[81,34],
    profile,mode,purpose:[7,5,6,2][j],from:2,to:5},'fixture-'+j)
}
for(const [j,length] of [280,704.375,1576,3585.812].entries()) {
  const angle=1.612*j
  portCheck({x:810-j*410,y:523.11+j*47,z:-1907.03,dx:Math.cos(angle),dz:Math.sin(angle),length},'fixture-'+j)
}
function read(file) {
  if(statSync(file).isDirectory()) {
    for(const f of readdirSync(file))if(f.endsWith('.json'))read(join(file,f))
    return
  }
  const data=JSON.parse(readFileSync(file))
  const c=data.capital??data.site?.capital??data
  if(c.gate){
    const express=portRail(c)
    if(express) {
      portCheck(express,file)
      realPlans++
    }
  }
  if(!c.trunks&&!airport)return
  const roads=airport?airport(c).roads:[]
  for(const [index,route] of [...lines(c),...roads].entries()){
    check(route,file+'-'+index)
    realPlans++
  }
}
for(const arg of process.argv.slice(2))read(arg)
if(process.argv.length>2 && !realPlans){console.log('no real route supplied');bad++}
console.log('routes',tested,'lanes',roads,'trainsets',trains,'samples',observed,
  'max road, rail, joint',fmt([maxDeck,maxRail,maxGap]),'P1 services',p1,'P1 cars sampled',p1samples,'problems',bad)
if (bad && process.env.STRICT!=='0')process.exitCode=1
