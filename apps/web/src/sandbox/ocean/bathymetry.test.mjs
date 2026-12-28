import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/ocean/bathymetry.ts')) {
      if (name.startsWith('@babylonjs/core/')) name += '.js'
      if (name.startsWith('../')) name += '.ts'
    }
    return next(name, context)
  },
})
const { bathymetry } = await import('./bathymetry.ts')
hooks.deregister()

function surface(x) {
  return {
    east: Float64Array.of(x - 128, x - 4, x, x + 4, x + 128),
    south: Float64Array.of(-128, -1, 0, 1, 128),
    vertices: Float32Array.from({length: 100}, (_, i) => x / 7 + i / 13),
  }
}

function fixture(t) {
  const uploads = []
  t.mock.method(RawTexture, 'CreateRGBATexture', (pixels, width, height) => {
    const texture = {pixels, width, height, released:0, dispose() { this.released++ }}
    uploads.push(texture)
    return texture
  })
  return () => {
    const material = {}
    const coast = bathymetry({}, {
      setTexture(name, value) { material[name] = value },
      setVector4(name, value) { material[name] = value.asArray() },
    })
    return {material, coast, uploads}
  }
}

test('disabled sea uploads only the latest contact, with the same first visible depths and bounds', t => {
  const create = fixture(t), {material,coast,uploads} = create()
  coast.set(surface(0),12,true)
  const old = material.shallows
  coast.set(surface(8),12,true,true)
  coast.set(surface(32),13,true,true)
  assert.equal(uploads.length,2)
  assert.equal(old.released,0)
  coast.flush()
  coast.flush()
  assert.equal(uploads.length,3)
  assert.equal(old.released,1)
  const eager = create()
  eager.coast.set(surface(32),13,true)
  assert.deepEqual(material.shallowsBox,eager.material.shallowsBox)
  assert.deepEqual(Buffer.from(material.shallows.pixels.buffer),Buffer.from(eager.material.shallows.pixels.buffer))
  coast.dispose()
  eager.coast.dispose()
  assert.ok(uploads.every(u => u.released === 1))
})

test('visible replacement, release, chart change and disposal cancel obsolete contacts', t => {
  const {material,coast,uploads} = fixture(t)()
  const empty = material.shallows
  coast.set(surface(4),12,true,true)
  coast.set(surface(16),12,true)
  coast.flush()
  assert.equal(uploads.length,2)
  assert.equal(material.shallowsBox[0],16-128)
  coast.set(surface(64),12,true,true)
  coast.set(undefined,12,true,true)
  coast.set(surface(100),14,false,true)
  coast.flush()
  assert.equal(uploads.length,3)
  assert.equal(material.shallows,empty)
  assert.deepEqual(material.shallowsBox,[0,0,0,0])
  assert.equal(material.shelfBox[0],100-128)
  coast.set(surface(80),14,true,true)
  coast.dispose()
  coast.flush()
  assert.equal(uploads.length,3)
  assert.ok(uploads.every(u => u.released === 1))
})
