import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {split,design,layout,missing,readGrid,coverage,publish,availability} from './suite-grid.mjs'
import {plan} from './suite.mjs'
import {scorerIdentity} from './suite-identity.mjs'
const grid=(world='all',v={})=>plan('a',world,'preview',{suite:'full',passes:2,trial:'b',levels:'2.286,2.916',...v})
test('standalone targets keep repeated launches and withhold incomplete or duplicated comparisons',()=>{
  const arm='B'
  const repeat=()=>({arm,eligible:true,errors:[],costs:{n:64,fps:40,p95:32,max:96,at30:{fractionLate:.12}}})
  const data={launches:[1,2].map(i=>({arm,ready:2000*i,errors:[]})),
    rows:[{status:'isolated',pass:0,id:'low-wide-535',blocks:[repeat(),repeat()]}]}
  const result=()=>availability(data,arm,2)
  assert.equal(result().at30,1)
  assert.equal(result().at60,0)
  assert.equal(result().cases[0].repeats.length,2)
  for(const status of ['review','faster','baseline','invalid','diagnostic'])
    assert.equal(availability({...data,rows:[{...data.rows[0],status}]},arm,2).measured,0)
  data.rows[0].blocks[1].costs.max=101
  assert.equal(result().at30,0)
  data.rows[0].blocks.pop()
  assert.equal(result().measured,0)
  data.rows[0].blocks.push(repeat())
  data.launches[0].errors=['WebGL: CONTEXT_LOST_WEBGL','Context lost']
  assert.equal(result().failedContexts,1)
  assert.equal(result().complete,1)
  assert.equal(result().measured,0)
})
test('one world per page by default and deterministic, lossless speed groups in split runs',()=>{
  for(const suite of ['smoke','core','full']){
    const p=grid('all',{suite})
    const once=split(p.opts)
    assert.equal(once.length,p.opts.length)
    for(const [i,o] of p.opts.entries())assert.deepEqual(once[i].o,o)
    for(const size of [3,7,12,20,64]){
      const groups=split(p.opts,size,4)
      assert.deepEqual(groups,split(p.opts,size,4))
      assert.equal(new Set(groups.map(g=>g.lane)).size,4)
      assert.equal(new Set(groups.map(g=>g.key)).size,groups.length)
      const names=o=>o.schedule.map(c=>[o.site,c.id,c.pass].join(':'))
      assert.deepEqual(groups.flatMap(g=>names(g.o)).sort(),p.opts.flatMap(names).sort())
      const jobs=new Map()
      for(const g of groups){
        assert.ok(g.o.schedule.length<=size*2)
        for(const c of g.o.schedule){
          const k=[g.o.site,c.route,c.view].join('/')
          if(jobs.has(k))assert.equal(jobs.get(k),g.key)
          jobs.set(k,g.key)
        }
        const forward=g.o.schedule.filter(c=>c.pass===0).map(c=>c.id)
        const backward=g.o.schedule.filter(c=>c.pass===1).map(c=>c.id).reverse()
        assert.deepEqual(forward,backward)
      }
    }
    assert.throws(()=>split(p.opts,2))
    assert.throws(()=>split(p.opts,0,35))
  }
})
test('report total submitted intervals, launches and frames independently of sharding',()=>{
  const cfg=grid('core',{passes:1,steps:48,levels:undefined,suite:'smoke'})
  const one=layout(design(cfg,0,4)),many=layout(design(cfg,4,3))
  assert.equal(one.worlds,4)
  assert.equal(one.cases,40)
  assert.equal(one.pages,16)
  assert.equal(one.timedIntervals,4*40*48)
  assert.equal(many.timedIntervals,one.timedIntervals)
  assert.ok(many.pages>one.pages)
  const film=layout(design(grid('raise',{suite:'core',levels:undefined,film:3,steps:8}),0,1))
  assert.equal(film.timedIntervals,0)
  assert.equal(film.captures,5*4*2*4)
})
test('explicitly report every lost group, reject mismatched plans, builds and duplicate lanes',t=>{
  const base=mkdtempSync(join(tmpdir(),'flight-grid-'))
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const config=grid('core',{passes:1,levels:undefined,suite:'smoke'})
  const meta={grid:design(config,0,4),builds:{A:'a'.repeat(64),B:'b'.repeat(64)},scorerId:scorerIdentity()}
  function setup(name,part,more={}){
    const dir=join(base,name)
    mkdirSync(dir)
    writeFileSync(join(dir,'grid.json'),JSON.stringify({...meta,part,...more}))
    return dir
  }
  const one=setup('one',1),three=setup('three',3)
  const job=readGrid([one,three])
  const out=join(base,'review'),data=publish(job,out)
  assert.equal(data.coverage.counts.invalid,40)
  assert.equal(data.coverage.meets30,0)
  assert.equal(job.pages.filter(p=>p.fault.startsWith('Missing lane')).length,2)
  assert.match(readFileSync(join(out,'index.html'),'utf8'),/Flight/i)
  assert.throws(()=>readGrid([one,one]),/Duplicate/)
  assert.throws(()=>readGrid([one,setup('two',2,{builds:{...meta.builds,A:'c'.repeat(64)}})]),/Incompatible/)
  const modified=structuredClone(meta.grid)
  modified.groups.pop()
  assert.throws(()=>readGrid([setup('bad',1,{grid:modified})]),/partition/)
})
test('require every repeat at target, one stall or absent result cannot vanish in a good average',()=>{
  const g=split(grid('forest',{select:'low-zoom-535',passes:1}).opts)[0]
  const fault=missing(g,'lost')
  const block=(p95,max=40,arm='B')=>({arm,eligible:true,costs:{p95,max}})
  const page=(...blocks)=>({result:{rows:[{status:'inconclusive',blocks}],counts:{inconclusive:1},launches:[]}})
  const c=coverage([page(block(88,120,'A'),block(12),block(18)),page(block(12),block(13)),
    page(block(15),block(12,110)),page(block(10),block(90)),{result:fault}])
  assert.equal(c.scheduled,5)
  assert.equal(c.usable,4)
  assert.equal(c.meets30,2)
  assert.equal(c.meets60,1)
})
test('a same-build control needs both arms at target, while a real trial uses B',()=>{
  const block=(arm,p95,max=42)=>({arm,eligible:true,costs:{p95,max}})
  const page=(status,blocks)=>({result:{rows:[{status,blocks}],counts:{[status]:1},launches:[]}})
  const four=[block('A',22),block('B',12),block('B',14),block('A',13)]
  const counts=blocks=>coverage([page('control',blocks)])
  assert.equal(counts(four).meets30,1)
  assert.equal(counts(four).meets60,0)
  assert.equal(coverage([page('faster',four)]).meets60,1)
  assert.equal(counts(four.filter(b=>b.arm==='B')).meets30,0)
  for(const a of [block('A',12,101),block('A',null),block('A',16,null),block('A',16,12)])
    assert.equal(counts([a,...four.slice(1)]).meets30,0)
})
