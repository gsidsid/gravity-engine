import { withGPU } from './gpu-fixture.mjs'
import { flightCapture } from '../scripts/flight-capture.mjs'
import { coverSamples } from '../scripts/flight-cover.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { analyse, delivery, surveyDifference, issues } from '../scripts/flight-paths.mjs'
import { reviewIndex } from '../scripts/renderer-report.mjs'
import { assessDepth, compareDepth, depthReader, depthSummary } from '../scripts/flight-depth.mjs'

const width = 256, height = 144
// Serialize exactly as the in-page probe. This floor rises steeply to
// the right. A suspended deck hides different ground on the two passes.
const compare = Function('return (' + compareDepth.toString() + ')')()
function draw(east, deck = true) {
  const frame = {
    active: true, chart: [1, 1], focus: [east, 0], height: 72, eye: [0, 0, 0], depthEye: [east, 72, 0],
    ground: [.39 * east],
    view: [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1],
    projection: [height / width, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, -1, 0],
  }
  const depth = new Float32Array(width * height)
  const gray = new Uint8Array(depth.length)
  for (let i = 0; i < depth.length; i++) {
    const u = (i % width + .5 - width / 2) / 72
    const v = (Math.floor(i / width) + .5 - height / 2) / 72
    const roof = deck && Math.abs(east + u * 32) < 12 && Math.abs(v * 32) < 19
    const d = roof ? 32 : (72 - .39 * east) / (1 + .39 * u + .09 * v)
    const x = east + u * d, z = v * d
    depth[i] = d
    gray[i] = roof ? 74 + 31 * Math.sin(x + z) :
      153 + 40 * Math.cos(.81 * x + .25 * z) + 36 * Math.sin(.5 * z - .19 * x)
  }
  frame.mean = analyse(gray, gray, width, height).mean
  return { frame, depth, gray }
}

const a = draw(0)
function pair(a, b) {
  const raw = analyse(a.gray, b.gray, width, height, a.frame, b.frame)
  const depth = compare(a, b, width, height)
  return { raw, depth }
}

test('measured relief distinguishes parallax and newly exposed ground from a jump', () => {
  const { raw, depth } = pair(a, draw(18))
  assert.ok(raw.hard > .035)
  assert.ok(!raw.motion?.likely)
  assert.equal(assessDepth(depth, a.frame, raw), 'parallax supported')
  for (const view of [depth.forward, depth.backward]) {
    assert.ok(view.occluded > 80)
    assert.ok(view.overlap > 5000)
    assert.equal(view.gap, 0)
    assert.ok(view.aligned < .5 * view.fixed)
  }
})

test('disappearance and appearance of an entire deck are not ordinary occlusion', () => {
  const b = draw(18, false)
  const missing = pair(a, b).depth
  const arriving = pair(b, a).depth
  assert.equal(missing.forward.gap, 16)
  assert.ok(missing.forward.missing > 400)
  assert.deepEqual(arriving.backward, missing.forward)
  assert.equal(missing.backward.gap, 0)
  for (const pair of [missing, arriving])
    assert.equal(assessDepth(pair, a.frame, b.frame), 'geometry discrepancy')
})

test('a tile hole inside a fast pass is detected even when its colour is unchanged', () => {
  const b = draw(18)
  for (let y = 31; y < 39; y++) b.depth.fill(0, y * width + 151, y * width + 159)
  const { depth } = pair(a, b)
  assert.equal(assessDepth(depth, a.frame, b.frame), 'geometry discrepancy')
  assert.ok(depth.forward.gap >= 5)
  const f = { ...b.frame, jump: true, depth: { ...depth, ms: 1 } }
  const summary = depthSummary([a.frame, f])
  assert.equal(summary.motion.supportedJumps, 1)
  assert.deepEqual(summary.flagged, { 'geometry discrepancy': 1 })
  assert.equal(f.jump, true)
})

test('depth agreement cannot excuse a missing texture, dropped black block or trailing flash', () => {
  for (const shade of [255, 0]) {
    const b = draw(18)
    for (let y = 32; y < 40; y++) b.gray.fill(shade, y * width + 152, y * width + 160)
    const { raw, depth } = pair(a, b)
    if (shade === 0) assert.equal(raw.blacks, 1)
    assert.equal(depth.backward.gap, 0)
    assert.equal(assessDepth(depth, a.frame, raw), 'image discrepancy')
  }
  const { raw, depth } = pair(a, draw(18))
  for (const fault of [{ blacks: 1 }, { flash: true }, { rise: 5 }, { spots: { count: 1 } },
    { issues: ['terrain coverage'] }, { mean: a.frame.mean + 13 }])
    assert.equal(assessDepth(depth, a.frame, { ...raw, ...fault }), 'other fault')
})

test('inadequate evidence remains explicit and raw jump flags survive the separate diagnosis', () => {
  const b = draw(18)
  for (const invalid of [{ ...b, depth: undefined }, { ...b, frame: { ...b.frame, chart: [7, 8] } },
    { ...b, frame: { ...b.frame, depthEye: [0, NaN, 0] } }])
    assert.equal(assessDepth(compare(a, invalid, width, height), a.frame, b.frame), 'unavailable')
  const empty = { ...b, depth: new Float32Array(width * height) }
  assert.equal(assessDepth(compare(empty, empty, width, height), b.frame, b.frame), 'inconclusive')
  const { raw, depth } = pair(a, b)
  const f = { ...raw, jump: true, issues: ['unexplained change'], depth: { ...depth, ms: 3 } }
  const summary = depthSummary([a.frame, f])
  assert.deepEqual(summary.flagged, { 'parallax supported': 1 })
  assert.deepEqual(f.issues, ['unexplained change'])
  assert.equal(f.jump, true)
  assert.equal(f.motion.likely, false)
  assert.equal(f.hard, raw.hard)
  const faults = [{ frame: 1, reasons: ['frame jump', 'planet blend discontinuity'] }]
  const retained = depthSummary([a.frame, { ...f, frame: 1 }], faults)
  assert.deepEqual(retained.flagged, { 'other fault': 1 })
  assert.deepEqual(faults[0].reasons, ['frame jump', 'planet blend discontinuity'])
})

// GRAVITY_BROWSER=chromium node tests/flight-paths-depth.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('WebGPU reads current temporal depth with signed values and correct row orientation', async () => {
    const sample = await withGPU(async ({take, reader}) => {
      const { engine, device, Constants } = window.fixture
      const capture = Function('return (' + take + ')')()
      const read = Function('flightCapture', 'return (' + reader + ')')(capture)(engine, 3, 3)
      const make = (rows, surface = false) => {
        const target = engine.createRenderTargetTexture({width:6, height:6},
          { type:Constants.TEXTURETYPE_HALF_FLOAT, generateDepthBuffer:false, generateMipMaps:false })
        const values = new DataView(new ArrayBuffer(6 * 6 * 8))
        for(let i=0;i<36;i++){
          const row=Math.floor(i/12), col=Math.floor(i%6/2)
          values.setFloat16(i*8+6,rows[row],true)
          if(surface)values.setFloat16(i*8,(row*3+col)&7,true)
        }
        device.queue.writeTexture({texture:target.texture._hardwareTexture.underlyingResource},
          values,{bytesPerRow:6*8},[6,6])
        return target
      }
      const image = [make([-49,0,2512]),make([-48,1,2513])]
      const frames = []
      for (const count of [2, 3]) {
        engine.beginFrame()
        const depth = read({ count, targets: { image } })
        engine.endFrame()
        frames.push(Array.from(await depth))
      }
      // Replace only the middle band with cloud. In one submission compare
      // the standalone attachment read and the recorder's combined dispatch.
      const audit = make([-49,117,2512],true), material = new Uint8Array(9)
      engine.beginFrame()
      const standalone = read({ count: 2, targets: { image } },audit,material)
      const paired = new Promise((resolve,reject)=>{
        let result
        const recorder=capture(engine,3,3,(item,rgba,shown)=>{
          result={shown:[...shown],surface:[...item.surface],material:[...item.material],rgb:[...rgba.slice(0,3)]}
        },reject,1,false,true)
        const pass=engine._renderEncoder.beginRenderPass({colorAttachments:[{
          view:engine._context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[1,0,0,1],
        }]})
        pass.end()
        recorder.enqueue({r:{frame:0}},image[0],audit)
        recorder.finish(()=>resolve(result))
      })
      engine.endFrame()
      const [surface,recording]=await Promise.all([standalone,paired])
      for (const t of [...image,audit]) t.dispose()
      return {frames,surface:[...surface],material:[...material],recording}
    }, {take: flightCapture.toString(), reader: depthReader.toString()})
    assert.deepEqual(sample.frames[0], [2512, 2512, 2512, 0, 0, 0, -49, -49, -49])
    assert.deepEqual(sample.frames[1], [2512, 2512, 2512, 1, 1, 1, -48, -48, -48])
    assert.deepEqual(sample.surface, [2512, 2512, 2512, 117, 117, 117, -49, -49, -49])
    assert.deepEqual(sample.material, [6, 7, 0, 3, 4, 5, 0, 1, 2])
    assert.deepEqual(sample.recording, {
      shown:sample.frames[0],surface:sample.surface,material:sample.material,rgb:[255,0,0],
    })
    assert.deepEqual(coverSamples(sample.recording.shown,sample.recording.surface), {occluded:3,exposed:3})
  })

test('local depth defects lose the full hold and remain searchable beside raw changes', () => {
  const a = [0, 17, 321, 340].map((ms, frame) => ({
    frame, ms, at:frame-1, alt:100, active:false, low:false, mapped:true, lighting:true
  }))
  const steady = { gap:0, stain:0, bias:0 }
  a[1].depth = { forward:{...steady, gap:6, gapAt:[24,28]}, backward:steady }
  a[1].jump = true
  a[2].depth = { forward:steady, backward:{...steady, stain:12, stainAt:[68,44]} }
  const d = delivery(a, { budget:34, pixels:true })
  assert.equal(d.incompleteMs,323)
  assert.equal(d.flaggedOrLateMs,323)
  assert.equal(d.problems['unexplained change'].ms,304)
  assert.equal(d.problems['geometry discrepancy'].ms,304)
  assert.equal(d.problems['image discrepancy'].ms,19)
  const raw = [{frame:1,reasons:['frame jump']}]
  const {alerts,counts,marks} = reviewIndex(a,raw,true)
  assert.equal(alerts.length,2)
  assert.equal(counts['geometry discrepancy'],1)
  assert.equal(counts['hold over 100 ms'],1)
  assert.deepEqual(raw[0].reasons,['frame jump'])
  assert.deepEqual(marks[1],{cell:[24,28],offset:-1})
  assert.deepEqual(marks[2],{cell:[68,44],offset:0})
  assert.equal(reviewIndex(a,raw,false).counts['hold over 100 ms'],undefined)
})


if (process.argv.includes('--gpu'))
  test('buffered WebGPU flight capture preserves colour, depth and frame order through a missing channel', async () => {
    const result = await withGPU(async source => {
      const capture = Function('return ('+source+')')()
      const { engine, device, Constants } = window.fixture
      const target = engine.createRenderTargetTexture({width:32, height:16},
        { type:Constants.TEXTURETYPE_HALF_FLOAT, generateDepthBuffer:false, generateMipMaps:false })
      const module = device.createShaderModule({code:`
        struct Vertex {
          @builtin(position) position: vec4f,
          @location(0) @interpolate(flat) frame: u32,
        }
        struct Pixel {
          @location(0) colour: vec4f,
          @location(1) depth: vec4f,
        }
        @vertex fn main(@builtin(vertex_index) index: u32, @builtin(instance_index) frame: u32) -> Vertex {
          let p = vec2f(f32(index & 1u), f32(index >> 1u)) * 4. - 1.;
          return Vertex(vec4f(p,0.,1.),frame);
        }
        @fragment fn paint(v: Vertex) -> Pixel {
          let f = f32(v.frame);
          let top = v.position.y < 8.;
          let colour = select(vec4f(0.,f/255.,0.,1.), vec4f((f+2.)/255.,0.,1.,1.), top);
          return Pixel(colour,vec4f(0.,0.,0.,select(f-4.,300.+f,top)));
        }
      `})
      const program = device.createRenderPipeline({
        layout:'auto', vertex:{module,entryPoint:'main'}, fragment:{module,entryPoint:'paint',
          targets:[{format:engine._context.getCurrentTexture().format},{format:'rgba16float'}]},
      })
      const seen=[], times=[]
      let maps=0
      const original = GPUBuffer.prototype.mapAsync
      GPUBuffer.prototype.mapAsync=function(...args){ maps++; return original.apply(this,args) }
      try {
        const count=await new Promise((done,fail)=>{
          const reader=capture(engine,8,4,({r},pixels,depth)=>{
            times.push(r.fenceByMs)
            seen.push([r.frame,...pixels.slice(0,3),...pixels.slice(-4,-1),depth?.[0]??null,depth?.at(-1)??null])
          },fail)
          for(let frame=0;frame<11;frame++){
            engine.beginFrame()
            const attachments=[engine._context.getCurrentTexture().createView(),target.texture._hardwareTexture.view]
            const pass=engine._renderEncoder.beginRenderPass({colorAttachments:attachments.map(view=>({
              view, loadOp:'clear', storeOp:'store',
            }))})
            pass.setPipeline(program)
            pass.draw(3,1,0,frame)
            pass.end()
            reader.enqueue({r:{frame}},frame===4?undefined:target)
            engine.endFrame()
          }
          reader.finish(done)
        })
        return {count,seen,maps,times}
      } finally {
        GPUBuffer.prototype.mapAsync=original
        target.dispose()
      }
    },flightCapture.toString(),{width:32,height:16})
    assert.equal(result.count,11)
    assert.equal(result.maps,3)
    assert.ok(result.times.every((t,i,a)=>Number.isFinite(t)&&(!i||t>=a[i-1])))
    assert.deepEqual(result.seen,Array.from({length:11},(_,i)=>
      [i,i+2,0,255,0,i,0,i===4?null:i-4,i===4?null:i+300]))
  })

test('a local change on a matched survey can be smaller than one percent of the image', () => {
  // Awkward dimensions put a remainder on both edges. Exercise the final
  // block in particular, where a rounded-down implementation missed pixels.
  const w=257,h=145,a=new Uint8Array(w*h*3).fill(80)
  const b=new Uint8Array(w*h*3).fill(111)
  const quiet=surveyDifference(a,b,w,h)
  assert.equal(quiet.suspect,false)
  assert.equal(quiet.count,0)
  assert.equal(quiet.mean,31)
  assert.throws(()=>surveyDifference(a,b,w,h-1), /equally sized/)
  for(let y=136;y<h;y++)b.fill(112,(w*y+248)*3,(w*y+w)*3)
  const q=surveyDifference(a,b,w,h)
  assert.equal(q.count,81)
  assert.ok(q.ratio<.01)
  assert.deepEqual(q.cell,[248,136])
  assert.equal(q.peak,1)
  assert.ok(q.suspect)
  const a0={ms:0,frame:0,survey:0},b1={ms:20,frame:1,survey:1,surveyChange:q,mapped:true,lighting:true}
  assert.deepEqual(issues(b1,false,true),['survey discontinuity'])
  const {counts,marks}=reviewIndex([a0,b1],[],false)
  assert.equal(counts['survey replacement'],1)
  assert.equal(counts['survey discontinuity'],1)
  assert.deepEqual(marks[1],{cell:[248,136],offset:0})
  assert.deepEqual(reviewIndex([a0,{...b1,surveyChange:quiet}],[],false).counts,{'survey replacement':1})
  assert.deepEqual(reviewIndex([{...a0,survey:undefined},{...b1,surveyChange:undefined}],[],false).counts,{})
})

test('a diffuse survey change can be significant without a single prominent block', () => {
  const a=new Uint8Array(width*height*3),b=a.slice()
  for(let i=0;i<width*height;i+=71)b[3*i]=96
  const q=surveyDifference(a,b,width,height)
  assert.ok(q.peak<.20 && q.ratio>=.01 && q.suspect)
})
