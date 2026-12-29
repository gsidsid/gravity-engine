// Hosted Node 24. Use the standard capital loader and the actual survey.
// THEMES=alpine node tools/capital/dispatch/checkRailSurvey.mjs seatplan/live.json
import { readFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
const { streetPlan }=await library('projectors/plan.ts')
const { airColumn,activeColumn }=await library('glazing/air.ts')
const { RailSurvey }=await library('roadlights/railSurvey.ts')
const { mastSchedule }=await library('roadlights/survey.ts')
const { route,first,pitch }=await library('../urban/motorways/timetable.ts')
const { orbits }=await library('orbits/survey.ts')
const { exchange }=await library('orbits/alignment.ts')
const { reach }=await library('lifts/survey.ts')
const { abs,max,min,hypot }=Math
const examples=[
  {shot:290,car:[9842.6674379,553.014,7697.1969828],eyes:[
    [9836.5684248,554.4782443,7696.8227895],[9843.7924474,554.9350307,7691.7748992]]},
  {shot:272,car:[8635.2633087,360.014,6454.1953415],eyes:[
    [8637.4522463,361.3809243,6448.4903846],[8629.8629359,361.8073507,6452.9703473],
    [8638.3049179,361.2174327,6457.5868162]]},
  {shot:214,car:[-10450.0128613,828.014,-1585.6638562],eyes:[
    [-10447.0419412,830.5590748,-1590.5863197],[-10447.944587,830.2219788,-1580.5426826],
    [-10445.7557849,830.2556884,-1586.3552552]]},
]
const flags=new Map()
function check(condition,kind,...detail){
  if(!condition&&!flags.has(kind))flags.set(kind,detail)
}
const eye=([x,y,z])=>({x,y,z})
const truncate=x=>+x.toFixed(5)
function local(p,[x,y,z]){
  const t=(x-p.a)*p.tx+(z-p.b)*p.tz
  const d=(z-p.b)*p.tx-(x-p.a)*p.tz
  return {t,d,dist:hypot(d,y-p.y,max(0,-t,t-p.len))}
}
function inspect(raw){
  const city=streetPlan(raw.capital??raw),region=city.gate[6],theme=['alpine','badlands','ice'][region]
  const {shot,car,eyes}=examples[region]
  const lights=mastSchedule(city),roads=[...lights.keys()].map(r=>route(city,r))
  const {joins}=orbits(city)
  const scene={}
  let release
  const root={getScene:()=>scene,isEnabled:()=>true,onDisposeObservable:{addOnce:cb=>release=cb}}
  const column=airColumn(root,city.gate[2]-city.gate[3],theme,city.wards,city)
  const rails=column.rails,storage=rails.rows
  const stats={theme,shot,queries:0,rows:0,joins:0,terminals:0,edges:0,poles:0,low:0,maxPoleError:0,maxJoinError:0,maxScaleError:0}
  check(storage instanceof Float32Array&&storage.length===96,'stride')
  function read(p,empty=false){
    column.update(eye(p))
    const {rows,count}=rails
    check(rows===storage&&count>=0&&count<=8&&rows.every(Number.isFinite),'buffer')
    check(!rows.subarray(count*12).some(Boolean),'uncleared buffer')
    check(empty?count===0:count>0,'presence',p,count)
    stats.queries++
    const pieces=[]
    for(let i=0;i<count;i++){
      const [a,y,b,w,c,h,d,station,missing,post,side,scale]=rows.subarray(i*12,i*12+12)
      const len=hypot(c-a,d-b),tx=(c-a)/len,tz=(d-b)/len
      const row={a,b,y,c,d,w,len,station,tx,tz,missing,post,scale}
      check(len>.001&&len<55&&y===h&&w>8&&w<=12.381,'geometry',row)
      check(station>=0&&[-1,0,1].includes(missing)&&side===0&&(post===-1000||post>=0&&post<=len+.004),'slots',row)
      check(abs(w/12.38-abs(scale))<.00001,'post scale',row)
      row.dist=local(row,p).dist
      if(i)check(pieces[0].dist<=row.dist+.004,'rank',pieces[0],row,p)
      pieces.push(row)
      stats.rows++
    }
    const sorted=[...pieces].sort((a,b)=>a.station-b.station)
    for(let i=1;i<sorted.length;i++){
      const a=sorted[i-1],b=sorted[i]
      const gap=max(abs(b.station-a.station-a.len),hypot(a.c-b.a,a.d-b.b,a.y-b.y))
      stats.maxJoinError=max(stats.maxJoinError,gap)
      check(gap<.005,'broken continuation',a,b,gap)
    }
    return pieces
  }
  function mast(row){
    return [row.a+row.tx*row.post,row.y,row.b+row.tz*row.post]
  }
  function nearPost(p,rows){
    if(p.post<0)return Infinity
    const [x,y,z]=mast(p)
    let d=Infinity
    for(const t of rows){
      const distance=hypot(t.x-x,t.y-y,t.z-z)
      if(distance<.004)check(abs(p.scale-(t.low?-t.stretch:t.stretch))<.00001,'shaft height and shear',p,t)
      d=min(distance,d)
    }
    return d
  }
  // Locate the vehicle from the production route survey, independently
  // of the reflection index and of every camera heading.
  let score=Infinity,selected
  for(const path of roads)for(let i=1;i<path.road.length;i++){
    const [x,y,z]=path.road[i-1],[u,,v]=path.road[i],length=hypot(u-x,v-z)
    const across=(car[0]-x)*path.s+(car[2]-z)*path.c
    const k=(car[0]-x)*path.c-(car[2]-z)*path.s
    const t=k/((u-x)*path.c-(v-z)*path.s)
    if(t<0||t>1)continue
    const offset=across-t*((u-x)*path.s+(v-z)*path.c)
    const lane=min(...[0,1,2].map(n=>abs(abs(offset)-first-n*pitch)))
    const rank=lane+abs(y+.014-car[1])*10
    if(rank<score){score=rank;selected={path,i,t,offset,station:path.intervals[i-1]+length*t}}
  }
  if(!selected||score>.02)throw Error(theme+' camera not registered '+score)
  const {path,offset,station}=selected,all=lights.get(path.road).flat()
  const nearest=all.reduce((a,b)=>abs(b.station-station)<abs(a.station-station)?b:a)
  for(const camera of eyes.concat([car])){
    const pieces=read(camera)
    check(activeColumn(scene)?.rails===rails,'column wiring',camera)
    const hit=pieces.find(row=>{const q=local(row,car);return q.t>=-.006&&q.t<=row.len+.006})
    check(!!hit,'lost receiver',camera,pieces)
    if(!hit)continue
    const q=local(hit,car)
    check(abs(q.d*12.38/hit.w-offset)<.006,'lane registration',hit,offset,q)
    const bulbs=pieces.filter(q=>q.post>=0)
    for(const lamp of bulbs)check(nearPost(lamp,all)<.004,'invented light',lamp)
    const poleError=min(...bulbs.map(p=>nearPost(p,[nearest])))
    check(poleError<.004,'nearest lamp lost',poleError,nearest,camera)
    const signs=[-1,1].map(side=>truncate(abs(side*hit.w-q.d)))
    console.log('camera',theme,shot,camera,{rows:pieces.length,ward:path.road[0][3],lane:truncate(offset),
      lateral:truncate(q.d),outerRails:signs,nearestPole:mast(bulbs.find(q=>nearPost(q,[nearest])<.004)??hit).map(truncate)})
  }
  // The whole-city fixture includes exactly the skew, shallow and
  // double-mast support bays used by the current street renderer.
  for(const path of roads){
    const {road,intervals,lifts,c,s}=path
    for(const q of lights.get(road).flat()){
      const row=read([q.x,q.y+1.45,q.z]).filter(r=>r.post>=0)
      const error=min(...row.map(r=>nearPost(r,[q])))
      stats.poles++
      if(q.low)stats.low++
      stats.maxPoleError=max(stats.maxPoleError,error)
      check(error<.004,'missing socket',q,error)
    }
    if(lifts)for(const finish of [false,true]){
      const [x,y,z]=finish?road.at(-1):road[0]
      const f=finish?-1:1
      const picks=read([x+c*f*(reach+.15),y+1.26,z-s*f*(reach+.15)])
      const expected=finish?path.length-reach:reach
      const error=min(...picks.map(p=>abs(p.station+(finish?p.len:0)-expected)))
      check(error<.005,'landing cut',expected,picks)
      stats.terminals++
    }
    for(let i=1;i<road.length;i++){
      const [x,y,z]=road[i-1],[u,,v]=road[i],size=intervals[i]-intervals[i-1]
      const t=(u-x)/size,h=(v-z)/size
      const pos=(dist,d=0)=>[x+dist*t+s*d,y+1.49,z+dist*h+c*d]
      const link=joins.get(road)?.get(i)
      if(link){
        for(const delta of [-.021,.021])for(const f of [-1,1]){
          const p=read(pos(size*.5+f*(exchange*.5+delta)))[0]
          check(p?.missing===(delta>0?0:Math.sign(link.hand)),'opening',p,link.hand,delta)
          stats.joins++
        }
      }
      // Check an actual road-edge eye at either end of the carriageway.
      if(i!==1&&i!==road.length-1&&!(i%9===0))continue
      if(size<24)continue
      for(const d of [-13.18,13.18]){
        const p=pos(size*.5,d),rows=read(p)
        const reference=Math.abs(d)*(t*c-h*s)
        const err=min(...rows.map(r=>abs(local(r,p).dist-hypot(reference,1.49))))
        check(err<.012,'road edge',p,rows[0])
        stats.maxScaleError=max(stats.maxScaleError,err)
        stats.edges++
      }
    }
  }
  read([car[0],car[1]+3000,car[2]],true)
  read([500000,0,-500000],true)
  read(eyes[0])
  release()
  check(activeColumn(scene)===undefined,'disposed root')
  column.dispose()
  const none=new RailSurvey()
  none.update(eye(car))
  check(none.count===0&&!none.rows.some(Boolean),'legacy city')
  check(stats.queries>eyes.length&&stats.poles>0&&stats.edges>0,'coverage')
  console.log(stats)
}
for(const path of process.argv.length>2?process.argv.slice(2):['seatplan/live.json']){
  inspect(JSON.parse(readFileSync(path,'utf8')))
}
console.log({flags:flags.size,examples:[...flags.entries()].slice(0,14)})
if(flags.size)process.exitCode=1
