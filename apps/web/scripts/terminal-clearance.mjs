// Node 24, CPU-only. From the repository root:
//   node apps/web/scripts/terminal-clearance.mjs             # verify published survey
//   node apps/web/scripts/terminal-clearance.mjs --write     # rebuild after art changes
// The worker includes headroom.json at compile time. All ordinates are
// terminal-local metres, including the negative offsets of the lower halls.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { portals } from '../src/sandbox/urban/admiralty/portals.ts'
import foundations from '../src/sandbox/urban/admiralty/foundations.json' with { type: 'json' }
import anchorages from '../src/sandbox/urban/admiralty/anchorages.json' with { type: 'json' }
import apron from '../src/sandbox/urban/admiralty/apron/clearance.json' with { type: 'json' }
import { apronDatum, flightStands } from '../src/sandbox/berths/operations.ts'

const mode = process.argv[2] ?? '--check'
assert.ok(['--check', '--write', '--preview'].includes(mode), 'Expected --check, --preview or --write')
const root = new URL('../src/sandbox/', import.meta.url)
const target = new URL('urban/admiralty/headroom.json', root)
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.startsWith(root.href) && specifier.startsWith('.')) {
      if (specifier.endsWith('.json'))
        return { ...next(specifier, context), importAttributes: { type: 'json' } }
      if (!specifier.endsWith('.ts')) specifier += '.ts'
    }
    return next(specifier, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { admiralty } = await import('../src/sandbox/urban/admiralty.ts')
const { yard } = await import('../src/sandbox/urban/admiralty/works.ts')
const { foundation } = await import('../src/sandbox/urban/admiralty/foundry.ts')
const { wing } = await import('../src/sandbox/urban/admiralty/wing.ts')
hooks.deregister()

const seam = 336,
  pitch = 20,
  tolerance = 20,
  eps = 1e-6
const climates = ['alpine', 'badlands', 'ice']

// Clip every triangle to the columns it crosses. Bounding boxes give false
// high walls along broad slopes. Sampling alone misses narrow masts and the
// tip of a blade at a column edge. Linear height peaks at a clipped vertex,
// including on a vertical face whose plan projection has no area.
function clip(points, axis, boundary, sign) {
  const result = []
  let a = points.at(-1)
  for (const b of points) {
    const da = sign * (a[axis] - boundary),
      db = sign * (b[axis] - boundary)
    if (da < 0 !== db < 0) {
      const t = da / (da - db)
      result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])])
    }
    if (db >= 0) result.push(b)
    a = b
  }
  return result
}

function raster([x, z, u, v, base, rise]) {
  // Stop every column exactly at the slab joint, even on an odd-sized wing.
  const width = Math.ceil((2 * u) / pitch),
    depth = Math.ceil((2 * v) / pitch)
  const X = x ? (x > 0 ? seam : -seam - pitch * width) : (-pitch * width) / 2
  const Z = z - (pitch * depth) / 2
  const left = x - u,
    right = x + u,
    back = z - v,
    front = z + v
  const tops = new Float64Array(width * depth)
  const bounds = (i, j, w = 1, h = 1) => [
    Math.max(left, X + i * pitch),
    Math.min(right, X + (i + w) * pitch),
    Math.max(back, Z + j * pitch),
    Math.min(front, Z + (j + h) * pitch),
  ]
  function add({ pos: p, idx }, slab = false, portal = null) {
    const dx = slab ? 0 : x,
      dy = slab ? -base : 0,
      dz = slab ? 0 : z
    // Drawings use local axes. Foundation joints instead span two slabs.
    if (!slab) {
      for (let k = 0; k < p.length; k += 3) {
        if (!(
          Math.abs(p[k]) <= u + eps &&
          Math.abs(p[k + 2]) <= v + eps &&
          p[k + 1] >= -eps &&
          p[k + 1] <= rise + eps
        ))
          assert.fail(
            'Geometry outside reserved terminal volume at ' + [x + p[k], base + p[k + 1], z + p[k + 2]],
          )
      }
    }
    for (let k = 0; k < idx.length; k += 3) {
      const a = 3 * idx[k],
        b = 3 * idx[k + 1],
        c = 3 * idx[k + 2]
      const peak = Math.max(p[a + 1], p[b + 1], p[c + 1]) + dy
      if (peak <= eps) continue
      const l = Math.min(p[a], p[b], p[c]) + dx,
        r = Math.max(p[a], p[b], p[c]) + dx
      const f = Math.min(p[a + 2], p[b + 2], p[c + 2]) + dz,
        t = Math.max(p[a + 2], p[b + 2], p[c + 2]) + dz
      if (r <= left || l >= right || t <= back || f >= front) continue
      const i0 = Math.max(0, Math.floor((l - X) / pitch))
      const j0 = Math.max(0, Math.floor((f - Z) / pitch))
      const i1 = Math.min(width - 1, Math.max(i0, Math.ceil((r - X) / pitch) - 1))
      const j1 = Math.min(depth - 1, Math.max(j0, Math.ceil((t - Z) / pitch) - 1))
      const point = (n) => [p[n] + dx, p[n + 1] + dy, p[n + 2] + dz]
      // Prove the entire open rectangle in elevation, not just its
      // corners. The model must also clear a two metre horizontal and
      // three metre vertical margin around each playable opening.
      if (portal && peak >= portal.slots[0][0] - 3 &&
          r >= portal.x - portal.half - 2 && l <= portal.x + portal.half + 2) {
        for (const [low, high] of portal.slots) {
          let section = [point(a), point(b), point(c)]
          section = clip(section, 1, low - 3, 1)
          section = clip(section, 1, high + 3, -1)
          section = clip(section, 0, portal.x - portal.half - 2, 1)
          section = clip(section, 0, portal.x + portal.half + 2, -1)
          assert.equal(section.length, 0, 'Geometry in a tower opening at ' + section[0])
        }
      }
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const index = j * width + i
          if (tops[index] >= peak) continue
          if (i0 === i1 && j0 === j1 && !slab) {
            tops[index] = peak
            continue
          }
          const [x0, x1, z0, z1] = bounds(i, j)
          let cell = [point(a), point(b), point(c)]
          if (l < x0) cell = clip(cell, 0, x0, 1)
          if (r > x1) cell = clip(cell, 0, x1, -1)
          if (f < z0) cell = clip(cell, 2, z0, 1)
          if (t > z1) cell = clip(cell, 2, z1, -1)
          // A triangle tangent to a corner is covered by its neighbour.
          // Keep thin vertical walls, including on an internal grid line.
          if (
            !cell.length ||
            (r > l && (cell.every((p) => p[0] <= x0) || cell.every((p) => p[0] >= x1))) ||
            (t > f && (cell.every((p) => p[2] <= z0) || cell.every((p) => p[2] >= z1)))
          )
            continue
          for (const pt of cell) if (pt[1] > tops[index]) tops[index] = pt[1]
        }
    }
  }
  return { width, depth, tops, bounds, base, rise, add }
}

// A pitched triangular roof meets three columns. Its fourth bounding
// cell is open pavement, crossed here by a single vertical fin.
const fixture = raster([0, 0, 20, 20, 0, 100])
fixture.add({ pos: [-20, 0, -20, 20, 80, -20, -20, 0, 20], idx: [0, 1, 2] })
assert.deepEqual([...fixture.tops], [40, 80, 40, 0])
fixture.add({ pos: [2, 0, -2, 2, 0, 2, 2, 97, 1], idx: [0, 1, 2] })
assert.deepEqual([...fixture.tops], [40, 80, 40, 97])

// Cover an occupied run only while all columns retain their own roof
// within the stated tolerance. Try both scan axes and both starting sides
// to avoid a sawtooth of short rectangles along a diagonal gallery.
function pack(field, tolerance, flip) {
  const { width, depth, tops, bounds, base } = field
  const rows = [],
    heights = Float64Array.from(tops, (y) => (y > eps ? y : 0))
  const nx = flip & 1 ? depth : width,
    nz = flip & 1 ? width : depth
  const col = (i) => (flip & 2 ? nx - 1 - i : i),
    row = (j) => (flip & 4 ? nz - 1 - j : j)
  const index = (i, j) => (flip & 1 ? col(i) * width + row(j) : row(j) * width + col(i))
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      if (!heights[index(i, j)]) continue
      let w = 1,
        h = 1,
        top = 0
      // Extend first along the row. Try every surviving prefix on each
      // successive row, remembering the largest legal rectangle.
      const low = new Float64Array(nx - i).fill(Infinity),
        high = new Float64Array(nx - i)
      let limit = nx
      for (let b = j; b < nz && limit > i; b++) {
        let lo = Infinity,
          hi = 0
        for (let a = i; a < limit; a++) {
          const t = heights[index(a, b)]
          low[a - i] = Math.min(low[a - i], t)
          high[a - i] = Math.max(high[a - i], t)
          lo = Math.min(lo, low[a - i])
          hi = Math.max(hi, high[a - i])
          const ceiling = Math.ceil(hi - eps)
          if (!lo || ceiling - lo > tolerance + eps) {
            limit = a
            break
          }
          if ((a - i + 1) * (b - j + 1) >= w * h) {
            w = a - i + 1
            h = b - j + 1
            top = ceiling
          }
        }
      }
      const a = Math.min(col(i), col(i + w - 1)),
        b = Math.min(row(j), row(j + h - 1))
      const [x0, x1, z0, z1] = flip & 1 ? bounds(b, a, h, w) : bounds(a, b, w, h)
      rows.push([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, base + top])
      for (let y = j; y < j + h; y++) for (let x = i; x < i + w; x++) heights[index(x, y)] = 0
    }
  return rows
}

function boxes(field, tol) {
  let best
  for (let flip = 0; flip < 8; flip++) {
    const result = pack(field, tol, flip)
    if (!best || result.length < best.length) best = result
  }
  return best
}

// Reconstruct the published columns under the boxes. No box may fill
// empty paving, cross into a neighbour or conceal an uncovered roof.
function verify(field, rows) {
  const { width, depth, bounds, tops, base, rise } = field
  let worst = 0
  for (let j = 0; j < depth; j++)
    for (let i = 0; i < width; i++) {
      const [l, r, b, f] = bounds(i, j),
        roof = tops[i + j * width]
      const at = rows.filter(([x, z, u, v]) => x + u > l && x - u < r && z + v > b && z - v < f)
      assert.equal(at.length, roof > eps ? 1 : 0, 'Uncovered or duplicate clearance cell at ' + [l, b])
      if (!at.length) continue
      const [x, z, u, v, h] = at[0]
      assert.ok(x - u <= l && x + u >= r && z - v <= b && z + v >= f && h <= base + rise)
      const error = h - base - roof
      assert.ok(error >= -eps && error <= tolerance + eps, 'Clearance error at ' + [l, b, error])
      worst = Math.max(worst, error)
    }
  return worst
}

function bake(theme) {
  const { wings } = foundations[theme]
  const parts = [[0, 0, seam, 160, 0, 930], ...wings]
  const fields = parts.map(raster)
  let count = 0
  for (const lod of [0, 1, 2]) {
    const foot = new Works()
    foundation(yard(foot, theme, lod), wings)
    count += foot.g.idx.length / 3
    for (const [i, field] of fields.entries()) {
      const g = new Works()
      if (!i) admiralty(g, theme, lod)
      else wing(g, theme, Math.sign(parts[i][0]), lod)
      count += g.g.idx.length / 3
      field.add(g.g, false, i === 0 ? portals[theme] : null)
      field.add(foot.g, true)
    }
  }
  // Use the tightest height band that fits. Each trial uses the same
  // clipped triangles and visits only the small table of column peaks.
  let plan
  for (let band = 6; band <= tolerance; band++) {
    plan = fields.map((field) => boxes(field, band))
    if (plan.reduce((n, rows) => n + rows.length, 0) < 220) break
  }
  const rows = plan.flat()
  const worst = Math.max(...fields.map((f, i) => verify(f, plan[i])))
  console.log(
    theme,
    count,
    'triangles;',
    plan.map((q) => q.length).join('+'),
    '=',
    rows.length,
    'boxes; largest rise over a column peak',
    worst.toFixed(2),
    'm',
  )
  assert.equal(Math.max(...rows.map((r) => r[4])), 930)
  for (const [x, z, u, v] of rows) {
    assert.ok(Math.abs(x) + u <= seam || Math.abs(x) - u >= seam, 'Box crosses the slab seam')
  }
  for (const [i, [a, b, u, v]] of wings.entries()) {
    assert.equal(Math.abs(a) - u, seam)
    for (const [x, z, w, d] of plan[i + 1]) {
      assert.ok(Math.abs(x - a) + w <= u && Math.abs(z - b) + d <= v)
    }
  }
  // Validate the entire clearance square used by the worker, including
  // apron machinery, with the chart's real rotated U1 and U2 coordinates.
  const [cx, cz, rise, c, s] = foundations[theme].axis
  const upper = flightStands(theme).filter((q) => q.type === 'upper')
  assert.equal(upper.length, 2)
  for (const pad of upper) {
    const x = (pad.x - cx) * c - (pad.z - cz) * s,
      z = (pad.x - cx) * s + (pad.z - cz) * c
    assert.deepEqual([x, z, pad.deck, pad.radius], [pad.ordinal === 1 ? -196 : 196, 356, rise, 112])
    for (const [a, b, u, v] of [...rows, ...apron])
      assert.ok(
        Math.abs(x - a) > pad.radius + u || Math.abs(z - b) > pad.radius + v,
        theme + ' obstruction at ' + pad.id,
      )
  }
  return { rows, fields }
}

const measured = Object.fromEntries(climates.map((theme) => [theme, bake(theme)]))
const table = Object.fromEntries(climates.map((theme) => [theme, measured[theme].rows]))
for (const [key, rows] of Object.entries(table))
  assert.ok(rows.length < 220, key + ' has ' + rows.length + ' clearance boxes')
if (mode === '--write') {
  const group = ([key, rows]) =>
    '  "' + key + '": [\n    ' + rows.map((r) => '[' + r.join(', ') + ']').join(',\n    ') + '\n  ]'
  writeFileSync(target, '{\n' + Object.entries(table).map(group).join(',\n') + '\n}\n')
}
if (mode !== '--preview') {
  const published = JSON.parse(readFileSync(target, 'utf8'))
  assert.deepEqual(
    published,
    table,
    'Stale terminal clearance. Run with --write and rebuild the worker.',
  )
  const { gateBoxes } = await import('../src/sandbox/urban/admiralty/survey.ts')
  for (const [role, theme] of climates.entries()) {
    const {
      axis: [cx, cz, rise, c, s],
      wings,
    } = foundations[theme]
    const y = apronDatum + rise
    const all = [...gateBoxes([cx, cz, y, rise, c, s, role])].map(({ box }) => box)
    assert.ok(
      all.every(([, , u, v, , h]) => u > 0 && v > 0 && h > 0),
      'Empty solid in ' + theme,
    )
    // Probe the assembled chart. A second, overly high slab can hide
    // a mathematically correct set of detailed roof boxes.
    // A carrier or a gantry can now cross above an older roof. Prove
    // every added solid is present, then check both the original terminal
    // on its own and the full obstruction height at the same grid cells.
    const additions = new Set(anchorages[theme].map(([a,b,u,v,low,high])=>
      JSON.stringify([cx+a*c+b*s,cz-a*s+b*c,u,v,y+low,high-low,c,s])))
    const baseOnly = all.filter(box=>!additions.has(JSON.stringify(box)))
    assert.equal(all.length-baseOnly.length,anchorages[theme].length,theme+' unmatched extension')
    const roof = (x, z, margin = 0, chart = all) => {
      let top = -Infinity
      for (const [a, b, u, v, h, t, p, q] of chart)
        if (
          Math.abs((x - a) * p - (z - b) * q) <= u + margin &&
          Math.abs((x - a) * q + (z - b) * p) <= v + margin
        )
          top = Math.max(top, h + t)
      return top
    }
    let checked = 0,
      empty = 0
    for (const { width, depth, tops, bounds, base } of measured[theme].fields) {
      for (let j = 0; j < depth; j++)
        for (let i = 0; i < width; i++) {
          const [l, r, b, f] = bounds(i, j),
            x = (l + r) / 2,
            z = (b + f) / 2
          const top = tops[j * width + i]
          const px = cx + x * c + z * s, pz = cz - x * s + z * c
          const oldRoof = roof(px,pz,0,baseOnly)
          const error = oldRoof - y - base - top
          let addition = -Infinity
          for (const [a,b,u,v,,hi] of anchorages[theme])
            if (Math.abs(x-a)<=u && Math.abs(z-b)<=v) addition=Math.max(addition,y+hi)
          assert.ok(Math.abs(roof(px,pz)-Math.max(oldRoof,addition))<=eps,
            theme+' wrong assembled roof at '+[x,z])
          assert.ok(
            error >= -eps && error <= (top > eps ? tolerance : 0) + eps,
            theme + ' false roof at ' + [x, z],
          )
          checked++
          if (top <= eps) empty++
        }
    }
    for (const pad of flightStands(theme))
      if (pad.type === 'upper')
        assert.equal(roof(pad.x, pad.z, pad.radius), y, theme + ' blocked ' + pad.id)
    console.log(theme, checked, 'runtime cells verified,', empty, 'open to slab, U1 and U2 clear')
    // Test the runtime heights as well as the packed file, including
    // the lowered base under each projection and the exposed platform.
    const has = ([x, z, u, v, floor, top]) =>
      all.some(
        ([a, b, w, d, h, t]) =>
          cx + x * c + z * s === a &&
          cz - x * s + z * c === b &&
          u === w &&
          v === d &&
          y + floor === h &&
          y + top === h + t,
      )
    const { x: axis, half, slots } = portals[theme]
    assert.ok(half > 0 && Math.abs(axis) + half < seam)
    for (const [i, [lo, hi]] of slots.entries()) {
      assert.ok(lo < hi && lo > (i ? slots[i - 1][1] : 0))
    }
    for (const [x, z, u, v, top] of table[theme]) {
      const level = wings.find(([a, , w]) => Math.abs(x - a) <= w)?.[4] ?? 0
      const check = (row) => assert.ok(has(row), theme + ' missing survey projection at ' + row)
      if (top <= slots[0][0]) {
        check([x, z, u, v, level, top])
        continue
      }
      // Independently partition this projection at the two jambs and
      // all sills and lintels. Each solid cell must have an exact match.
      const l = x - u, r = x + u
      const edges = [l, ...[axis - half, axis + half].filter((q) => q > l && q < r), r]
      for (let i = 1; i < edges.length; i++) {
        const a = (edges[i] + edges[i - 1]) / 2, width = (edges[i] - edges[i - 1]) / 2
        if (Math.abs(a - axis) >= half) {
          check([a, z, width, v, level, top])
          continue
        }
        const levels = [level, ...slots.flat().filter((q) => q > level && q < top), top]
        for (let j = 1; j < levels.length; j++) {
          const h = (levels[j - 1] + levels[j]) / 2
          if (!slots.some(([lo, hi]) => h > lo && h < hi))
            check([a, z, width, v, levels[j - 1], levels[j]])
        }
      }
    }
    for (const [lo, hi] of slots) {
      for (const [a, b, u, v, h, t] of all) {
        if (h >= y + hi || h + t <= y + lo) continue
        const x = (a - cx) * c - (b - cz) * s
        const z = (a - cx) * s + (b - cz) * c
        assert.ok(Math.abs(x - axis) >= u + half || Math.abs(z) >= v + 160, theme + ' aperture blocked')
      }
      console.log(theme, 'clear opening', 2 * half, 'x', hi - lo, 'm, X', axis, 'Y', lo, 'to', hi)
    }
    for (const [x, z, u, v, level] of wings)
      assert.ok(has([x, z, u, v, -148, level]), theme + ' missing wing slab at ' + [x, z])
  }
}
