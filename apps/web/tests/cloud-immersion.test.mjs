// Manual picture probes share a premultiplied, pre-history attachment.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cloudSample } from '../scripts/flight-cloud.mjs'

async function read(channel, failure, fronts) {
  const texture={width:2,height:2,format:'rgba16float',usage:failure==='usage'?0:1}
  const part={width:2,height:2,textures:[{_hardwareTexture:{underlyingResource:texture}}]}
  const distances={...texture}
  if(fronts)part.textures.push({_hardwareTexture:{underlyingResource:distances}})
  const trace={part,phase:94,known:1,went:[1,2,3]}
  // As in the recorder, inject just the serialized function. Use NaN
  // padding to catch any read across the 256-byte row boundary.
  const sample=Function('window','GPUTextureUsage','GPUBufferUsage','GPUMapMode',
    'return ('+cloudSample.toString()+')')({__localCloud:trace},{COPY_SRC:1},{COPY_DST:8,MAP_READ:1},{READ:1})
  const raw=new Float16Array(fronts?512:256).fill(NaN)
  let end,closed=false,submitted=false,mapped=false,destroyed=0
  const buffer={
    async mapAsync(mode){
      assert.equal(mode,1)
      assert.ok(submitted,'map only after submission')
      if(failure==='map')throw Error('Failed to read cloud transmission')
      mapped=true
    },
    getMappedRange(){assert.ok(mapped);return raw.buffer},
    destroy(){destroyed++},
  }
  const engine={
    _device:{createBuffer({size,usage}){
      assert.equal(size,raw.byteLength)
      assert.equal(usage,9)
      return buffer
    }},
    _endCurrentRenderPass(){closed=true},
    _renderEncoder:{copyTextureToBuffer(source,target,size){
      assert.ok(closed)
      assert.equal(source.texture,target.offset===0?texture:distances)
      assert.equal(target.buffer,buffer)
      assert.equal(target.bytesPerRow,256)
      assert.deepEqual(size,[2,2])
      if(failure==='copy')throw Error('Failed to copy cloud transmission')
      for(let i=0;i<4;i++){
        const [c,a]=channel[i]??[0,0]
        const values=target.offset?[0,fronts[i][0],fronts[i][1],0]:[c,c,c,a]
        raw.set(values,target.offset/2+Math.floor(i/2)*128+(i%2)*4)
      }
    }},
    onEndFrameObservable:{addOnce(done){end=done}},
  }
  const pending=sample({scene:{getEngine:()=>engine}},!!fronts)
  trace.phase++
  trace.went.fill(0)
  if(end){submitted=true;end()}
  try {return await pending}
  finally {assert.equal(destroyed,failure==='usage'?0:1)}
}

test('a brightness change leaves the measured cloud column unchanged',async()=>{
  const data=[[.5,0],[.25,.5],[.25,.5],[0,1]]
  const a=await read(data),b=await read(data.map(([v,t])=>[v*.5,t]))
  assert.deepEqual([a.phase,a.known,...a.went],[94,1,1,2,3])
  assert.equal(a.transmission,.5)
  const bits=new Uint32Array(Float32Array.from(data,([,alpha])=>alpha).buffer)
  assert.equal(a.signature,bits.reduce((s,n)=>Math.imul(s^n,16777619),2166136261)>>>0)
  assert.equal(a.signature,b.signature)
  assert.equal(a.radiance,2*b.radiance)
  assert.equal(a.steps,2)
  assert.equal(a.empty,1)
  assert.equal(a.solid,1)
  const c=await read(data.slice().reverse())
  assert.equal(a.transmission,c.transmission)
  assert.notEqual(a.signature,c.signature)
})

test('failed copies, maps and invalid pixels reject the sample and release the buffer',async()=>{
  await assert.rejects(read([],'usage'),/copyable RGBA16F/)
  await assert.rejects(read([],'copy'),/Failed to copy/)
  await assert.rejects(read([],'map'),/Failed to read/)
  await assert.rejects(read([[Infinity,1]]),/Non-finite cloud light/)
  await assert.rejects(read([[.5,NaN]]),/Non-finite cloud transmission/)
})

test('cloud-front counts use true distance and exclude the ice in a ray',async()=>{
  const data=[[.5,0],[.25,.5],[.25,.5],[0,.25]]
  const frames=await read(data,null,[[0,.05],[0,1],[0,3],[.75,0]])
  assert.deepEqual(frames.front,{visible:3,within60m:1,withinStep:2,withinTwoSteps:3})
  assert.equal(frames.signature,(await read(data)).signature)
  await assert.rejects(read(data,null,[[0,NaN],[0,1],[0,3],[0,0]]),/Non-finite cloud front/)
})

// node tests/cloud-immersion.test.mjs --gpu
if(process.argv.includes('--gpu'))test('two cloud draws on one submission retain their own sparse rays',async()=>{
  const {withGPU}=await import('./gpu-fixture.mjs')
  const [a,b]=await withGPU(async()=>{
    const {engine,scene,fragment}=window.fixture
    const {cloudSample}=await import('/scripts/flight-cloud.mjs')
    const width=33,height=3
    const fx=await fragment({width,height,uniforms:['lightLevel'],outputs:['rgba16float','rgba16float'],
      source:`precision highp float;
        uniform float lightLevel;
        layout(location=0) out vec4 rays;
        layout(location=1) out vec4 beside;
        void main(){
          rays=vec4(vec3(lightLevel),step(16.,gl_FragCoord.x));
          beside=vec4(1.);
        }`})
    const part={width,height,textures:fx.textures.map(t=>t.getInternalTexture())}
    engine.beginFrame()
    const pending=[.5,.25].map((light,phase)=>{
      fx.draw(e=>e.setFloat('lightLevel',light))
      window.__localCloud={part,phase,known:1,went:[0,0,0]}
      return cloudSample({scene})
    })
    engine.endFrame()
    try {return await Promise.all(pending)}
    finally {fx.dispose()}
  })
  assert.deepEqual([a.phase,b.phase,a.steps,a.solid,a.empty],[0,1,3,48,51])
  assert.equal(a.transmission,17/33)
  assert.equal(a.signature,b.signature)
  assert.equal(a.radiance,2*b.radiance)
  assert.ok(Math.abs(a.radiance-.5)<1e-6)
})
