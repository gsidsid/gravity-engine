import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {compareControl,controlError,markdown,readCampaigns} from './control-error.mjs'

const hash=i=>i.toString(16).padStart(64,'0')
const uuid=i=>'12345678-1234-4000-8000-'+String(i).padStart(12,'0')
function fixture(n=0,cpu='M4',scorerId=hash(1)){
  const d={cpu,cores:6,ram:24e9,platform:'darwin',version:'161',args:[],channel:'chromium',headed:true,
    gpu:'Apple Metal',viewport:{width:1280,height:720}}
  const site='city',id='native-entry'
  const launchKey={capacity:true,site,mode:id,duration:4000,query:'spaceport'}
  const rows=['A1','B1','B2','A2'].map((key,i)=>{
    const arm=key[0],fps=[50,25,25,40][i],at=1+n*100000+5000*i
    return {key,arm,buildId:hash(arm==='A'?10:20),ms:1000/fps,fps,startedAt:at,endedAt:at+4500,
      launchKey,foreground:true,runId:uuid(10*n+i),session:uuid(100+n),
      summary:{updates:fps*4,submissionsPerSecond:fps,duration:4000,at30:{missed:i},at60:{missed:5},
        zoom:{complete:true},metres:500},load:{version:'cpu-v4',node:'24',checksum:11,cores:6,
        before:{rate:fps,scheduling:1,busy:.1},after:{rate:40,busy:0},referenceStatus:'ok',
        reference:{cpu:1000/fps,light:2,fragment:1,vertex:2}}}
  })
  const device=['darwin',null,null,d.cpu,d.cores,d.ram,d.version,d.args,true,false,d.gpu]
  const data={kind:'live',device,scorerId,current:true,comparison:{provenance:'verified'},cells:[{site,id,status:'unresolved',rows}]}
  const measure={scorerId,rows:rows.map(({key,...r},i)=>structuredClone({...r,order:key,device:d,identity:hash(n*10+i),scorerId}))}
  return {name:'round'+n,data,measure}
}

test('only same binary repeats count, inverse rate and direct elapsed ratios have the right sign',()=>{
  const f=fixture(),[a,b,,d]=f.data.cells[0].rows
  d.load.reference.fragment=.5
  b.load.after.rate=100
  const report=controlError([f]),[outer,inner]=report.pairs
  assert.equal(outer.ratio,1.25)
  assert.equal(inner.ratio,1)
  assert.equal(outer.absMs,5)
  assert.equal(outer.checks['before.rate'].residual,1)
  assert.equal(outer.checks['post.cpu'].missMs,0)
  assert.ok(outer.checks['post.fragment'].degradation>0)
  const stats=report.strata[0].all
  assert.equal(stats['after.rate'].introduced,1)
  assert.equal(stats['before.rate'].removed,1)
  assert.equal(stats['post.fragment'].worse,1)
  a.load.during={processMsPerFrame:1000,otherCores:1}
  d.load.during={processMsPerFrame:1,otherCores:4}
  assert.deepEqual(compareControl(a,d).checks,outer.checks)
})

test('retain raw pairs when signals are absent or unmatched and never impute a zero',()=>{
  const f=fixture(),rows=f.data.cells[0].rows
  rows[0].load.referenceStatus='failed'
  rows[1].load.before.busy=1
  delete rows[1].load.before.rate
  const stats=controlError([f]).strata[0].all
  assert.equal(stats.raw.n,2)
  assert.equal(stats['before.rate'].n,1)
  assert.equal(stats['before.idle'].n,1)
  assert.equal(stats['post.cpu'].n,1)
  assert.equal(stats['post.cpu'].rawMedian,0)
  rows[1].load.version='different'
  delete rows[0].load
  assert.deepEqual(Object.keys(controlError([f]).strata[0].all),['raw'])
})

test('abort, missed slots and unfinished zoom remain visible and the other arm needs evidence',()=>{
  const f=fixture(),rows=f.data.cells[0].rows
  f.data.current=false
  f.data.cells[0].status='incomplete'
  rows[0]={arm:'A',key:'A1',error:'WebGL context lost'}
  f.measure.rows[0]={order:'A1',failure:'aborted'}
  rows[2].summary.zoom.complete=f.measure.rows[2].summary.zoom.complete=false
  const r=controlError([f])
  assert.equal(r.strata[0].all.raw.n,1)
  assert.equal(r.strata[0].zoomComplete,null)
  assert.equal(r.pairs[1].readings[1].miss30,2)
  assert.match(markdown(r),/context loss/)
  assert.match(markdown(r),/ok → incomplete/)
  delete f.measure
  assert.equal(controlError([f]).strata.length,0)
})

test('never join unmatched session, device, order, lens, ID, binary or duplicated inputs',()=>{
  const r=controlError([fixture(),fixture(1,'M1'),fixture(2,'M4',hash(2)),fixture()])
  assert.equal(r.strata.length,3)
  assert.equal(r.byDevice.length,3)
  assert.equal(r.pairs.filter(x=>x.excluded).length,2)
  for(const change of [
    (a,b)=>{b.session=a.session+'x'}, (a,b)=>{b.runId=a.runId},
    (a,b)=>{b.foreground=false},(a,b)=>{b.startedAt=a.startedAt},
    (a,b)=>{b.launchKey={...a.launchKey,zoom:2.5}}, (a,b)=>{b.buildId=hash(88)}
  ]){
    const f=fixture(),[a,,,d]=f.data.cells[0].rows
    delete f.measure
    change(a,d)
    assert.ok(controlError([f]).pairs[0].excluded)
  }
  const f=fixture()
  f.measure.rows[1].device.viewport.width=320
  assert.equal(controlError([f]).strata.length,0)
})

test('device summary pools only independent repeat errors across routes',()=>{
  const f=fixture(1)
  f.data.cells[0].site='forest'
  for(const r of [...f.data.cells[0].rows,...f.measure.rows])r.launchKey.site='forest'
  const report=controlError([fixture(),f])
  assert.equal(report.strata.length,2)
  assert.equal(report.byDevice.length,1)
  assert.equal(report.byDevice[0].launches,2)
  assert.equal(report.byDevice[0].all.raw.n,4)
  assert.match(markdown(report),/2 launch configurations/)
})

test('directory reader locates sibling evidence, reports non-live inputs and deduplicates files',t=>{
  const dir=mkdtempSync(join(tmpdir(),'control-error-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'job'),file=join(path,'pressure','load.json')
  mkdirSync(join(path,'pressure'),{recursive:true})
  const f=fixture()
  writeFileSync(file,JSON.stringify(f.data))
  writeFileSync(join(path,'measure.json'),JSON.stringify(f.measure))
  writeFileSync(join(dir,'load.json'),JSON.stringify({kind:'replay'}))
  const report=controlError(readCampaigns([dir,file]))
  assert.equal(report.pairs.length,2)
  assert.equal(report.strata[0].viewport.width,1280)
  assert.equal(report.skipped.length,2)
})
