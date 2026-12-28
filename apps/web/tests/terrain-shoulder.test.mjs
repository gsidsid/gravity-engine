import assert from 'node:assert/strict'
import test from 'node:test'
import { project, transitions } from '../src/sandbox/land/morph.ts'
import { quads, spacing, stepped, top } from '../src/sandbox/land/tile.ts'

const width = quads + 1
function block(level, x, z) {
  const step = spacing(level)
  const heights = Float32Array.from({ length: width * width }, (_, i) => {
    const u = (x * quads + i % width) * step
    const v = (z * quads + Math.floor(i / width)) * step
    return 38 * Math.cos(.017 * u + .032 * v) + 100 * Math.sin(.005 * u - .009 * v)
  })
  return { level, x, z, heights }
}

function meeting(x, z, level = 0, gap = 4) {
  // The four quadrants meet at the origin. Only the far quadrant lags.
  const root = block(level + 1, x, z)
  const children = [0, 1, 2, 3].map(i => block(level, 2 * x + (i & 1), 2 * z + (i >> 1)))
  const otherX = -1 - x, otherZ = -1 - z
  const corner = block(level + gap, otherX, otherZ)
  const westOrEast = block(root.level, otherX, z)
  const northOrSouth = block(root.level, x, otherZ)
  const neighbours = [westOrEast, northOrSouth, corner]
  function select(tiles = neighbours, arriving = true, fast = true) {
    return stepped([...children, ...tiles], (k, u, v) =>
      k === root.level && u === x && v === z ? root : undefined, top, arriving, fast)
  }
  return { root, children, neighbours, select }
}

test('only a fast, diagonal four-level gap can keep the resident 8 m family', () => {
  for (const x of [-1, 0]) for (const z of [-1, 0]) {
    const { root, children, neighbours, select } = meeting(x, z)
    assert.deepEqual(select(), [...children, ...neighbours])
    assert(select(neighbours, true, false).includes(root))
    assert(select(neighbours, false, true).includes(root))
    for (const side of neighbours.slice(0, 2)) {
      assert(select([block(4, side.x, side.z)]).includes(root))
    }
    for (const [level, gap] of [[-2, 4], [-1, 4], [0, 5]]) {
      const other = meeting(x, z, level, gap)
      assert(other.select().includes(other.root))
    }
  }
})

test('the diagonal, both sides and their shared point stay closed during a bank and reversal', () => {
  const { root, children, neighbours, select } = meeting(0, 0)
  const [west, north, far] = neighbours
  // Make the arriving corner measurably different from the fine survey.
  far.heights[width * width - 1] += 7
  const coarse = [root, ...neighbours], fine = select()
  const flow = transitions()
  flow.choose(coarse)
  let checks = 0
  for (let frame = 0; frame < 122; frame++) {
    flow.choose((frame >= 9 && frame < 13) || frame >= 62 ? coarse : fine)
    flow.advance(1 / 60)
    if (flow.shown.has(root)) continue
    const read = t => flow.shown.get(t).heights
    const close = (a, b) => assert(Math.abs(a - b) < .0005, `${a} vs ${b}`)
    close(read(children[0])[0], read(far)[width * width - 1])
    for (let i = 0; i < 2; i++) {
      const left = project({ level: 0, x: -1, z: i }, west, read(west))
      const above = project({ level: 0, x: i, z: -1 }, north, read(north))
      for (let j = 0; j < width; j++) {
        close(read(children[i * 2])[j * width], left[j * width + quads])
        close(read(children[i])[j], above[j + width * quads])
      }
    }
    checks++
  }
  assert(checks >= 62)
  assert(flow.shown.has(root))
})
