import assert from 'node:assert/strict'
import {test} from 'node:test'
import {nextPreview} from './sweep.ts'
import {priority} from './prediction.ts'

test('a launch preloads the approaching root even if the pilot accelerates just after the first draw',()=>{
  const root={x:-1,z:0,size:32768},eye={x:-1799,z:100}
  const approach={x:94,z:-8}
  assert.equal(nextPreview(root,eye,approach,0),undefined)
  assert.ok(nextPreview(root,eye,approach,1)[1]<0)
  assert.deepEqual(nextPreview(root,eye,{x:-310,z:-2040},.5),[-1954,-920])
  assert.equal(nextPreview(root,eye,{x:94,z:8},1),undefined)
  assert.equal(nextPreview(root,{...eye,z:500},approach,1),undefined)
  assert.ok(nextPreview(root,{x:-10,z:100},approach,.01)[0]>0)
})

test('equal-distance visible terrain precedes lateral scenery, including after a turn',()=>{
  const eye={x:256,z:256,y:150}
  const a={x:2,z:0,size:512},b={x:0,z:2,size:512}
  const east={x:1,y:0,z:0},south={x:0,y:0,z:1},down={x:0,y:-1,z:0}
  const rank=(tile,gaze)=>priority(tile,eye,1.5,gaze)
  assert.ok(rank(a,east)<rank(b,east))
  assert.ok(rank(a,south)>rank(b,south))
  assert.equal(rank(a,down),rank(b,down))
})
