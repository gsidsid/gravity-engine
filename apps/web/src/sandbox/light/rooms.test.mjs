import assert from 'node:assert/strict'
import test from 'node:test'
import { bays, facesOf, gatherLights, litShare, paneHash, roomLights } from './rooms.ts'
import { windows } from '../port/exterior/glass.wgsl.ts'

// A wall 24 m wide and 18 m high that looks along -z, as the port's kit lays it.
const wall = (id) => {
  const u = (id % 4) / 4,
    v = Math.floor(id / 4) / 8
  return {
    position: [24, 18, 0, 0, 18, 0, 0, 0, 0, 24, 0, 0],
    uv: [u + 0.005, v + 0.003, u + 0.245, v + 0.003, u + 0.245, v + 0.12, u + 0.005, v + 0.12],
  }
}

test('walls of windows are found among other sheets', () => {
  const a = wall(11),
    b = wall(12)
  const { faces, edges, rises } = facesOf([...b.position, ...a.position], [...b.uv, ...a.uv])
  assert.equal(faces.length, 1)
  assert.deepEqual(faces[0].corner, [24, 0, 0])
  assert.deepEqual([...edges.slice(0, 16)], Array(16).fill(0))
  for (let i = 4; i < 8; i++) {
    assert.deepEqual([...edges.slice(i * 4, i * 4 + 3)], [-24, 0, 0])
    assert.deepEqual([...rises.slice(i * 3, i * 3 + 3)], [0, 18, 0])
  }
  assert.equal(facesOf(b.position, b.uv).edges, undefined)
})

test('lit rooms become sources in front of their own wall', () => {
  const { position, uv } = wall(11)
  const [face] = facesOf(position, uv).faces
  const lights = Array.from({ length: 40 }, (_, i) => roomLights(face, i))
  let area = 0
  for (const l of lights.flat()) {
    assert.ok(l.at[0] > 0 && l.at[0] < 24 && l.at[1] > 0 && l.at[1] < 18 && l.at[2] === 0)
    assert.ok(Math.abs(l.normal[2] + 1) < 1e-9)
    assert.ok(l.color.every((c) => c > 0 && c < 0.3))
    area += l.area
  }
  const share = area / (40 * 24 * 18 * 0.8)
  assert.ok(Math.abs(share - litShare) < 0.08, `${share}`)
  assert.notDeepEqual(lights[0], lights[1])
})

test('joined sources keep the area and the light', () => {
  const { position, uv } = wall(18)
  const lights = roomLights(facesOf(position, uv).faces[0])
  const joined = gatherLights(lights, 12)
  const power = (list) => list.reduce((sum, l) => sum + l.area * l.color[1], 0)
  assert.ok(joined.length < lights.length && joined.length <= 9)
  assert.ok(Math.abs(power(joined) / power(lights) - 1) < 1e-9)
})

test('the shader holds finished numbers and the hash stays in range', () => {
  assert.ok(!/undefined|NaN|\$\{/.test(windows))
  assert.ok(Object.values(bays).every(([w, h]) => w > 1 && h > 2))
  for (let i = 0; i < 500; i++) {
    const h = paneHash(i, i * 7)
    assert.ok(h >= 0 && h < 1)
  }
})
