import assert from 'node:assert/strict'
import test from 'node:test'
import { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup.js'
import { drawOrder } from '../src/sandbox/renderer/order.ts'

const layer = p => p.ready ? p.layer : 2
const paint = (a, b) => {
  const group = RenderingGroup.PainterSortCompare(a, b)
  if (group) return group
  const material = a.getMesh().material
  if (!material || !('series' in material)) return 0
  return (a.effect?.uniqueId ?? -1) - (b.effect?.uniqueId ?? -1)
}

function part(id, material, effect) {
  return {
    uniqueId: id, layer: 0, ready: true, material,
    effect: effect === undefined ? null : { uniqueId: effect },
    getMesh() { return this },
  }
}

test('live layers, materials, clipped bounds and cameras keep the original opaque order', () => {
  let eye = 0, layers = 0, distances = 0
  const near = p => Math.hypot(p.x-eye,p.y,p.z)-p.radius
  const order = drawOrder(p => { layers++; return layer(p) }, p => { distances++; return near(p) })
  const ports = Array.from({ length: 1400 }, (_,i) => ({
    ...part(i, {uniqueId:1+i%19}), layer:[0,1,1.5,1.75,2,3][(i*7)%6], ready:i%5!==3,
    x:i%17, y:i%13, z:i%37, radius:i%12,
  }))
  const sorted = (a,b) => layer(a)-layer(b) || paint(a,b) || near(a)-near(b)
  for (let pass=0;pass<8;pass++) {
    eye=pass*20
    for (let i=pass;i<ports.length;i+=11) {
      const p=ports[i]
      p.ready=!p.ready
      p.layer=pass%2
      p.material={uniqueId:2+pass}
      p.radius=pass+3
    }
    const list = [...ports, { ...ports[3] }, { ...ports[3] }]
    const reference = [...list].sort(sorted)
    layers = distances = 0
    order.begin()
    list.sort(order.compare)
    for (let i=0;i<list.length;i++) assert.equal(list[i],reference[i])
    assert.equal(layers,list.length)
    assert.ok(distances<=list.length)
  }
})

test('only tied draws measure their distance and a zero key is valid for the pass', () => {
  let n=0
  const order = drawOrder(layer,()=>{ n++;return 0 })
  const a=part(4,{uniqueId:3}), b={...a}, c={...a,layer:2}
  order.begin()
  assert.ok(order.compare(a,c)<0)
  assert.equal(n,0)
  assert.equal(order.compare(a,b),0)
  assert.equal(order.compare(b,a),0)
  assert.equal(n,2)
  order.begin()
  assert.equal(order.compare(b,a),0)
  assert.equal(n,4)
})

test('missing materials use both mesh IDs and only a series breaks painter ties by effect', () => {
  const shell = { uniqueId: 0, series: undefined }
  const ground = { uniqueId: 6 }
  const parts = [
    part(10, shell, 7), part(11, shell), part(12, shell, 0), part(13, shell, 7),
    part(9, ground, 99), part(6, ground, 2), part(10, null, 0), part(14, null),
  ]
  const near = p => p.uniqueId % 3
  const expected = (a,b) => paint(a,b) || near(a)-near(b)
  const order = drawOrder(layer, near)
  for (let i = 0; i < 3; i++) {
    order.begin()
    for (const a of parts)
      for (const b of parts) assert.equal(order.compare(a,b), expected(a,b))
    const reference = parts.slice().sort(expected)
    parts.slice().sort(order.compare).forEach((p,j) => assert.equal(p, reference[j]))
    parts[0].effect = { uniqueId: i }
    parts[2].material = i ? null : ground
    if (i === 1) delete shell.series
  }
})

test('each pass reads the resolved effect once and measures distance only for matching programs', () => {
  const shell = { uniqueId: 0, series: true }
  const a = part(1, shell), b = part(2, shell, 3)
  let next, resolved, reads = 0, distances = 0
  Object.defineProperty(a, 'effect', { get() { reads++; return resolved } })
  const order = drawOrder(p => {
    if (p === a) resolved = next
    return layer(p)
  }, p => { distances++; return p.uniqueId })
  for (const id of [null, 0, 7, 3, 2]) {
    next = id === null ? null : { uniqueId: id }
    reads = distances = 0
    order.begin()
    const expected = (id ?? -1) - 3 || -1
    assert.equal(order.compare(a, b), expected)
    assert.equal(order.compare(b, a), -expected)
    assert.equal(reads, 1)
    assert.equal(distances, id === 3 ? 2 : 0)
  }
})

test('independent cameras, sealed draws and cloned draws keep their own keys', () => {
  const a = part(1, { uniqueId: 3 })
  const b = Object.freeze(part(2, a.material))
  const front = drawOrder(layer, p => p.uniqueId)
  const back = drawOrder(layer, p => -p.uniqueId)
  const fields = Reflect.ownKeys(a)
  front.begin()
  assert.ok(front.compare(a,b)<0)
  assert.deepEqual(Reflect.ownKeys(a), fields)
  const child = Object.create(a)
  child.uniqueId = 6
  const clone = { ...a, uniqueId: 7 }
  assert.ok(front.compare(child,b)>0)
  assert.ok(front.compare(child,clone)<0)
  back.begin()
  assert.ok(back.compare(a,b)>0)
  assert.ok(front.compare(a,b)<0)
  a.material = { uniqueId: 4 }
  front.begin()
  assert.ok(front.compare(a,b)>0)
})
