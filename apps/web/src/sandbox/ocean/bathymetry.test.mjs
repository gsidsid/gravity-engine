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
    const texture = {
      pixels, width, height, released: 0, updates: 0,
      update(bytes) { this.updates++; this.pixels = bytes },
      dispose() { this.released++ },
    }
    uploads.push(texture)
    return texture
  })
  return () => {
    const material = {}
    let enabled = true, wake
    const root = {
      isEnabled: () => enabled,
      onEnabledStateChangedObservable: {
        add(fn) { wake = fn; return { remove() { wake = undefined } } },
      },
    }
    const coast = bathymetry({}, {
      setTexture(name, value) { material[name] = value },
      setVector4(name, value) { material[name] = value.asArray() },
    }, root)
    return {material, coast, uploads, enable(value) { enabled = value; wake?.(value) }}
  }
}

test('disabled sea binds only the latest survey on wake and safely reuses the resident texture', t => {
  const create = fixture(t), {material, coast, uploads, enable} = create()
  coast.set(surface(0),12,true)
  const old = material.shallows, saved = old.pixels.slice()
  enable(false)
  coast.set(surface(8),12,true)
  coast.set(surface(32),13,true)
  assert.equal(uploads.length,2)
  assert.deepEqual(old.pixels,saved)
  assert.equal(old.updates,0)
  enable(true)
  enable(true)
  assert.equal(uploads.length,2)
  assert.equal(material.shallows,old)
  assert.equal(old.updates,1)
  const eager = create()
  eager.coast.set(surface(32),13,true)
  assert.deepEqual(material.shallowsBox,eager.material.shallowsBox)
  assert.deepEqual(Buffer.from(material.shallows.pixels.buffer),Buffer.from(eager.material.shallows.pixels.buffer))
  coast.dispose()
  eager.coast.dispose()
  assert.ok(uploads.every(u => u.released === 1))
})

test('release and disposal cancel outstanding surveys without disturbing the separate shelf', t => {
  const {material, coast, uploads, enable} = fixture(t)()
  const empty = material.shallows
  enable(false)
  coast.set(surface(4),12,true)
  coast.set(surface(16),12,true)
  enable(true)
  assert.equal(uploads.length,2)
  assert.equal(material.shallowsBox[0],16-128)
  enable(false)
  coast.set(surface(64),12,true)
  coast.set(undefined,12,true)
  coast.set(surface(100),14)
  enable(true)
  assert.equal(uploads.length,3)
  assert.equal(material.shallows,empty)
  assert.deepEqual(material.shallowsBox,[0,0,0,0])
  assert.equal(material.shelfBox[0],100-128)
  enable(false)
  coast.set(surface(80),14,true)
  coast.dispose()
  enable(true)
  assert.equal(uploads.length,3)
  assert.ok(uploads.every(u => u.released === 1))
})
