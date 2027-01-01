import assert from 'node:assert/strict'
import test from 'node:test'
import { markContactEdges, flightTimer, contactEdge, analyse, lensGrid, surfaceClearance, course, delivery, onCourse, droppedPixels, followSurvey, locations, routeObstacles, surveyDifference, issues } from '../scripts/flight-paths.mjs'
import { reviewIndex } from '../scripts/renderer-report.mjs'

import { structures, urbanStructures, obstacleAt } from '../src/sandbox/simulation/sites.ts'
import { address, building } from '../src/sandbox/urban/chart.ts'

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`)
const length = (p, q) => Math.hypot(p.east - q.east, p.south - q.south, p.up - q.up)

test('small square holes can escape the total and local area thresholds on a held pose', () => {
  const w=1024, h=576, bank=new Uint8Array(w*h*3).fill(64)
  const pair=(a,b)=>surveyDifference(a,b,w,h,w/2,h/2)
  function reeds(offset,colour) {
    const rgb=bank.slice()
    for (const left of [188,200,212]) {
      for (let y=126+offset; y<132+offset; y++)
        rgb.fill(colour,(y*w+left+offset)*3,(y*w+left+offset+6)*3)
    }
    return rgb
  }
  const water=reeds(0,200)
  const q=pair(bank,water)
  assert.equal(q.count,108)
  assert.equal(q.suspect,false)
  assert.equal(q.corners.count,12)
  assert.equal(q.corners.peak,12)
  assert.equal(q.corners.suspect,true)
  const f={frame:1,ms:16,survey:1,lighting:true,mapped:true,surveyChange:q}
  assert.deepEqual(issues(f,false,true),['grid-aligned corners'])
  const {marks,counts}=reviewIndex([{frame:0,survey:0,ms:0},f],[],false)
  assert.equal(counts['grid-aligned corners'],1)
  assert.deepEqual(marks[1],{cell:q.corners.cell,offset:0,size:16})
  const [x,y]=marks[1].cell
  assert.ok(x<=188/4 && x+16>=218/4 && y<=126/4 && y+16>=132/4)
  // Dark islands matter too. Keep the signal distinct from a persistent
  // fence, off-grid corners, gentle texture changes and a straight bank.
  assert.equal(pair(bank,reeds(0,10)).corners.peak,12)
  assert.equal(pair(water,water).corners.count,0)
  assert.equal(pair(bank,reeds(1,200)).corners.count,0)
  assert.equal(pair(bank,reeds(0,105)).corners.count,0)
  assert.equal(pair(bank,bank.slice().fill(255,3*w*h/2)).corners.count,0)
  assert.equal(surveyDifference(bank,water,w,h).corners,undefined)
})

test('the vertical routes reach their advertised altitude at the requested speed', () => {
  const settings = { seed: 68341, speed: 2140, rate: 30, steps: 120 }
  for (const [profile, peak] of Object.entries({ orbit: 155000, return: 19000, entry: 11000, cloud: 4600 })) {
    const path = course({ ...settings, profile })
    assert.equal(path.length, settings.steps + 1)
    assert.deepEqual(path, course({ ...settings, profile }))
    close(path[60].up, peak)
    close(path.at(-1).up, 0)
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k]
      assert.ok(b.seconds > a.seconds)
      close(length(a, b), settings.speed * (b.seconds - a.seconds))
      if (profile === 'return') close(length(b, path[settings.steps - k]), 0)
    }
  }
  const hold = course({ ...settings, profile: 'hold' })
  close(hold.at(-1).seconds, settings.steps / settings.rate)
  for (const p of hold) close(length(p, hold[0]), 0)
})

test('a low pass descends from a high arrival to the measured surface while keeping the start, speed and roof clearance', () => {
  for (const speed of [160, 535]) {
    const profile = 'contour'
    const path = course({ seed: 68341, speed, rate: 30, steps: 300, profile })
    assert.ok(path.every(p => p.up === 0))
    const ground = () => 115
    const roofs = path.map((_, i) => i === 190 ? 206 : -Infinity)
    const planned = followSurvey(path, ground, 545, speed, 45, roofs, true)
    close(planned[0].up, 0)
    close(545 + planned[190].up - roofs[190], 45)
    close(545 + planned.at(-1).up - ground(), 45)
    for (let i = 1; i < planned.length; i++) {
      const a=planned[i-1], b=planned[i]
      close(length(a, b), speed * (b.seconds - a.seconds))
      assert.ok(545 + b.up >= ground() + 45 - 1e-6)
      assert.ok(Math.abs(b.up - a.up) <= .58 * speed / 30 + 1e-6)
    }
  }
})

test('followSurvey raises both sides of a ridge once, keeping time and the first pose', () => {
  const path = Array.from({ length: 25 }, (_, i) => ({ east: i * 10, south: 0, up: 0, seconds: i }))
  let calls = 0
  const ground = (x) => {
    calls++
    return x === 120 ? 140 : NaN
  }
  assert.equal(followSurvey(path, ground, 100, 10, 0), path)
  const raised = followSurvey(path, ground, 100, 10, 10)
  assert.equal(calls, path.length)
  assert.deepEqual(raised[0], path[0])
  close(raised[12].up, 50)
  close(raised[10].up, 38.4)
  close(raised[14].up, 38.4)
  assert.ok(path.every(p => p.up === 0))
  for (let i = 1; i < raised.length; i++) {
    const a = raised[i - 1], b = raised[i]
    close(length(a, b), (b.seconds - a.seconds) * 10)
  }
})

test('random locations are reproducible, valid, and distributed by surface area', () => {
  const sites = locations(2000, 3415)
  assert.deepEqual(sites, locations(2000, 3415))
  assert.notEqual(sites[0], locations(1, 3416)[0])
  let equatorial = 0
  for (const site of sites) {
    const p = new URLSearchParams('flight=' + site)
    const [lat, lon, h] = p.get('at').split(',').map(Number)
    assert.equal(p.get('globe'), '1')
    assert.ok(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)
    assert.ok(h >= 140 && h <= 5040 && +p.get('day') >= 1 && +p.get('day') <= 155)
    if (Math.abs(lat) < 30) equatorial++
  }
  assert.ok(equatorial > 900 && equatorial < 1100)
})

const width = 256, height = 144
// A straight-down camera at 72 m, one metre per pixel at the ground.
const pose = (x, z) => ({
  active: true, focus: [x, z], ground: [0], height: 72, eye: [0, 0, 0], chart: [1, 1],
  view: [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1],
  projection: [height / width, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, -1, 0, 0, -1, 0],
})
function image(dx, dz, salt = 0) {
  return Uint8Array.from({ length: width * height }, (_, i) => {
    const x = Math.floor((i % width + dx) / 3), z = Math.floor((Math.floor(i / width) + dz) / 3)
    const k = Math.imul(3967 * z + x + salt, 0x9e3779b1)
    return 24 + ((Math.imul(k ^ (k >>> 16), 0x85ebca6b) >>> 24) % 208)
  })
}
const previous = image(0, 0), current = image(18, -12)
const before = { ...pose(0, 0), mean: analyse(previous, previous, width, height).mean }
const after = pose(18, -12)

test('projected fast motion is distinct from the unchanged raw 8x8 evidence', () => {
  // The recorder serializes the function into the isolated test page.
  const score = Function('return (' + analyse.toString() + ')')()
  const raw = score(previous, current, width, height)
  assert.ok(raw.hard > 0.035)
  const { motion, ...rest } = score(previous, current, width, height, before, after)
  assert.deepEqual(rest, raw)
  assert.equal(motion.likely, true)
  assert.equal(motion.hard, 0)
  close(motion.pixels, Math.hypot(18, 12))
  assert.equal(motion.regions, 4)
  assert.ok(motion.overlap < 1)
})

test('a camera path alone never excuses an unrelated picture, lost terrain or illumination jump', () => {
  for (const [frame, view] of [
    [image(18, -12, 793), after],
    [current, pose(-18, 12)],
    [current, pose(0, 0)],
    [current, { ...after, chart: [2, 1] }],
    [current, { ...after, ground: [null] }],
    [current, { ...after, view: [] }],
    [current.map(v => v + 20), after],
  ]) {
    const score = analyse(previous, frame, width, height, before, view)
    assert.ok(score.hard > 0.035)
    assert.ok(!score.motion?.likely)
  }
})

test('black tiles and transient isolated pixels survive motion classification', () => {
  const a = new Uint8Array(width * height).fill(155)
  const b = a.slice()
  for (let y = 40; y < 48; y++) b.fill(0, y * width + 64, y * width + 72)
  const black = analyse(a, b, width, height, { ...before, mean: 155 }, after)
  assert.equal(black.blacks, 1)
  assert.ok(black.jumps[0].gone)
  assert.deepEqual(black.peak, [64, 40])
  assert.ok(!black.motion?.likely)
  assert.equal(droppedPixels(a, b, a, width, height).count, 0)
  b[35 * width + 75] = 0
  assert.deepEqual(droppedPixels(a, b, a, width, height), { count: 1, examples: [[75, 35]] })
  assert.equal(droppedPixels(a, b, b, width, height).count, 0)
})

// A corridor excerpt from the surveyed F1 globe chart, seed 2026. Keep
// the original station rotation and the two towers near the 4× pull-up.
// Only house indices/counts have been rebased to these two addresses.
const f1 = {
  base: 180, theme: 'ice', central: [], districts: [],
  stationBoxes: [[3520,2890,67.72,25.14,215.0306,29.572,0.64279745,-0.76603619]],
  capital: {
    basins: [], quays: [], walks: [],
    wards: [
      [-14694.774097440031,370.0552949355682,228,172,535,362,-0.1548899338321629,-0.9879317326604447,0,0,7,3892196522],
      [-18256.105646310883,549.0783252557458,252,132,519.0006804837028,289.0006804837028,-0.1548899338321629,-0.9879317326604447,0,1,5,10624991156],
      [-18035.520822385537,1195.3577304047033,313,172,661.5,449.5,-0.1548899338321629,-0.9879317326604447,1,1,5,922023504],
    ],
    houses: [[212,-62,47,26,121,157,0,3],[-92,66,79,51,154,88,0,2]],
  },
}
const readers = { structures, urbanStructures, address, building }

// The surveyed tower beside Range 04's R3 terraces reaches 608 m.
for (const [stand, x, leg] of [['R3-A', -2136, 37], ['R3-C', -2060, 58]])
  test(stand + ' clears the departure tower without teleporting or increasing 3D speed', () => {
    const path = course({ seed: 68341, steps: 300, speed: 160, profile: 'contour' })
    const site = { base: 384, central: [[-2234, -1037, 24, 50, 224]], districts: [] }
    const { roofs, segments } = routeObstacles(path, [x, -735], site, readers)
    const start = 371.75, ground = () => 180, margin = 45
    const plan = followSurvey(path, ground, start, 160, margin, roofs, true)
    const old = followSurvey(path, ground, start, 160, margin, roofs)
    assert.equal(segments.findIndex(Number.isFinite), leg)
    assert.ok(start + old[leg - 1].up < segments[leg])
    assert.deepEqual(plan[0], path[0])
    close(start + plan[leg - 1].up - segments[leg], margin)
    close(start + plan.at(-1).up, ground() + margin)
    for (let i = 1; i < plan.length; i++) {
      const a = plan[i - 1], b = plan[i]
      assert.equal(b.east, path[i].east)
      assert.equal(b.south, path[i].south)
      close(length(a, b), 160 * (b.seconds - a.seconds))
      assert.ok(start + Math.min(a.up, b.up) >= segments[i] + margin - 1e-6)
    }
  })

test('an unavoidable first segment remains a failed margin, even in contour mode', () => {
  const path = course({ seed: 68341, steps: 8, speed: 160, profile: 'contour' })
  const site = { base: 384, central: [[0, 0, 24, 50, 224]], districts: [] }
  const { roofs, segments } = routeObstacles(path, [0, 0], site, readers)
  const plan = followSurvey(path, () => 180, 371.75, 160, 45, roofs, true)
  assert.deepEqual(plan[0], path[0])
  assert.ok(371.75 + Math.min(plan[0].up, plan[1].up) < segments[1])
})

for (const speed of [535, 2140]) test(`an orbital pass at ${speed} m/s clears the F1 city without hiding its historical collision`, () => {
  const path = course({ seed: 68341, steps: 1250, speed, profile: 'orbit' })
  const origin = [838, -2115], altitude = 505, margin = 150
  const ground = () => 180
  const old = followSurvey(path, ground, altitude, speed, margin)
  const forecast = routeObstacles(path, origin, f1, readers)
  const raised = followSurvey(path, ground, altitude, speed, margin, forecast.roofs)
  assert.deepEqual(forecast, routeObstacles(path, origin, f1, readers))
  assert.deepEqual(old, followSurvey(path, ground, altitude, speed, margin))
  assert.deepEqual(raised[0], old[0])
  assert.ok(raised.at(-1).up > old.at(-1).up)
  assert.equal(Math.max(...raised.map(p => p.up)), 155000)
  if (speed === 2140) {
    close(forecast.segments[1245], 640.0006804837028)
    close(forecast.segments[1249], 815.5)
  }
  let conflict = false
  for (let i=1; i<path.length; i++) {
    const a = raised[i-1], b = raised[i]
    assert.equal(b.east, path[i].east)
    assert.equal(b.south, path[i].south)
    close(length(a,b), speed * (b.seconds - a.seconds))
    const top = forecast.segments[i]
    if (altitude + Math.min(old[i-1].up,old[i].up) < top) conflict = true
    assert.ok(altitude + Math.min(a.up,b.up) >= top + margin - 1e-6)
    if (i < 1200) continue
    for (let k=0; k<=80; k++) {
      const x = origin[0] + a.east + k*(b.east-a.east)/80
      const z = origin[1] + a.south + k*(b.south-a.south)/80
      const y = altitude + a.up + k*(b.up-a.up)/80
      assert.ok(y >= obstacleAt(f1,x,z) + margin - 1e-6)
    }
  }
  assert.ok(conflict)
})

test('rotated station hardware between samples is swept even when both endpoints are clear', () => {
  const path = [-200,-100,100,200].map((east,i) => ({east,south:0,up:0,seconds:i}))
  const offset = [3520,2890]
  const { roofs, segments } = routeObstacles(path, offset, f1, readers, 0)
  close(segments[2], 244.6026)
  assert.equal(segments[1], -Infinity)
  assert.equal(segments[3], -Infinity)
  for (const p of path) assert.equal(obstacleAt(f1,offset[0]+p.east,offset[1]), -Infinity)
  assert.equal(followSurvey(path, () => 180, 200, 535, 0, roofs), path)
  const safe = followSurvey(path, () => 180, 200, 535, 12, roofs)
  close(safe[1].up, 56.6026)
  close(safe[2].up, 56.6026)
})


test('a stalled display does not slow a live trajectory or step outside the route', () => {
  const path = [
    {east:0,south:0,up:0,ground:1,seconds:0},
    {east:535,south:0,up:0,ground:2,seconds:1},
    {east:535,south:1070,up:0,ground:4,seconds:3},
    {east:535,south:1070,up:535,ground:3,seconds:4},
  ]
  close(onCourse(path,0).point.east, 0)
  close(onCourse(path,.016).point.east, .016 * 535)
  close(onCourse(path,1).point.east, 535)
  close(onCourse(path,2).point.south, 535)
  close(onCourse(path,2).point.ground, 3)
  assert.equal(onCourse(path,3.8,0).at, 2)
  assert.equal(onCourse(path,50).at, 3)
  assert.deepEqual(onCourse(path,9).point, path.at(-1))
})

test('no cadence credit for incomplete imagery or frozen frames, even at high average rates', () => {
  const samples = [0, 16, 32, 2032, 2058].map((ms,i)=>({
    ms, frame:i, at:i-1, active:true, whole:true, lighting:true, focus:[-3550,1000],
    port:true, portShare:1, share:0, mapped:true, requiredMetres:4,
    tiles:{covered:true,focused:true,metres:4},metresTravelled:ms/1000*535,
  }))
  samples[0].port=false
  samples[1].lighting=false
  samples[2].tiles.metres=8
  samples[3].blacks=1
  const report=delivery(samples, {port:true,pixels:true,budget:34})
  assert.equal(report.incompleteMs,2058)
  assert.equal(report.longestIncompleteMs,2058)
  assert.equal(report.observedOnBudget,0)
  assert.equal(report.longestStall,2000)
  assert.equal(report.problems['incomplete port'].ms,16)
  assert.equal(report.problems['under-resolution'].ms,2000)
  assert.equal(report.problems['black block'].ms,26)
  close(report.farthest,1070)
  assert.equal(delivery([]),null)
  samples[0].port=samples[1].lighting=true
  samples[2].tiles.metres=2
  const timed=delivery(samples,{port:true,budget:34})
  assert.equal(timed.incomplete,0)
  assert.equal(timed.flaggedOrLateMs,1966)
  assert.equal(timed.unflaggedSubmissions,3)
})

test('a smooth orbit cannot dilute an incomplete low pass or a freeze at re-entry', () => {
  const samples = [0,10,30,40,50,250,290,300].map((ms,frame)=>({
    ms, at:frame-1, frame, alt:[100,6000,20000,103000,8000,1000,800,700][frame],
    low:false, active:false, mapped:true, lighting:true
  }))
  samples[0].lighting=false
  samples[5].blacks=1
  const d=delivery(samples,{budget:20,pixels:true})
  const phase=name=>d.phases.find(p=>p.name===name)
  assert.equal(phase('Orbit').observedOnBudget,1)
  assert.equal(phase('Re-entry').worst,4)
  assert.equal(phase('Re-entry').longest,200)
  assert.equal(phase('Low flight').incompleteMs,50)
  assert.equal(phase('Low flight').firstIssue,0)
  assert.equal(phase('Low flight').problems['black block'],40)
  close(d.phases.reduce((t,p)=>t+p.ms,0),d.elapsedMs)
  assert.deepEqual(d.passes.map(p=>[p.name,p.from,p.to]),[
    ['Low flight',0,1],['Climb',1,2],['Upper atmosphere',2,3],
    ['Orbit',3,4],['Re-entry',4,5],['Low flight',5,7]
  ])
  assert.equal(d.passes.at(-1).firstIssue,5)
  assert.equal(d.passes.at(-1).incompleteMs,40)
  close(d.phases.reduce((t,p)=>t+p.missedMs,0),d.flaggedOrLateMs)
  close(d.phases.reduce((t,p)=>t+p.incompleteMs,0),d.incompleteMs)
})

test('a context reset, missed picture and slow submission each lose the whole interval', () => {
  const frames=[0,12,2012,2030,2070,2090].map((ms,frame)=>({
    ms, frame, at:frame-1, active:false, mapped:true, lighting:true, alt:5000
  }))
  frames[1].graphicsLost=true
  frames[2].imageMissing=true
  const d=delivery(frames,{pixels:true,budget:33})
  assert.equal(d.checks,'image and scene')
  assert.equal(d.problems['graphics context lost'].ms,2000)
  assert.equal(d.problems['missing picture'].ms,18)
  assert.equal(d.longestBreakMs,2058)
  assert.equal(d.onTimeMs,32)
  close(d.unflaggedOnTime,32/2090)
  close(d.phases[0].unflaggedOnTime,32/2090)
  const scene=delivery(frames,{budget:33})
  assert.equal(scene.checks,'scene only')
  assert.equal(scene.onTimeMs,50)
  assert.equal(scene.incompleteMs,2000)
})

test('only measured complete pictures can meet a GPU deadline', () => {
  const settings={pixels:true,realtime:true,buffered:true,depth:true,budget:33}
  const a=[0,10,20,30,40,50,100,115].map((ms,frame)=>({
    frame, at:frame-1, ms, mean:95, fenceByMs:[8,46,47,49,51,55,110,134][frame],
    alt:180, lighting:true, mapped:true, active:true, low:true, whole:true,
    tiles:{covered:true,focused:true,metres:4}, requiredMetres:4,
    grid:{tested:3,short:0}, depth:{forward:{},backward:{}},
  }))
  a[2].grid.short=1
  a[3].depth={unavailable:'different charts'}
  delete a[4].grid
  const d=delivery(a,settings)
  assert.equal(d.audit.overMs,10)
  assert.equal(d.audit.maxFenceMs,36)
  assert.equal(d.audit.p95FenceMs,36)
  assert.equal(d.audit.unknownMs,20)
  assert.equal(d.audit.inspectedMs,95)
  assert.equal(d.audit.withinMs,25) // first image and 100–115 ms
  assert.equal(d.audit.longest,90)
  close(d.audit.share,25/115)
  close(d.phases[0].pictureShare,25/115)
  assert.ok(d.audit.share<d.unflaggedOnTime)
  assert.equal(delivery(a,{...settings,errors:['context lost']}).audit,null)
  for(const key of ['realtime','pixels','depth','buffered'])
    assert.equal(delivery(a,{...settings,[key]:false}).audit,null)
  for(const entry of [{frame:15},{mean:undefined},{imageMissing:true},{fenceByMs:NaN},{fenceByMs:35}]) {
    const b=a.slice()
    b[3]={...b[3],...entry}
    const missing=delivery(b,settings)
    assert.equal(missing.audit,null)
    assert.equal(missing.phases[0].pictureShare,null)
  }
})

test('a fast queue of unconfirmed pictures earns zero, even with a mapped orbit', () => {
  const frames=Array.from({length:101},(_,frame)=>({
    frame, ms:10*frame, at:frame-1, mean:70, alt:103000,
    active:false, mapped:true, lighting:true, fenceByMs:10*frame+40
  }))
  const d=delivery(frames,{pixels:true,realtime:true,depth:true,buffered:true,budget:33})
  assert.equal(d.rawFps,100)
  assert.equal(d.audit.share,0)
  assert.equal(d.audit.unknownMs,0)
  assert.equal(d.audit.longest,1000)
  assert.equal(d.phases[0].pictureShare,0)
})

test('fast submissions cannot hide CPU work, slow lighting, or a dropped image', () => {
  const settings={pixels:true,realtime:true,depth:true,buffered:true,budget:33}
  const frames=Array.from({length:6},(_,frame)=>({
    frame, at:frame-1, frameBeganMs:20*frame, ms:20*frame+19, fenceByMs:20*frame+34,
    mean:100, alt:100000, mapped:true, lighting:true, active:false,
  }))
  const d=delivery(frames,settings)
  assert.equal(d.rawFps,50)
  assert.equal(d.audit.fromUpdate,true)
  assert.equal(d.audit.maxFenceMs,15)
  assert.equal(d.audit.maxWorkMs,34)
  assert.equal(d.audit.overMs,0)
  assert.equal(d.audit.overWorkMs,100)
  assert.equal(d.audit.share,0)
  for (const f of frames) f.fenceByMs -= 5
  frames[3].lighting=false
  assert.equal(delivery(frames,settings).audit.share,.8)
  for (const t of [undefined,null,40,NaN,80]) {
    frames[3].frameBeganMs=t
    assert.equal(delivery(frames,settings).audit,null)
  }
  frames[3].frameBeganMs=60
  frames[4].imageMissing=true
  assert.equal(delivery(frames,settings).audit,null)
})

test('a live target needs every held picture through GPU completion, including arrival', async () => {
  const { meetsFlightTarget } = await import('../scripts/flight-paths.mjs')
  const settings = { pixels:true, realtime:true, depth:true, buffered:true, budget:33 }
  const frames=Array.from({length:42},(_,frame)=>({
    frame, at:frame-1, frameBeganMs:16*frame, ms:16*frame+3, fenceByMs:16*frame+11,
    mean:100, alt:frame===0||frame>=40?3000:100000, mapped:true, lighting:true, active:false,
  }))
  const report = options => delivery(frames,{...settings,...options})
  assert(meetsFlightTarget(report(),true))
  for (const key of ['buffered','pixels','depth','realtime']) {
    assert(!meetsFlightTarget(report({[key]:false}),true))
  }
  frames[40].flash=true
  const missing=report()
  assert.equal(missing.rawFps,62.5)
  assert.equal(missing.passes[0].pictureShare,1)
  assert.equal(missing.passes.at(-1).pictureShare,0)
  assert(!meetsFlightTarget(missing,true))
  frames[40].flash=false
  frames[41].fenceByMs+=50
  assert(!meetsFlightTarget(report(),true))
})

test('a flight resting on the same stored vertex is in contact, but a slope or a lower float can intersect it', () => {
  assert.equal(surfaceClearance(164.72757874184754, 164.72758483886582), 0)
  assert.equal(surfaceClearance(227.51601807121187, 227.51602172851963), 0)
  assert.equal(surfaceClearance(205.33075272885617, 205.33074951172705), 0)
  assert.ok(surfaceClearance(164.72756, 164.72758483886582) < 0)
  assert.ok(surfaceClearance(164.72757874184754, 164.7275788) < 0)
  assert.ok(surfaceClearance(-164.72757874184754, -164.7275787) < 0)
  assert.ok(surfaceClearance(1, 1.000000001) < 0)
  assert.equal(surfaceClearance(3, 1), 2)
  assert.equal(surfaceClearance(0, undefined), null)
})

test('chase grid uses the active chart under the lens independently of contact under the ship', () => {
  const grain = .002
  const position = [16, 660, -55]
  assert.deepEqual(lensGrid(position, 475, 659, 50, grain, 8), {height:185, required:2})
  assert.deepEqual(lensGrid(position, 280, 659, 550, grain, 8), {height:380, required:4})
  assert.deepEqual(lensGrid(position, 0, 659, 550, grain, 2), {height:660, required:8})
  assert.deepEqual(lensGrid(position, 475, 659, 50, grain, undefined), {height:185, required:0})
  assert.deepEqual(lensGrid(undefined, undefined, 659, 50, grain, 8), {height:609, required:8})
  assert.deepEqual(lensGrid(position, undefined, 659, 550, grain, 8), {height:109, required:2})
  assert.equal(surfaceClearance(600, 550), 50)
})

test('WebGPU timestamps follow submitted frames, bound backlog and reject reversed stamps', async () => {
  const open = Function('GPUBufferUsage','GPUMapMode','return (' + flightTimer.toString() + ')')(
    {QUERY_RESOLVE:1,COPY_SRC:2,MAP_READ:4,COPY_DST:8}, {READ:1})
  let disposed = 0, submitted = false, reversed = false
  const after = [], boundaries = []
  const device = {
    features: new Set(['timestamp-query']),
    createShaderModule: ({code}) => code,
    createComputePipeline: ({compute}) => compute.module,
    createQuerySet: () => ({destroy(){disposed++}}),
    createBuffer: () => ({
      async mapAsync(){assert(submitted)},
      getMappedRange(){return new BigUint64Array([5000000n,reversed?0n:8750000n]).buffer},
      unmap(){},destroy(){disposed++},
    }),
  }
  const engine = {
    _device:device, _endCurrentRenderPass(){},
    onEndFrameObservable:{addOnce(fn){after.push(fn)}},
    _renderEncoder:{
      beginComputePass({timestampWrites}){
        boundaries.push(timestampWrites.beginningOfPassWriteIndex??timestampWrites.endOfPassWriteIndex)
        let marked = false
        return {
          setPipeline(code) { assert.match(code, /@compute/) },
          dispatchWorkgroups(n) { marked = n === 1 },
          end() { assert.ok(marked) },
        }
      },
      resolveQuerySet(){},copyBufferToBuffer(){},
    },
  }
  const submit = async () => {
    submitted = true
    for(const fn of after.splice(0))fn()
    await new Promise(resolve => setImmediate(resolve))
    submitted = false
  }
  const report={}, first={}, second={}, third={}
  const timer=open(engine,report,1)
  timer.begin();timer.end(first)
  timer.begin();timer.end(second)
  assert.equal(report.skipped,1)
  assert.equal(first.gpuMs,undefined)
  assert.equal(report.outstanding,1)
  await submit()
  assert.equal(first.gpuMs,3.75)
  assert.equal(second.gpuMs,undefined)
  reversed=true
  timer.begin();timer.end(third)
  const closed=timer.close()
  await submit()
  await closed
  assert.equal(third.gpuMs,undefined)
  assert.deepEqual(boundaries,[0,1,0,1])
  assert.equal(disposed,3)
  assert.deepEqual(report,{supported:true,measured:1,invalid:1,outstanding:0,skipped:1})
  const missing={}
  assert.equal(flightTimer({_device:{features:new Set()}},missing),undefined)
  assert.equal(missing.supported,false)
})

test('a constant contact seam needs neither a moving camera nor a height change', () => {
  const w=96,h=64,n=w*h
  const depth=new Float32Array(n).fill(100)
  const frame={view:[1,0,0,0,0,0,-1,0,0,1,0,0,0,0,0,1],
    projection:[1,0,0,0,0,1,0,0,0,0,0,-1,0,0,0,0],aperture:[0,-200,200,200],depthEye:[0,150,0]}
  const color=new Uint8Array(4*n)
  const examine=()=>contactEdge(frame,color,depth,w,h)
  for(let k=0;k<n;k++) color[4*k]=50+k%w
  assert.equal(examine().best.contrast,0)
  for(let k=0;k<n;k++)if(k%w>=w/2)color[4*k+1]=48
  const seam=examine()
  assert.equal(seam.best.contrast,48)
  assert.equal(seam.best.side,1)
  assert.ok(seam.best.lines>=24)
  frame.depthEye[0]=32
  assert.equal(examine().best.contrast,0)
  frame.depthEye[0]=0
  for(let k=0;k<n;k++)if(k%w<w/2)depth[k]=30
  assert.equal(examine().tested,0)
  depth.fill(-100)
  assert.equal(examine().tested,0)
  delete frame.aperture
  assert.equal(examine(),undefined)
})

test('a contact edge must persist on one side of the same active chart', () => {
  const f=[2,2,1,1,1,1,3,3,3,1,1,1].map((side,frame)=>({
    frame, chart:[frame<7?0:1,0], contactEdge:{best:{side,contrast:frame===10?7:24}},
  }))
  markContactEdges(f)
  assert.deepEqual(f.filter(x=>x.contactEdge.suspect).map(x=>x.frame),[2,3,4,5])
  f[3].contactEdge=undefined
  markContactEdges(f)
  assert.ok(f.every(x=>!x.contactEdge?.suspect))
})
