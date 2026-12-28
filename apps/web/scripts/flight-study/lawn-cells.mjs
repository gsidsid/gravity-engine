// From apps/web with a release WASM package. Replay every fine chart strip
// and nearby lattice touched by the 320 m straight-flight fixtures. This is
// a proof of input and output, not a frame benchmark or scheduling model.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { initSync, landscape_share, ground_seat } from '../../src/pkg/gravity.js'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { initialSurvey, launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { seating, unpack, unseat } from '../../src/sandbox/simulation/survey.ts'
import { groundOf } from '../../src/sandbox/land/groundwork.ts'
import { scatter } from '../../src/sandbox/land/scatter.ts'
import { elevation, grid, sowing } from '../../src/sandbox/land/field.ts'
import { bareCells } from '../../src/sandbox/genesis/bareCell.ts'
import { across, block, channels, levels, sow, sowFar, span, steps, survey, texels } from '../../src/sandbox/genesis/pasture.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { habitat, nearbyTrees } = await import('../../src/sandbox/genesis/lawn.ts')
hooks.deregister()
initSync({module: readFileSync('src/pkg/gravity_bg.wasm')})
const site = process.argv[2] || 'dune'
assert.ok(['dune','forest'].includes(site))
const { setup } = launchParameters(site === 'dune' ? 'flight=dune' : 'flight=forest&day=7')
const world = worldFor(setup), key = JSON.stringify(world), at = initialSurvey(setup)
goTo(world)
const land = groundOf(world, unpack(landscape_share(key, 0, 1, ...at)), at)
const { step, half, rows } = seating
land.seat = { step, ...unseat(ground_seat(key, step / 8, half, 0, rows, ...at)) }
const { climate } = grid(land), { patches } = scatter(land, climate)
const near = nearbyTrees(patches), check = bareCells(land, near.roots)
assert.ok(check, 'Expected a globe with an even survey')
const sample = habitat(land, climate, (x,z) => elevation(land,x,z), near.feet, near.crowns)
const seed = sowing(land) >>> 0
const route = Array.from({length:61}, (_,i) => site === 'dune'
  ? [-984.64854+i*320/60, -191.9999998] : [-272,-2652.64854+i*320/60])
const result = {}
function verify(name,side,width,scale) {
  const seen = new Set()
  let accepted = 0, checks = 0, afterStart = 0, hits = 0
  for (const [frame,[x,z]] of route.entries()) {
    const left = Math.round(x/side)-width/2, first = Math.round(z/side)-width/2
    for (let i=left;i<left+width;i++) for (let j=first;j<first+width;j++) {
      const key = i+' '+j
      if (seen.has(key)) continue
      seen.add(key)
      if (frame) afterStart++
      const cell = check(i*side,j*side,side)
      if (!cell || (scale!==undefined && !cell.pixels)) continue
      accepted++
      if (frame) hits++
      const ground = new Float32Array((steps+1)**2*channels)
      for (let a=0;a<=steps;a++) for (let b=0;b<=steps;b++)
        sample((i+a/steps)*side,(j+b/steps)*side,ground,(a+b*(steps+1))*channels)
      const task = {world:seed,i,j,id:seen.size,n:steps,ground}
      if (scale!==undefined) {
        const { pixels, heights } = survey({...task,scale})
        assert.deepEqual(pixels,cell.pixels,name+' '+key)
        assert.ok(heights.every(h=>Object.is(h,0)))
        checks++
      } else if (side===span) {
        for (const level of levels.keys()) {
          assert.equal(sow({...task,level}).count,0)
          checks++
        }
      } else {
        assert.equal(sowFar({...task,ring:0}).count,0)
        checks++
      }
    }
  }
  result[name] = {rectangles:seen.size,accepted,checks,afterStart,hits}
}
for (const scale of [0,1]) verify('chart'+scale,texels[scale]*block,across/block,scale)
verify('near',span,24)
verify('afar',16,8)
console.log(JSON.stringify({site,at,world,patches:patches.length,result}))
if (site==='dune') assert.ok(result.near.accepted+result.chart0.accepted>0,'No useful shortcuts')
