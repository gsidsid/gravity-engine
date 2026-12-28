import test from 'node:test'
import assert from 'node:assert/strict'
import {decide,validate,rank} from './pass-decision.mjs'
import {design} from './pass-search.mjs'
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const row=(arm,x=10,z=x)=>({mode:'zoom',arm,exposure:[arm],missing:[],noise:2,warning:false,ms:101,
  delta:{ms:{before:x,after:z},p95:{before:x,after:z}}})

test('turning off successful production work costs time, while positive treatment savings mean the opposite',()=>{
  const r=row('noWalls',-12,-11),s=row('noWalls',-6,-4)
  assert.equal(decide(r,s).result,'faster')
  assert.deepEqual(decide(r,s).savings,[[12,11],[6,4]])
  assert.equal(decide(row('direct'),row('direct')).result,'slower')
  assert.equal(decide(row('images'),row('images')).result,'faster')
  assert.equal(decide(row('fifo',-14),row('fifo',12)).result,'unresolved')
  assert.throws(()=>decide(r,row('direct')),/order/)
  assert.throws(()=>decide(r,{...s,mode:'timed'}),/order/)
})
test('one noisy bracket, bad p95 or missing activation blocks a speed claim',()=>{
  const a=row('noContact',-5),b=row('noContact',-6)
  assert.equal(decide(a,{...b,noise:6}).result,'unresolved')
  assert.equal(decide(a,{...b,missing:['no activation']}).result,'inactive')
  assert.equal(decide(a,{...b,exposure:['other']}).result,'inactive')
  assert.equal(decide(a,{...b,warning:true}).result,'scenery warning')
  b.delta.p95.after=1
  assert.equal(decide(a,b).result,'mixed tail')
  assert.throws(()=>decide(a,{...b,noise:NaN}),/effect/)
})
test('reject wrong hardware, wrong order and a failed launch even with a valid plan',()=>{
  const options={size:[1280,720],steps:120,warm:45,software:false}
  const plan=design(['images'],['zoom'])
  const host={plan,cpu:'Apple M1 (Virtual)',ram:123,cores:3,platform:'darwin',version:'1',
    args:['--use-angle=metal'],v:{channel:'chrome',arms:'images',modes:'zoom'},options}
  const device={cpu:host.cpu,ram:123,threads:3,version:'1',gl:{pixel:[255,0,0,255],glError:0,lost:false,renderer:'Metal'}}
  const logs=plan.map(()=>({errors:['context lost']}))
  assert.throws(()=>validate('test',host,{...device,threads:4},false,logs),/hardware/)
  assert.throws(()=>validate('test',host,device,true,logs),/plan/)
  assert.throws(()=>validate('test',host,device,false,logs),/context lost/)
})
test('never quietly discard missing or unreadable pairs',()=>{
  const dir=mkdtempSync(join(tmpdir(),'pass-decision-'))
  try{
    assert.throws(()=>rank(dir),/No studies/)
    mkdirSync(join(dir,'reports-cycle-forest'))
    assert.deepEqual(rank(dir).rows,[])
    assert.equal(rank(dir).failures[0].course,'forest')
  }finally{rmSync(dir,{recursive:true,force:true})}
})
