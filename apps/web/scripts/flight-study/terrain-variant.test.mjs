import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {installVariant,selectVariant,variantSource} from './terrain-variant.mjs'

test('whole mesh guards reject missing depths, contact water, transition and mixed climates',()=>{
  for(const k of ['dry','near','far','mild'])assert.equal(!!selectVariant({},k),false)
  assert.ok(selectVariant({pool:5},'dry'))
  for(const pool of [null,-1,6,Infinity])assert.equal(selectVariant({pool},'dry'),false)
  assert.equal(selectVariant({pool:0,contact:true},'dry'),false)
  assert.ok(selectVariant({farthest:318},'near'))
  assert.equal(selectVariant({farthest:319},'near'),false)
  assert.ok(selectVariant({charted:true,nearest:422},'far'))
  assert.equal(selectVariant({charted:true,nearest:421},'far'),false)
  assert.ok(selectVariant({lowK:277.5},'mild'))
  assert.equal(selectVariant({lowK:277},'mild'),false)
})

test('diagnostic cuts have unique anchors in authored sources',()=>{
  const source=file=>readFileSync(new URL('../../src/sandbox/'+file+'.ts',import.meta.url),'utf8')
  const text=source('land/ground')+source('land/arctic')+source('light/ground').replace("before('  sown=uint(landed);',",'')
  for(const kind of ['dry','near','far','mild','frost-bounds','control','no-material','no-frost','no-chart','no-noise','no-rock','no-roof']){
    assert.notEqual(variantSource(text,kind),text)
    assert.throws(()=>variantSource(text+text,kind),/Unknown shader/)
  }
  const flags=[]
  const measured=variantSource(text.slice(text.indexOf('export const fragmentSource')),'census',flags)
  assert.equal(flags.length,31)
  assert.equal(new Set(flags).size,31)
  assert.match(measured,/void main\(\)\{observeTerrain_\(\)/)
})

test('moss sun bound leaves every reachable occluder in the original order',()=>{
  assert.equal(selectVariant({variant:'general'},'frost-bounds'),false)
  assert.ok(selectVariant({variant:'ALPINE_TILE'},'frost-bounds'))
  // For a fixed starting height the highest possible sample is zero.
  // Exercise both sides of the grazing and first-sample limits.
  let shadow=0,cleared=0
  for(const mound of [.011,.12,.24,.8,1])for(const share of [1e-10,.05,.25,.75,1]){
    for(const climb of [-.5,.0199,.02,.021,.065,.14,.45,.77,1]){
      for(const here of [0,.2,.5,.8,1])for(const other of [-1,-.6,0]){
        let old=0,next=0
        const bound=.3*mound*share,h=-bound*here
        let done=.309*climb+.011>.301*mound*share
        for(let i=1;i<=4&&climb>=.02;i++){
          const t=.26*i*i+.05,dark=(other*bound-h-climb*t-.012)/(.02+.05*t)
          old=Math.max(old,dark)
          if(h+climb*t+.011>0)done=true
          if(!done)next=Math.max(next,dark)
          else cleared++
        }
        assert.equal(next,old)
        if(next>0)shadow++
      }
    }
  }
  assert.ok(shadow&&cleared)
})

test('serialized stock and trial carry active uniforms per draw and restore original program even after errors',()=>{
  const live={name:'stock'},seq=[],values={}
  let current=live,v=17
  const fields=[['landed',1,1],['world',2,1],['maps[0]',3,2]]
  class GL{
    CURRENT_PROGRAM='active';ACTIVE_ATTRIBUTES='attributes';ACTIVE_UNIFORMS='uniforms'
    ACTIVE_UNIFORM_BLOCKS='blocks';INT=1;FLOAT_MAT4=2;SAMPLER_2D=3
    shaderSource(shader,text){shader.text=text}
    attachShader(program,shader){program.text=(program.text??'')+shader.text}
    getParameter(k){assert.equal(k,'active');return current}
    createShader(){return {}}
    createProgram(){return {}}
    getProgramParameter(p,k){return {attributes:1,uniforms:fields.length,blocks:0}[k]??true}
    getActiveAttrib(){return {name:'position'}}
    getAttribLocation(){return 6}
    bindAttribLocation(_,i,name){assert.equal(i,6);assert.equal(name,'position')}
    compileShader(){}linkProgram(){}deleteShader(){}getShaderParameter(){return true}
    getShaderInfoLog(){}getProgramInfoLog(){}
    getActiveUniform(_,j){const [name,type,size]=fields[j];return {name,type,size}}
    getUniformLocation(owner,name){return {owner,name}}
    getUniform(owner,b){assert.equal(owner,live);return b.name+v}
    uniform1i({owner,name},value){assert.equal(owner,current);values[name]=value}
    uniformMatrix4fv({owner,name},transpose,value){assert.equal(transpose,false);assert.equal(owner,current);values[name]=value}
    useProgram(p){current=p}
  }
  const window={}
  runInNewContext(`(${installVariant})('dry','ALPINE_TILE',${selectVariant},${variantSource})`,
    {window,WebGL2RenderingContext:GL,performance})
  const gl=new GL()
  for(const text of ['landPoint=vertex;','vec3 p=landPoint;if(pooled>-.45){}']){
    const shader={}
    gl.shaderSource(shader,text)
    gl.attachShader(live,shader)
  }
  const swap=window.__terrainSwap(gl,{})
  for(let i=0;i<3;i++){
    v=17+i
    swap.scan(i,{id:i,variant:'ALPINE_TILE',pool:i===1?6:5})
  }
  assert.equal(swap.log.calls,2)
  assert.equal(swap.log.programs.length,1)
  const draw=function(...args){
    assert.equal(this,gl)
    seq.push([current===live?'stock':current.text.includes('if(false)')?'trial':'clone',args[0],{...values}])
  }
  swap.draw(0,0,draw,[11])
  swap.draw(1,1,draw,[12])
  swap.draw(2,1,draw,[13])
  assert.deepEqual(seq.map(([arm,n])=>[arm,n]),[['clone',11],['stock',12],['trial',13]])
  assert.equal(seq[0][2].world,'world17')
  assert.deepEqual(seq[2][2],{world:'world19',landed:'landed19','maps[0]':'maps[0]19','maps[1]':'maps[1]19'})
  assert.throws(()=>swap.draw(2,0,()=>{throw Error('broken')},[]),/broken/)
  assert.equal(current,live)
})
