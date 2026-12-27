import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  blockBytes,
  blockCorners,
  blockShader,
  blockTriangles,
  cells,
  classes,
  forms,
  over,
  pitch,
  ratio,
  squareOf,
  unpackBlocks,
  widthsOf,
} from './blocks.ts'
import { smallest, split } from './rubble.ts'
import { stones } from '../light/stones.ts'

const source = (path) => readFileSync(new URL('../../../../../' + path, import.meta.url), 'utf8')

test('Rust lays far stones out with the same constants and corners', () => {
  const rust = source('apps/worker/src/planet/stones.rs')
  const value = (name) => Number(rust.match(new RegExp(`const ${name}: \\w+ = ([\\d.]+);`))[1])
  assert.deepEqual([value('CLASSES'), value('CELLS'), value('FAR')], [classes, cells, blockBytes])
  const rubble = source('crates/environment/src/planet/rubble.rs')
  assert.equal(Number(rubble.match(/const RATIO: f64 = ([\d.]+);/)[1]), ratio)
  assert.equal(value('LARGEST_M'), pitch)
  const list = rust.match(/const CORNERS: \[P; 13\] = \[([^;]*)\];/)[1].match(/-?[\d.]+/g).map(Number)
  assert.deepEqual(
    list,
    [...blockCorners].filter((_, k) => k % 4 < 3).map((v) => Math.round(v * 10) / 10),
  )
})

test('the triangles of a block face outward and leave only its underside open', () => {
  const at = (k) => [...blockCorners.subarray(4 * k, 4 * k + 3)]
  const edges = new Map()
  for (let t = 0; t < blockTriangles.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((i) => at(blockTriangles[t + i]))
    const [u, v] = [b, c].map((p) => p.map((x, i) => x - a[i]))
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    assert.ok(n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) > 0)
    for (let i = 0; i < 3; i++) {
      const [p, q] = [blockTriangles[t + i], blockTriangles[t + ((i + 1) % 3)]]
      edges.set(`${p} ${q}`, 1)
    }
  }
  const open = [...edges.keys()].filter((e) => !edges.has(e.split(' ').reverse().join(' ')))
  // Neighbouring sides share an edge, so what is open lies below.
  assert.ok(open.every((e) => e.split(' ').every((k) => at(+k)[1] < 0)), open.join(', '))
  assert.equal(open.length, 4)
})

function packed(places) {
  const bytes = new Uint8Array(40 + blockBytes * places.length),
    view = new DataView(bytes.buffer)
  view.setUint32(0, places.length, true)
  view.setFloat32(4, -3, true)
  view.setFloat32(8, 6, true)
  ;[1000, 50, -300].forEach((v, i) => view.setFloat64(16 + 8 * i, v, true))
  places.forEach(([x, z, width], k) => {
    const at = 40 + k * blockBytes
    view.setFloat32(at, x, true)
    view.setFloat32(at + 8, z, true)
    view.setFloat32(at + 12, width, true)
    bytes[at + 61] = 7 + k
  })
  return bytes
}

test('a refused stone is left out and the others stay whole', () => {
  const bytes = packed([
    [1, 1, 3],
    [2, 2, 2],
    [3, 3, 1],
  ])
  const all = unpackBlocks(bytes)
  assert.deepEqual([all.origin, all.low, all.high], [[1000, 50, -300], -3, 6])
  assert.equal(all.stones.length, 3 * blockBytes)
  const some = unpackBlocks(bytes, (x, z, width) => !(x === 1002 && z === -298 && width === 2))
  assert.deepEqual(
    [0, 1].map((k) => some.stones[k * blockBytes + 61]),
    [7, 9],
  )
  assert.equal(some.stones.length, 2 * blockBytes)
  assert.throws(() => unpackBlocks(bytes.slice(0, -4)))
})

test('blocks stand before the triangles start to sink, at every density', () => {
  // The triangles are whole down to 1.4 times the smallest that is drawn.
  assert.ok(over[0] >= 1.4 && over[1] > over[0])
  for (const s of split) assert.ok(over[1] * smallest(s) < 0.2)
  // The rule for detail lets the last form go below two pixels only.
  assert.equal(forms.forms.at(-1).until, 2)
  for (let c = 1; c < classes; c++) assert.ok(widthsOf(c - 1)[1] <= widthsOf(c)[0] && squareOf(c) < squareOf(c - 1))
})

test('far stones have the colours of near ones, and the light stage takes them', () => {
  assert.match(blockShader.fragmentSource, /round=plain\(seenFrom,facing\)/)
  assert.match(stones(blockShader).fragmentSource, /gTone=/)
})
