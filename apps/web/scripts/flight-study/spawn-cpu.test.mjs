import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {assetReader,spawnProfile} from './spawn-cpu-report.mjs'
import {fixtureMap,stripMapSources} from './spawn-map.mjs'

test('fixture maps recover original lines without inline source content or attributing inserted probes to the game',()=>{
  const build=mkdtempSync(join(tmpdir(),'spawn-map-'))
  try{
    const before='one()\n{\n  work()\n}\nend()'
    const after='inject()\none()\n{\n  changed()\n  work()\n}\nend()'
    const generated=fixtureMap(before,after,'../../src/sandbox/view/scene.ts')
    mkdirSync(join(build,'assets'))
    const asset=join(build,'assets','bundle.js')
    writeFileSync(asset,after)
    writeFileSync(asset+'.map',JSON.stringify(generated))
    stripMapSources(build)
    assert.ok(!('sourcesContent' in JSON.parse(readFileSync(asset+'.map','utf8'))))
    const host='http://127.0.0.1:2222',read=assetReader(build,host)
    const frame={url:host+'/assets/bundle.js',lineNumber:4,columnNumber:2}
    assert.equal(read(frame).original,'src/sandbox/view/scene.ts:3:3')
    assert.equal(read({...frame,lineNumber:3}).file,'src/sandbox/view/scene.ts.fixture')
    assert.equal(read({...frame,url:host+'/assets/../bundle.js'}),undefined)
    assert.equal(read({...frame,url:'http://remote/assets/bundle.js'}),undefined)
  }finally{rmSync(build,{recursive:true,force:true})}
})

function setup(){
  const origin=120e6
  const clock={target:'page',start:95,stop:265,
    before:{NavigationStart:120,Timestamp:120.092,ThreadTime:6},
    after:{NavigationStart:120,Timestamp:120.267,ThreadTime:6.09}}
  const log={mode:'spawn-cost',wall:{},errors:[],start:100,duration:160,cost:{active:{count:2}},
    frames:[100,180,260].map(t=>({ms:t+80,cut:{entered:t+20,chartStart:t+22,chartEnd:t+37,chartMs:15,
      began:t+45,ended:t+79}}))}
  const make=(id,functionName,children)=>({id,children,callFrame:{functionName,lineNumber:0,columnNumber:0}})
  const nodes=[make(1,'(root)',[2,3,4,5]),make(2,'(idle)'),make(3,'(garbage collector)'),
    make(4,'(program)'),make(5,'scene',[6]),make(6,'leaf')]
  const profile={startTime:origin+90000,endTime:origin+270000,nodes,samples:[],timeDeltas:[]}
  for(let t=91;t<=270;t++){
    const i=(t-100)%80
    profile.samples.push(t<100||t>=260?3:i<20?2:i<21?3:i<22?4:6)
    profile.timeDeltas.push(1000)
  }
  const read=f=>['scene','leaf'].includes(f.functionName)?
    {file:'x.ts',original:'x.ts:1:1',generated:'a.js:1:2'}:undefined
  const main={pid:40,tid:41}
  const events=[{...main,name:'thread_name',thread:'CrRendererMain'},
    {...main,name:'flight-cpu-start',ts:origin+95000},{...main,name:'flight-cpu-stop',ts:origin+265000},
    ...[40,41,55].flatMap(tid=>[120,200].map(t=>({...main,tid,name:'RunTask',ts:origin+t*1000,dur:60000,tdur:42000})))]
  return {profile,clock,events,log,run:()=>spawnProfile(log,profile,clock,read,events)}
}

test('only complete native intervals and renderer main tasks survive. Idle, GC, program and worker time stay separate',()=>{
  const {run}=setup()
  const {frames,groups:g,tasks}=run()
  assert.equal(frames,2)
  assert.deepEqual(g.all.classes,{idle:40,gc:2,program:2,script:116})
  assert.equal(g.all.samples,160)
  assert.equal(g.all.mapped,116)
  assert.equal(g.chart.script,30)
  assert.equal(g.scene.script,68)
  assert.equal(g.outside.script,0)
  assert.equal(g.prepare.wallMsPerFrame,10)
  assert.equal(g.chart.wallMsPerFrame,15)
  assert.deepEqual(g.chart.self,[['leaf x.ts:1:1',30]])
  assert.equal(g.chart.inclusive.length,2)
  assert.equal(tasks.cpuMs,84)
  assert.equal(tasks.tasks,2)
  assert.equal(tasks.byPhase.outside.outsideMs,40)
  assert.equal(tasks.byPhase.scene.insideMs,68)
})

test('reject wrong page, drift, missing samples, bad phases, mixed PID or TID and overlapping tasks',()=>{
  for(const alter of [
    f=>f.clock.target='worker',f=>f.clock.before.NavigationStart++,
    f=>f.profile.timeDeltas.pop(),f=>f.profile.samples.fill(2),
    f=>f.log.frames[0].cut.chartEnd++,f=>f.log.frames[0].cut.began=111,
    f=>f.events[1].pid++,f=>f.events[2].tid++,f=>f.events[0].thread='WebWorker',
    f=>f.events[2].ts+=6000,f=>f.events.push(f.events[5]),
  ]){
    const f=setup()
    alter(f)
    assert.throws(f.run)
  }
})
