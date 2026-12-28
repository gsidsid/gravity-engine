import assert from 'node:assert/strict'
import test from 'node:test'
import {installBufferProbe} from './buffer-probe.mjs'

function setup(t){
  class GL {
    canvas=new EventTarget()
    calls=[]
    ARRAY_BUFFER=1;TEXTURE0=10;TEXTURE_2D=2;RG8=3;RG=4;UNSIGNED_BYTE=5;PIXEL_UNPACK_BUFFER=6
    R32F=7;RED=8;FLOAT=9
  }
  for(const op of ['bindBuffer','deleteBuffer','bindBufferBase','bufferData','bufferSubData',
    'activeTexture','bindTexture','deleteTexture','copyTexImage2D','texImage2D','texSubImage2D'])
    GL.prototype[op]=function(...a){this.calls.push([op,...a])}
  globalThis.WebGL2RenderingContext=GL
  globalThis.window={}
  t.after(()=>{delete globalThis.WebGL2RenderingContext;delete globalThis.window})
  // Same isolated function sent to the browser, without access to imports.
  Function('('+installBufferProbe.toString()+')()')()
  return new GL()
}
function arm(buffers=false,images=false){
  const stats={eligibleBuffers:0,eligibleImages:0,bufferSwaps:0,imageSwaps:0,bufferBytes:0,imageBytes:0}
  window.__flightTest={buffers,images,stats}
  return stats
}
test('whole live store only, preserving typed view and usage across treatments',t=>{
  const gl=setup(t),v=new Float32Array(6).subarray(2),b={}
  gl.bindBuffer(1,b)
  gl.bufferData(1,16,35048)
  gl.bufferSubData(1,0,v)
  const stock=arm()
  gl.bufferSubData(1,0,v)
  assert.equal(stock.eligibleBuffers,1)
  assert.equal(gl.calls.at(-1)[0],'bufferSubData')
  const s=arm(true)
  gl.bufferSubData(1,0,v)
  assert.deepEqual(gl.calls.at(-1),['bufferData',1,v,35048])
  assert.equal(gl.calls.at(-1)[2],v)
  gl.bufferSubData(1,4,v.subarray(1))
  gl.bufferSubData(1,0,v.subarray(1))
  gl.bufferSubData(1,0,v,0,2)
  gl.bindBuffer(1,{})
  gl.bufferSubData(1,0,v)
  gl.bindBuffer(1,b)
  gl.bindBufferBase(71,0,b)
  gl.bufferSubData(1,0,v)
  gl.deleteBuffer(b)
  gl.bufferSubData(1,0,v)
  assert.equal(s.eligibleBuffers,1)
  assert.equal(s.bufferSwaps,1)
  assert.equal(s.bufferBytes,16)
  assert.equal(gl.calls.at(-1)[0],'bufferSubData')
})

test('tracks exact texture storage across units, resizes, contexts and arm changes',t=>{
  const gl=setup(t),texture={},v=new Uint8Array(8)
  const put=()=>gl.texImage2D(2,0,3,2,2,0,4,5,v)
  gl.bindTexture(2,texture)
  put()
  const baseline=arm()
  put()
  assert.equal(baseline.eligibleImages,1)
  assert.equal(baseline.imageSwaps,0)
  const s=arm(false,true)
  gl.activeTexture(11)
  gl.bindTexture(2,{})
  put()
  gl.activeTexture(10)
  put()
  assert.deepEqual(gl.calls.at(-1),['texSubImage2D',2,0,0,0,2,2,4,5,v])
  gl.texImage2D(2,0,3,1,4,0,4,5,v)
  put()
  gl.copyTexImage2D(2,0)
  put()
  gl.texImage2D(2,0,7,2,2,0,8,9,new Float32Array(4))
  put()
  gl.texImage2D(2,0,3,2,2,0,4,5,null)
  put()
  gl.bindBuffer(6,{})
  gl.texImage2D(2,0,3,2,2,0,4,5,0)
  gl.bindBuffer(6,null)
  put()
  gl.canvas.dispatchEvent(new Event('webglcontextlost'))
  gl.canvas.dispatchEvent(new Event('webglcontextrestored'))
  gl.bindTexture(2,texture)
  put()
  gl.deleteTexture(texture)
  put()
  assert.equal(gl.calls.at(-1)[0],'texImage2D')
  assert.equal(s.eligibleImages,1)
  assert.equal(s.imageSwaps,1)
  assert.equal(s.imageBytes,8)
})
