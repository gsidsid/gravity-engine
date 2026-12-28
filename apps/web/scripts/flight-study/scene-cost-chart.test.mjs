import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {addPlugin,chartPlugin,transformSurface,surfaceCuts} from './scene-cost-build.mjs'
import {chartOrder,chartCoverage,chartContrasts} from './scene-cost-chart.mjs'
import {design} from './scene-cost.mjs'

test('chart fixture extends the existing renderer instrumenter and finds every production phase once',()=>{
  const src=readFileSync(new URL('../renderer-fixture.mjs',import.meta.url),'utf8')
  const extended=addPlugin(src)
  assert.match(extended,/plugins:\[fixture,chartPlugin\(maps\)\]/)
  assert.throws(()=>addPlugin(extended))
  const plugin=chartPlugin(),seen=[]
  assert.throws(()=>plugin.buildEnd())
  for(const name of ['view/surface.ts','urban/index.ts','urban/capital.ts','land/index.ts','land/stands.ts']){
    const url=new URL('../../src/sandbox/'+name,import.meta.url)
    const code=readFileSync(url,'utf8'),changed=plugin.transform(code,url.pathname)
    assert(changed.includes('__chartStep'))
    assert.throws(()=>transformSurface(name,code+code))
    for(const m of changed.matchAll(/!globalThis\.__chartStep\?\.\("([a-zA-Z]+)"\)/g))seen.push(m[1])
    if(name==='urban/capital.ts'){
      assert(changed.indexOf('("population")')<changed.indexOf('streets.begin(eye,installed)'))
      assert(changed.indexOf('("population",true)')>changed.indexOf('streets.end()'))
      assert(!seen.includes('populate')&&!seen.includes('publish'))
    }
    if(name==='land/index.ts'){
      assert(changed.indexOf('("tiles")')>changed.indexOf('warm(eye: Vector3'))
      assert(changed.indexOf('("tiles")')>changed.indexOf('follow(eye: Vector3'))
      assert(changed.includes('const relaid = fit()'))
    }
  }
  plugin.buildEnd()
  assert.deepEqual(seen.sort(),surfaceCuts.slice().sort())
  assert.equal(plugin.transform('ignored','/src/sandbox/view/scene.ts'),undefined)
})

test('selective cuts require surrounding controls and real visits while never locking chart motion',()=>{
  for(const site of ['city','forest','dune']){
    const plan=chartOrder(site,'timed',undefined,design)
    for(const p of plan.filter(q=>q.surface.length)){
      assert(p.empty&&p.cube&&p.supply&&!p.lock&&p.scale===.5)
      const phase=p.surface[0]
      const frame={chartCost:{terrain:[1,0,2,null],[phase]:[1,1,0,null]}}
      const r={misses:[]}
      chartCoverage(r,[frame],p)
      assert.deepEqual(r.misses,[])
      frame.chartCost[phase]=[1,0,1,null]
      chartCoverage(r,[frame],p)
      assert(r.misses.length)
    }
  }
  assert.throws(()=>chartOrder('city','timed',['full','capital','empty','pcw'],design))
  assert.throws(()=>chartOrder('city','timed',['full','empty','populate','empty','pcw'],design))
  const rows=['empty','capital','empty'].map((key,i)=>({key,sequence:i,misses:[],land:[23,11,19][i]}))
  assert.deepEqual(chartContrasts(rows)[0].land,[8,12])
  rows[2].misses.push('clock')
  assert.equal(chartContrasts(rows).length,0)
})
