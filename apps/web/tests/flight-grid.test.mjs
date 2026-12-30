import {test} from 'node:test'
import assert from 'node:assert/strict'
import {visibleGrids} from '../scripts/flight-grid.mjs'
import {delivery} from '../scripts/flight-paths.mjs'
import {spring} from '../src/sandbox/land/morph.ts'
import {terrainError} from '../scripts/terrain-error.mjs'

// Look down. Positive screen X covers the coarser eastern patch.
// Camera-space depth equals altitude, even at the outside of the lens.
const gaze={
  view:[1,0,0,0,0,0,1,0,0,-1,0,0,0,0,0,1],
  projection:[2,0,0,0,0,2,0,0,0,0,0,0,0,0,0,1],
  eye:[0,0,0],depthEye:[0,120,70],output:1080,
}
const depths=()=>new Float32Array(16*8).fill(120)
function patch(x,level=-2,height=0){
  return [{level,x,z:0},{heights:new Float32Array(65*65).fill(height)}]
}
const scan=(layers,rect,grain=.001)=>visibleGrids(layers,rect,1e6,grain)
test('the far side of the picture can miss a level at a healthy camera grid and high throughput',()=>{
  const east=patch(0,-1),west=patch(-1)
  east[1].start=east[1].heights.slice()
  const measure=scan([east,west])
  east[1].heights.fill(500) // morph advances before the fence
  const grid=measure(gaze,depths(),16,8)
  assert.equal(grid.tested,2)
  assert.equal(grid.short,1)
  assert.equal(grid.worst.step,4)
  assert.equal(grid.worst.required,2)
  assert.deepEqual(grid.worst.cell,[8,0])
  const frames=[0,10,20,30].map((ms,i)=>({
    frame:i,ms,at:i-1,grid,active:true,whole:true,lighting:true,tiles:{covered:true,focused:true,metres:2},
  }))
  const score=delivery(frames,{pixels:true})
  assert.equal(score.rawFps,100)
  assert.equal(score.problems['visible coarse terrain'].ms,30)
  assert.equal(score.unflaggedOnTime,0)
})
test('GPU morphs freeze their submitted spring without reading back every moving vertex',()=>{
  const east=patch(0,-1,10), p=east[1]
  p.start=p.heights.slice()
  p.spring=spring(p.start,p.start.slice().fill(-10),p.start.slice().fill(20),p.heights)
  p.spring.step(.25,.25) // submitted height 0, stale CPU array still at 10
  const inspect=scan([east,patch(-1)])
  assert.equal(p.heights[0],10)
  p.spring.step(.5,.25)
  assert.equal(p.spring.read()[0],5)
  const score=inspect(gaze,depths(),16,8)
  assert.deepEqual([score.tested,score.short,score.hidden],[2,1,0])
  assert.equal(scan([east,patch(-1)])(gaze,depths(),16,8).hidden,1)
})
test('do not grade a skyline, hull, occluding building or replacement contact mesh as a bad tile',()=>{
  const layers=[patch(-1,-1),patch(0,-1)]
  const measure=scan(layers)
  for(const value of [0,-120,28,Infinity,NaN]){
    const d=depths().fill(value)
    assert.equal(measure(gaze,d,16,8).tested,0)
  }
  assert.equal(scan(layers,[-100,0,100,128])(gaze,depths(),16,8).contacts,2)
  assert.ok(measure(gaze,null,16,8).unavailable)
  assert.equal(measure(gaze,depths(),16,8).short,2)
  assert.equal(scan(layers,null,.008)(gaze,depths(),16,8).short,0)
})
test('a correctly pitched provisional grid is still a placeholder',()=>{
  const east=patch(0)
  east[0].provisional=true
  const grid=scan([east,patch(-1)])(gaze,depths(),16,8)
  assert.equal(grid.preview,1)
  assert.equal(grid.short,1)
  assert.deepEqual(grid.shortGroups,{'2:0:0':1})
})

test('every coarse sibling group is recorded, including both sides of the origin',()=>{
  const measure=scan([patch(-1,-1),patch(0,-1)])
  const grid=measure(gaze,new Float32Array(32*8).fill(120),32,8)
  assert.deepEqual(grid.shortGroups,{'2:-1:0':2,'2:0:0':2})
  assert.equal(Object.values(grid.shortGroups).reduce((a,b)=>a+b,0),grid.short)
  const clear=measure(gaze,depths().fill(0),16,8)
  assert.equal(clear.shortGroups,undefined)
  assert.deepEqual(measure(gaze,depths(),16,8).shortGroups,{'2:-1:0':1,'2:0:0':1})
})

test('split evidence follows the actual coarse tile at submission without excusing any missed samples',()=>{
  const layers=[patch(-1),patch(0,0)]
  let ready=2,reads=0
  layers.splitState=tile=>{reads++;return {tile:tile.level,ready}}
  const inspect=scan(layers)
  ready=4
  const grid=inspect(gaze,depths(),16,8)
  assert.equal(reads,2)
  assert.equal(grid.short,1)
  assert.deepEqual(grid.splits,{'2:0:0':{tile:0,ready:2}})
  assert.equal(inspect(gaze,depths().fill(0),16,8).splits,undefined)
  assert.equal(reads,2)
})

test('a density miss and projected relief are independent, including after a rebase',async()=>{
  const calls=[]
  const audit=terrainError(async()=>(world,key)=>{
    calls.push([JSON.parse(world).seed,key])
    return new Float32Array(65*65).fill(JSON.parse(world).seed===2 && key.x<0 ? 10 : 0)
  })
  const frames=[]
  for(const seed of [1,2,2]){
    const f={...gaze,at:frames.length,outputWidth:1920}
    const measure=visibleGrids([patch(-1,-1),patch(0,-1)],null,Infinity,.001,audit.frame({seed},Infinity))
    f.grid=measure(f,depths(),16,8)
    assert.equal(f.grid.short,2)
    frames.push(f)
  }
  assert.equal(calls.length,0)
  const result=await audit.finish()
  assert.equal(calls.length,4)
  assert.deepEqual(calls[0],[1,{level:-2,x:-1,z:0}])
  assert.equal(result.sampled,6)
  assert.equal(result.unknown,0)
  assert.equal(result.metres[2].over16,2)
  assert.equal(frames[0].grid.displacement.peak,0)
  // View vertically down. The sample moves radially by (120/110 - 1)
  // of its offset from screen centre, accounting for depth change.
  const radial=Math.hypot((4.5/16-.5)*1920,(4.5/8-.5)*1080)
  assert.ok(Math.abs(result.peak-radial/11)<1e-5)
  assert.equal(result.worst.at,1)
})

test('account for thinned interiors and do not guess the topology of a boundary fan',async()=>{
  const audit=terrainError(async()=>()=>new Float32Array(65*65))
  const frame=audit.frame({seed:1},Infinity)
  const mesh={}, tile={y:k=>k%2 ? 5 : 0}
  frame.tile(mesh,tile)
  audit.stride(mesh,2)
  const f={...gaze,grid:{},at:1,outputWidth:1920}
  frame.sample(f,tile,20,64,4,2)
  frame.sample(f,tile,4,64,4,2)
  const result=await audit.finish()
  assert.equal(result.sampled,1)
  assert.equal(result.unknown,1)
  assert.equal(result.peak,0)
  assert.deepEqual(result.omitted,{'boundary fan':1})
})
