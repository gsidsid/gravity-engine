import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {createServer} from 'vite'
import {Process} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import {pairScript} from './path-pair.mjs'
import {identical} from './path-pair-page.mjs'
import {sunPair} from './sun-pair.mjs'
import {identifySunPass,sunSource,sunGraph,checkSun} from './sun-source.mjs'
import {timedPlan,timedScript,timedSun,checkTimed} from './sun-times.mjs'
import {irradianceSource,probeCache,checkCache} from './sun-irradiance.mjs'

test('stock 2x2 reference is unchanged, both trial programs preserve sun, guide and depth reprojection',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const src=await server.ssrLoadModule('/src/sandbox/light/passes.ts')
    const edit=runInNewContext('('+sunSource+')')
    for(const name of ['trace','gather','smooth','shade','resolve','shrink','grow','meter','film']){
      const text=src[name+'Shader']
      let web
      Process(text,{defines:['#define WEBGL2'],isFragment:true,shouldUseHighPrecisionShader:true,
        processor:new WebGL2ShaderProcessor(),version:'300',platformName:'WEBGL2',includesShadersStore:{}},s=>{web=s})
      assert.ok(web)
      for(const input of [text,web]){
        const original=identifySunPass(input)
        if(!['trace','gather','smooth','shade','resolve'].includes(name)){
          assert.equal(original,undefined)
          continue
        }
        assert.equal(original.pass,name)
        assert.equal(original.text,input)
        assert.equal(edit(input,name,'stock'),input)
        assert.equal(edit(input,name,'D'),input)
        const a=edit(input,name,'A'),b=edit(input,name,'B')
        assert.equal(a!==input,name==='trace')
        assert.equal(a!==b,name==='resolve')
        assert.equal(b.match(/{/g).length,b.match(/}/g).length)
        if(name==='trace'){
          const c=edit(input,name,'C')
          assert.ok(c.includes('textureLod(bouncePast,(octEncode(N)*8.+8.5)/17.'))
          const probe=runInNewContext('('+irradianceSource+')')(input)
          assert.ok(probe.includes('octDecode((gl_FragCoord.xy-.5)/8.-1.'))
          assert.ok(probe.includes('skyward(d,skyMips*.62)'))
          assert.equal(probe.match(/{/g).length,probe.match(/}/g).length)
          assert.ok(!probe.includes('castRay('))
          assert.throws(()=>irradianceSource(input.replace('float luminance(','float unknown(')),/Unknown/)
          const marker=input.indexOf('float far;',input.indexOf('void main(){'))
          assert.equal(input.slice(0,marker),a.slice(0,marker))
          assert.match(a,/bounce=vec4\(light,sun\)/)
          assert.ok(a.endsWith(input.slice(input.indexOf('guide=vec4(octEncode(N)'))))
          const body=a.slice(a.indexOf('void main(){'))
          assert.ok(!body.includes('sample_(')&&body.includes('blockedByMovers(')&&body.includes('mirrored_('))
          assert.throws(()=>edit(input.replace('guide=vec4(octEncode(N)','changed'),name,'A'),/Changed/)
        }
        if(name==='resolve'){
          assert.ok(b.endsWith(input.slice(input.indexOf('float depth=metres(nearest);'))))
          assert.equal(b.match(/textureLod\(past,/g).length,1)
          assert.match(b,/cornerZ<nearest/)
          assert.throws(()=>edit(input.replace('vec4 there=texelFetch(lit,t,0);','changed'),name,'B'),/Changed/)
        }
      }
    }
  }finally{await server.close()}
})

function fixtures(){
  const mrt=n=>({textures:Array.from({length:n},()=>({_hardwareTexture:{underlyingResource:{}}}))})
  return {paths:mrt(3),past:[mrt(3),mrt(3)],wave:[mrt(2),mrt(2)],
    wide:[{texture:mrt(1).textures[0]}],glow:[{texture:mrt(1).textures[0]},{texture:mrt(1).textures[0]}]}
}

test('only trial texture bindings redirect, including both guide banks, without changing particle inputs',()=>{
  const t=fixtures(),raw=t=>t._hardwareTexture.underlyingResource
  for(const variant of ['A','B','C']){
    const options=sunPair.config({variant})
    assert.equal(options.grid,2)
    assert.doesNotThrow(()=>new Function(pairScript(options,sunPair)))
    const hooks=runInNewContext(sunPair.script(options),{WebGL2RenderingContext:class {}})
    for(const past of t.past){
      const f={sun:{trace:1}}
      for(const k of ['gather','smooth','smooth','smooth','smooth'])assert.equal(hooks.skip(k,f),true)
      for(let i=0;i<5;i++)assert.equal(hooks.skip('grow',f),variant==='B')
      for(const [i,tex] of [...t.wave[1].textures,past.textures[2]].entries()){
        assert.equal(hooks.remap('shade',raw(tex),t,f),raw(t.paths.textures[i]))
        assert.equal(hooks.remap(undefined,raw(tex),t,f),raw(tex))
      }
      const glow=raw(t.wide[0].texture)
      assert.equal(hooks.remap('film',glow,t,f),variant==='B'?raw(t.glow[1].texture):glow)
      if(variant==='B')f.sun.resolve=1
      checkSun(f,options)
      for(const key of Object.keys(f.sun)){
        const changed=structuredClone(f)
        changed.sun[key]--
        assert.throws(()=>checkSun(changed,options))
      }
    }
  }
  assert.throws(()=>sunPair.config({grid:'2'}))
  assert.throws(()=>sunPair.config({variant:'stock'}))
})

test('fresh-page timed bracket leaves real stock draws and omits trial framebuffer changes',()=>{
  assert.deepEqual(timedPlan({}),['stock','A','B','stock'])
  assert.deepEqual(timedPlan({reverse:true}),['stock','B','A','stock'])
  assert.deepEqual(timedPlan({variant:'A'}),['stock','A','stock'])
  assert.deepEqual(timedPlan({variant:'C,D'}),['stock','C','D','stock'])
  assert.deepEqual(timedPlan({variant:'C,D',reverse:true}),['stock','D','C','stock'])
  assert.throws(()=>timedPlan({variant:'C,C'}))
  assert.throws(()=>timedPlan({variant:'A',reverse:true}))
  for(const variant of ['stock','A','B','C','D']){
    assert.doesNotThrow(()=>new Function(timedScript(variant,[320,180])))
    class GL{shaderSource(){}attachShader(){}}
    const run=runInNewContext('('+timedSun+')',{WebGL2RenderingContext:GL})
    const graph=sunGraph(variant),gl=new GL()
    const probe=probeCache(),sky={}
    const hooks=run(variant,pass=>({pass}),text=>graph.edited(text)?'changed':text,graph,
      ()=>frame=>{frame.probe=probe(sky,7,1)})
    const targets=fixtures(),stages={},called=[],bound={},draws=[]
    let active
    for(const k of ['trace','gather','smooth','shade','resolve','shrink','grow','meter','film']){
      const shader={},program={}
      gl.shaderSource(shader,k)
      gl.attachShader(program,shader)
      stages[k]={effect:{getPipelineContext:()=>({program}),_bindTexture(name,t){bound[name]=t}}}
    }
    const lumen={targets,stages,bind(name){called.push(name);active=name;return stages[name].effect},draw(){draws.push(active)}}
    hooks.install({lumen})
    const call=k=>{
      const fx=lumen.bind(k)
      if(k==='shade'){
        fx._bindTexture('bounceMap',targets.wave[1].textures[0])
        fx._bindTexture('mirrorMap',targets.wave[1].textures[1])
        fx._bindTexture('guideMap',targets.past[1].textures[2])
      }
      if(k==='film')fx._bindTexture('glow',targets.wide[0].texture)
      if(graph.edited('trace')&&(k==='smooth'||k==='gather'))fx.setFloat('unused',1)._bindTexture('unused',{})
      lumen.draw()
    }
    const options={steps:1,output:[320,180]}
    const log={done:true,timed:true,gpu:'Metal',errors:[],shots:[],timing:{fps:40,n:1},frames:[]}
    for(let i=0;i<2;i++){
      for(const [k,n] of Object.entries({trace:1,gather:1,smooth:4,shade:1,resolve:1,shrink:6,grow:5,meter:1,film:1}))
        for(let j=0;j<n;j++)call(k)
      const row={index:i,whole:true,active:true,tiles:{covered:true},render:[320,180],output:[320,180]}
      hooks.observe({},row)
      log.frames.push(row)
    }
    assert.deepEqual(called,draws)
    assert.equal(draws.length,2*({stock:21,A:16,B:11,C:16,D:19})[variant])
    assert.equal(bound.bounceMap,(graph.edited('trace')?targets.paths:targets.wave[1]).textures[0])
    assert.equal(bound.mirrorMap,(graph.edited('trace')?targets.paths:targets.wave[1]).textures[1])
    assert.equal(bound.guideMap,(graph.edited('trace')?targets.paths:targets.past[1]).textures[2])
    assert.equal(bound.glow,variant==='B'?targets.glow[1].texture:targets.wide[0].texture)
    checkTimed(log,variant,options)
    log.frames[1].stages.smooth=3
    assert.throws(()=>checkTimed(log,variant,options))
  }
})

test('alternating published probes always refresh, repeated frames share the map and wrong claims fail',()=>{
  const a={},b={},cache=probeCache()
  const rows=[a,a,b,b,a].map(t=>({probe:cache(t,7,1)}))
  rows.push({probe:cache(a,7,.5)},{probe:cache(a,6,.5)})
  assert.deepEqual(rows.map(r=>r.probe.writes),[1,1,2,2,3,3,4])
  assert.deepEqual(rows.map(r=>r.probe.id),[1,1,2,2,1,1,1])
  assert.equal(checkCache(rows).changes,3)
  assert.equal(checkCache(rows).reuses,3)
  assert.equal(cache(a,0,1).changed,true)
  assert.equal(cache(a,0,.75).changed,true)
  rows[4].probe.changed=false
  assert.throws(()=>checkCache(rows),/Skipped/)
  const d=sunPair.config({variant:'D'})
  const hooks=runInNewContext(sunPair.script(d),{WebGL2RenderingContext:class {}})
  const row={}
  assert.deepEqual(Array.from({length:4},()=>hooks.skip('smooth',row)),[false,false,true,true])
  assert.equal(hooks.skip('gather',row),false)
  checkSun(row,d)
})

test('raw guide and both reassembled shade controls are mandatory on selected poses',()=>{
  const options=sunPair.config({variant:'B',attribute:'0,2,4',steps:'4'})
  assert.deepEqual(options.attribute,[0,2,4])
  assert.throws(()=>sunPair.config({steps:8,attribute:'0,9'}))
  assert.throws(()=>sunPair.config({attribute:'3,3'}))
  const {inspect}=runInNewContext(sunPair.script(options),{WebGL2RenderingContext:class {}})
  const frame={index:0,sun:{trace:1,gather:1,smooth:4,bounce:1,mirror:1,guide:1,resolve:1,grow:5,glow:1}}
  const raw={stage:'trace',gl:{COLOR_ATTACHMENT0:4},frame,live:1,pass:{copies:[{fb:2},{fb:3}]},
    w:2,h:2,identical,read(fb,array,pos,w,h){
      assert.equal(pos,6)
      assert.equal(w*h,1)
      array.set([0,0,-10,1])
    }}
  inspect(raw)
  assert.equal(frame.guide.ship,1)
  assert.throws(()=>inspect({...raw,read(fb,array){array.set([0,0,-10,fb===3?0:1])}}),/normal, signed depth/)
  assert.throws(()=>sunPair.check(frame,options),/isolated/)
  const s={mae:.001,hot:{mae:.01}},rows={bounce:s,direct:s,mirror:s}
  frame.causes={checks:2,input:rows,...rows}
  sunPair.check(frame,options)
  frame.causes.checks--
  assert.throws(()=>sunPair.check(frame,options),/isolated/)
  frame.guide.checked--
  assert.throws(()=>sunPair.check(frame,options),/guide/)
})
