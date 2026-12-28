import assert from 'node:assert/strict'
import test from 'node:test'
import { branchCone, branchLayers, branchReach, branchStep } from '../src/sandbox/land/branchLayers.ts'
import { vertexSource } from '../src/sandbox/land/foliage.ts'

const forward = { x: 0, y: 0, z: 1 }
const down = { x: 0, y: -1, z: 0 }
const root = (x, z, species = 7, h = 1, seed = .5) => [x, 10, z, h, .5, .5, seed, species]
const patch = (...rows) => ({ trees: Float32Array.from(rows.flat()) })

test('secondary cards retain the small trees, reeds and order of a mixed stand', () => {
  const a = root(2, 110, 2, 4.499)
  const b = root(0, 90, 3, 4.5)
  const c = root(0, 120, 4, 5)
  const d = root(0, 120, 7, 1)
  const records = [patch(a, b, root(0, 105, 8), c), patch(d)]
  const draw = branchLayers(8, true)
  assert.deepEqual(draw(records, 0, 0, forward, .7), patch(a, c, d).trees)
  assert.equal(draw(undefined, 0, 0, forward, .7), undefined, 'held camera does not upload')
  // A renderer without growth.cards still needs the full crossed tree.
  assert.deepEqual(branchLayers(8, false)(records, 0, 0, forward, .7), patch(a, b, c, d).trees)
  assert.match(vertexSource, new RegExp(':' + branchReach + '\\.,range'))
})

test('a turn, wider lens, empty survey or renewed ground replaces the live selection', () => {
  const show = branchLayers(8, true)
  const bank = patch(root(0, 300), root(300, 100), root(0, -300), root(0, 510))
  assert.deepEqual(show([bank], 0, 0, forward, .5), bank.trees.subarray(0, 8))
  const first = bank.trees.slice()
  bank.trees[1] = -30
  assert.deepEqual(show(undefined, 0, 0, forward, 1.4), first.subarray(0, 16))
  assert.deepEqual(show(undefined, 0, 0, { x: 0, y: 0, z: -1 }, .5), bank.trees.subarray(16, 24))
  assert.deepEqual(show(undefined, 0, 0, down, .5), first.subarray(0, 24))
  assert.equal(show([], 0, 0, forward, .5).length, 0)
  assert.deepEqual(show([bank], 0, 0, forward, .5), bank.trees.subarray(0, 8))
})

test('all potentially visible roots survive cell corners, lens turns and arbitrary contact heights', () => {
  const records = []
  let state = 310
  const random = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 2 ** 32
  const x = -branchStep * 43, z = branchStep * 55
  for (let i = 0; i < 6500; i++) {
    const distance = branchReach * Math.sqrt(random()), a = random() * Math.PI * 2
    records.push(root(x + distance * Math.sin(a), z + distance * Math.cos(a), 7, random() * 2.3, i / 8192))
  }
  const bank = patch(...records)
  const show = branchLayers(8, true)
  let visible = 0
  for (const tilt of [0, .55, .91, 1.4]) {
    const direction = yaw => ({ x: Math.cos(tilt) * Math.sin(yaw), z: Math.cos(tilt) * Math.cos(yaw), y: -Math.sin(tilt) })
    const draw = show([bank], x, z, direction(0), .65)
    const ids = new Set()
    for (let i = 6; i < draw.length; i += 8) ids.add(draw[i] * 8192)
    if (!tilt) assert.ok(ids.size < records.length * .5)
    const gaze = direction(.065)
    assert.equal(show(undefined, x, z, gaze, .67), undefined)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const eye = [x + sx * branchStep * .499, z + sz * branchStep * .499]
      for (let i = 0; i < bank.trees.length; i += 8) {
        const a = bank.trees[i] - eye[0], b = bank.trees[i + 2] - eye[1]
        const dy = (random() - .5) * 480
        if (Math.hypot(a, dy, b) > branchReach) continue
        const h = bank.trees[i + 3]
        const east = a + 2 * h, south = b - h
        if (east * gaze.x + dy * gaze.y + south * gaze.z < Math.cos(.67) * Math.hypot(east, dy, south)) continue
        visible++
        assert.ok(ids.has(i / 8))
      }
    }
  }
  assert.ok(visible > 5000)
})

test('camera motion refines boundary runs without changing heights, order or exposure', () => {
  const a = root(0, 429), b = root(0, 445), c = root(0, 433), d = root(0, -380)
  const stand = patch(a, b, c, d)
  const show = branchLayers(8, true)
  const eye = { x: 0, z: 0 }
  const draw = (p, gaze = forward, cone = .5) => show(p, 0, 0, gaze, cone, eye)
  assert.deepEqual(draw([stand]), patch(a, c).trees)
  stand.trees[1] = -123
  eye.z = 8
  assert.equal(draw(), undefined)
  eye.z = 8.25
  assert.deepEqual(draw(), patch(a, b, c).trees)
  assert.deepEqual(draw(undefined, forward, .53), patch(a, b, c).trees)
  assert.deepEqual(draw(undefined, {x: 0, y: 0, z: -1}), patch(d).trees)
  assert.deepEqual(draw(undefined, down), patch(a, b, c, d).trees)
  assert.deepEqual(draw([stand]), stand.trees.subarray(0, 24))
  assert.equal(draw([]).length, 0)
})

test('framing includes shifted corners and unknown projections keep all headings', () => {
  const p = [1.25,0,0,0, 0,2,0,0, .1,-.21,1,-1, 0,0,.2,0]
  const opening = branchCone(p)
  assert.equal(branchCone(p, 40), Math.PI / 2)
  const past = patch(root(0, -300))
  assert.deepEqual(branchLayers(8, true)([past], 0, 0, {x:0, y:0, z:1.0000001},
    branchCone(p, 40), {x:0, z:0}), past.trees)
  for (const a of [1,-1]) for (const b of [1,-1]) {
    assert.ok(opening >= Math.atan(Math.hypot((a+p[8])/p[0], (b+p[9])/p[5])))
  }
  for (const i of [0, 1, 3, 5, 8, 11, 12, 15]) {
    const q = [...p]
    q[i] = NaN
    assert.equal(branchCone(q), Math.PI / 2)
  }
})

test('live culling covers bank edges through cached travel, rapid turns, poles and zoom', () => {
  const x = 2048, z = -3500, stand = {trees: new Float32Array(8192 * 8)}
  let state = 92
  const random = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 2 ** 32
  for (let i = 0; i < 8192; i += 16) {
    const a = random() * 2 * Math.PI, d = 500 * Math.sqrt(random())
    for (let j = i; j < i + 16; j++)
      stand.trees.set(root(x + Math.sin(a)*d + random()*44, z + Math.cos(a)*d + random()*44, 7,
        random()*4, j/8192), j*8)
  }
  const show = branchLayers(8, true)
  let tested = 0, rejected = 0
  for (const tilt of [0,.55,.95,1.54]) for (const yaw of [0,1.5,3.1,-2.8]) {
    const direction = a => ({x: Math.sin(a)*Math.cos(tilt), y: Math.sin(tilt), z: Math.cos(a)*Math.cos(tilt)})
    const gaze = direction(yaw + .015)
    const draw = show([stand], x, z, direction(yaw), .65, {x,z})
    const ids = new Set()
    for (let i = 6; i < draw.length; i += 8) ids.add(draw[i]*8192)
    rejected += 8192 - ids.size
    for (const sign of [-1,1]) {
      const eye = {x:x+sign*5.6,z:z-sign*5.6}
      assert.equal(show(undefined, x, z, gaze, .659, eye), undefined)
      for (let i = 0; i < stand.trees.length; i += 8) {
        const a = stand.trees[i]-eye.x, b = stand.trees[i+2]-eye.z, y = (random()-.5)*200
        if (Math.hypot(a,y,b) >= branchReach) continue
        const h = stand.trees[i+3]*4.24, angle = random()*2*Math.PI
        const s = a + h*Math.sin(angle), t = b + h*Math.cos(angle)
        if (s*gaze.x+y*gaze.y+t*gaze.z < Math.cos(.659)*Math.hypot(s,y,t)) continue
        assert.ok(ids.has(i/8))
        tested++
      }
    }
  }
  assert.ok(tested > 1000 && rejected > 40000)
})
