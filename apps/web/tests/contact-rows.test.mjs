import assert from 'node:assert/strict'
import test from 'node:test'
import { bed, contactCut, excavate, foundation, foundations } from '../src/sandbox/berths/foundations.ts'
import { contactRows } from '../src/sandbox/berths/contactRows.ts'
import { field } from '../src/sandbox/berths/reserve.ts'
import { contactFaces } from '../src/sandbox/land/contactFaces.ts'
import { refine } from '../src/sandbox/land/detail.ts'
import { chart, packet } from './contact-reference.mjs'

const data = chart()
function patchAt(base, x, z) {
  const position = base.position.slice()
  for (let k = 0; k < position.length; k += 3) {
    position[k] += x
    position[k+2] += z
  }
  return { position, indices: base.indices }
}

function same(a, b, message) {
  const bytes = v => Buffer.from(v.buffer, v.byteOffset, v.byteLength)
  assert(bytes(a).equals(bytes(b)), message)
}

// Use the general triangle clipper as an independent oracle. Even a
// split no longer drawn can feed a later cut and must keep its address.
function check({ position, indices }, cuts) {
  const before = { position: position.slice(), indices: indices.slice() }
  const wanted = excavate({ vertices: { position: { data: position, width: 3 } }, indices }, cuts)
  const got = contactCut(position, indices, cuts)
  same(position, before.position, 'survey moved')
  same(indices, before.indices, 'topology changed')
  assert.equal(!!got, !!wanted)
  if (!got) return []
  same(got.indices, wanted.indices, 'surviving triangle order')
  assert.deepEqual(got.cutsAt, wanted.cutsAt)
  if (wanted.columns.position) same(got.columns.position, wanted.columns.position, 'split positions')
  else assert.equal(got.columns.position, undefined)
  return got.cutsAt
}

test('a moving 257-square survey clips identical faces across the port aprons and round pads', () => {
  const grid = refine(data, packet(257), undefined, undefined, true)
  assert.equal(typeof contactRows(grid.position, grid.indices), 'function')
  for (const theme of ['alpine', 'badlands', 'ice']) {
    const cuts = foundations(theme)
    const [x,z] = field(theme).pads[0]
    for (const [u,v] of [[0,0], [x,z], [x+72,z], field(theme).bays[0]].filter(Boolean)) {
      const splits = check(patchAt(grid, u, v), cuts)
      if (u === x && v === z) assert(splits.length > 100)
    }
  }
})

test('aligned edges, narrow holes and overlapping cuts keep their split dependencies', () => {
  const grid = refine(data, packet(33))
  check(grid, [bed(0,0,19,19)])
  check(grid, [bed(20,0,4,12)])
  check(grid, [bed(0,0,4,5), bed(4,4,8,8)])
  check(grid, [bed(.125,.125,.02,.02)])
  const shapes = [
    bed(-3.25,-1.5,4.875,3.375,.75), bed(1.25,-2.5,6.625,2.625,.5),
    foundation([[-6,-2], [3,-5], [6,1], [-1,7]]),
  ]
  let dependent = 0
  for (const x of [-16, -3, 0, 5, 14, 5, 0]) {
    const splits = check(patchAt(grid, x, 0), shapes)
    if (splits.some(({i,j}) => i >= 33*33 || j >= 33*33)) dependent++
    shapes.reverse()
  }
  assert(dependent > 0)
})

test('nonrectangular rows, collapsed cells, rewound faces and split coast rims use ordinary excavation', () => {
  const cuts = [bed(0,0,1.23,2.4)]
  for (const change of [
    g => { g.position[3*53] += .25 },
    g => { for (let j = 0; j < 33; j++) g.position[3*(j*33+1)] = g.position[3*j*33] },
    g => { g.indices.set([1,0,33]) },
  ]) {
    const grid = refine(data, packet(33))
    change(grid)
    assert.equal(contactRows(grid.position, grid.indices), undefined)
    check(grid, cuts)
  }
  const grid = refine(data, packet(257), undefined, undefined, true)
  const faces = contactFaces()
  assert(faces.write(grid, 0))
  assert.equal(contactRows(grid.position, grid.indices), undefined)
  check(grid, cuts)
  assert(faces.restore(grid))
  assert.equal(typeof contactRows(grid.position, grid.indices), 'function')
  check(grid, cuts)
})
