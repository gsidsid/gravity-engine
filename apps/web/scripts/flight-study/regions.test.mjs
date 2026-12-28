import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {recordRegions} from './regions-page.mjs'
import {regionReport,regionVariant} from './regions-report.mjs'
import {expose} from './regions-source.mjs'

test('expose only an identified fixture without changing the called receiver',()=>{
  const code=`const l={get plants(){return g?.patches??[]}};
    w?.update(x,y,z,c.getDirection(h),d,s,t);
    q.advance(x,z,Math.min(6,1+q.waiting/60));
    ({auditPlants:l?.plants})`
  const {source,extra}=expose(code)
  assert.deepEqual(extra,{woods:true,clumps:true})
  const g={patches:[1,2]},q={waiting:60,advance(a,b,n){assert.equal(this,q);assert.equal(n,2)}}
  const w={update(){assert.equal(this,w)}}
  const got=runInNewContext(source,{g,w,q,x:1,y:2,z:3,h:4,d:5,s:6,t:7,c:{getDirection:h=>h},
    __regions:{owner:(k,obj)=>obj}})
  assert.equal(got.auditPlants,g.patches)
  assert.equal(got.auditRegionLand.auditRegionPlants,g)
  assert.throws(()=>expose(code+code),/found 2/)
  assert.throws(()=>expose('unrelated'),/found 0/)
  assert.throws(()=>regionVariant('fantasy-blank'),/Unknown/)
})

function experiment(draw){
  let now=0
  const variants=['','plants','lawn','woods','clumps','contact','tiles',''].map(k=>
    regionVariant(!k?draw:draw==='blank'?k+'-blank':k))
  const window={Worker:class{
    set onmessage(f){this.callback=f}
    deliver(data){this.callback?.({data})}
  }}
  const trace={arms:variants.map(v=>v.draw),errors:[]}
  runInNewContext('('+recordRegions.toString()+')(variants)',{window,variants,performance:{now:()=>now}})
  const hook=window.__regions
  const worker=new window.Worker('http://localhost/assets/pasture.worker-abc.js')
  const got=function({data}){assert.equal(this,worker);now+=data}
  worker.onmessage=got
  assert.equal(worker.onmessage,got)
  const wild=hook.owner('woods',{update(){now+=4}})
  const beds=hook.owner('clumps',{advance(){now++},show(){now++}})
  const growth={turf:{update(){now+=5}},update(){wild.update();beds.advance();beds.show();this.turf.update()}}
  const land={auditRegionPlants:growth,terrain:{tiles:{update(){now+=7}}},
    follow(){this.terrain.tiles.update()},update(){growth.update()},setDetail(){now+=3}}
  const surface={update(){land.setDetail();land.follow();land.update()}}
  const frame={surface,planetScene:{auditRegionLand:land}}
  hook.observe(frame,trace)
  hook.observe(frame,trace)
  const logs=variants.map(({draw:arm},sequence)=>{
    const log={sequence,frames:[],steps:1,mode:'timed',timed:true,done:true,errors:[],route:{yaw:0,pitch:0},
      launch:{},origin:{},timing:{n:1,elapsed:30,fps:1000/30}}
    for(const index of [0,1]){
      const changed=Number(arm==='blank')
      const cut={arm,calls:1,indices:3,changed,work:3*changed,bypasses:0,groups:{plants:[1,3,changed,3*changed]}}
      if(index)worker.deliver(2)
      hook.begin(log,cut)
      surface.update()
      hook.end()
      log.frames.push({cut,index,render:[1280,720],focus:[0,0],eye:[1,2,3],t:1,level:2,range:10,altitude:30,fov:.8,
        view:Array(16).fill(0),dt:30,cpu:25,began:0,ms:25,woods:{ms:1,grown:index}})
      Object.assign(cut,{began:22,ended:25})
    }
    return log
  })
  worker.onmessage=null
  assert.equal(worker.onmessage,null)
  return {logs,variants,trace}
}

for(const draw of ['stock','blank'])test(draw+' keeps all worker deliveries, restores each step zero and brackets interventions',()=>{
  const {logs,variants,trace}=experiment(draw)
  const report=regionReport(logs,variants,trace)
  assert.deepEqual(report.errors,[])
  assert.ok(logs.every(l=>l.frames[0].cut.regions.calls.chart[1]===21))
  assert.deepEqual(report.rows.map(r=>r.chartMs),[21,10,16,17,19,18,14,21])
  assert.ok(report.rows.every(r=>r.callbacks===2&&r.gap['worker.pasture'].n===1))
  assert.equal(report.rows[1].delta.chartMs.mix,11)
  logs[1].frames[1].cut.regions.calls.plants[3]=0
  assert.match(regionReport(logs,variants,trace).errors.join(),/suppression/)
})
