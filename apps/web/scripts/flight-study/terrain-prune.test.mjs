import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { Process } from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import { createServer } from 'vite'
import { pruneTerrain } from './terrain-prune.mjs'
import { installVariant, selectVariant, variantSource } from './terrain-variant.mjs'

function preprocess(text,defines) {
  let fragment
  Process(text,{ defines, isFragment:true, shouldUseHighPrecisionShader:true,
    processor:new WebGL2ShaderProcessor(), version:'300', platformName:'WEBGL2', includesShadersStore:{},
  },source=>{fragment=source})
  assert.ok(fragment?.includes('vec3 p=landPoint;'))
  return ['#version 300 es',...defines,fragment].join('\n')
}

test('cold hook cuts only established climate branches after Babylon GLSL preprocessing',async t=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const load=name=>server.ssrLoadModule('/src/sandbox/'+name+'.ts')
    const input=(await load('light/ground')).ground(await load('land/ground')).fragmentSource
    const {climateDefines}=await load('land/climate')
    const serialized=runInNewContext('('+pruneTerrain+')')
    const report={}
    let sample
    for(const contact of [false,true])for(const variant of ['general','NO_DESERT_TILE','ALPINE_TILE','WARM_TILE','DUNE_TILE']){
      const alpine=variant==='ALPINE_TILE',dune=variant==='DUNE_TILE'
      const defs=['#define GLOBE','#define SHORE 0.','#define WEBGL2',
        contact?'#define CONTACT_GROUND':'#define TILED',
        ...(!dune?['#define WOODLAND','#define FOREST_FLOOR','#define CHARTED']:['#define DESERT']),
        ...(contact&&alpine?['#define PRIME_CONTACT']:[]),
        ...(variant==='WARM_TILE'?['#define STREETS','#define GRADED_SITE']:[]),
        ...climateDefines(variant==='general'?undefined:variant)]
      const stock=preprocess(input,defs)
      const trial=serialized(stock,report)
      assert.equal(report.errors.length,0,JSON.stringify(report.errors))
      assert.equal(trial!==stock,selectVariant({variant,contact},'prune'))
      if(trial===stock)continue
      const data=report.programs.at(-1)
      assert.equal(data.variant,variant)
      assert.equal(data.geometry,contact?'CONTACT_GROUND':'TILED')
      assert.equal(data.bytesBefore,stock.length)
      assert.equal(data.bytesAfter,trial.length)
      assert.ok(trial.length<stock.length)
      assert.ok(data.newlyUnreachable.includes('riftAt')&&data.newlyUnreachable.includes('blueIce'))
      assert.ok(!trial.includes('riftAt(')&&!trial.includes('blueIce(')&&!trial.includes('crustAt('))
      for(const name of ['meet','heathAt','heavedAt','boils','tundra'])assert.equal(trial.includes(name+'('),alpine,name)
      for(const name of ['contactDepth','mereAt','homeAt','swell','districtPad','pave','forestRoof','grow']){
        if(!stock.includes(name+'(')||name==='districtPad'&&variant!=='WARM_TILE'||name==='forestRoof'&&dune)continue
        assert.ok(trial.includes(name+'('),name)
      }
      assert.equal(trial.includes('contactDepthOnly'),stock.includes('contactDepthOnly'))
      assert.equal(trial.match(/\{/g).length,trial.match(/\}/g).length)
      t.diagnostic(JSON.stringify(data))
      if(alpine)sample=stock
    }
    assert.equal(report.replaced,6)
    assert.equal(report.eligible,6)
    assert.equal(report.seen,10)
    for(const bad of [sample.replace('const float supply=0.;','const float supply=1.;'),
      sample.replace('if(oldIce>.01)clear=','if(oldIce>.21)clear='),
      '#define WARM_TILE\n'+sample, '#ifdef ALPINE_TILE\n'+sample+'\n#endif']){
      const observation={}
      assert.equal(serialized(bad,observation),bad)
      assert.equal(observation.errors.length,1)
      assert.equal(observation.replaced,0)
    }
    const control={}
    assert.equal(serialized('void main(){}',control),'void main(){}')
    assert.equal(control.seen,0)
  }finally{await server.close()}
})

test('optional translation inspects linked clone and trial fragments only, before deletion',()=>{
  for(const available of [true,false]){
    const window={},stock={},seen=[]
    class GL{
      FRAGMENT_SHADER=2; VERTEX_SHADER=1; LINK_STATUS=3
      shaderSource(shader,text){shader.text=text}
      attachShader(program,shader){shader.owner=program}
      createProgram(){return {}}
      createShader(type){return {type}}
      deleteShader(shader){shader.deleted=true}
      compileShader(){} getShaderParameter(){return true} getShaderInfoLog(){}
      getParameter(){return stock}
      getProgramParameter(_,key){return key===this.LINK_STATUS?true:0}
      linkProgram(p){p.linked=true} getProgramInfoLog(){} deleteProgram(){}
      getExtension(name){
        assert.equal(name,'WEBGL_debug_shaders')
        return available?{getTranslatedShaderSource(shader){seen.push(shader);return shader.text+'é'}}:null
      }
    }
    const replacement=(source,report)=>{
      Object.assign(report,{programs:[{}],errors:[]})
      return source+'trial'
    }
    runInNewContext(`(${installVariant})('control,prune','all',${selectVariant},${variantSource},${replacement})`,
      {window,WebGL2RenderingContext:GL,performance,TextEncoder})
    const gl=new GL(),swap=window.__terrainSwap(gl,{})
    assert.deepEqual(Array.from(swap.trials,t=>[t.mode,t.strict]),[['control',true],['prune',true]])
    const fs='vec3 p=landPoint;'
    for(const text of ['landPoint=vertex;',fs]){
      const s={}
      gl.shaderSource(s,text)
      gl.attachShader(stock,s)
    }
    swap.scan(0,{id:0,variant:'ALPINE_TILE'})
    const trial=swap.trials[1]
    swap.begin(trial)
    swap.end()
    const {before,after}=trial.prune.programs[0].translation
    assert.equal(before.bytes,available?fs.length+2:null)
    assert.equal(after.bytes,available?fs.length+7:null)
    assert.equal(seen.length,available?2:0)
    assert.ok(seen.every(s=>s.deleted&&s.owner.linked&&s.owner!==stock&&s.type===gl.FRAGMENT_SHADER))
  }
})
