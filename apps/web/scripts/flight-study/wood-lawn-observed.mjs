// Offline coupling of real uploads to a low-resolution chart demand estimate.
import assert from 'node:assert/strict'
import { lawnSummary } from './wood-lawn-capture.mjs'

export function observedLawn(read,demand,squares) {
  const data = read('lawn'), host = read('host')
  assert.ok(host.site === 'forest' && host.values.lawn && data.version === 1)
  assert.deepEqual(read('failures'),[])
  assert.deepEqual(data.errors,[])
  assert.ok(data.jobs.length && data.rises.length)
  const routes = {}, observed = lawnSummary(data)
  let rise
  for (const mode of (host.values.modes || 'timed,zoom').split(',')) {
    const log = read(mode)
    assert.deepEqual(log.errors,[])
    assert.ok(log.query === 'forest&day=7' && log.frames.length === log.steps+1)
    const updates = data.rises.filter(r => r.at[0] === mode && !r.at[2])
    const frames = []
    let next = 0, ideal = 0, correct = 0, ready = 0, covered = 0
    for (const [index,row] of log.frames.entries()) {
      assert.ok(row.index === index && row.survey === 0 && row.active && row.cameraHeight < 500)
      while (next < updates.length && updates[next].at[1] <= index) rise = updates[next++]
      assert.ok(rise && rise.share.length === 256 && rise.owners.length === 256,'Missing rise data')
      const published = { share:rise.share, covered:0 }
      const weights = demand(row,published)
      const f = { i:index, height:row.cameraHeight, range:row.range, fov:row.fov, resident:0,
        ideal:0, ready:0, correct:0, covered:published.covered }
      for (const c of squares(row,8)) {
        const k = c.index, w = weights[k], share = rise.share[k]
        f.ideal += w
        if (!share) continue
        const j = data.jobs[rise.owners[k]]
        assert.ok(j?.slot === k && j.end && j.kind === 'survey' && j.row === rise.owners[k])
        assert.equal(c.key,j.scale+' '+j.i+' '+j.j,'Unexpected owner at '+mode+' '+index+' slot '+k)
        f.resident++
        f.correct += w*share/255
        f.ready += w
      }
      assert.ok(f.covered <= f.ideal+1e-5 && f.covered+1e-5 >= f.correct)
      frames.push(f)
      if (!index) continue
      ideal += f.ideal
      ready += f.ready
      correct += f.correct
      covered += f.covered
    }
    assert.ok(next === updates.length && ideal > 0)
    const summary = { frames:log.steps, absent:1-ready/ideal, missing:1-correct/ideal,
      coarser:(covered-correct)/ideal, uncovered:1-covered/ideal }
    console.log(mode, observed[mode], summary)
    routes[mode] = { summary, frames }
  }
  return { observed,routes,limits:'Real worker replies and WebGL submission of chart coverage. Demand is a 96×54 ray estimate against the 16m survey using actual pose and lens. Excludes camera noise, displaced shading coordinates, finer geometry, masks, foliage and ship occlusion. Absent counts ideal chart weight with no resident slot. Missing also includes arrival fade, split into coarser substitution and uncovered weight. Uncovered still has the ground shader. Frame zero excluded. These are neither image nor FPS scores.' }
}
