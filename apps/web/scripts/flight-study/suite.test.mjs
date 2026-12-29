import {test} from 'node:test'
import assert from 'node:assert/strict'
import {standard,framing,programme,speeds,worldPath,matrixPoint,optics} from './suite-plan.mjs'
import {intervals,crossover,scoreCell,matchCell,auditLaunch,recovery} from './suite-score.mjs'
import {inject} from './suite.mjs'

test('cross every atmospheric lens with rest, cruise and a very fast traverse',()=>{
  for(const site of Object.keys(standard)){
    const o=programme(site,{suite:'full'})
    assert.equal(new Set(o.schedule.map(c=>c.id)).size,o.schedule.length)
    if(o.mission.space){assert(o.schedule.some(c=>c.view==='return'));continue}
    for(const v of optics)for(const speed of speeds){
      assert(o.schedule.some(c=>c.view===v&&c.speed===speed&&c.route==='low'))
    }
    assert(o.schedule.some(c=>c.route==='high'&&c.speed===535))
    const zoom=Array.from({length:o.steps+1},(_,i)=>framing('zoom',i/o.steps,.38))
    assert.deepEqual([0,16,32,48,64].map(i=>zoom[i].level),[2,3,1.72,2.73,2])
    assert.equal(framing('overhead',0,.38).level,framing('far',0,.38).level)
    assert.notEqual(framing('overhead',0,.38).beta,framing('far',0,.38).beta)
  }
})
test('one corridor, one midpoint and exact horizontal speed at both sample counts',()=>{
  for(const steps of [8,24,64,120]){
    const o=programme('alpine',{steps})
    const paths=worldPath(o,{sounding:{base:{}},soundingAt:()=>150},{air:{environment:{offset_m:[5,8]}}})
    for(const c of o.schedule){
      if(c.route==='launch')continue
      const middle=matrixPoint(o,c,paths,steps/2)
      assert(Math.abs(middle.east-5)<1e-8)
      const a=matrixPoint(o,c,paths,0),b=matrixPoint(o,c,paths,steps)
      assert(Math.abs((b.east-a.east)*30/steps-c.speed)<1e-8)
      assert.equal(middle.altitude,c.route==='high'?1995:195)
    }
  }
})
test('every short forest or city sweep surveys the same corridor, then crops at the common midpoint',()=>{
  for(const site of ['forest','dune','spaceport','dustport'])for(const steps of [8,48,64,160]){
    const o=programme(site,{steps,suite:'full',levels:[2.187,2.931]})
    const paths=worldPath(o,{},{},null,({steps,speed})=>{
      assert.equal(steps,160)
      assert.equal(speed,535)
      return {points:Array.from({length:161},(_,i)=>({east:i*535/30,south:-11,ground:0,altitude:48})),length:160*535/30}
    },()=>({evidence:{street:true}}))
    for(const speed of speeds){
      const c=o.schedule.find(q=>q.view==='at2187'&&q.speed===speed)
      assert.equal(framing(c.view,.25,.38).level,2.187)
      assert.equal(matrixPoint(o,c,paths,steps/2).east,80*535/30)
      if(speed){
        const brake=o.schedule.find(q=>q.view==='brake'&&q.speed===speed)
        assert.equal(matrixPoint(o,brake,paths,0).speed,speed)
        const stop=matrixPoint(o,brake,paths,steps/2)
        assert.equal(stop.speed,0)
        assert.deepEqual(stop,matrixPoint(o,brake,paths,steps))
      }
    }
  }
  for(const levels of [[2,2],[4.641],[.999],[1.7777],[NaN]])
    assert.throws(()=>programme('forest',{levels}))
})

test('readiness gaps track actual elapsed time separately from prefetch and incomplete end states',()=>{
  const r=recovery([true,false,false,true,true,false].map((ready,i)=>({ms:[0,20,40,152,166,201][i],ready,
    mode:'track',uiMode:i===1?'pilot':'track',tiles:{stale:true,wanted:12-i}})))
  assert.deepEqual(r,{frames:3,ms:132,first:1,longest:2,stable:0,episodes:2,unfinished:true,streaming:6,uiLag:1,backlog:12})
  assert.equal(recovery([{ms:0}]),null)
})

test('street subset keeps independent 640 metre obstruction checks',()=>{
  const o=programme('spaceport',{steps:16,select:['street-follow-100']})
  const paths=worldPath(o,{},{},null,()=>assert.fail(),params=>{
    assert.deepEqual(params,{site:'city',speed:160,steps:120,rate:30})
    return {evidence:{street:true},yaw:0,length:640,points:Array.from({length:121},(_,i)=>({east:640*i/120,south:0,altitude:50,ground:5}))}
  })
  const p=matrixPoint(o,o.schedule[0],paths,8)
  assert.equal(p.east,320)
})
test('reject unidentified and incomplete runs or hardware changes',()=>{
  for(const invalid of [{steps:0},{steps:9},{rate:40},{passes:0},{select:['not-a-case']},{film:-1}])
    assert.throws(()=>programme('forest',invalid))
  assert.throws(()=>programme('invented'))
  const o=programme('ocean')
  assert.equal(o.mission.actual,'meadow')
  assert(auditLaunch(o,{options:o},{launch:{mission:'ocean'}}).includes('Unexpected mission, location or display'))
  assert(auditLaunch(o,{options:o},{launch:{mission:'ocean'}}).includes('Timing requires a foreground GPU'))
  for(const field of ['lensDiagnostic','landingDiagnostic']){
    const issue='Instrumented terrain run, ineligible for timing'
    assert(auditLaunch(o,{options:o},{[field]:true}).includes(issue))
    assert(!auditLaunch({...o,film:8},{options:o},{[field]:true}).includes(issue))
  }
  assert.throws(()=>intervals([16,0]))
  for(const screen of [true,false]){
    const p=programme('forest',{screen,passes:2})
    assert.equal(p.schedule[0].id,p.schedule.at(-1).id)
    const code=inject(p)
    assert.doesNotThrow(()=>new Function(code))
    assert.equal(code.includes('beginTransformFeedback'),screen)
  }
})
test('equal average throughput exposes a hitch in elapsed late time',()=>{
  const flat=intervals([30,30,30,30]),hitch=intervals([10,10,10,90])
  assert.equal(flat.fps,hitch.fps)
  assert.equal(flat.at30.fractionLate,0)
  assert(hitch.at30.fractionLate>.47)
  assert.equal(hitch.p95,90)
  assert.equal(hitch.at30.longestRunMs,90)
})
test('both orders, material effect, same-build noise and tail protection',()=>{
  const blocks=(times,arms='ABBA')=>times.map((v,i)=>({arm:arms[i],costs:intervals(typeof v==='number'?[v,v,v]:v)}))
  assert.equal(crossover(blocks([40,30,30,40])).status,'faster')
  assert.equal(crossover(blocks([30,40,40,30],'BAAB')).status,'faster')
  assert.equal(crossover(blocks([30,40,40,30])).status,'slower')
  assert.equal(crossover(blocks([40,32,55,50])).status,'inconclusive')
  assert.equal(crossover(blocks([40,18,18,200])).status,'inconclusive')
  assert(crossover(blocks([40,18,18,200])).noisy)
  assert.equal(crossover(blocks([41,40,40,41])).status,'inconclusive')
  assert.equal(crossover(blocks([40,[10,10,60],[10,10,60],40])).status,'mixed')
  assert.throws(()=>crossover(blocks([40,32,32])))
  assert.throws(()=>crossover(blocks([30,40,40,30],'AABB')))
})
function goodCell(){
  const o=programme('raise',{select:['space-native-0'],steps:8})
  const c=o.schedule[0],run={launch:{time:0}}
  const frames=Array.from({length:9},(_,i)=>({
    i,ms:i*33,dt:i?33:null,cpu:5,turn:i,seconds:0,time:0,requested:2,level:2,band:'ship',position:[1160000,0,0],
    eye:[0,0,60],sun:[1,0,0],range:60,fov:.72,view:Array(16).fill(1),projection:Array(16).fill(1).with(5,1/Math.tan(.36)),
    mapped:true,mapInView:true,seat:0,orbit:0,mainCamera:true,skyPath:1,
    output:[1280,720],render:[1280,720],jitter:[0,0],phase:i,calls:50,ready:true,
  }))
  return {o,c,run,cell:{...c,viewProof:1,warm:{frames:16,ms:30,ready:true},frames}}
}
test('never compare different clocks, lenses, resolutions, poses or incomplete diagnostics',()=>{
  const {o,c,run,cell}=goodCell()
  assert(scoreCell(o,c,cell,run).eligible)
  assert.equal(matchCell(cell,structuredClone(cell)),undefined)
  for(const change of [{time:1},{fov:.3},{range:61},{position:[1,2,3]},{render:[600,400]},{view:Array(16).fill(2)}]){
    const altered=structuredClone(cell)
    Object.assign(altered.frames[4],change)
    assert(matchCell(cell,altered))
  }
  const diagnostic=scoreCell({...o,work:true},c,cell,run)
  assert(!diagnostic.eligible)
  assert(!diagnostic.costs)
  const broken=structuredClone(cell);broken.frames.splice(3,1)
  assert(scoreCell(o,c,broken,run).errors.length)
})

test('all rendered poses require affirmative readiness, including the final space frame',()=>{
  for(const value of [false,undefined]){
    const {o,c,run,cell}=goodCell()
    cell.frames.at(-1).ready=value
    const result=scoreCell(o,c,cell,run)
    assert.equal(result.eligible,false)
    assert.equal(result.notes.pending,1)
    assert.equal(result.examples.pending,8)
    if(value===false)assert(result.recovery.unfinished)
  }
})

test('local terrain remains required beyond level 3 only while contributing to the view',()=>{
  const at=(level,low)=>{
    const o=programme('forest',{select:['low-at'+Math.round(level*1000)+'-0'],levels:[level],steps:8})
    const c=o.schedule[0],{cell}=goodCell()
    const run={launch:{time:0,place:[0,0]},paths:{low:{length:100,pitch:.38,yaw:0,evidence:{roots:12},
      points:[-50,50].map(east=>({east,south:0,ground:0,altitude:42}))}}}
    Object.assign(cell,c)
    const range=5800*(1152000/5800)**((level-3)/.74),t=(level-3)/.75,fov=.82-.13*t*t*(3-2*t)
    for(const f of cell.frames)Object.assign(f,{requested:level,level,range,fov,pose:[0,42,0],focus:[0,0],altitude:42,
      projection:f.projection.with(5,1/Math.tan(fov/2)),bodyRadius:1000000,position:[1000042,0,0],globeShare:low?.4:1,
      active:low,low,scene:'alpine',chart:[0,0],observer:low?[0,45,0]:undefined,terrain:0,floor:0,
      lighting:low,shadows:low?'ready':'off',whole:low,tiles:{covered:low,focused:low,lensReady:low,stale:true}})
    return {cell,score:()=>scoreCell(o,c,cell,run)}
  }
  const local=at(3.03,true)
  assert(local.score().eligible) // background prefetch is allowed
  local.cell.frames[5].tiles.lensReady=false
  assert.equal(local.score().examples.missingDetail,5)
  assert(!local.score().eligible)
  assert(!at(3.12,false).score().eligible)
  const globe=at(3.127,false)
  assert(globe.score().eligible)
  globe.cell.frames[6].ready=false
  assert.equal(globe.score().examples.pending,6)
  assert(!globe.score().eligible)
  const visible=at(3.127,true)
  visible.cell.frames[2].shadows='pending'
  assert.equal(visible.score().examples.unfinishedScene,2)
  const blend=at(3.03,true)
  blend.cell.frames[1].mapped=false
  assert.equal(blend.score().examples.unmapped,1)
  blend.cell.frames[1].globeShare=0
  assert(blend.score().eligible,'full local fallback remains valid')
  assert.match(matchCell(blend.cell,at(3.03,true).cell),/changed at 1/)
  for(const mapped of [false,undefined]){
    const old=at(3.127,false)
    old.cell.frames[2].mapped=mapped
    assert.equal(old.score().examples.unmapped,2)
    assert(!old.score().eligible)
  }
})

test('a space camera can face away, but an absent visible map never counts as ready',()=>{
  const {o,c,run,cell}=goodCell()
  cell.frames[3].mapped=false
  assert.equal(scoreCell(o,c,cell,run).examples.unmapped,3)
  cell.frames[3].mapInView=false
  assert(scoreCell(o,c,cell,run).eligible)
})
