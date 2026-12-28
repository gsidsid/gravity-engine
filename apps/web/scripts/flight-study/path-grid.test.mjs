import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {createServer} from 'vite'
import {Process} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import {installOptics,opticsPlan} from './optics-study.mjs'
import {gridStudy,pathPlan,evidence} from './path-grid.mjs'
import {pathGridSource} from './path-grid-source.mjs'

test('only the four transport stages change on the real WebGL2 sources',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const src=await server.ssrLoadModule('/src/sandbox/light/passes.ts')
    const edit=runInNewContext('('+pathGridSource+')')
    for(const name of ['trace','gather','smooth','shade','resolve','shrink','grow','film','meter']){
      const text=src[name+'Shader']
      let web
      Process(text,{defines:['#define WEBGL2'],isFragment:true,shouldUseHighPrecisionShader:true,
        processor:new WebGL2ShaderProcessor(),version:'300',platformName:'WEBGL2',includesShadersStore:{}},s=>{web=s})
      assert.ok(web)
      for(const input of [text,web]){
        const edited=edit(input)
        if(!['trace','gather','smooth','shade'].includes(name)){
          assert.equal(edited,undefined)
          continue
        }
        assert.equal(edited.pass,name)
        const s=edited.text
        assert.equal(s.split('int studyGrid=').length,2)
        assert.equal(s.match(/{/g)?.length,s.match(/}/g)?.length)
        assert.equal(s.includes('pathOffset(frame,studyGrid)'),name!=='shade')
        assert.equal(s.includes('min(p*studyGrid+'),name!=='shade')
        assert.equal(s.includes('pathOffset(max(0.,frame-1.'),name==='gather')
        if(name==='smooth')assert.ok(s.includes('min(t*studyGrid+o'))
        if(name==='shade')assert.ok(s.includes('kindAt(t*studyGrid+(studyGrid-1))'))
        assert.throws(()=>edit(input.replace('void main(){','void changed(){')),/Changed/)
      }
    }
  }finally{await server.close()}
})

test('inner and output dimensions stay fixed, partial cells round up and each phase recovers its grid',()=>{
  const arms=pathPlan(1280)
  assert.deepEqual(arms.map(a=>a.paths),[[640,360],[427,240],[320,180],[640,360]])
  assert.ok(arms.every(a=>a.inner.join()==='1280,720'))
  assert.deepEqual(pathPlan(1280,{reverse:true}).map(a=>a.grid),[2,4,3,2])
  for(const options of [{grids:'2,3'},{grids:'3,3'},{sizes:'1280,960'},{gpu:true}])
    assert.throws(()=>pathPlan(1280,options))
  for(let width=320;width<=2048;width+=32)for(const a of pathPlan(width))
    assert.equal(Math.round(width/a.paths[0]),a.grid)
  const init=gridStudy.script({arms},{})
  assert.doesNotThrow(()=>new Function('('+installOptics+')('+JSON.stringify(arms)+',true,'+init+')'))
  assert.deepEqual(opticsPlan(1280,[1280,960]).map(a=>a.inner[0]),[1280,960,1280])
})

test('mismatched clock, stale targets, missing draws and skipped stage evidence are rejected',()=>{
  const arm=pathPlan(1280)[1],passes=['trace','gather','smooth','shade']
  const stats={sequence:1,grid:3,allocations:1,linked:Object.fromEntries(passes.map(k=>[k,1])),verified:passes,
    gpu:['paths','shade','resolve','finish'].map((k,i)=>[1,k,i+1])}
  const transport={sequence:1,grid:3,trace:1,gather:1,smooth:4,shade:1,resolve:1,film:1,shrink:6,grow:5,meter:1}
  const log={frames:[{index:0,transport},{index:1,transport}],sequence:1,steps:1}
  assert.equal(evidence(log,arm,stats,true).gpuMs.finish.mean,4)
  assert.throws(()=>evidence(log,arm,stats,false))
  for(const change of [
    s=>s.gpu[0][0]=0,s=>s.gpu[0][2]=0,s=>s.gpu.pop(),s=>s.allocations++,s=>s.verified.pop(),
    s=>s.grid=2,s=>s.sequence=2,s=>s.linked.gather=0,
  ]){
    const bad=structuredClone(stats)
    change(bad)
    assert.throws(()=>evidence(log,arm,bad,true))
  }
  transport.smooth=3
  assert.throws(()=>evidence(log,arm,stats,true))
})
