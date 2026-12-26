// node --test apps/web/scripts/landing-view-checks.mjs
// The drawn ground beyond the ship: how far each level of detail, the joints
// between levels, the flat sheet and the camera are from the ground of contact.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { curve } from '../src/sandbox/land/curve.ts'
import { quads, top } from '../src/sandbox/land/tile.ts'
import { body, initialPose, local } from '../src/sandbox/simulation/frames.ts'
import { RADIUS } from '../src/sandbox/simulation/schema.ts'
import { approachFor } from '../src/sandbox/simulation/worlds.ts'
import { contact, fault, lands, name, reach, renderer, state, stream, tile, worst } from './landing.mjs'

const { dolly, mapLens, surfaceLens } = await renderer(async () => ({
  ...(await import('../src/sandbox/view/dolly.ts')),
  ...(await import('../src/sandbox/view/surface.ts')),
}))

test('every drawn level stays close to the contact ground for its distance', (t) => {
  // The renderer keeps a tile until the eye is 1.9 of its widths away.
  const near = 1.9
  const metres = Array.from({ length: top + 1 }, worst),
    share = Array.from({ length: top + 1 }, worst)
  for (const world of lands) {
    const random = stream(world.seed + 2)
    for (let level = 0; level <= top; level++) {
      const width = quads * 8 * 2 ** level,
        tiles = Math.max(1, Math.floor(reach / width))
      const [x, z] = [0, 0].map(() => Math.floor(random.range(-tiles, tiles)))
      const drawn = tile(world, level, x, z)
      for (let k = 0; k < (level ? 36 : 90); k++) {
        const east = (x + random.next()) * width,
          south = (z + random.next()) * width
        if (Math.max(Math.abs(east), Math.abs(south)) > reach - 1) continue
        const hit = contact(world, east, south)
        if (hit.water) continue
        const error = Math.abs(drawn.height(east, south) - hit.height)
        metres[level].add(error, [name(world), east, south])
        share[level].add(error / (near * width), [name(world), east, south])
      }
    }
  }
  for (const level of metres.keys())
    t.diagnostic(
      `level ${level}: ${metres[level]}, share of its distance ${share[level].value.toFixed(5)}`,
    )
  assert.ok(metres[0].value < 0.6)
  assert.ok(share.every((s) => s.value < 0.012))
})

test('the skirts of drawn tiles hide the gap to a finer neighbour', (t) => {
  const above = worst(),
    below = worst()
  for (const world of lands) {
    const random = stream(world.seed + 4)
    for (const level of [1, 2, 3])
      for (let k = 0; k < 4; k++) {
        const half = 2 ** (top - level)
        const x = Math.floor(random.range(-half, half - 1)),
          z = Math.floor(random.range(-half, half))
        const coarse = tile(world, level, x, z),
          fine = tile(world, level - 1, 2 * x + 2, 2 * z)
        for (let j = 0; j <= quads; j++) {
          const edge = coarse.height((x + 1) * coarse.size - 1e-6, z * coarse.size + j * fine.step)
          // The renderer hangs every skirt below its own edge.
          const skirt = (tile) => tile.position[1] - tile.position[3 * (quads + 1) ** 2 + 1]
          const at = [name(world), level, x, z, j]
          above.add((edge - fine.at(0, j)) / skirt(coarse), at)
          below.add((fine.at(0, j) - edge) / skirt(fine), at)
        }
      }
  }
  t.diagnostic(`coarse edge above a fine one, as a share of its skirt: ${above}`)
  t.diagnostic(`fine edge above a coarse one, as a share of its skirt: ${below}`)
  assert.ok(above.value <= 1 && below.value <= 1, `${above} / ${below}`)
})

/** How far a drawn vertex is from where it belongs, for a ship over the site.
 * The ground falls away from a tangent plane. The vertex shader lowers far
 * ground by this factor times the distance squared. */
const bend = Number(curve.match(/dot\(at\.xz,at\.xz\)\*([\d.e+-]+);/)[1])
function sheet(drawn, radius) {
  const found = worst()
  for (let k = 0; k < 3 * (quads + 1) ** 2; k += 3) {
    const [x, h, z] = drawn.position.subarray(k, k + 3)
    const far = Math.hypot(x, z)
    if (far > 20_000) continue
    const up = ((radius + h) * radius) / Math.hypot(radius, far) - radius
    found.add(Math.abs(h - bend * far * far - up), [Math.round(x), Math.round(z)])
  }
  return found
}
// One pixel of a view that is 1080 lines high and 0.75 rad tall, at 20 km.
const pixel = (20_000 * 0.75) / 1080
for (const [planet, radius, options] of [
  ['the Earth', RADIUS, {}],
  ['the Moon', 1_737_400, fault('the shader bends the ground by the radius of the Earth only')],
])
  test(`the ground drawn 20 km away curves with ${planet}`, options, (t) => {
    const found = sheet(tile(lands[0], top, 0, 0), radius)
    t.diagnostic(`drawn away from its place by ${found}`)
    assert.ok(found.value < pixel, `${found}, one pixel is ${pixel.toFixed(1)} m`)
  })

/** Height of the camera over the ground below it, for a ship held `clearance`
 * above its own ground, with the lens of that flight. */
function overhead(world, east, south, clearance, level = false) {
  const altitude = contact(world, east, south).height + clearance
  const ship = state(east, south, altitude)
  const horizon = local(ship.position_m),
    axis = body(initialPose(ship, true))
  const project = (v) => new Vector3(...horizon.project(v))
  const pose = Quaternion.RotationQuaternionFromAxis(
    project(axis.nose),
    project(axis.roof),
    project(axis.right),
  )
  // An upright hull is drawn 13 m above its contact point, as in scene.ts.
  const foot = 13
  const [alpha, beta, radius, fov, roll] = surfaceLens[world.theme]
  const lens = { alpha, beta, radius, roll, fov }
  const none = Vector3.Zero()
  const ground = (x, z) => contact(world, east + x, south + z).height - altitude - foot
  const view = dolly(
    2,
    lens,
    mapLens(),
    horizon,
    pose,
    altitude,
    clearance + foot,
    none,
    1.6,
    level,
    ground,
  ).view
  const { eye, nose } = view
  // The ship stays in the middle, however far the lens has to swing.
  assert.ok(
    Vector3.Dot(eye.normalizeToNew(), nose) < -0.97,
    `${name(world)} ${east} ${south} loses the ship`,
  )
  return eye.y + altitude + foot - contact(world, east + eye.x, south + eye.z).height
}
test('high above the ground the camera is never under it', () => {
  for (const world of lands) {
    const { east, south } = approachFor(world.theme)
    assert.ok(overhead(world, east, south, 450) > 0, name(world))
  }
})
test('the camera stays above the drawn ground with the ship at 2 m', (t) => {
  const under = worst()
  let places = 0,
    buried = 0
  for (const world of lands) {
    const random = stream(world.seed + 5)
    for (let k = 0; k < 40; k++) {
      const [east, south] = [0, 0].map(() => Math.round(random.range(-4000, 4000)))
      // With and without the switch that keeps the horizon level.
      for (const level of [false, true]) {
        const over = overhead(world, east, south, 2, level)
        places++
        buried += Number(over < 0)
        under.add(-over, [name(world), east, south, level])
      }
    }
  }
  t.diagnostic(`under the ground at ${buried} of ${places} places, deepest ${under}`)
  assert.equal(buried, 0, `${buried} of ${places}, deepest ${under}`)
})
