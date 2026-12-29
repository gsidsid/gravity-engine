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
import { depthReader, compareDepth } from './flight-depth.mjs'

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

function observe({ length, cycles, width, height, crossing, plate, readDepth, compare }) {
  const report = window.continuity = { samples:[], losses:0, warnings:[] }
  const images = window.framesCaptured = []
  const thumbnail = document.createElement('canvas')
  thumbnail.width = width
  thumbnail.height = height
  const ctx = thumbnail.getContext('2d',{alpha:false,willReadFrequently:true})
  const bank = Array(length)
  let first, camera, start, read, prev, earlier, ground, index = -1
  const snap = new Set(plate)
  addEventListener('webglcontextlost', () => report.losses++, true)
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
  // Read the sparse cloud rays before reconstruction, without changing
  // the renderer's draw bindings. The slow crossing is the same arc
  // 44.5 → 64 as the fast path. No additional frames at either end.
  function opacity(f) {
    const trace=window.__localCloud
    if (!trace) throw Error('Use --cloudSamples in renderer-fixture.mjs')
    const {part,known,phase,went}=trace
    const {width:w,height:h}=part
    const gl=f.scene.getEngine()._gl
    const prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    let buffer
    const raw=new Float32Array(w*h*4)
    try {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,part._framebuffer)
      buffer=gl.getParameter(gl.READ_BUFFER)
      gl.readBuffer(gl.COLOR_ATTACHMENT0)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,raw)
      if(gl.getError()!==gl.NO_ERROR)throw Error('Failed to read cloud transmission')
    }finally{
      if(buffer!=null)gl.readBuffer(buffer)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior)
    }
    let steps=0,solid=0,empty=0
    for(let i=0;i<w*h;i++){
      const a=raw[i*4+3]
      if(!Number.isFinite(a))throw Error('Non-finite cloud transmission')
      if(i%w && Math.abs(a-raw[i*4-1])>.4)steps++
      if(a<.1)solid++
      if(a>.98)empty++
    }
    return {w,h,phase,known,went,steps,solid,empty}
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
    if (!camera) {
      const gl = f.scene.getEngine()._gl
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      report.gpu = debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
      camera = f.camera
      start = camera.alpha
      read = readDepth(gl,width,height)
      report.control = performance.now()
      return
    }
    if (index<0) return
    const d = f.describe()
    const {view,projection,eye,sun,ship,fov,position,output,render,jitter,weather} = d
    const frame = {index,phase:index%length,view,projection,eye,sun,ship,fov,position,
      output,render,jitter,radiance:d.radiance,grain:f.detailGrain,rain:weather.rain,snow:weather.snowDepth,animated:f.animated,
      range:f.distance,chart:ground?.chart,active:ground?.active,depthEye:ground?.observer,
      survey:ground?.survey,whole:d.whole,detail:d.ground?.metres,covered:d.ground?.covered,
      focused:d.ground?.focused,meshes:d.size,draws:d.calls,web:d.webReady,sky:d.sky,
      portShare:f.portShare,height:f.viewHeight,ms:performance.now()-report.control}
    if (frame.animated !== 22) throw Error('Missing fixture animation clock')
    if(crossing){
      const range=crossing==='fast'?[50,76]:[79,139]
      if(index>=range[0] && index<=range[1]){
        frame.trace=opacity(f)
        if(frame.trace.phase!==index+34)throw Error('Cloud phase did not follow the recorded frame')
      }
    }
    const depth=read(f.lumen)
    if (!depth) throw Error('Missing or nonfinite depth')
    ctx.drawImage(f.canvas,0,0,width,height)
    const rgba=ctx.getImageData(0,0,width,height).data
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
    images.push([index,thumbnail.toDataURL('image/png')])
    if (snap.has(index)) images.push(['full-'+index,f.canvas.toDataURL('image/png')])
    if (index+1===length*cycles) window.__holdFlight=report.done=true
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
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER})
  for(const name of names) {
    assert(Object.hasOwn(sites,name),name)
    const [position,heading,rain,extra]=sites[name]
    const site='?start=air&at='+position+'&heading='+heading+'&time=12:45&weather='+rain+extra
    const folder=join(out,name)
    mkdirSync(folder,{recursive:true})
    const page=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:2})
    const problems=[]
    page.on('pageerror',e=>{
      problems.push(e.message)
      void page.evaluate(()=>{if(window.continuity)window.continuity.done=true}).catch(()=>{})
    })
    try {
      const opts=JSON.stringify({length,cycles,width,height,crossing,plate:frameList})
      await page.addInitScript({content:'('+observe.toString()+')({...'+opts+',readDepth:'+depthReader.toString()+',compare:'+compareDepth.toString()+'})'})
      await page.goto(new URL('/sandbox.html'+site,server.resolvedUrls.local[0]).href)
      await page.waitForFunction(()=>window.continuity?.done||window.continuity?.losses,null,{timeout:210000})
      const report=await page.evaluate(()=>window.continuity)
      assert.deepEqual(problems,[])
      assert.equal(report.losses,0)
      assert.equal(report.samples.length,length*cycles)
      const rounds=Array.from({length:cycles},(_,j)=>stats(report.samples.slice(j*length,(j+1)*length)))
      writeFileSync(join(folder,'report.json'),JSON.stringify({...report,site,length,width,height,crossing,rounds}))
      const total=await page.evaluate(()=>window.framesCaptured.length)
      for(let j=0;j<total;j+=8){
        const batch=await page.evaluate(offset=>window.framesCaptured.slice(offset,offset+8),j)
        for (const [i,png] of batch) writeFileSync(join(folder,i+'.png'),Buffer.from(png.split(',')[1],'base64'))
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
