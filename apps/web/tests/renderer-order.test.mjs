import assert from 'node:assert/strict'
import test from 'node:test'
import { drawOrder } from '../src/sandbox/renderer/order.ts'

test('live layers, materials, clipped bounds and cameras keep the original opaque order', () => {
  const layer = p => p.ready ? p.layer : 2
  const paint = (a,b) => a.material && b.material ? a.material-b.material : a.id-b.id
  let eye = 0, layers = 0, distances = 0
  const near = p => Math.hypot(p.x-eye,p.y,p.z)-p.radius
  const order = drawOrder(p => { layers++; return layer(p) }, paint, p => { distances++; return near(p) })
  const ports = Array.from({ length: 1400 }, (_,i) => ({
    id:i, layer:[0,1,1.5,1.75,2,3][(i*7)%6], material: 1+i%19, ready:i%5!==3,
    x:i%17, y:i%13, z:i%37, radius:i%12,
  }))
  const sorted = (a,b) => layer(a)-layer(b) || paint(a,b) || near(a)-near(b)
  for (let pass=0;pass<8;pass++) {
    eye=pass*20
    for (let i=pass;i<ports.length;i+=11) {
      const p=ports[i]
      p.ready=!p.ready
      p.layer=pass%2
      p.material=2+pass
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
  const order = drawOrder(p=>p.layer,(a,b)=>a.material-b.material,()=>{ n++;return 0 })
  const a={layer:1,material:3}, b={...a}, c={...a,layer:2}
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
