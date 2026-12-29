// Diagnostic build only. From apps/web, build each checkout with the same fixture
//   node scripts/renderer-fixture.mjs --root . --out /tmp/grass-build
//   GRAVITY_BROWSER=chromium node scripts/grass-phases.mjs /tmp/grass-build /tmp/grass
// Pass the first report directory as argv[4] to require matched controls.
// Reading images changes timing. Never use this report for throughput.
import { webGPUArgs } from './gpu-observer.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { readCanvas, watchRenderer, rendererDevice } from './renderer-webgpu.mjs'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { preview } from 'vite'

const [, , dist, out, reference] = process.argv
assert(dist && out, 'Pass the fixture directory and an output directory')
const routes = {
  calm:  { weather:0 },
  storm: { weather:98 },
  held:  { weather:98, hold:true },
  woods: { weather:98, forest:true },
}
const frames = 282, size = [588,244]
function observe({ forest, hold, size, frames }, capture) {
  const test = window.grassTest = { controls:[], files:[] }
  let view, base, alpha, i = -1
  const pending = []
  function save(engine, index, crop) {
    pending.push(capture(engine, crop).then(
      ({png}) => test.files.push([index, png]),
      error => { test.failure = String(error) },
    ))
  }
  window.__beforeFlightFrame = sample => {
    if (!view || !sample?.air || i >= frames - 1) return
    base ??= structuredClone(sample)
    const t = Math.max(0, ++i - 55)
    const ramp = x => .5 - .5 * Math.cos(Math.PI * Math.min(1,Math.max(0,x)))
    view.inertialBetaOffset = view.inertialAlphaOffset = 0
    view.alpha = alpha
    view.beta = 1.22 + .46 * (ramp(t/58) - ramp((t-157)/58))
    window.__flightAnimation = hold ? 22 : 22+i/30
    return base
  }
  window.__afterFlightFrame = f => {
    if (window.__holdFlight || f.canvas.dataset.state !== 'ready' || !f.sample?.air) return
    if (!view) {
      if (f.lumen.count%32 !== 17) return
      view = f.camera
      alpha = view.alpha
      return
    }
    if (i < 0) return
    const d = f.describe()
    const {position,eye,view:camera,projection,jitter,output,render,sun,weather} = d
    test.controls.push({ i, position, eye, camera, projection, jitter, output, render, sun,
      rain:weather.rain, snow:weather.snowDepth, animated:f.animated, fov:f.camera.fov })
    if (i === 141 || i === 240) save(f.scene.getEngine(), i)
    if ((i >= 78 && i <= 112) || (i >= 143 && i <= 208) || (i >= 213 && i <= 239) || (i >= 243 && i <= 275)) {
      const x = Math.floor(output[0]*(forest ? .645 : .06)), y = Math.floor(output[1]*(forest ? .525 : .706))
      save(f.scene.getEngine(), i, { x, y, width:size[0], height:size[1] })
    }
    if (i === frames - 1) {
      window.__holdFlight = true
      Promise.all(pending).then(() => { test.done = true })
    }
  }
}

async function measure(folder, first, last) {
  let left, previous, changes = 0, flashes = 0, jump = 0, pixels = 0, triples = 0
  const mean = new Float32Array(size[0]*size[1])
  for (let i = first; i <= last; i++) {
    const rgb = await sharp(join(folder,i+'.png')).removeAlpha().raw().toBuffer()
    const now = new Float32Array(mean.length)
    assert.equal(rgb.length,now.length*3)
    for (let p = 0; p < now.length; p++) {
      const y = now[p] = (rgb[p*3] + 2*rgb[p*3+1] + rgb[p*3+2])*.25
      mean[p] += y/(last-first+1)
      if (!previous) continue
      pixels++
      const delta = Math.abs(y-previous[p])
      changes += delta
      if (delta>12) jump++
      if (!left) continue
      triples++
      if (delta>16 && Math.abs(previous[p]-left[p])>16 &&
          Math.abs(y-left[p])<16 && Math.abs(previous[p]-(y+left[p])*.5)>24) flashes++
    }
    left = previous
    previous = now
  }
  let dx = 0, dy = 0
  for (let p = 0; p < mean.length; p++) {
    if (p%size[0]) dx += Math.abs(mean[p]-mean[p-1])
    if (p>=size[0]) dy += Math.abs(mean[p]-mean[p-size[0]])
  }
  return { first, last, changes:changes/pixels, largePercent:100*jump/pixels,
    singleFramePercent:100*flashes/triples, meanEdge:.5*(dx/(mean.length-size[1])+dy/(mean.length-size[0])) }
}

const app = await preview({configFile:false, logLevel:'error', build:{outDir:resolve(dist)}, preview:{host:'127.0.0.1', port:0}})
let browser
try {
  browser = await chromium.launch({channel:process.env.GRAVITY_BROWSER, headless:!process.env.GRAVITY_HEADED, args: webGPUArgs()})
  for (const [name,route] of Object.entries(routes)) {
    const folder = join(out,name)
    mkdirSync(folder,{recursive:true})
    const page = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
    const errors = []
    const failure = Promise.withResolvers()
    await watchRenderer(page, error => {
      errors.push(String(error))
      failure.resolve()
    })
    try {
      const options = JSON.stringify({...route,size,frames})
      await page.addInitScript({content:'('+observe.toString()+')('+options+','+readCanvas.toString()+')'})
      const spot = route.forest ? '52.0689,-17.6629,0&heading=120' : '-10.5883,-99.8597,0&heading=255'
      const path = '/sandbox.html?start=landed&at='+spot+'&weather='+route.weather+'&time=12:45'
      await page.goto(new URL(path,app.resolvedUrls.local[0]).href)
      await Promise.race([
        failure.promise,
        page.waitForFunction(() => window.grassTest?.done || window.grassTest?.failure ||
          window.__flightGPU.losses.length || window.__flightGPU.errors.length, null, {timeout:420000}),
      ])
      const gpu = await rendererDevice(page, errors)
      assert.deepEqual(errors,[],name+' graphics errors: '+errors.join(' / '))
      const run = await page.evaluate(() => {
        const {files,...r} = window.grassTest
        return {...r,files:files.length}
      })
      assert.ok(!run.failure,run.failure)
      assert.equal(run.done,true)
      run.gpu = gpu.devices.at(-1)
      run.losses = gpu.losses.length
      assert.equal(run.controls.length,frames)
      for (const [i,s] of run.controls.entries()) {
        assert.equal(s.i,i)
        assert.equal(s.animated,route.hold?22:22+i/30)
        if (i>=143 && i<=208) assert.deepEqual(s.camera,run.controls[143].camera)
      }
      if (reference) {
        const ref = JSON.parse(readFileSync(join(reference,name,'report.json'),'utf8'))
        for (let i=0;i<frames;i++) assert.deepEqual(run.controls[i],ref.controls[i],name+' frame '+i)
      }
      for (let j=0;j<run.files;j++) {
        const [i,src] = await page.evaluate(j => window.grassTest.files[j],j)
        writeFileSync(join(folder,i+'.png'),Buffer.from(src,'base64'))
      }
      run.metrics = {
        low:await measure(folder,143,208), cycle:await measure(folder,161,192),
        down:await measure(folder,78,112), up:await measure(folder,213,239), returned:await measure(folder,243,275),
      }
      writeFileSync(join(folder,'report.json'),JSON.stringify(run))
      console.log(name,run.gpu,run.metrics.low)
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await app.close()
}
