// Manual picture probes share a premultiplied, pre-history attachment.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cloudSample } from '../scripts/flight-cloud.mjs'

function read(channel, error=0) {
  const before={},part={width:2,height:2,_framebuffer:{}}
  let bound=before, select=4
  const gl={
    READ_FRAMEBUFFER_BINDING:1,READ_BUFFER:2,COLOR_ATTACHMENT0:3,NO_ERROR:0,
    getParameter(k){return k===1?bound:select},
    bindFramebuffer(_,fb){bound=fb},
    readBuffer(n){select=n},
    readPixels(x,y,w,h,format,type,target){
      assert.equal(bound,part._framebuffer)
      assert.equal(select,3)
      assert.deepEqual([x,y,w,h],[0,0,2,2])
      channel.forEach(([c,a],i)=>target.set([c,c,c,a],i*4))
    },
    getError(){return error}
  }
  const prior=globalThis.window
  globalThis.window={__localCloud:{part,phase:94,known:1,went:[0,0,0]}}
  try {return cloudSample({scene:{getEngine:()=>({_gl:gl})}})}
  finally{
    if(prior===undefined)delete globalThis.window
    else globalThis.window=prior
    assert.equal(bound,before)
    assert.equal(select,4)
  }
}

test('a brightness change leaves the measured cloud column unchanged',()=>{
  const data=[[.5,0],[.25,.5],[.25,.5],[0,1]],a=read(data),b=read(data.map(([v,t])=>[v*.5,t]))
  assert.equal(a.transmission,.5)
  assert.equal(a.signature,b.signature)
  assert.equal(a.radiance,2*b.radiance)
  assert.equal(a.steps,2)
  assert.equal(a.empty,1)
  assert.equal(a.solid,1)
  const c=read(data.slice().reverse())
  assert.equal(a.transmission,c.transmission)
  assert.notEqual(a.signature,c.signature)
})
test('broken reads and invalid pixels fail the flight and restore GL state',()=>{
  assert.throws(()=>read([],1),/Failed to read/)
  assert.throws(()=>read([[Infinity,1]]),/Non-finite cloud light/)
  assert.throws(()=>read([[.5,NaN]]),/Non-finite cloud transmission/)
})
