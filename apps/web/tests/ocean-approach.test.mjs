import assert from 'node:assert/strict'
import test from 'node:test'
import { islandApproach } from '../scripts/ocean-approach.mjs'
import { preset } from '../src/sandbox/simulation/schema.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'

for (const speed of [120,535,2140]) test('rainy re-entry coast stays on the same chart at '+speed+' m/s',()=>{
  const {world,setup,samples}=islandApproach(speed)
  assert.deepEqual(world,worldFor({...preset('entry'),place:setup.place}))
  assert.equal(world.globe,true)
  assert.equal(setup.heading,278)
  assert.equal(samples.length,141)
  assert.deepEqual(islandApproach(speed).samples,samples)
  const angle=setup.heading*Math.PI/180
  for(const {d,time_s,offset:[x,z],ground,water,rain,cloud,wind,clearance} of samples){
    assert(Math.abs(x-d*Math.sin(angle))<1e-6&&Math.abs(z+d*Math.cos(angle))<1e-6,'offset at '+d)
    assert([ground,rain,cloud,clearance,...wind].every(Number.isFinite))
    assert(clearance>15&&Math.abs(d-speed*time_s)<1e-6)
    if(d<1200){
      assert(water&&rain>4&&cloud>.8,'natural rain over open water at '+d)
      assert(ground>8&&ground<16)
    }
    if(d>2320&&d<4900)assert(!water,'island at '+d)
    if(d>=5440)assert(water,'opposite coast at '+d)
  }
  const shore=samples.find(p=>!p.water)
  assert(shore.d>=1280&&shore.d<=1440)
  assert(Math.max(...samples.map(p=>p.ground))>240)
})
