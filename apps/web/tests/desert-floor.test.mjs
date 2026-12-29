import assert from 'node:assert/strict'
import test from 'node:test'
import { desertGLSL } from '../src/sandbox/land/desert.ts'
import { reliefGLSL } from '../src/sandbox/land/pieces.ts'

const f = Math.fround
const floor = desertGLSL.slice(desertGLSL.indexOf('Bed pavedAt('))
const sizes = reliefGLSL.match(/const vec4 shapes\[\d+\][\s\S]*?\);/)[0]
const shapes = [...sizes.matchAll(/vec4\(([^,]+),([^,]+),/g)].map(([, size, share]) => [f(+size), f(+share)])
const [, first, last] = reliefGLSL.match(/floorOfStones=ivec2\((\d+),(\d+)\)/).map(Number)
const threshold = f(+floor.match(/if\(footing>=([\d.]+)\)/)[1])
const [, fine, coarse] = reliefGLSL.match(/float seen=1\.-smoothstep\(([\d.]+),([\d.]+),footing\/b\.size/).map(Number)

test('the desert shortcut starts beyond the last individual stone of every floor size', () => {
  assert.deepEqual([first, last], [0, 6])
  assert.equal(shapes.length, 14)
  assert.ok(coarse > fine && threshold > 0)
  for (const [size] of shapes.slice(first, last)) assert.ok(f(threshold / size) > coarse)
  assert.ok(f(.08 / shapes[first][0]) < coarse)
  assert.match(floor, /if\(footing>=\.09\)\{[\s\S]*for\(int k=0;k<6;k\+\+\)[\s\S]*return o;\s*\}\s*strew\(p,floorOfStones/)
})

function blend(a, b, w) {
  return f(f(a * f(1 - w)) + f(b * w))
}

function rays(many) {
  let whole = 0, tone = 1, light = 1
  for (const [, fraction] of shapes.slice(first, last)) {
    if (whole > f(.99)) break
    const free = f(1 - whole), share = f(many * fraction)
    if (free <= f(.004) || share <= 0) continue
    // strewPieces when the stone projects below the cutoff (seen == 0).
    const w = f(f(free * share) * f(f(.13) + f(f(.3) * share))), sum = f(whole + w)
    tone = blend(tone, f(.8), f(w / sum))
    light = blend(light, 1, f(w / sum))
    whole = sum
  }
  return [whole, tone, light]
}

test('six ordered float32 cover and lighting updates retain the original rounding', () => {
  for (let i = 0; i <= 65535; i++) {
    const many = f(f(1.15) * f(i / 65535))
    let whole = 0, tone = 1, light = 1
    for (let k = 0; k < 6; k++) {
      const share = f(shapes[k][1] * many)
      if (whole <= f(.99) && share > 0) {
        const w = f(f(f(1 - whole) * share) * f(f(.13) + f(f(.3) * share)))
        const sum = f(whole + w)
        tone = blend(tone, f(.8), f(w / sum))
        light = blend(light, 1, f(w / sum))
        whole = sum
      }
    }
    assert.deepEqual([whole, tone, light], rays(many))
  }
})
