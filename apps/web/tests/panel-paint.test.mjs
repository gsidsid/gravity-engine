import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'
import {dialVisible, externalDial, hudVisible, retainedPaint} from '../src/sandbox/view/panel-paint.ts'

function view() {
  const classes = new Set(['flight'])
  const attributes = new Set()
  return {
    attributes, classes,
    classList: {contains: s => classes.has(s)},
    hasAttribute: a => attributes.has(a),
  }
}

test('the projected chart hides only the exterior globe, while cinema and follow also hide the flight path', () => {
  const host = view()
  assert.ok(hudVisible(host) && dialVisible(host))
  host.attributes.add('data-projected')
  assert.ok(hudVisible(host) && !dialVisible(host))
  host.attributes.add('data-follow')
  assert.ok(!hudVisible(host) && !dialVisible(host))
  host.attributes.clear()
  host.classes.add('cinema')
  assert.ok(!hudVisible(host) && !dialVisible(host))
  host.classes.delete('cinema')
  host.classes.add('local')
  assert.ok(hudVisible(host) && !dialVisible(host))
  for (const kind of ['map', 'entry', 'hangar']) {
    host.classes.clear()
    host.classes.add(kind)
    assert.ok(!dialVisible(host))
  }
})

test('the actual camera selects the dial after sampling, including first reveal with no new tick', () => {
  const seen = [], host = view()
  const dial = externalDial((...args) => seen.push(args))
  const present = () => { if (dialVisible(host)) dial.present() }
  present()
  dial.sample('first', 0, 'surface')
  present()
  dial.sample('moving', .3, 'surface')
  host.attributes.add('data-projected')
  present()
  const cue = [1, -2, 3]
  dial.sample('latest', .55, 'orbit', cue)
  present()
  host.classes.add('cinema')
  host.attributes.delete('data-projected')
  present()
  assert.deepEqual(seen, [['first', 0, 'surface']])
  host.classes.delete('cinema')
  present()
  present()
  assert.deepEqual(seen.at(1), ['latest', .55, 'orbit', cue])
  assert.equal(seen.length, 2)
  dial.sample('latest', .18, 'orbit', cue)
  present()
  assert.equal(seen.at(-1)[1], .18)
})

test('only identical inputs on a live surface keep the prior paint', () => {
  const fonts = {status: 'loaded', ready: Promise.resolve()}
  const canvas = Object.assign(new EventTarget(), {width: 1600, height: 900, ownerDocument: {fonts}})
  const held = retainedPaint(canvas)
  const first = {}, next = {}
  const draw = (tick, aim = 0, fov = .8) => held.same(tick, aim, fov)
  assert.equal(draw(first), false)
  assert.equal(draw(first), true)
  assert.equal(draw(next), false)
  assert.equal(draw(next, -0), false)
  assert.equal(draw(next, -0, .8 + Number.EPSILON), false)
  assert.equal(draw(next), false)
  assert.equal(draw(next), true)
  canvas.width++
  assert.equal(draw(next), false)
  fonts.status = 'loading'
  assert.equal(draw(next), false)
  assert.equal(draw(next), false)
  fonts.status = 'loaded'
  assert.equal(draw(next), false)
  assert.equal(draw(next), true)
  fonts.ready = Promise.resolve()
  assert.equal(draw(next), false)
  assert.equal(draw(next), true)
  canvas.dispatchEvent(new Event('contextrestored'))
  assert.equal(draw(next), false)
  assert.equal(draw(next), true)
  held.reset()
  assert.equal(draw(next), false)
  held.dispose()
})

test('a stationary sight repaints on a route, lens, viewport, flight or visibility change', async () => {
  const resolve = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.[a-z]+$/i.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  const doc = {fonts: {status: 'loaded', ready: Promise.resolve()}}
  const saved = {...Object.fromEntries(['document', 'getComputedStyle', 'devicePixelRatio'].map(key => [key, globalThis[key]]))}
  try {
    const {trajectory} = await import('../src/sandbox/view/trajectory.ts')
    let clears = 0
    globalThis.document = doc
    globalThis.devicePixelRatio = 2
    globalThis.getComputedStyle = () => ({fontSize:'16px'})
    const ctx = new Proxy({clearRect(){clears++}}, {get:(obj,key)=>obj[key]??(()=>{})})
    const canvas = Object.assign(new EventTarget(), {
      ownerDocument: doc, dataset: {}, width: 2400, height: 1200,
      clientWidth: 1200, clientHeight: 600, getContext: () => ctx,
    })
    const lens = {seat:1, panel:0, fov:.7, range:1, orbit:0}
    const tick = {pose:{attitude_xyzw:[0,0,0,1]},craft:{state:{position_m:[1e6,0,0]}}}
    const ribbon = trajectory(canvas), project = () => ({x:600, y:300, z:.1})
    function draw(flight=true, cue, sample=tick, turn) {
      const old = clears
      ribbon.draw(sample, cue, project, project, lens, flight, turn)
      return clears - old
    }
    assert.equal(draw(),1)
    assert.equal(draw(),0)
    const {Quaternion}=await import('@babylonjs/core/Maths/math.vector.js')
    const glance=Quaternion.RotationYawPitchRoll(.15,-.06,0)
    assert.equal(draw(true,undefined,tick,glance),1)
    assert.equal(draw(true,undefined,tick,glance),0)
    assert.equal(draw(),1)
    assert.equal(draw(true, undefined, {...tick}),1)
    assert.equal(draw(),1)
    lens.fov = .702
    assert.equal(draw(),1)
    const cue = {aim:[0,0,0], local:false}
    assert.equal(draw(true,cue),1)
    assert.equal(draw(true,cue),1)
    assert.equal(draw(),1)
    assert.equal(draw(),0)
    assert.equal(draw(false),1)
    assert.equal(draw(false),0)
    assert.equal(draw(),1)
    canvas.clientWidth += 30
    assert.equal(draw(),1)
    assert.equal(canvas.width,2460)
    globalThis.devicePixelRatio = 1.5
    assert.equal(draw(),1)
    assert.equal(canvas.width,1845)
    canvas.dispatchEvent(new Event('contextrestored'))
    assert.equal(draw(),1)
    ribbon.dispose()
  } finally {
    resolve.deregister()
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  }
})
