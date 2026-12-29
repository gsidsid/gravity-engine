import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Process} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import {createServer} from 'vite'
import {jointGround,hooked} from './joint-ground.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
test('cold page and launch integrations are single, current, and serializable',()=>{
  const script=hooked(read('cold-page.mjs'),'cold-page.mjs','shared')
  const page=runInNewContext(script.replaceAll('export function','function')+'\ncoldPage')
  assert.match(page.toString(),/log\.joint=/)
  assert.match(hooked(read('cold-launch.mjs'),'cold-launch.mjs','shared'),/Invalid fragment comparison/)
  assert.throws(()=>hooked('', 'cold-page.mjs','shared'))
  assert.throws(()=>hooked(script, 'cold-page.mjs','unknown'))
  // The two independent program types must retain their discriminator.
  assert.match(read('../../src/sandbox/land/index.ts'),/tiled \? \['tileAt', 'eased', 'surfaceAt'\] : ledger \? \['contactBounds', 'contactShare'\]/)
  assert.match(read('../../src/sandbox/renderer/landing.ts'),/setVector4\('contactBounds', new Vector4\(-1, -1, 1, 1\)\)/)
})

function preprocess(text,defines,isFragment){
  let shader
  Process(text,{defines,isFragment,shouldUseHighPrecisionShader:true,
    processor:new WebGL2ShaderProcessor(),version:'300',platformName:'WEBGL2',includesShadersStore:{}},
    source=>{shader=source})
  assert.ok(shader)
  return ['#version 300 es',...defines,shader].join('\n')
}
function mock(arm){
  const gl={
    shaderSource(s,text){s.text=text},
    compileShader(s){s.compiled=true},
    attachShader(p,s){assert.ok(s.compiled&&!s.deleted);p.push(s)},
    deleteShader(s){s.deleted=true},
    getShaderParameter(s){return s.compiled},getShaderInfoLog(){},detachShader(){},
  }
  const report=runInNewContext('('+jointGround+')')(gl,arm,()=>{})
  function build([v,f]){
    const p=[],vertex={},fragment={}
    gl.shaderSource(vertex,v)
    gl.compileShader(vertex)
    gl.shaderSource(fragment,f)
    gl.compileShader(fragment)
    gl.attachShader(p,vertex)
    gl.attachShader(p,fragment)
    assert.equal(gl.getShaderParameter(fragment),true)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
    assert.equal(p[0].text,v)
    return p[1]
  }
  return {report,build}
}

test('real Babylon port shaders share the exact fragment across differing vertices only',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const load=name=>server.ssrLoadModule('/src/sandbox/'+name+'.ts')
    const {vertexSource,fragmentSource}=(await load('light/ground')).ground(await load('land/ground'))
    function shaders(tags){
      const defs=['WEBGL2','GLOBE','GRADED_SITE','SHORE 0.','CHARTED','STREETS','FOREST_FLOOR','WOODLAND',
        ...tags].map(k=>'#define '+k)
      return [preprocess(vertexSource,defs,false),preprocess(fragmentSource,defs,true)]
    }
    const c=shaders(['CONTACT_GROUND']),t=shaders(['TILED','SURVEY_AXIS'])
    const alt=shaders(['NO_DESERT_TILE','TILED','SURVEY_AXIS'])
    const samplers=str=>[...new Set([...str.matchAll(/uniform\s+(?:highp\s+)?sampler\w+\s+([^;]+);/g)]
      .flatMap(m=>m[1].split(',').map(s=>s.trim())))].sort()
    const outputs=str=>str.match(/layout\s*\(location\s*=\s*\d+\)\s*out\s+vec4\s+\w+;/g)
    for(const arm of ['stock','source','shared']){
      const {report,build}=mock(arm)
      const first=build(c),second=build(t)
      assert.deepEqual(Array.from(report.errors),[])
      assert.equal(first===second,arm==='shared')
      assert.equal(report.compiles,arm==='shared'?1:2)
      assert.equal(report.skipped,arm==='shared'?1:0)
      assert.equal(report.attachments.length,2)
      if(arm==='stock'){
        assert.equal(first.text,c[1])
        assert.equal(second.text,t[1])
      }else{
        assert.equal(first.text,second.text)
        assert.match(first.text,/if\(contactBounds\.z>contactBounds\.x\)pooled=contactDepth\(p\.xz\);/)
        assert.deepEqual(samplers(second.text),samplers(c[1]))
        assert.deepEqual(samplers(t[0]+second.text),samplers(t[0]+t[1]))
        assert.equal(outputs(second.text).length,4)
        assert.deepEqual(outputs(second.text),outputs(t[1]))
      }
      assert.equal(build(alt).text,alt[1])
      assert.equal(report.attachments.length,2)
    }
    const {build,report}=mock('shared')
    const first=build(c)
    const mismatch=[t[0],t[1].replace('vec3 p=landPoint;','vec3 p=landPoint;p.x+=1.;')]
    const next=build(mismatch)
    assert.notEqual(first,next)
    assert.equal(next.text,mismatch[1])
    assert.match(report.errors[0],/Source mismatch/)
    assert.equal(report.skipped,0)
  }finally{await server.close()}
})
