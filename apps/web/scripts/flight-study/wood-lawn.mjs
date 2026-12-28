// node scripts/flight-study/wood-lawn.mjs PATH_TO_CI22/reports-begin-region/forward NEW.json
// node scripts/flight-study/wood-lawn.mjs PROFILE_DIRECTORY NEW.json --observed
// Isolate the ground colour queue, using *all* observed pasture completions
// for charts, even those actually used for distant blades. No rendering.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { initSync, landscape_share, ground_seat } from '../../src/pkg/gravity.js'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { initialSurvey, launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { seating, unpack, unseat } from '../../src/sandbox/simulation/survey.ts'
import { elevation } from '../../src/sandbox/land/field.ts'
import { groundOf } from '../../src/sandbox/land/groundwork.ts'
import { frameEdges } from '../../src/sandbox/genesis/order.ts'
import { across, block, texels } from '../../src/sandbox/genesis/pasture.ts'

const [dir, out] = process.argv.slice(2)
assert.ok(dir && out)
const read = file => JSON.parse(readFileSync(join(dir, file + '.json')))
const observed = process.argv.includes('--observed')
const cuts = observed ? { rows:[] } : read('cuts')
if (!observed) assert.deepEqual(cuts.errors, [])
initSync({ module: readFileSync('src/pkg/gravity_bg.wasm') })
const { setup } = launchParameters('flight=forest&day=7')
const world = worldFor(setup), key = JSON.stringify(world), at = initialSurvey(setup)
goTo(world)
const land = groundOf(world, unpack(landscape_share(key, 0, 1, ...at)), at)
const { step, half, rows } = seating
land.seat = { step, ...unseat(ground_seat(key, step / 8, half, 0, rows, ...at)) }
const wide = across / block, slots = wide * wide * texels.length
const wrap = i => ((i % wide) + wide) % wide
const slot = (i,j,l) => (l * wide + wrap(j)) * wide + wrap(i)
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t*t*(3-2*t)

// Reference demand, independent of proposed selection. Sample a 96x54
// picture of the actual 16 m seat. Estimate chartOf's taps before terrain
// noise, fading, occlusion and biome weight, including neighbouring blocks.
function demand({ observer:[x,y,z], view:v, projection:p }, published) {
  const weights = new Float64Array(slots)
  const det = p[0]*p[5]-p[1]*p[4]
  assert.ok(p[11] === -1 && !p[3] && !p[7] && !p[12] && !p[13] && !p[15] && det > 0)
  for (let j = 0; j < 54; j++) for (let i = 0; i < 96; i++) {
    const nx = (i+.5)/48-1+p[8], ny = (j+.5)/27-1+p[9]
    const u = (p[5]*nx-p[4]*ny)/det, w = (p[0]*ny-p[1]*nx)/det
    const inv = 1/Math.hypot(u,w,1), d = k => (v[k]*u+v[k+1]*w-v[k+2])*inv
    const a = d(0), b = d(4), c = d(8)
    const hit = r => y+b*r <= elevation(land, x+a*r,z+c*r)
    let r = 8
    while (r <= 400 && !hit(r)) r += 8
    if (r > 400) continue
    for (let h = 4; h > .001; h /= 2) if (hit(r-h)) r -= h
    const away = r*Math.max(Math.abs(a),Math.abs(c))
    let left = 1 - smooth((r-120)/280), remaining = left
    for (const [l,t] of texels.entries()) {
      const inside = 1-smooth((away/(across*t)-.33)/.10)
      const weight = left*inside
      if (!inside || !weight && !published) continue
      const q = (x+a*r)/t-.5, s = (z+c*r)/t-.5, m = Math.floor(q), n = Math.floor(s)
      let ready = 0
      for (const dx of [0,1]) for (const dz of [0,1]) {
        const k = slot(Math.floor((m+dx)/block),Math.floor((n+dz)/block),l)
        const tap = (1-Math.abs(q-m-dx))*(1-Math.abs(s-n-dz))
        weights[k] += weight*tap
        if (published) ready += published.share[k]*tap/255
      }
      if (published) {
        const delivered = remaining*inside*ready
        remaining -= delivered
        published.covered += delivered
      }
      left -= weight
    }
  }
  return weights
}

function squares(frame, pad) {
  const { observer:[x,y,z], view, projection } = frame
  const edges = frameEdges(Matrix.FromArray(view).multiply(Matrix.FromArray(projection)).m)
  const cells = Array(slots)
  for (const [l,t] of texels.entries()) {
    const side = t * block
    const corner = k => Math.floor(k/side)-wide/2+Number(k/side-Math.floor(k/side)>.5)
    const first = corner(x), top = corner(z)
    for (let j = top; j < top+wide; j++) for (let i = first; i < first+wide; i++) {
      const east = (i+.5)*side, south = (j+.5)*side
      const dx = east-x, dz = south-z, dy = elevation(land,east,south)-y
      const extent = side/2+t+6
      // Priority only. This vertical allowance on the survey is no proof
      // for a cliff or for a fresh tile with finer local relief.
      let possible = true
      for (let k = 0; k < 12; k += 3) {
        const a = edges[k], b = edges[k+1], c = edges[k+2]
        if (a*dx+b*dy+c*dz + (Math.abs(a)+Math.abs(c))*extent + Math.abs(b)*pad < 0)
          possible = false
      }
      const index = slot(i,j,l)
      cells[index] = { index,l,key:l+' '+i+' '+j,possible,rank:3+Math.hypot(dx,dz)*.35-2*l }
    }
  }
  return cells
}

function play(inputs, policy, tasks) {
  // Assume a fully populated chart initially and immediate replies to
  // dispatched requests. This deliberately favours the stock scheduler.
  const held = inputs[0].cells.map(c => ({ ...c, start: -1 }))
  const issued = [], all = new Set(held.map(c => c.key)), layers = texels.map(() =>
    ({ changed:0, sent:0, repeats:0, neverSampled:0, deferred:0, demand:0, pending:0, rejectedWeight:0 }))
  let queuePeak = 0, waiting = 0
  for (let i = 1; i < inputs.length; i++) {
    const { cells, weights, budget } = inputs[i]
    const queue = []
    for (const c of cells) {
      const old = held[c.index]
      if (inputs[i-1].cells[c.index].key !== c.key) layers[c.l].changed++
      if (old?.key === c.key) continue
      held[c.index] = undefined
      if (!c.possible && policy === 'defer') { layers[c.l].deferred++; continue }
      queue.push(c)
    }
    queue.sort((a,b) => (policy === 'rank' && Number(b.possible)-Number(a.possible)) || a.rank-b.rank)
    queuePeak = Math.max(queuePeak, queue.length)
    for (const item of queue.slice(0,budget)) {
      layers[item.l].sent++
      if (all.has(item.key)) layers[item.l].repeats++
      all.add(item.key)
      const record = { ...item, start:i, used:false }
      tasks?.push(item.key)
      issued.push(record)
      held[item.index] = record
    }
    for (const c of cells) {
      const a = layers[c.l], w = weights[c.index], owner = held[c.index]
      if (!w) continue
      a.demand += w
      if (!c.possible) a.rejectedWeight += w
      if (!owner) a.pending += w
      else if (owner.start >= 0) owner.used = true
    }
    waiting = held.filter(x => !x).length
  }
  for (const job of issued)
    if (!job.used && job !== held[job.index]) layers[job.l].neverSampled++
  const sum = key => layers.reduce((a,row) => a + row[key],0)
  return { policy, count:issued.length, queuePeak, waiting, changed:sum('changed'),
    neverSampled:sum('neverSampled'), repeats:sum('repeats'), weight:sum('demand'),
    missing:sum('pending') / sum('demand'), outside:sum('rejectedWeight') / sum('demand'), layers }
}
const cases = [], plans = {}, mixed = []
const queue = process.argv.includes('--queue') && await import('./wood-lawn-queue.mjs')
for (const r of cuts.rows.filter(r => r.key === 'stock')) {
  const log = read('pass-' + r.i)
  assert.ok(log.query === 'forest&day=7' && log.frames.length === 61 && log.frames.every(f => f.survey === 0))
  const sown = f => f.cut.regions.lawn.sown
  const inputs = log.frames.map((frame,i) => ({ weights:demand(frame),
    budget:i ? sown(frame)-sown(log.frames[i-1]) : 0 }))
  assert.equal(sown(log.frames.at(-1))-sown(log.frames[0]), r.deltaLawn)
  if (queue) mixed.push(...queue.replay(land,log.frames,inputs,r.i,squares))
  for (const pad of [8,16]) {
    inputs.forEach((v,i) => { v.cells = squares(log.frames[i], pad) })
    const policies = ['stock','rank','defer'].map(policy => {
      const label = log.mode+'-'+policy
      let tasks
      if (pad === 8 && !plans[label]) {
        tasks = plans[label] = []
        plans.launch ??= inputs[0].cells.slice().sort((a,b) => a.rank-b.rank).map(c => c.key)
      }
      return play(inputs, policy, tasks)
    })
    assert.ok(policies[0].weight > 0)
    console.log(r.i, log.mode, pad, policies.map(({policy,count,neverSampled,repeats,missing,outside}) =>
      [policy,count,neverSampled,repeats,missing.toFixed(3),outside.toFixed(3)]))
    cases.push({ pass:r.i, mode:log.mode, workerLawnMs:r.workerLawnMs, jobs:r.deltaLawn, pad, policies })
  }
}
assert.ok(cases.length || observed)
const roots = process.argv.includes('--trees') ? await (await import('./wood-roots.mjs')).bench(land,plans) : undefined
if (observed) {
  const { observedLawn } = await import('./wood-lawn-observed.mjs')
  const result = observedLawn(read,demand,squares)
  writeFileSync(out,JSON.stringify({ at,...result },null,2),{flag:'wx'})
} else writeFileSync(out, JSON.stringify({ at,cases,roots,mixed,
  limits:'Screening only. Cases reassign all observed pasture completions to charts with immediate arrival, fully warm start and no competing requests. Outside is weight rejected by a priority heuristic. Never-sampled jobs exclude any still resident at route end. Mixed replays six FIFO slots with production lawn and distant blade requests, zero-geometry blade replies and a fixed field sample budget. Weighted charges two and three units per chart at scales 2 and 3. Live uses the current production priority. Missing is the share of nominal chart weight absent, including arrival fade for mixed only, before coarser substitution. No FPS, visibility, or image-equivalence inference.' },null,2), { flag:'wx' })
