import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {terminalUniforms,pilotHook,summary} from './terminal-uniforms.mjs'

function fixture(){
  const log={frames:[]},begin=terminalUniforms(log),commands=[]
  const gl={UNIFORM_BUFFER:1}
  for(const method of ['useProgram','uniformMatrix4fv','bindBuffer','bindBufferBase','bindBufferRange','bufferData',
      'bufferSubData','copyBufferSubData','drawElementsInstanced','drawArraysInstanced','drawArrays','drawElements']){
    gl[method]=function(...args){
      assert.equal(this,gl)
      commands.push([method,...args])
      return commands.length
    }
  }
  const engine={_gl:gl,currentRenderPassId:4,getColorWrite:()=>true}
  const material={
    name:'Terminal • shell and glazing',
    bindForSubMesh(world,mesh,part){
      assert.equal(this,material)
      const {buffer,data,options}=mesh
      if(options.loose){
        if(!options.dry)gl.uniformMatrix4fv(options.location??address,false,world.m)
        return part
      }
      gl.bindBufferBase(1,2,buffer)
      if(!options.dry){
        const src=new Float32Array(23)
        src.set(data,2)
        if(options.bad)src[4]=42
        if(options.create)gl.bufferData(1,src,0,2,20)
        else gl.bufferSubData(1,options.offset??0,src,2,20)
        src.fill(10)
      }
      if(options.range)gl.bindBufferRange(1,2,buffer,0,80)
      return part
    }
  }
  const camera={renderPassId:4,getScene:()=>scene}
  const scene={activeCamera:camera,getEngine:()=>engine,getRenderId:()=>3,materials:[material],metadata:{}}
  const address={},program={},effect={_uniformBuffersNames:{Mesh:2},getPipelineContext:()=>({program}),
    getUniform:key=>key==='world'?address:null},parent={}
  const frame=()=>begin({camera})
  function submit(options={}){
    const buffer=options.buffer??{},data=new Float32Array(20)
    data[0]=data[5]=data[10]=data[15]=data[16]=1
    data[12]=options.x??0
    data[19]=options.pad??0
    const world={m:data.slice(0,16)}
    if(options.wrongInput)world.m[4]=1
    const mesh={parent:options.parent??parent,material,metadata:{streetInstances:true,...options.metadata},
      visibility:1,hasThinInstances:true,data,buffer,options,
      _uniformBuffer:{useUbo:!options.loose,isSync:true,_uniformLocations:{world:0,visibility:16},
        getBuffer:()=>({underlyingResource:buffer}),getData:()=>data}}
    const part={effect:options.effect??effect}
    gl.useProgram(options.program??program)
    assert.equal(material.bindForSubMesh(world,mesh,part),part)
    assert.equal(gl.drawElementsInstanced(4,6,0,0,options.count??3),commands.length)
  }
  begin({camera})
  assert.equal(log.terminalUniforms.frames.length,0)
  log.start=1
  frame()
  return {log,frame,submit,commands,gl,scene,address,report:log.terminalUniforms}
}

test('WebGL Mesh sends a loose world matrix even with material UBOs. Count only exact rewrites at the same linked address',()=>{
  const {submit,gl,report,address,frame,log}=fixture()
  submit({loose:true,dry:true})
  submit({loose:true})
  submit({loose:true})
  submit({loose:true,dry:true})
  gl.uniformMatrix4fv(address,false,new Float32Array(16))
  submit({loose:true})
  submit({loose:true,x:-0})
  gl.drawArrays(4,0,3)
  submit({loose:true,x:-0})
  const row=report.frames[0]
  assert.deepEqual(report.errors,[])
  assert.equal(row.loose,7)
  assert.equal(row.unseenWorld,1)
  assert.equal(row.worldWrites,5)
  assert.equal(row.worldCached,1)
  assert.equal(row.redundantWorldWrites,2)
  assert.equal(row.redundantWorldBytes,128)
  assert.equal(row.siblingUploads,1)
  assert.equal(row.duplicateUploads,undefined)
  log.frames.push({ms:2})
  frame()
  submit({loose:true,x:-0})
  assert.equal(report.frames[1].redundantWorldWrites,undefined)
})

test('observes complete submitted Mesh block words across programs without querying GL',()=>{
  const {submit,gl,report,commands}=fixture()
  submit({create:true})
  submit()
  gl.drawArrays(4,0,3)
  submit()
  const program={}
  submit({effect:{_uniformBuffersNames:{Mesh:2},getPipelineContext:()=>({program})},program})
  submit({parent:{}})
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.frames[0],{index:0,draws:6,terminal:5,main:5,thin:5,bound:5,meshBinds:5,
    street:5,uploads:5,uploadBytes:400,distinctBlocks:1,otherBuffer:4,duplicateUploads:4,
    duplicateBytes:320,adjacent:3,sameProgram:1,siblings:1,siblingUploads:1})
  assert.equal(commands.length,21)
})

test('compares all words, including signed zero and padding, once per buffer and frame',()=>{
  const {submit,frame,log,report}=fixture()
  const buffer={}
  submit({buffer})
  submit({buffer})
  submit({x:-0})
  submit({pad:1})
  submit({dry:true})
  const first=report.frames[0]
  assert.equal(first.distinctBlocks,3)
  assert.equal(first.otherBuffer,1)
  assert.equal(first.uploads,4)
  assert.equal(first.duplicateUploads,undefined)
  log.frames.push({ms:3})
  frame()
  submit()
  assert.equal(report.frames[1].otherBuffer,undefined)
  assert.deepEqual(report.errors,[])
})

test('ambiguous bindings, partial uploads, unresolved inputs and other passes cannot prove duplicate commands',()=>{
  const {submit,report,scene}=fixture()
  submit()
  submit({count:0})
  submit({program:{}})
  submit({range:true})
  submit({offset:4})
  submit({bad:true})
  submit({wrongInput:true})
  scene.metadata.portCapture=true
  submit()
  const row=report.frames[0]
  assert.equal(row.terminal,8)
  assert.equal(row.main,7)
  assert.equal(row.thin,6)
  assert.equal(row.unconfirmedBinding,2)
  assert.equal(row.mirrorMismatch,1)
  assert.equal(row.inputMismatch,1)
  assert.equal(row.duplicateUploads,undefined)
  assert.deepEqual(report.errors,[])
})

test('disposable pilot hooks reject missing anchors, do not label ordinary runs, skip after-deadline draws',()=>{
  for(const runner of ['native-entry','wall-live']){
    const source=readFileSync(new URL('./'+runner+'.mjs',import.meta.url),'utf8')
    const code=pilotHook(source)
    assert.match(code,/watchTerminal\(ctx\)/)
    assert.match(code,/data.mode='terminal-uniforms'/)
    assert.throws(()=>pilotHook(source+source),/anchor/)
  }
  const {log,frame,submit}=fixture()
  submit()
  log.frames.push({ms:2})
  frame()
  submit();submit()
  log.frames.push({ms:15})
  assert.throws(()=>summary(log),/diagnostic/)
  const result=summary({...log,mode:'terminal-uniforms',duration:10,errors:[]})
  assert.equal(result.frames,1)
  assert.equal(result.perFrame.uploads,1)
  assert.equal(result.perFrame.duplicateUploads,undefined)
})
