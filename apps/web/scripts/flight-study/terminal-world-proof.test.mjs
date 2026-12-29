import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {verifyWorld,withWorldProof,worldProof} from './terminal-world-proof.mjs'

test('the held replay alternates parent and candidate binds on the same queue',()=>{
  const window={}
  Function('window','('+worldProof+')()')(window)
  let prior,commands=0
  const shared={},slot={},part={effect:{getUniform:()=>slot}}
  const gl={uniformMatrix4fv(){commands++}}
  class Standard{
    bindForSubMesh(world){
      if(world!==prior)gl.uniformMatrix4fv(slot,false,world)
      prior=world
    }
  }
  class Terminal extends Standard{
    name='Terminal • shell and glazing'
    sharedWorld(){return shared}
    bindForSubMesh(world){super.bindForSubMesh(this.sharedWorld(world))}
  }
  const material=new Terminal()
  const group={_renderOpaque(){
    for(let i=0;i<3;i++)material.bindForSubMesh({},null,part)
  }}
  const report={exact:true,samples:[]}
  const choose=window.__terrainDepth({scene:{materials:[material]},gl,group,report})
  for(const arm of ['clear','primed','primed','clear']){
    if(arm==='primed')choose()
    group._renderOpaque()
    report.samples.push({arm,differing:[0,0,0,0,0]})
  }
  verifyWorld(report)
  assert.equal(commands,7)
  assert.deepEqual(report.terminalWorld.map(r=>r.writes),[3,1,0,3])
  report.samples[0].differing[4]=1
  assert.throws(()=>verifyWorld(report),/mismatch/)
})

test('proof loader requires the exact renderer harness anchors',()=>{
  const source=readFileSync(new URL('./hidden-cost.mjs',import.meta.url),'utf8')
  const code=withWorldProof(source)
  assert.match(code,/await page.addInitScript\(function worldProof/)
  assert.match(code,/function verifyWorld\(report\)/)
  assert.throws(()=>withWorldProof(source+source),/ambiguous/)
})
