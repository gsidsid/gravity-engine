import assert from 'node:assert/strict'
import test from 'node:test'
import { crowns } from '../src/sandbox/genesis/crowns.wgsl.ts'

test('only non-stem pixels can leave before the second crown sample', () => {
  const shader = crowns.fragmentSource.replace(/\s/g,'')
  const bound = shader.indexOf('letlimit=smoothstep(-.6*pixel,.6*pixel,best);')
  const reject = shader.indexOf('if(!stem&&limit<=third*.98+.01){discard;}')
  const surface = shader.indexOf('letk=crownAtSide(turnOf(p),p.y,level);')
  const finish = shader.indexOf('if(cover<=third*.98+.01){discard;}')
  assert.ok(bound > 0 && bound < reject && reject < surface && surface < finish)
  assert.doesNotMatch(shader.slice(bound, finish), /\bbest\s*[-+*/]?=/)
  assert.match(shader.slice(surface, finish), /varcover=limit\*/)
})

test('a crown at full density bounds every sampled bough, including leaf fall and gaps', () => {
  // The second lookup can replace both the radius and the fullness of
  // the first. Sweep every byte for fullness independently of the edge.
  const f = Math.fround
  let bypassed = 0, edge = 0
  for (let j = 0; j <= 256; j++) {
    const x = j / 256
    const solid = f(x * x * (3 - 2 * x))
    for (let byte = 0; byte <= 255; byte++) {
      const y = f(byte / 255)
      const threshold = f(.01 + .98 * ((j * 71 + byte * 181) & 255) / 256)
      for (const fullness of [y, f(.72 + .28 * Math.min(1, 2 * y))]) {
        // Highest possible gap and seasonal factors are both one. A
        // negative edge can make the twig factor negative, never larger.
        const unbroken = f(solid * fullness)
        const sparse = f(unbroken * f(1 - .97 * (1 - y)))
        const wintry = f(sparse * f(1 - .97 * (.72 - .22 * Math.min(1, 3 * (x - .5)))))
        assert.ok(unbroken <= solid && sparse <= solid && wintry <= solid)
        if (solid <= threshold) {
          bypassed++
          assert.ok(unbroken <= threshold && wintry <= threshold)
        } else if (unbroken > threshold && wintry <= threshold) edge++
      }
    }
  }
  assert.ok(bypassed > 60000 && edge > 20000)
})
