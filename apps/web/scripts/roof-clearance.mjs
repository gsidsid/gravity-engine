// Node 24, CPU only. Inspect the whole survey or pass specific building IDs.
//   node apps/web/scripts/roof-clearance.mjs
//   node apps/web/scripts/roof-clearance.mjs 22 45 52
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import leases from '../src/sandbox/urban/leases.json' with { type: 'json' }
import fronts from '../src/sandbox/urban/fronts/sizes.json' with { type: 'json' }
import sizes from '../src/sandbox/urban/stacks.json' with { type: 'json' }
import { roofPlan } from '../src/sandbox/urban/roofs.ts'
import { equipment } from '../src/sandbox/urban/promenade/equipment.ts'

const root = new URL('../src/sandbox/', import.meta.url)
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(root.href) && name.startsWith('.')) {
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (!name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { estate } = await import('../src/sandbox/urban/estates/index.ts')
const { stack } = await import('../src/sandbox/urban/stacks.ts')
const { plans } = await import('../src/sandbox/urban/stacks/plans.ts')
const { front } = await import('../src/sandbox/urban/fronts.ts')
const { plans: streets } = await import('../src/sandbox/urban/fronts/plans.ts')
const { cityKit } = await import('../src/sandbox/citykit/index.ts')
hooks.deregister()

const eps = 1e-6
const margin = 0.101 // 100 mm clear and 1 mm for placement rounding
const families = [
  ...leases.map(({ name, size }, i) => ({ id: i + 16, name, size, draw: estate, i })),
  ...plans.map(({ name }, i) => ({ id: i + 52, name, size: sizes[i], draw: stack, i })),
  ...streets.map(({ street }, i) => ({ id: i + 90, name: street[0][0], size: fronts[i], draw: front, i })),
]
const ids = process.argv.slice(2).map(Number)
for (const id of ids)
  assert.ok(
    families.some((f) => f.id === id),
    'Unknown roof family ' + id,
  )
const selected = ids.length ? families.filter((f) => ids.includes(f.id)) : families
const problems = []
const point = (p) => '[' + p.map((v) => v.toFixed(4)).join(', ') + ']'

// Clip in 3D so a raked roof outside the pad cannot set the height inside.
// Vertical faces still count even if their projection has zero area.
function clip(polygon, distance) {
  const kept = []
  let a = polygon.at(-1)
  for (const b of polygon) {
    const da = distance(a),
      db = distance(b)
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db)
      kept.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])])
    }
    if (db >= 0) kept.push(b)
    a = b
  }
  return kept
}

function area(polygon) {
  let sum = 0,
    a = polygon.at(-1)
  for (const b of polygon) {
    sum += a[0] * b[2] - b[0] * a[2]
    a = b
  }
  return sum * 0.5
}

// Subtract each horizontal support triangle from the remaining footprint.
// Summing triangle areas could let a duplicate face hide a hole elsewhere.
function subtract(gaps, triangle) {
  const sign = Math.sign(area(triangle))
  if (!sign) return gaps
  const rest = []
  for (let gap of gaps) {
    let [x, , z] = triangle.at(-1)
    for (const [u, , v] of triangle) {
      const inside = (p) => sign * ((u - x) * (p[2] - z) - (v - z) * (p[0] - x))
      const outside = clip(gap, (p) => -inside(p))
      if (Math.abs(area(outside)) > 1e-11) rest.push(outside)
      gap = clip(gap, inside)
      if (!gap.length) break
      x = u
      z = v
    }
  }
  return rest
}

function survey({ pos: p, idx, norm }, { left, right, back, front, y }, label) {
  let gaps = [
    [
      [left, y, back],
      [right, y, back],
      [right, y, front],
      [left, y, front],
    ],
  ]
  let highest, face
  const cuts = [(q) => q[0] - left, (q) => right - q[0], (q) => q[2] - back, (q) => front - q[2]]
  for (let i = 0; i < idx.length; i += 3) {
    const a = 3 * idx[i],
      b = 3 * idx[i + 1],
      c = 3 * idx[i + 2]
    const top = Math.max(p[a + 1], p[b + 1], p[c + 1])
    if (
      top < y - eps ||
      Math.max(p[a], p[b], p[c]) < left ||
      Math.min(p[a], p[b], p[c]) > right ||
      Math.max(p[a + 2], p[b + 2], p[c + 2]) < back ||
      Math.min(p[a + 2], p[b + 2], p[c + 2]) > front
    )
      continue
    const triangle = [a, b, c].map((j) => [p[j], p[j + 1], p[j + 2]])
    if (top > y + eps) {
      const clipped = cuts.reduce((poly, cut) => clip(poly, cut), triangle)
      for (const q of clipped)
        if (q[1] > (highest?.[1] ?? y + eps)) {
          highest = q
          face = i / 3
        }
    } else if (
      gaps.length &&
      norm[a + 1] > 0.99999 &&
      Math.min(p[a + 1], p[b + 1], p[c + 1]) >= y - eps
    ) {
      gaps = subtract(gaps, triangle)
    }
  }
  const missing = gaps.reduce((total, gap) => total + Math.abs(area(gap)), 0)
  if (missing > eps)
    problems.push(label + ' uncovered ' + missing.toFixed(6) + ' m² near ' + point(gaps[0][0]))
  if (highest) problems.push(label + ' obstructed at ' + point(highest) + ' by triangle ' + face)
  return !highest && missing <= eps
}

// Use the same asymmetric service clearances, joined water circuits and
// physical height limit as the furnishing pass. Check each model once.
function inventory(theme) {
  const assets = cityKit.filter(
    (a) => a.themes.includes(theme) && a.category === 'rooftop-plant' && a.placement.mount === 'roof',
  )
  const runs = equipment(assets.map((a) => ({ ...a, clear: a.placement.clearance })))
  const included = new Set()
  for (const { seats, u, v, height } of runs) {
    for (const { piece, x, z } of seats) {
      included.add(piece.id)
      const label = theme + ' ' + piece.id
      const [side, back, front] = piece.clear
      if (
        Math.abs(x) + piece.width / 2 + side > u + eps ||
        z + piece.depth / 2 + front > v + eps ||
        -z + piece.depth / 2 + back > v + eps
      )
        problems.push(label + ' has insufficient service access')
      for (const near of [false, true]) {
        const g = new Works()
        piece.draw(g, theme, near)
        const { pos } = g.g
        assert.ok(pos.length, label + ' has no geometry')
        let foot = Infinity,
          spill
        for (let j = 0; j < pos.length; j += 3) {
          const q = [pos[j] + x, pos[j + 1], pos[j + 2] + z]
          foot = Math.min(foot, q[1])
          if (!(
            Math.abs(q[0]) <= u + eps &&
            Math.abs(q[2]) <= v + eps &&
            q[1] >= -eps &&
            q[1] <= height + eps
          )) {
            spill = q
            break
          }
        }
        const model = label + (near ? ' near' : ' mid')
        if (spill) problems.push(model + ' outside equipment envelope at ' + point(spill))
        else if (foot > eps)
          problems.push(model + ' base floats ' + foot.toFixed(6) + ' m above the pad')
      }
    }
  }
  for (const { id } of assets) if (!included.has(id)) problems.push(theme + ' unpaired equipment ' + id)
  return runs
}

function pads({ id, name, size: [width, depth, height] }) {
  const slots = roofPlan(id)
  assert.ok(slots.length, name + ' missing equipment survey')
  const boxes = []
  for (const [x, z, y, u, v, turn] of slots) {
    const label = id + ' ' + name + ' #' + (boxes.length + 1) + ' ' + point([x, y, z])
    assert.ok(Number.isInteger(turn) && turn >= 0 && turn < 4, label + ' invalid rotation')
    assert.ok(
      [x, z, y, u, v].every(Number.isFinite) && u > 0 && v > 0 && y > 0 && y < height,
      label + ' invalid pad',
    )
    const dx = (turn % 2 ? v : u) + margin,
      dz = (turn % 2 ? u : v) + margin
    const left = x - dx,
      right = x + dx,
      back = z - dz,
      front = z + dz
    if (Math.abs(x) + dx > width || Math.abs(z) + dz > depth) problems.push(label + ' outside lot')
    for (const b of boxes)
      if (b.left < right && b.right > left && b.back < front && b.front > back)
        problems.push(label + ' overlaps ' + b.label)
    boxes.push({ left, right, back, front, u, v, y, label })
  }
  return boxes
}

const buildings = selected.map((f) => ({ ...f, boxes: pads(f) }))
const all = buildings.flatMap((f) => f.boxes)
const total = all.reduce((sum, p) => sum + 4 * p.u * p.v, 0)
const full = all.filter((p) => p.u >= 4 && p.v >= 3).length
console.log(
  `${buildings.length} families, ${all.length} pads (${full} full 8 × 6 m), ${total.toFixed(2)} m²`,
)
console.log(`Checking full support and open sky including a ${margin * 1000} mm perimeter.`)
for (const theme of ['alpine', 'ice', 'badlands']) {
  const runs = inventory(theme)
  const unused = new Set(runs)
  const valid = [0, 0, 0]
  let fits = 0,
    universal = 0,
    pairs = 0
  for (const { boxes, size, draw, i } of buildings) {
    for (const pad of boxes) {
      const choices = runs.filter((r) => r.u <= pad.u && r.v <= pad.v && r.height + pad.y <= size[2])
      for (const r of choices) unused.delete(r)
      if (!choices.length) problems.push(theme + ' ' + pad.label + ' no compatible equipment')
      if (choices.length === runs.length) universal++
      fits += choices.length
      pairs += choices.filter((r) => r.seats.length > 1).length
    }
    for (const lod of [0, 1, 2]) {
      const g = new Works()
      draw(g, theme, i, lod)
      for (const pad of boxes) {
        if (survey(g.g, pad, theme + ' LOD' + lod + ' ' + pad.label)) valid[lod]++
      }
    }
  }
  if (!ids.length) {
    for (const r of unused) problems.push(theme + ' no pads available for ' + r.id)
  }
  console.log(
    `${theme}  clear by LOD 0/1/2  ${valid.join('/')} of ${all.length}, ` +
      `${universal} pads fit all ${runs.length} configurations, ${fits} compatible placements (${pairs} paired)`,
  )
}
if (problems.length) {
  console.error(problems.join('\n'))
  console.error(problems.length + ' clearance issues')
  process.exitCode = 1
} else console.log('All checks passed.')
