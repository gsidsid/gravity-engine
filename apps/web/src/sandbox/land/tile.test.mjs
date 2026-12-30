import { reading } from './reading.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { curveWGSL, fall } from './curve.ts'
import { globe, goTo, older } from '../simulation/body.ts'
import { grain } from '../simulation/survey.ts'
import {
  coverage,
  tileAddress,
  touchesCoarser,
  coarsened,
  cell,
  detail,
  corners,
  decode,
  gridTile,
  midpointLoss,
  quads,
  skirt,
  stepped,
  tileIndices,
  tilePositions,
  tileUV,
  top,
  woodland,
} from './tile.ts'
import { elevation } from './field.ts'

const side = quads + 1
/** A tile as the contact lattice sends it, for a plane that rises to the east. */
function packed(rise = 1) {
  const n = side * side
  const bytes = new Uint8Array(12 + 36 * n),
    view = new DataView(bytes.buffer)
  view.setUint32(0, n, true)
  view.setFloat32(4, 100, true)
  view.setFloat32(8, 100 + rise * quads, true)
  for (let k = 0; k < n; k++) {
    view.setFloat32(12 + 4 * k, 100 + rise * (k % side), true)
    bytes[12 + 8 * n + 8 * k + 1] = 255
    view.setInt8(12 + 4 * n + 4 * k + 3, (k % side) - 32)
    bytes[12 + 20 * n + 4 * k + 2] = k % 251
    for (let c = 0; c < 12; c++) bytes[12 + 24 * n + 12 * k + c] = 10 * c + (k % 7)
  }
  return bytes
}

test('streamed grids keep exact survey knots, cumulative errors and the full site skirt', () => {
  const indices = tileIndices()
  for (const level of [-2,-1,0,1,6,8]) {
    const key = {level,x:-1,z:0}, raw = packed()
    const heights = new Float32Array(raw.buffer,12,side*side)
    for (let i=0;i<heights.length;i++) heights[i]=100+Math.sin(i/13)*41.37
    const tile = gridTile(raw,key,()=>.375)
    assert.equal(tile.position,undefined)
    assert.deepEqual(tile.heights,heights)
    assert.equal(3*4*corners-tile.heights.byteLength,36872)
    const two=midpointLoss(heights),four=two+midpointLoss(heights,2)
    assert.deepEqual(tile.loss,{two,four,eight:four+midpointLoss(heights,4)})
    const position = tilePositions(key,structuredClone(tile)), step=cell*2**level
    const expected = new Float32Array(3*corners)
    for(let i=0;i<corners;i++){
      const edge=i>=side*side, j=edge?indices[6*(quads*quads+i-side*side)]:i
      expected[3*i]=(j%side-quads)*step
      expected[3*i+1]=heights[j]-(edge?skirt*step:0)
      expected[3*i+2]=Math.floor(j/side)*step
    }
    assert.deepEqual(position,expected)
    position.fill(0)
    assert.deepEqual(tile.heights,heights)
  }
})

test('every tile index is used and the skirt closes around the rim', () => {
  const index = tileIndices()
  assert.equal(Math.max(...index), corners - 1)
  assert.equal(new Set(index).size, corners)
  // Each edge of a closed fence is shared, except the ones along its foot.
  const edges = new Map()
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = index[t + e],
        b = index[t + ((e + 1) % 3)]
      const key = Math.min(a, b) * 65536 + Math.max(a, b)
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  const open = [...edges].filter(([, count]) => count === 1)
  assert.equal(open.length, 4 * quads)
  assert.ok(open.every(([key]) => Math.floor(key / 65536) >= side * side))
})

test('a tile keeps the contact heights and hangs its skirt below them', () => {
  const key = { level: 1, x: -1, z: 2 }
  const d = decode(packed(), key, () => 0.5)
  assert.equal(d.position[0], -quads * 16)
  assert.equal(d.position[2], 2 * quads * 16)
  for (let k = 0; k < side * side; k++) assert.equal(d.position[3 * k + 1], 100 + (k % side))
  for (let k = side * side; k < corners; k++) assert.ok(d.position[3 * k + 1] >= d.low - 1e-3)
  assert.equal(d.climate[3], 127)
  assert.deepEqual([d.crest[0], d.crest[side - 1], d.crest.length], [-32, 32, side * side])
  assert.deepEqual([d.shape[2], d.shape[4 * 9 + 2], d.shape.length], [0, 9, 4 * corners])
  assert.deepEqual([...d.earth.slice(4 * 9, 4 * 10)], [2, 12, 22, 32])
  assert.deepEqual([...d.state.slice(4 * 9, 4 * 10)], [42, 52, 62, 72])
  assert.deepEqual([...d.burnt.slice(4 * 9, 4 * 10)], [82, 92, 102, 112])
  assert.deepEqual(d.burnt.slice(4 * side * side, 4 * (side * side + 1)), d.burnt.slice(0, 4))
  assert.throws(() => decode(packed().subarray(0, 100), key, () => 0))
  assert.throws(() => decode(new Uint8Array(12 + 24 * side * side), key, () => 0))
})

test('a tile takes the covers of the coarser one along the rim they share', () => {
  const key = { level: 2, x: -1, z: 3 },
    own = decode(packed(), key, () => 0),
    parent = decode(packed(), { level: 3, x: -1, z: 1 }, () => 0)
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++)
      for (let c = 0; c < 4; c++) {
        parent.pasture[4 * (j * side + i) + c] = i + 2 * j + c
        parent.normal[4 * (j * side + i) + c] = i - j - c
      }
  // It is the south east quarter, so it starts at 32, 32 of the coarser tile.
  const far = coarsened(key, own, parent)
  for (const [i, j] of [
    [0, 0],
    [64, 64],
    [10, 64],
    [6, 8],
  ]) {
    const k = 4 * (j * side + i)
    assert.deepEqual(
      [...far.farPasture.slice(k, k + 4)],
      [0, 1, 2, 3].map((c) => 96 + i / 2 + j + c),
    )
    assert.deepEqual(
      [...far.farNormal.slice(k, k + 4)],
      [0, 1, 2, 3].map((c) => i / 2 - j / 2 - c),
    )
    assert.equal(far.farState[k + 3], 2)
  }
  const alone = coarsened(key, own)
  assert.deepEqual(
    [alone.farPasture, alone.farArid, alone.farNormal],
    [own.pasture, own.arid, own.normal],
  )
})

test('all four child quadrants, signed normals and skirts match the indexed parent triangles', () => {
  const parent = decode(packed(), { level: 2, x: -1, z: -1 }, () => 0)
  // An older cache can have a signed channel at an unaligned offset.
  parent.normal = new Int8Array(parent.normal.length+1).subarray(1)
  for (const [c, kind] of ['normal', 'climate', 'pasture', 'arid', 'state'].entries()) {
    const bytes = parent[kind]
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.imul(117, i + 13 * c)
  }
  const indices = tileIndices()
  for (const x of [-2, -1])
    for (const z of [-2, -1]) {
      const key = { level: 1, x, z }
      const child = decode(packed(), key, () => 0)
      const actual = coarsened(key, child, parent)
      const expected = {
        farNormal: new Int8Array(corners * 4),
        farArid: new Uint8Array(corners * 4),
        farPasture: new Uint8Array(corners * 4),
        farState: new Uint8Array(corners * 4),
      }
      for (let k = 0; k < corners; k++) {
        const grid = k < side * side ? k : indices[6 * (quads * quads + k - side * side)]
        const u = ((x + 2) * quads + (grid % side)) / 2
        const v = ((z + 2) * quads + Math.floor(grid / side)) / 2
        const left = Math.min(quads - 1, Math.floor(u)), top = Math.min(quads - 1, Math.floor(v))
        const east = u - left, south = v - top, second = east + south > 1
        const face = 6 * (top * quads + left) + (second ? 3 : 0)
        const weights = second ? [1 - east, 1 - south, east + south - 1] : [1 - east - south, east, south]
        const read = (a, i) => {
          let value = 0
          for (let j = 0; j < 3; j++) value += weights[j] * a[4 * indices[face + j] + i]
          return Math.round(value)
        }
        for (let c = 0; c < 4; c++) {
          expected.farNormal[k * 4 + c] = read(parent.normal, c)
          expected.farArid[k * 4 + c] = read(parent.arid, c)
          expected.farPasture[k * 4 + c] = read(parent.pasture, c)
        }
        expected.farState.set(
          [read(parent.climate, 0), read(parent.state, 1), read(parent.state, 2), 1],
          k * 4,
        )
      }
      assert.deepEqual(actual, expected)
    }
})

test('the fast survey lookup matches every grid, skirt and clipped foundation coordinate', () => {
  const grid = decode(packed(), { level: 2, x: -2, z: 1 }, () => 0)
  const position = new Float32Array(grid.position.length + 6)
  position.set(grid.position)
  position.set([-2048.2, 11, 2024.3, -3012.7, 125, 2511.2], grid.position.length)
  const x = (v) => Math.atan(v / 100) / Math.PI + 0.5
  const z = (v) => Math.sin(v / 1000) * 0.5 + 0.5
  const expected = new Float32Array((position.length / 3) * 2)
  for (let k = 0; 3 * k < position.length; k++) {
    expected[2 * k] = x(position[3 * k])
    expected[2 * k + 1] = z(position[3 * k + 2])
  }
  let calls = 0
  const count = (fn) => (v) => {
    calls++
    return fn(v)
  }
  assert.deepEqual(tileUV(position, [count(x), count(z)]), expected)
  assert.equal(calls, 2 * side + 4)
})

test('trees keep off steep ground, high ground and graded sites', () => {
  const woods = woodland({ theme: 'alpine', seed: 7, port: true })
  let open = 0
  for (let i = 0; i < 400; i++) {
    const x = 3000 + 37 * i,
      z = 41 * i - 8000
    open += woods(x, z, 300, 1, 0.8, 0, 1)
    assert.equal(woods(x, z, 300, 0.6, 0.8, 0, 1), 0)
    assert.equal(woods(x, z, 1900, 1, 0.8, 0, 1), 0)
  }
  assert.ok(open > 40)
  assert.equal(woods(100, 100, 300, 1, 1, 0, 1), 0)
})

test('woods close over their share of the land and leave the rest open', () => {
  const woods = woodland({ theme: 'meadow', seed: 7 })
  // Fire and grazing keep land open that has water for few trees.
  for (const [share, left] of [[0.1, 0.02], [0.3, 0.3], [0.6, 0.6]]) {
    let dense = 0,
      thin = 0
    for (let j = 0; j < 100; j++)
      for (let i = 0; i < 100; i++) {
        const w = woods(97 * i, 97 * j, 300, 1, 0.5, 0, share)
        if (w > 0.8) dense++
        else if (w > 0.2) thin++
      }
    assert.ok(Math.abs((dense + thin / 2) / 1e4 - left) < 0.07, `${dense} and ${thin} for ${share}`)
    assert.ok(thin < 1.1 * dense + 300, `${thin} thin places by ${dense} dense ones`)
  }
  assert.equal(woods(97, 97, 300, 1, 0.5, 0, 0.02), 0)
})

test('plants stand on the even grid and on the survey beyond it', () => {
  const heights = Float32Array.from({ length: 25 }, (_, k) => 10 + (k % 5))
  const axis = Float64Array.of(-100, 0, 100)
  const vertices = Float32Array.from({ length: 36 }, (_, k) => (k % 4 ? 0 : 50))
  const data = { theme: 'alpine', seed: 1, axis, vertices, seat: { step: 16, heights } }
  assert.equal(elevation(data, 0, 0), 12)
  assert.equal(elevation(data, 8, 5), 12.5)
  assert.equal(elevation(data, 60, 0), 50)
})

test('what grows asks the even grid, not a far vertex of the survey', () => {
  // The survey knows three vertices to a side, all on bare rock.
  const axis = Float64Array.of(-100, 0, 100)
  const vertices = Float32Array.from({ length: 36 }, (_, k) => [50, 0.2, 1, 290][k % 4])
  const biomes = Float32Array.from({ length: 72 }, (_, k) => Number(k % 8 === 7))
  const ground = [102, 0, 160, 0, 0, 255, 0, 0, 0, 0, 0, 0, 51, 0, 0, 0, 255, 0, 0, 0, 102, 0, 0, 51, 0, 255, 0]
  const seat = {
    step: 16,
    heights: new Float32Array(25).fill(10),
    cover: Uint8Array.from({ length: 25 * grain }, (_, k) => ground[k % grain]),
  }
  const read = reading({ theme: 'alpine', seed: 1, axis, vertices, biomes, seat })
  assert.ok(read.go(5, -9))
  assert.deepEqual([read.moist(), read.rock(), read.kelvin()], [0.4, 0, 280])
  assert.deepEqual([read.cover(1), read.cover(7)], [1, 0])
  assert.deepEqual([read.iron(), read.depth(), read.pan(), read.yearly()], [0.2, 0, 1, 200])
  assert.deepEqual([read.lava(), read.heat()], [0.4, 0.2])
  // A creek runs along the middle between two rows, and no vertex lies in it.
  read.go(5, -8)
  assert.equal(read.pool(), 0.25)
  read.go(0, -8)
  assert.equal(read.pool(), 1.5)
  read.go(5, 0)
  assert.equal(read.pool(), -0.5)
  assert.ok(read.go(60, 0))
  assert.deepEqual([read.rock(), read.cover(1), read.cover(7)], [1, 0, 1])
  // Beyond the survey its rim is read, not the place that was asked before.
  read.go(5, -9)
  assert.ok(!read.go(120, 0))
  assert.deepEqual([read.rock(), read.cover(7)], [1, 1])
})

test('a port world keeps trees off its roads', () => {
  const road = {
    a: [4600, 1500],
    b: [1900, 1500],
    half: 9.84,
    endHalf: 9.84,
    offset: -2700,
    deck: [300, 300],
  }
  const count = (roads) => {
    const woods = woodland({ theme: 'alpine', seed: 7, port: true, roads })
    let wooded = 0
    for (let x = 1900; x < 4700; x += 20)
      for (let z = -2000; z < 3000; z += 20) wooded += woods(x, z, 300, 1, 0.8, 0, 1) > 0
    return wooded
  }
  const free = count([]),
    served = count([road])
  assert.ok(served > 0 && served < free)
})

test('far ground falls away with the planet, in the shader as in the formula', () => {
  for (const body of [older, globe]) {
    goTo({ globe: body === globe || undefined })
    const radius = body.radius_m
    for (const far of [100, 4550, 20_000, 32_000]) {
      // How far below the horizontal level ground is seen from a ship over the site.
      const exact = (Math.hypot(radius, far) - radius) / far
      assert.ok(Math.abs(fall(far) / far - exact) < 5e-6, `${far}: ${fall(far)}`)
    }
    // Each survey binds its planet's coefficient to the same WGSL program.
    assert.match(curveWGSL, /dot\(world,world\)\*uniforms\.curvature/)
    const factor = Math.fround(fall(1))
    assert.ok(Math.abs(factor * 20_000 ** 2 - fall(20_000)) < 1e-3)
  }
  goTo()
})

test('a skirt reaches past the worst step between two levels', () => {
  const { position } = decode(packed(), { level: 3, x: 0, z: 0 }, () => 0)
  const down = position[1] - position[3 * side * side + 1]
  assert.ok(Math.abs(down - skirt * 64) < 1e-3 && skirt > 3.96)
})

function besideCoarser(tiles, others = tiles, limit = top) {
  const {at} = coverage(others, limit), seen = new Map()
  for (const {level,x,z} of tiles) for (let k=0; k<4; k++) {
    const i=x+(k&1), j=z+(k>>1), span=2**level
    seen.set(`${level}:${i}:${j}`,touchesCoarser(at,level,i*span,j*span))
  }
  return seen
}

test('tile addresses distinguish signed port corners, adjacent levels and outlying predictions', () => {
  const keys = new Set()
  for (let level=-2; level<=8; level++) {
    const limits = [-6144,-2049,-2048,-1024,-1,0,1,1024,2047,2048,4096,6144]
    for (const x of limits) for (const z of limits) {
      const key = tileAddress(level,x,z)
      assert.ok(!keys.has(key), JSON.stringify({level,x,z}))
      keys.add(key)
    }
  }
})

test('corners know whether a coarser tile touches them', () => {
  // Four fine tiles, and a coarse one to the east of them.
  const fine = [0, 1, 2, 3].map((k) => ({ level: 0, x: k & 1, z: k >> 1 }))
  const seen = besideCoarser([...fine, { level: 1, x: 1, z: 0 }])
  assert.equal(seen.get('0:0:0'), false)
  assert.equal(seen.get('0:1:1'), false)
  for (const z of [0, 1, 2]) assert.equal(seen.get(`0:2:${z}`), true)
  assert.equal(seen.get('1:1:0'), false)
  // West of zero the same holds, and over more than one level.
  assert.equal(
    besideCoarser([
      { level: 0, x: 0, z: 0 },
      { level: 2, x: -1, z: -1 },
    ]).get('0:0:0'),
    true,
  )
  // New ground starts as the coarse tile that it replaces.
  assert.ok([...besideCoarser(fine, [{ level: 1, x: 0, z: 0 }]).values()].every(Boolean))
})

test('corner fades match touching rectangles at every level, including the four chart edges', () => {
  const draw = (q) => {
    const out = []
    function split(level, x, z) {
      if (level === 0 || (level < top && ((x * 79 + z * 47 + level + q) & 7) < 5)) {
        out.push({ level, x, z })
        return
      }
      for (let k = 0; k < 4; k++) split(level - 1, x * 2 + (k & 1), z * 2 + (k >> 1))
    }
    for (const x of [-1, 0]) for (const z of [-1, 0]) split(top, x, z)
    return out
  }
  const shown = draw(1)
  for (const others of [shown, draw(5)]) {
    const seen = besideCoarser(shown, others)
    for (const t of shown)
      for (let k = 0; k < 4; k++) {
        const x = t.x + (k & 1),
          z = t.z + (k >> 1)
        const east = x << t.level,
          south = z << t.level
        const touched = others.some(
          (c) =>
            c.level > t.level &&
            c.x << c.level <= east &&
            (c.x + 1) << c.level >= east &&
            c.z << c.level <= south &&
            (c.z + 1) << c.level >= south,
        )
        assert.equal(seen.get(`${t.level}:${x}:${z}`), touched)
      }
  }
})

test('ground that still loads never meets ground two levels coarser', () => {
  const key = (level, x, z) => ({ level, x, z })
  const four = (level, x, z) => [0, 1, 2, 3].map((k) => key(level, 2 * x + (k & 1), 2 * z + (k >> 1)))
  // One quarter of a wide tile is down to the finest level, beside one that is not.
  const tiles = [key(3, 1, 0), key(3, 0, 1), key(3, 1, 1), key(2, 0, 0), key(2, 0, 1), key(2, 1, 1), ...four(0, 3, 0), ...[0, 1, 3].flatMap((k) => four(1, 1, 0).filter((_, i) => i === (k === 1 ? 2 : k)))]
  const out = stepped(tiles, key)
  const drawn = new Set(out.map((t) => `${t.level}:${t.x}:${t.z}`))
  for (const t of out)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]])
      for (let up = 2; up < 4; up++) assert.ok(!drawn.has(`${t.level + up}:${(t.x + dx) >> up}:${(t.z + dz) >> up}`))
  // It covers the same land once.
  assert.equal(out.reduce((sum, t) => sum + 4 ** t.level, 0), 4 * 4 ** 3)
  // Without the coarser tile the fine one stays.
  assert.equal(stepped(tiles, () => undefined).length, tiles.length)
})

test('ground that is all there keeps its detail', () => {
  for (const [ex, up, ez] of [[0, 20, 0], [700, 450, -300], [-3210, 2500, 1999], [90, 6000, 5]]) {
    const out = []
    const visit = (level, x, z) => {
      const size = quads * cell * 2 ** level
      const gap = (v, a) => Math.max(a - v, v - a - size, 0)
      if (level > 0 && Math.hypot(gap(ex, x * size), up, gap(ez, z * size)) / size < detail)
        for (let k = 0; k < 4; k++) visit(level - 1, 2 * x + (k & 1), 2 * z + (k >> 1))
      else out.push({ level, x, z })
    }
    for (let k = 0; k < 4; k++) visit(top, (k & 1) - 1, (k >> 1) - 1)
    assert.equal(stepped(out, (level, x, z) => ({ level, x, z })).length, out.length)
  }
})

test('matching levels at the edges of a wide port survey uses the full chart', () => {
  const levels = 8
  const far = { level: 0, x: 251, z: -256 }
  const neighbor = { level: 2, x: 63, z: -64 }
  const opposite = { level: 0, x: -256, z: -255 }
  const tiles = [far, neighbor, opposite]
  const seen = besideCoarser(tiles, tiles, levels)
  assert.equal(seen.get('0:252:-256'), true)
  assert.equal(seen.get('0:251:-256'), false)
  assert.equal(seen.get('0:-256:-255'), false)
  const parent = { level: 1, x: 125, z: -128 }
  const joined = stepped(tiles, (level, x, z) => {
    assert.deepEqual({ level, x, z }, parent)
    return parent
  }, levels)
  assert.deepEqual(new Set(joined), new Set([neighbor, opposite, parent]))
})
