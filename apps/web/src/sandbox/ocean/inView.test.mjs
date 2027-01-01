import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shoreline } from './inView.ts'

const axis = Float64Array.from({ length: 101 }, (_, i) => (i - 50) * 400)
const survey = (height) => ({
  east: axis,
  south: axis,
  vertices: Float32Array.from({ length: 4 * 101 * 101 }, (_, k) =>
    k % 4 ? 0 : height(axis[(k >> 2) % 101], axis[Math.floor((k >> 2) / 101)]),
  ),
})
const at = (x, y, z) => ({ x, y, z })

test('the sea is drawn when the eye looks its way, stands in it or is high up', () => {
  const sees = shoreline(survey((x) => (x > 6000 ? -10 : 50)), 12)
  const far = 20000
  assert.ok(sees(at(0, 60, 0), at(1, 0, 0), 0.7, far))
  assert.ok(!sees(at(0, 60, 0), at(-1, 0, 0), 0.7, far))
  assert.ok(!sees(at(0, 60, 0), at(1, 0, 0), 0.7, 5000), 'lost in haze')
  assert.ok(sees(at(6300, 60, 0), at(-1, 0, 0), 0.7, far), 'at the shore')
  assert.ok(sees(at(0, 3000, 0), at(-0.1, -0.99, 0), 0.7, far), 'from above')
})

test('dry land never draws a sea', () => {
  const sees = shoreline(survey(() => 80), 12)
  assert.ok(!sees(at(0, 90, 0), at(1, 0, 0), 0, 1e6))
})

test('wetness is an inclusive union over rounded cells, including a last submerged survey sample', () => {
  const east = Float64Array.of(-450,-449.9,-150,-149.9,0,1,149.9,150,1499.8)
  const south = Float64Array.of(-150,-50,50,149.99,150)
  const vertices = new Float32Array(4*east.length*south.length).fill(13)
  const survey = { east,south,vertices }
  const dry = shoreline(survey,10)
  vertices[4*(3*east.length+6)] = 12
  const sees = shoreline(survey,10)
  vertices.fill(13)
  const away = at(1,0,0), toward = at(-1,0,0)
  assert.equal(dry(at(0,0,0),away,1,0),false)
  assert.equal(sees(at(899.999,0,0),away,1,0),true)
  assert.equal(sees(at(900,0,0),away,1,0),false)
  assert.equal(sees(at(900,0,0),toward,1,900),true)
  assert.equal(sees(at(900,0,0),toward,1,899.999),false)
  assert.equal(shoreline(survey,10)(at(0,0,0),away,1,0),false)
})

test('the compressed coast matches a direct survey search through turns, approaches and fog', () => {
  const line = count => Float64Array.from({ length: count },(_,i) => {
    const x = (i-count/2)/(count/2)
    return x*500 + 50000*x*x*x
  })
  const east = line(89), south = line(67)
  const vertices = new Float32Array(4*east.length*south.length)
  const wet = new Set()
  for (let j = 0; j < south.length; j++) for (let i = 0; i < east.length; i++) {
    const k = j*east.length+i
    const h = Math.sin(i*.038) + Math.cos(j*.133) - .2
    vertices[4*k] = h
    if (vertices[4*k] <= 0) wet.add([Math.round(east[i]/300)*300,Math.round(south[j]/300)*300].join(':'))
  }
  const points = [...wet].map(key => key.split(':').map(Number))
  const sees = shoreline({ east,south,vertices },-2)
  for (let step = 0; step < 1200; step++) {
    const eye = at(62000*Math.cos(.049*step),0,55000*Math.sin(.073*step))
    const pitch = [.74,.75,.94,0,1][step%5]
    const look = at(pitch*Math.sin(step),0,pitch*Math.cos(step))
    const flat = Math.hypot(look.x,look.z)
    const corner = [.55,.8,.999][step%3]
    const reach = [0,600,900,9000,21500,Infinity,89000][step%7]
    const expected = points.some(([x,z]) => {
      const dx = x-eye.x, dz = z-eye.z, d = Math.hypot(dx,dz)
      return d < 900 || d <= reach && (flat < .75 || (dx*look.x+dz*look.z)/(d*flat) > corner-450/d)
    })
    assert.equal(sees(eye,look,corner,reach),expected,'view '+step)
  }
})
