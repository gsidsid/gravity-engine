// Compare consecutive lossless --plates from two renderer-motion.mjs runs.
// A matched camera does not guarantee matching streamed terrain or temporal history.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import sharp from 'sharp'

const files = process.argv.slice(2)
assert.equal(files.length, 2, 'Pass reference and candidate frames.json')
const [a,b] = files.map(file => JSON.parse(readFileSync(file, 'utf8')))
for (const run of [a,b]) {
  assert.ok(run.done && run.params.pixels && run.plates.length, 'No completed picture sequence')
  assert.deepEqual(run.summary.errors, [])
  assert.ok(!run.graphicsLosses?.length && !run.flatGround)
}
assert.equal(a.site.split('&')[0], b.site.split('&')[0], 'Different locations')
for (const key of ['cameraMode','profile','seed','speed','steps','rate','margin','warm','obstacles','dpr'])
  assert.deepEqual(a.params[key], b.params[key], key)
assert.deepEqual(a.path, b.path, 'Fitted paths differ')
assert.deepEqual(a.plates.map(p=>p.at), b.plates.map(p=>p.at), 'Waypoint sets differ')

async function plate(file, run, i) {
  const { name, at, frame } = run.plates[i], f = run.frames[frame]
  assert.equal(f.at, at)
  const { data, info } = await sharp(join(dirname(file),name)).removeAlpha().raw().toBuffer({ resolveWithObject:true })
  assert.deepEqual([info.width,info.height,info.channels], [f.outputWidth,f.output,3])
  assert.ok(data.some((v,k)=>v!==data[k%3]), 'Blank plate at '+at)
  return { f, data }
}

// Absolute RGB step error measures how much the candidate's change from
// the previous frame differs from the reference change (including noise).
function difference(x, y, prev) {
  const w = x.f.outputWidth, h = x.f.output
  let total = 0, square = 0, above = 0, center = 0, area = 0, step = 0, max = 0
  for (let j=0, k=0; j<h; j++) for (let i=0; i<w; i++) {
    const inside = i>=w/4 && i<3*w/4 && j>=h/4 && j<3*h/4
    let peak = 0
    for (let c=0; c<3; c++, k++) {
      const d = y.data[k]-x.data[k]
      peak = Math.max(peak, Math.abs(d))
      total += Math.abs(d)
      square += d*d
      if (inside) center += Math.abs(d)
      if (prev) step += Math.abs(d-(prev.y.data[k]-prev.x.data[k]))
    }
    if (inside) area++
    if (peak>16) above++
    max = Math.max(max, peak)
  }
  const n = w*h*3
  return { meanAbsolute:total/n, rms:Math.sqrt(square/n), max, fractionPixelsOver16:above/(w*h),
    centerMeanAbsolute:center/(area*3), stepMeanAbsolute:prev ? step/n : null }
}

const frames = []
let previous
for (let i=0; i<a.plates.length; i++) {
  const x = await plate(files[0],a,i), y = await plate(files[1],b,i)
  const at = x.f.at
  for (const key of ['frame','sim','alt','focus','eye','fov','view','projection','sun','outputWidth','output','width','internalHeight'])
    assert.deepEqual(x.f[key], y.f[key], key+' differs at '+at)
  const warnings = [x,y].map(({f})=>[...(f.issues??[]),
    ...['lighting','lightReady','whole'].filter(key=>!f[key])])
  const consecutive = previous && previous.x.f.at+1===at && previous.x.f.frame+1===x.f.frame &&
    previous.x.data.length===x.data.length
  frames.push({ at, warnings, tiles:[x.f.tiles?.shown,y.f.tiles?.shown],
    ...difference(x,y,consecutive ? previous : undefined) })
  previous = { x,y }
}
const history = ['start','end'].map(key=>({ key, jitter:[a[key].jitter,b[key].jitter],
  counts:[a[key].count,b[key].count] }))
console.log(JSON.stringify({ history, frames },null,2))
