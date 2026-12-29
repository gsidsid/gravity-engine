// From apps/web, build a renderer-fixture.mjs copy and pass its path:
// node scripts/flight-continuity.mjs /tmp/flight /tmp/returns alpine capital
// Each cycle traverses exactly the same lens settings. Keep the first
// pass, the second, and the repeat control, including the first turn.
// This is an image probe with readbacks. It cannot measure frame rates.
// For local storm crossings, build with --cloudSamples and use
// CROSSING=slow or CROSSING=fast with the forest site. Record raw
// opacity alongside the presented frames. A wall-clock equality check
// cannot substitute for matching cloud phases between two builds.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { compareDepth } from './flight-depth.mjs'
import { flightCapture } from './flight-capture.mjs'
import { webGPUArgs } from './gpu-observer.mjs'
import { machine, readCanvas, rendererDevice, watchRenderer } from './renderer-webgpu.mjs'

const [,,dist,out,...names] = process.argv
assert(dist && out, 'Choose an instrumented build and an output directory')
const sites = {
  // Local time, weather and altitude go through the same World launch
  // parser as a copied player URL. No legacy mission or planet seed.
  alpine: ['-56.5725,107.9589,265',242,0,'&day=78'],
  badlands: ['-29.7302,52.1823,640',286,5,''],
  snow: ['-71.1587,-144.3314,390',180,65,'&stand=F1'],
  copper: ['25.8012,36.3046,850',205,15,'&stand=C4'],
  capital: ['45.3095,118.4629,1150',88,0,''],
  kelp: ['52.0689,-17.6629,82',120,96,''],
  sea: ['-0.8,1.88,525',278,70,''],
  forest: ['49.0764,-13.6179,82',150,96,''],
  tundra: ['69.815,-157.1428,95',110,15,''],
}
if (!names.length) names.push(...Object.keys(sites))
const crossing = process.env.CROSSING || ''
assert(['','slow','fast'].includes(crossing))
const length = crossing==='slow'?192:128, cycles = crossing?1:3, width = 384, height = 216
const frameList = process.env.PLATES?.split(',').map(Number) ?? []
assert(frameList.length <= 24 && frameList.every(i=>Number.isInteger(i) && i>=0 && i<length*cycles))

function observe({ length, cycles, width, height, crossing, plate, capture, fullImage, compare }) {
  const report = window.continuity = { samples:[], losses:0, warnings:[] }
  const images = window.framesCaptured = []
  const thumbnail = document.createElement('canvas')
  thumbnail.width = width
  thumbnail.height = height
  const ctx = thumbnail.getContext('2d',{alpha:false,willReadFrequently:true})
  const pixels = ctx.createImageData(width,height)
  const bank = Array(length), extra = []
  let first, camera, start, recorder, film, prev, earlier, ground, index = -1
  const snap = new Set(plate)
  function fail(error) {
    report.error ??= String(error)
    window.__holdFlight = report.done = true
  }
  window.__probeLand = data => { ground = data }
  window.__beforeFlightFrame = (sample, { navigate }) => {
    if (!camera || !sample?.air || index >= length*cycles-1) return
    first ??= structuredClone(sample)
    const n = ++index % length
    // Continuous closed loop with the same handedness and derivative
    // at the join. Observe each zoom crossing in both directions.
    const pose = crossing==='slow' ? 44.5+19.5*n/(length-1) : n
    const t = pose * 2*Math.PI / 128
    const away = .5 - .5*Math.cos(t)
    camera.inertialAlphaOffset = camera.inertialBetaOffset = 0
    camera.alpha = start + .26*Math.sin(t)
    camera.beta = 1.27 - .37*away
    navigate(2 + .91*away, true)
    window.__flightAnimation = 22
    if(crossing)window.__flightPhase = 34+index
    return first
  }
  function paired(a,b) {
    const same = k => JSON.stringify(a.frame[k]) === JSON.stringify(b.frame[k])
    const mismatch = ['view','projection','eye','sun','ship','output','render','jitter','fov','position','rain','snow','animated','radiance','grain'].filter(k => !same(k))
    if (mismatch.length) return { mismatch }
    let total=0, changed=0, depths=0, sky=0, peak=0, block
    for (let y=0;y<height;y+=8) for (let x=0;x<width;x+=8) {
      let cost=0
      for (let iy=0;iy<8;iy++) for (let ix=0;ix<8;ix++) {
        const i=(y+iy)*width+x+ix
        const step=Math.abs(a.gray[i]-b.gray[i])
        total+=step
        if (step>12) changed++
        const z=a.depth[i], other=b.depth[i]
        if ((z===0)!==(other===0)) sky++
        if (Math.abs(z-other)>.05+.025*Math.max(Math.abs(z),Math.abs(other))) depths++
        cost+=step
      }
      if (cost>peak) { peak=cost; block=[x,y] }
    }
    const px=width*height
    return { mean:total/px, pixels:changed, depths, sky, peak:peak/64, block }
  }
  // The sparse ray attachment survives reconstruction but is replaced on
  // the next turn. Append a copy now, map it only after Babylon submits.
  // The slow crossing follows the same arc 44.5 → 64 as the fast path.
  async function opacity(engine, expected) {
    const trace=window.__localCloud
    if (!trace) throw Error('Use --cloudSamples in renderer-fixture.mjs')
    const {part,known,phase}=trace, went=[...trace.went]
    if (phase!==expected) throw Error('Cloud phase did not follow the recorded frame')
    const {width:w,height:h}=part
    const texture=part.textures[0]._hardwareTexture.underlyingResource
    if(texture.format!=='rgba16float'||!(texture.usage & GPUTextureUsage.COPY_SRC))
      throw Error('Expected a copyable RGBA16F cloud transmission target')
    const stride=Math.ceil(w*8/256)*256
    const buffer=engine._device.createBuffer({
      label:'Flight • cloud transmission',size:stride*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ,
    })
    try {
      engine._endCurrentRenderPass()
      engine._renderEncoder.copyTextureToBuffer({texture},{buffer,bytesPerRow:stride},[w,h])
      await new Promise(done=>engine.onEndFrameObservable.addOnce(done))
      await buffer.mapAsync(GPUMapMode.READ)
      const raw=new Float16Array(buffer.getMappedRange())
      let steps=0,solid=0,empty=0
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const offset=y*(stride/2)+x*4+3, a=raw[offset]
        if(!Number.isFinite(a))throw Error('Non-finite cloud transmission')
        if(x && Math.abs(a-raw[offset-4])>.4)steps++
        if(a<.1)solid++
        if(a>.98)empty++
      }
      return {w,h,phase,known,went,steps,solid,empty}
    }finally{
      buffer.destroy()
    }
  }
  function change(gray,last,earlier){
    let total=0,spikes=0,edges=0
    for(let i=0;i<gray.length;i++){
      const a=last[i],b=gray[i]
      total+=Math.abs(a-b)
      if(i%width && Math.abs(b-gray[i-1])>20)edges++
      if(earlier && Math.abs(a-b)>22 && Math.abs(a-earlier[i])>22 &&
          Math.abs(b-earlier[i])<12)spikes++
    }
    return {delta:total/gray.length,spikes,edges}
  }
  window.__afterFlightFrame = f => {
    if (report.done || f.canvas.dataset.state!=='ready' || !f.sample?.air) return
    const engine = f.scene.getEngine()
    if (!camera) {
      if(f.canvas.dataset.graphics!=='webgpu')throw Error('Expected a WebGPU flight')
      camera = f.camera
      start = camera.alpha
      film = f.lumen.filmSubmissions
      recorder = capture(engine,width,height,accept,fail)
      report.control = performance.now()
      return
    }
    if (index<0) return
    const d = f.describe()
    if(d.film!==film+1)throw Error('Missing film submission at frame '+index)
    film=d.film
    const {view,projection,eye,sun,ship,fov,position,output,render,jitter,weather} = d
    const frame = {index,phase:index%length,film,view,projection,eye,sun,ship,fov,position,
      output,render,jitter,radiance:d.radiance,grain:f.detailGrain,rain:weather.rain,snow:weather.snowDepth,animated:f.animated,
      range:f.distance,chart:ground?.chart,active:ground?.active,depthEye:ground?.observer,
      survey:ground?.survey,whole:d.whole,detail:d.ground?.metres,covered:d.ground?.covered,
      focused:d.ground?.focused,meshes:d.size,draws:d.calls,web:d.webReady,sky:d.sky,
      portShare:f.portShare,height:f.viewHeight,ms:performance.now()-report.control}
    if (frame.animated !== 22) throw Error('Missing fixture animation clock')
    if(crossing){
      const range=crossing==='fast'?[50,76]:[79,139]
      if(index>=range[0] && index<=range[1])
        extra.push(opacity(engine,index+34).then(trace=>{frame.trace=trace}).catch(fail))
    }
    // Copy all three sources on this frame's encoder. Never consult the
    // live swapchain, camera or temporal ping-pong index after submission.
    if(snap.has(index))extra.push(fullImage(engine).then(({png,width,height})=>{
      if(width!==output[0]||height!==output[1])throw Error('Mismatched full image size')
      images.push(['full-'+frame.index,png])
    }).catch(fail))
    const target=f.lumen.targets?.image?.[d.count&1]
    if(!target)throw Error('Missing signed depth at frame '+index)
    recorder.enqueue({r:{frame:index},frame},target)
    if(index+1===length*cycles){
      window.__holdFlight=true
      recorder.finish(count=>{
        if(count!==length*cycles)return fail('Missing pictures in continuity sequence')
        void Promise.all(extra).then(()=>{report.done=true}).catch(fail)
      })
    }
  }
  // The recorder delivers batches in pose order. Its mapped colour plane
  // is valid only in this callback. The depth plane is an owned copy.
  function accept({frame},rgba,depth){
    if (!depth) throw Error('Missing or nonfinite depth')
    pixels.data.set(rgba)
    ctx.putImageData(pixels,0,0)
    const gray=new Uint8Array(width*height)
    for(let i=0;i<gray.length;i++) gray[i]=(rgba[i*4]+2*rgba[i*4+1]+rgba[i*4+2]+2)>>2
    const now={frame,depth,gray}
    if (prev) {
      frame.image=change(gray,prev.gray,earlier)
      const interval=compare(prev,now,width,height)
      const {forward:a,backward:b}=interval
      if (a && b) frame.motion={gap:Math.max(a.gap,b.gap),stain:Math.max(a.stain,b.stain),
        bias:Math.max(Math.abs(a.bias),Math.abs(b.bias)),overlap:Math.min(a.overlap,b.overlap),
        gapAt:a.gap>b.gap?a.gapAt:b.gapAt,stainAt:a.stain>b.stain?a.stainAt:b.stainAt}
      else frame.motion={unavailable:interval.unavailable}
    }
    if (bank[frame.phase]) frame.revisit=paired(bank[frame.phase],now)
    earlier=prev?.gray
    bank[frame.phase]=prev=now
    report.samples.push(frame)
    images.push([frame.index,thumbnail.toDataURL('image/png').split(',')[1]])
  }
}
function stats(rows) {
  const count=fn=>rows.filter(fn).length
  const peak=fn=>rows.reduce((best,r)=>fn(r)>best[1]?[r.index,fn(r)]:best,[-1,-1])
  const matches=rows.filter(r=>r.revisit && !r.revisit.mismatch)
  return { frames:rows.length, matched:matches.length, mismatches:count(r=>r.revisit?.mismatch),
    incomplete:count(r=>r.whole===false), uncovered:count(r=>r.active && !r.covered),
    delta:peak(r=>r.image?.delta), spikes:peak(r=>r.image?.spikes),
    breaks:rows.reduce((sum,r)=>sum+(r.trace?.steps??0),0),
    gap:peak(r=>r.motion?.gap), stain:peak(r=>r.motion?.stain), bias:peak(r=>r.motion?.bias),
    sky:peak(r=>r.revisit?.sky), depths:peak(r=>r.revisit?.depths), changed:peak(r=>r.revisit?.pixels),
    meanDifference:matches.length ? matches.reduce((n,r)=>n+r.revisit.mean,0)/matches.length : null }
}
const server = await preview({configFile:false,logLevel:'error',build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}})
let browser, failed = false
try {
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER,args:webGPUArgs()})
  for(const name of names) {
    assert(Object.hasOwn(sites,name),name)
    const [position,heading,rain,extra]=sites[name]
    const site='?start=air&at='+position+'&heading='+heading+'&time=12:45&weather='+rain+extra
    const folder=join(out,name)
    mkdirSync(folder,{recursive:true})
    const page=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:2})
    const problems=[]
    try {
      await watchRenderer(page,e=>{
        if(problems.length<20)problems.push(String(e).slice(0,500))
        if(problems.length===1)void page.evaluate(()=>{if(window.continuity)window.continuity.done=true}).catch(()=>{})
      })
      const opts=JSON.stringify({length,cycles,width,height,crossing,plate:frameList})
      await page.addInitScript({content:'('+observe.toString()+')({...'+opts+',capture:'+flightCapture.toString()+
        ',fullImage:'+readCanvas.toString()+',compare:'+compareDepth.toString()+'})'})
      await page.goto(new URL('/sandbox.html'+site,server.resolvedUrls.local[0]).href)
      await page.waitForFunction(()=>window.continuity?.done||window.__flightGPU?.losses.length||
        window.__flightGPU?.errors.length||document.querySelector('#space')?.dataset.state==='failed',null,{timeout:210000})
      const report=await page.evaluate(()=>window.continuity)
      report.host=machine(browser)
      report.adapter=await rendererDevice(page,problems)
      report.losses=report.adapter?.losses.length
      const gpu=report.adapter?.devices.at(-1)
      report.gpu=gpu?.description||gpu?.architecture||gpu?.vendor
      if(report.error)throw Error(report.error)
      assert.deepEqual(problems,[])
      assert.equal(report.losses,0)
      assert.equal(report.samples.length,length*cycles)
      assert(report.samples.every((sample,i)=>sample.index===i),'Mismatched continuity frame')
      if(crossing)assert.equal(report.samples.filter(sample=>sample.trace).length,crossing==='fast'?27:61)
      const rounds=Array.from({length:cycles},(_,j)=>stats(report.samples.slice(j*length,(j+1)*length)))
      writeFileSync(join(folder,'report.json'),JSON.stringify({...report,site,length,width,height,crossing,rounds}))
      const total=await page.evaluate(()=>window.framesCaptured.length)
      assert.equal(total,length*cycles+new Set(frameList).size)
      for(let j=0;j<total;j+=8){
        const batch=await page.evaluate(offset=>window.framesCaptured.slice(offset,offset+8),j)
        for (const [i,png] of batch) writeFileSync(join(folder,i+'.png'),Buffer.from(png,'base64'))
      }
      console.log(name,JSON.stringify(rounds))
      if (rounds.some(r=>r.mismatches)) failed = true
    } catch(e) {
      failed=true
      console.error(name,e.message.slice(0,450),problems.slice(0,2))
    } finally { await page.close() }
  }
} finally { await browser?.close();await server.close() }
if (failed) process.exitCode=1
