import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {stoneProbe} from './suite-progress.mjs'

const rubble=readFileSync(new URL('../../src/sandbox/land/rubble.glsl.ts',import.meta.url),'utf8')
function fixture(mode,delay=3){
  const events=[],work={}
  const probe=runInNewContext('('+stoneProbe.toString()+')')({mode,delay},(event,row)=>events.push({event,...row}))
  class Mesh{
    getClassName(){return 'Mesh'}
    _draw(fn){return fn()}
  }
  const mesh=new Mesh()
  probe.watch({meshes:[mesh]})
  function program(id,role){
    const p={id}
    const pair=role==='unknown'?['gl_Position'.padEnd(8943),'other'.padEnd(963)]:
      rubble.split('export const '+(role==='shade'?'shadeShader':'rubbleShader')+' = {')[1]
        .match(/vertexSource: `([\s\S]*?)`,\s*fragmentSource: `([\s\S]*?)`,/).slice(1)
    if(role!=='unknown'){
      pair[0]=pair[0].replace('${stoneOf}','flat varying vec2 stoneShare;')
      pair[1]=pair[1].replace('${mask}','flat varying vec2 stoneShare;')
    }
    for(const text of pair){
      const shader={}
      probe.source(shader,text)
      probe.attach(p,shader)
    }
    probe.link(p)
    return p
  }
  function submit(p,frame,fbo,playing=true,name=p.stone.role==='rock'?'Loose rock':'Shade of loose rock'){
    mesh.material={name}
    return mesh._draw(()=>probe.attempt(p,frame,playing,fbo,48,work))
  }
  return {events,work,submit,program}
}

test('observer identifies both GLSL pairs, never cuts, and records first use per target',()=>{
  const {program,submit,events,work}=fixture('observe')
  const rock=program(1,'rock'),shade=program(2,'shade')
  assert.equal(submit(rock,1,41),false)
  assert.equal(submit(shade,1,50),false)
  assert.equal(submit(shade,2,53),false)
  assert.equal(submit(shade,3,50),false)
  assert.deepEqual(events.filter(e=>e.event==='stoneAttempt').map(e=>[e.role,e.framebuffer,e.match]),
    [['rock',41,true],['shade',50,true],['shade',53,true]])
  assert.equal(work.stone.shade.indices,144)
  assert.equal(work.stone.shade.held,0)
})

test('second delays only the alternate alpha framebuffer, preserving links and the first target',()=>{
  const {program,submit,events,work}=fixture('second')
  const shade=program(1,'shade')
  assert.equal(submit(shade,2,50),false)
  assert.equal(submit(shade,6,53),true)
  assert.equal(submit(shade,7,50),false)
  assert.equal(submit(shade,8,53),true)
  assert.equal(submit(shade,9,53),false)
  assert.equal(work.stone.shade.held,2)
  assert.equal(events.at(-1).held,2)
})

test('an equal-length unrelated shader, wrong mesh, launch or opaque draw cannot trigger a shade cut',()=>{
  const {program,submit,work}=fixture('shade')
  const shade=program(2,'shade')
  assert.equal(submit(program(1,'unknown'),1,51),false)
  assert.equal(submit(shade,2,50,true,'Other'),false)
  assert.equal(submit(shade,3,51,false),false)
  assert.equal(submit(program(3,'rock'),4,41),false)
  assert.equal(submit(shade,7,50),true)
  assert.equal(submit(shade,9,51),true)
  assert.equal(submit(shade,10,50),false)
  assert.equal(work.stone.shade.unconfirmed,1)
})
