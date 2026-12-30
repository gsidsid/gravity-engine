import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'
import { cpuBusy, cpuMeter, imageDifference, observeCanvas, pairedCosts, readCanvas, routeCpu, routeRate, zoomEvidence, zoomPlan } from '../scripts/renderer-webgpu.mjs'

test('host CPU occupancy includes all cores and rejects a reset or empty sample', () => {
  const read=(idle,user)=>({times:{idle,user,sys:90,irq:15,nice:5}})
  const old=cpuMeter([read(100,40),read(20,50)])
  const next=cpuMeter([read(160,80),read(50,120)])
  assert.equal(cpuBusy(old,next),55)
  assert.equal(cpuBusy(old,old),null)
  assert.equal(cpuBusy(next,old),null)
  assert.equal(cpuBusy(old,cpuMeter([read(500,600)])),null)
  assert.equal(cpuBusy(cpuMeter([]),cpuMeter([])),null)
})

test('moving CPU window excludes the load and readback and never extrapolates a short flight', () => {
  const frames = [{ at: -1, ms: 5 }, { at: 0, frameBeganMs: 20, ms: 40 }, { at: 4, ms: 120 }]
  const counters = [10, 20, 70, 120, 130].map((ms, i) => ({
    ms: 5000 + ms, v: { count: 6, idle: [0, 60, 90, 110, 200][i], total: 100 * i },
  }))
  const report = routeCpu(frames, counters, 5000)
  assert.deepEqual(report.cpu.map(c => c.ms), [20, 70, 120])
  assert.equal(report.flightCpuPercent, 75)
  assert.equal(routeCpu(frames.slice(0, 2), counters, 5000).flightCpuPercent, null)
  assert.equal(routeCpu([], counters, 5000).flightCpuPercent, null)
})

test('submitted route retains the first stall and never counts repeated draws or skipped poses', () => {
  const frames=[[-1,0,20],[0,30,50],[6,2050,2070],[7,2080,2100],[8,2115,2130]]
    .map(([at,frameBeganMs,ms])=>({at,frameBeganMs,ms}))
  const sample=routeRate(frames,[1,20,51,60,2071,2131].map(t=>({t})))
  assert.deepEqual(sample,{count:3,missing:1,elapsed:2111,fps:3000/2111,p50Ms:60,p95Ms:2020,worstMs:2020})
  assert.equal(frames[3].submittedAt,undefined)
  assert.equal(routeRate(frames.slice(1),[]),undefined)
})

test('zoom evidence separates reached stops, reversals and missed requests', () => {
  const plan=zoomPlan('ship,distant,close,cockpit')
  assert.deepEqual(plan.map(p=>p.level),[2,3,1.72,1])
  assert.throws(()=>zoomPlan('ship,bad'),/zoom/)
  const frames=[[0,2],[0,2],[1,2.15],[1,2.2],[3,1]].map(([zoomLeg,level],i)=>({
    frame:i,ms:i*40,level,zoomLeg,zoomTarget:plan[zoomLeg].level,distance:60,fov:.8,
  }))
  assert.equal(zoomEvidence(plan,frames)[0].submittedFps,null)
  assert.equal(zoomEvidence(plan,frames)[0].p95Ms,null)
  frames[0].submittedIntervalMs=40
  frames[1].submittedIntervalMs=40
  const out=zoomEvidence(plan,frames)
  assert.equal(out[0].reachedAt,0)
  assert.equal(out[0].submittedFps,25)
  assert.equal(out[1].reachedAt,null)
  assert.equal(out[2].skipped,true)
  assert.equal(out[3].reachedAt,4)
  assert.equal(out[3].submittedFps,null)
  assert.throws(()=>zoomEvidence(plan,[{...frames[0],zoomTarget:1}]),/mismatched/)
})

test('zoom evidence charges the incoming transition even if the callback itself is fast', () => {
  const plan=zoomPlan('ship,distant')
  const frames=[{at:-1,ms:10}, ...[0,0,1,1].map((zoomLeg,i)=>({
    at:i,frame:i+1,frameBeganMs:[15,35,55,270][i],ms:[20,40,60,275][i],
    level:plan[zoomLeg].level,zoomLeg,zoomTarget:plan[zoomLeg].level,distance:60,fov:.8,
  }))]
  routeRate(frames,[30,50,260,280].map(t=>({t})))
  const [ship,distant]=zoomEvidence(plan,frames)
  assert.equal(ship.submittedFps,50)
  assert.equal(distant.p95Ms,210)
  assert.equal(distant.submittedFps,2000/230)
  routeRate(frames,[30,50,280].map(t=>({t})))
  const incomplete=zoomEvidence(plan,frames)[1]
  assert.equal(incomplete.submittedFps,null)
  assert.equal(incomplete.p95Ms,null)
})

test('conditional or incompletely timed work is not a zero-cost stage', () => {
  const trials = [
    {pass:'control',intervals:[16,16],gpuMs:[10,10]},
    {pass:'smooth',intervals:[24,24],activeFrames:2,gpuMs:[17,17]},
    {pass:'soak',intervals:[18,18],activeFrames:0,gpuMs:[11,11]},
    {pass:'pool',intervals:[18,18],activeFrames:1,gpuMs:[11,11]},
    {pass:'grow',intervals:[18,18],activeFrames:2,gpuMs:[11,null]},
    {pass:'control',intervals:[20,20],gpuMs:[12,12]},
  ]
  assert.deepEqual(pairedCosts(trials,3), {
    control:[16,20],smooth:[2],soak:[null],pool:[null],grow:[0],
  })
  assert.deepEqual(pairedCosts(trials,3,'gpuMs'), {
    control:[10,12],smooth:[2],soak:[null],pool:[null],grow:[null],
  })
  assert.deepEqual(pairedCosts(trials.slice(1),3).smooth,[null])
})

test('one disappearing object remains visible to comparison even when below the 99th percentile', () => {
  const a=new Uint8Array(257*145*3),b=a.slice()
  b.fill(180,b.length-3)
  const difference=imageDifference(a,b,257,145)
  assert(difference.meanAbsolute<.01)
  assert.equal(difference.p99,0)
  assert.equal(difference.peak,180)
  assert.deepEqual(difference.worstTile,{x:256,y:144,width:1,height:1,meanAbsolute:180})
  assert.throws(()=>imageDifference(a,b,258,145),/matched RGB/)
})

test('submission count omits held frames, unsubmitted work, repeated overlays and auxiliary canvases', () => {
  class GPUTexture { createView(){return {}} }
  class GPUCanvasContext {
    constructor(id){this.canvas={id}}
    getCurrentTexture(){return this.current??=new GPUTexture()}
  }
  class GPUCommandEncoder {
    beginRenderPass(){return {}}
    finish(){return {}}
  }
  class GPUQueue { submit(){} }
  const window={},doc={querySelector:()=>({dataset:{renderSize:'768x432'}})}
  Function('window','navigator','document','GPUTexture','GPUCanvasContext','GPUCommandEncoder','GPUQueue',
    '('+observeCanvas.toString()+')()')(window,{gpu:{}},doc,GPUTexture,GPUCanvasContext,GPUCommandEncoder,GPUQueue)
  const canvas=new GPUCanvasContext('space'),queue=new GPUQueue()
  function encode(target,msaa=false){
    const encoder=new GPUCommandEncoder()
    const view=target.getCurrentTexture().createView()
    encoder.beginRenderPass({colorAttachments:[msaa?{view:{},resolveTarget:view}:{view}]})
    return encoder.finish()
  }
  encode(canvas)
  queue.submit([encode(new GPUCanvasContext('aux'))])
  queue.submit([])
  assert.equal(window.__canvasFrames.length,0)
  queue.submit([encode(canvas),encode(canvas)])
  queue.submit([encode(canvas)])
  assert.equal(window.__canvasFrames.length,1)
  canvas.current=undefined
  queue.submit([encode(canvas,true)])
  assert.equal(window.__canvasFrames.length,2)
  assert(window.__canvasFrames.every(x=>x.size==='768x432'&&Number.isFinite(x.t)))
})

if (process.argv.includes('--gpu'))
  test('current swapchain readback retains RGB order, top-down rows and padding, with one submission', async () => {
    const result=await withGPU(async ({watch,read})=>{
      const {engine,device}=window.fixture
      const canvas=engine.getRenderingCanvas()
      canvas.id='space'
      Function('('+watch+')()')()
      const capture=Function('return ('+read+')')()
      engine.beginFrame()
      const texture=engine._context.getCurrentTexture()
      const module=device.createShaderModule({code:`
        @vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
          return vec4f(vec2f(f32(i & 1u),f32(i >> 1u))*4.-1.,0.,1.);
        }
        @fragment fn pixel(@builtin(position) p: vec4f) -> @location(0) vec4f {
          return select(vec4f(0.,.25,1.,1.),vec4f(1.,.5,0.,1.),p.y<3.);
        }
      `})
      const program=device.createRenderPipeline({
        layout:'auto',vertex:{module,entryPoint:'vertex'},
        fragment:{module,entryPoint:'pixel',targets:[{format:texture.format}]},
      })
      const pass=engine._renderEncoder.beginRenderPass({colorAttachments:[{
        view:texture.createView(),loadOp:'clear',storeOp:'store',
      }]})
      pass.setPipeline(program)
      pass.draw(3)
      pass.end()
      const picture=capture(engine)
      const crop=capture(engine,{x:5,y:3,width:7,height:5})
      engine.endFrame()
      const [{png,width,height},patch]=await Promise.all([picture,crop])
      const image=new Image()
      image.src='data:image/png;base64,'+png
      await image.decode()
      const surface=document.createElement('canvas')
      surface.width=width
      surface.height=height
      const pen=surface.getContext('2d')
      pen.drawImage(image,0,0)
      const rgb=(x,y)=>Array.from(pen.getImageData(x,y,1,1).data)
      const first=rgb(0,0), last=rgb(width-1,height-1)
      image.src='data:image/png;base64,'+patch.png
      await image.decode()
      pen.drawImage(image,0,0)
      return {width,height,first,last,patch:[image.width,image.height,rgb(0,0)],count:window.__canvasFrames.length}
    },{watch:observeCanvas.toString(),read:readCanvas.toString()},{width:37,height:9})
    assert.equal(result.count,1)
    assert.deepEqual([result.width,result.height],[37,9])
    assert.deepEqual(result.patch,[7,5,result.last])
    assert.deepEqual(result.first,[255,128,0,255])
    assert.deepEqual(result.last,[0,64,255,255])
  })
