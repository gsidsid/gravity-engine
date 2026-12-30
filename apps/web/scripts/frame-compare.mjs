// Compare fixed-step frame-suite --visual recordings, never timing runs.
// node scripts/frame-compare.mjs --baseline a --repeat a2 --candidate b --out review
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { isDeepStrictEqual as same, parseArgs } from 'node:util'
import sharp from 'sharp'
import { analyse } from './flight-paths.mjs'
import { describeAlert } from './flight-exposure.mjs'
import { measurement } from './frame-suite.mjs'
import { imageDifference } from './renderer-webgpu.mjs'

// Heuristics for looking closer, not perceptual equivalence or a significance test.
// over16 is the fraction of RGB channels. worstTile is a 16×16 mean in code values.
const limits = { meanAbsolute: 1, p99: 8, over16: .001, peak: 48, worstTile: 6 }
const preview = { meanStep: 3, hard: .035, detail: 1 }
const keysOver = (values, bounds) => Object.keys(bounds).filter(k => (values[k]?.meanAbsolute ?? values[k]) > bounds[k])

// Keep the unadjusted signal AND what lies outside the two controls on each
// channel at each pixel. A noisy tree cannot hide a missing lamp elsewhere.
export function differences([a, b, repeat], width, height, previous) {
  const score = (x, y) => imageDifference(x, y, width, height)
  const metrics = { candidate: score(a, b) }
  const blank = Buffer.alloc(a.length), diff = Buffer.allocUnsafe(a.length)
  if (repeat) metrics.repeat = score(a, repeat)
  const excess = repeat && Buffer.allocUnsafe(a.length)
  const step = previous && Buffer.allocUnsafe(a.length)
  const noise = previous && repeat && Buffer.allocUnsafe(a.length)
  for (let i = 0; i < a.length; i++) {
    const d = b[i] - a[i]
    diff[i] = Math.min(255, Math.abs(d) * 6)
    if (repeat) excess[i] = Math.max(0, Math.min(a[i], repeat[i]) - b[i], b[i] - Math.max(a[i], repeat[i]))
    // Signed error changes distinguish reversals from steady offsets.
    // Extreme reversals saturate at 255, already beyond the review threshold.
    if (step) step[i] = Math.min(255, Math.abs(d - (previous[1][i] - previous[0][i])))
    if (noise) noise[i] = Math.min(255, Math.abs(repeat[i] - a[i] - (previous[2][i] - previous[0][i])))
  }
  if (excess) metrics.excess = score(blank, excess)
  if (step) metrics.step = score(blank, step)
  if (noise) metrics.repeatStep = score(blank, noise)
  const flags = Object.entries(metrics).flatMap(([name, m]) => keysOver(m, limits).map(k => name + '.' + k))
  return { metrics, flags, diff }
}

function recording({ role, root, report }, id) {
  const row = report.results[id]
  assert(row?.artifact, role + ' missing recording')
  const file = realpathSync(join(root, row.artifact))
  assert(file.startsWith(root + sep), 'Recording outside report directory')
  const raw = readFileSync(file)
  const source = JSON.parse(raw), live = !!row.job.cameras
  const result = measurement(row.job, source, true)
  assert(!result.errors.length, role + ' ' + result.errors.join(', '))
  const d = live ? source.results[0].camera : source
  if (live) assert(/^[-\w]+$/.test(d.directory) && d.directory === source.results[0].key + '-camera', 'Wrong camera directory')
  assert(row.route && row.route === result.route && same(row.plates, result.plates), role + ' stale report')
  assert(report.builds[row.job.kind] && d.done && (live || (d.origin && d.start.world && d.start.seed != null)), role + ' incomplete flight')
  const frames = d.frames.filter(f => f.at >= 0)
  assert(frames.every((f, i) => f.at === i && d.frames[f.frame] === f && (live || f.sim === d.path[i].seconds) &&
    !f.imageMissing && [f.mean, f.detail, f.hard].every(Number.isFinite)), role + ' missing frame or preview')
  const directory = join(dirname(file), live ? d.directory : ''), plates = new Map()
  for (const p of d.plates) {
    assert(p.name === 'waypoint-' + p.at + '.png' && frames[p.at]?.frame === p.frame && !plates.has(p.at),
      role + ' incorrect plate reference')
    plates.set(p.at, join(directory, p.name))
  }
  const { load, ...host } = result.host
  const { world, seed, place, stand, ship, time, position, weather, air, radiance, haze } = d.start
  return { role, frames, plates, result, directory, digest: hash('sha256', raw), faults: d.faults,
    scene: { world, seed, place, stand, ship, time, position, weather, air, radiance, haze, params: d.params, origin: d.origin },
    machine: { host, gpu: result.gpu, runner: report.runner }, jitter: d.start.jitter }
}

const vectors = { view: 16, projection: 16, eye: 3, sun: 3 }
const numbers = ['t', 'sim', 'alt', 'fov', 'level', 'distance', 'zoomTarget', 'zoomLeg']
function poseError(frames) {
  const [first] = frames
  for (const [key, length] of Object.entries(vectors))
    if (first[key]?.length !== length || !first[key].every(Number.isFinite)) return 'missing ' + key
  for (const key of numbers) if (!Number.isFinite(first[key])) return 'missing ' + key
  for (const key of [...numbers, ...Object.keys(vectors), 'focus', 'cloud', 'band', 'controller', 'jitter'])
    if (frames.some(f => !same(first[key], f[key]))) return 'different ' + key
}

// Reproduce flightCapture's linear centre samples and the recorder's luma
// probe. This catches incorrect PNGs even if their names and sizes match.
function confirmPreview(rgb, width, height, frame) {
  const w = 256, h = 144, gray = new Uint8Array(w * h)
  const luma = (x, y) => {
    const i = (Math.min(height - 1, y) * width + Math.min(width - 1, x)) * 3
    return (54 * rgb[i] + 183 * rgb[i + 1] + 19 * rgb[i + 2]) / 256
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = Math.max(0, (x + .5) * width / w - .5), v = Math.max(0, (y + .5) * height / h - .5)
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j
    gray[y * w + x] = (1 - b) * ((1 - a) * luma(i, j) + a * luma(i + 1, j)) +
      b * ((1 - a) * luma(i, j + 1) + a * luma(i + 1, j + 1))
  }
  const check = analyse(gray, gray, w, h)
  assert(Math.abs(check.mean - frame.mean) <= 1 && Math.abs(check.detail - frame.detail) <= 2,
    'PNG differs from recorded preview')
}

async function readPlate(path, width, height, frame) {
  const png = sharp(path, { ignoreIcc: true })
  const m = await png.metadata()
  assert(m.format === 'png' && m.width === width && m.height === height && m.depth === 'uchar' &&
    m.space === 'srgb' && (!m.pages || m.pages === 1), 'Expected original 8-bit canvas PNG at output size')
  const rgba = await png.ensureAlpha().raw().toBuffer()
  const rgb = Buffer.allocUnsafe(3 * width * height)
  for (let i = 0, j = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] !== 255) throw Error('Nonopaque canvas image')
    rgb[j++] = rgba[i]
    rgb[j++] = rgba[i + 1]
    rgb[j++] = rgba[i + 2]
  }
  confirmPreview(rgb, width, height, frame)
  return { rgb, profile: m.icc && hash('sha256', m.icc) }
}

// Preview luma and hard-change statistics exist at EVERY waypoint. Compare
// each step to the same step in the control, including the gaps between PNGs.
function temporal(frames, previous) {
  const delta = (f, i) => f.mean - previous[i].mean
  const compare = (f, i) => ({ meanStep: Math.abs(delta(f, i) - delta(frames[0], 0)),
    hard: Math.abs(f.hard - frames[0].hard), detail: Math.abs(f.detail - frames[0].detail) })
  const candidate = compare(frames[1], 1), repeat = frames[2] && compare(frames[2], 2)
  const flags = keysOver(candidate, preview)
  if (repeat) flags.push(...keysOver(repeat, preview).map(k => 'repeat.' + k))
  if (flags.length) return { at: frames[0].at, candidate, repeat, flags }
}

// An event observed at the same waypoint is not necessarily a repeat.
// Require the same poses and sampling phases through the entire event.
function occurrences(records) {
  const all = new Map()
  for (const { role, result } of records) for (const event of result.alerts) {
    const key = event.kind + event.at
    if (!all.has(key)) all.set(key, { at: event.at, kind: event.kind, observed: {} })
    all.get(key).observed[role] = event
  }
  for (const event of all.values()) {
    const offsets = event.kind === 'one-frame flash' ? [-1, 0, 1] : [-1, 0]
    event.matched = offsets.every(offset => {
      const frames = records.map(r => r.frames[event.at + offset])
      return frames.every(f => f?.jitter?.length === 2) && !poseError(frames)
    })
    const { candidate, baseline, repeat } = event.observed
    event.pattern = !event.matched ? 'unverified alignment' : !candidate ? 'controls only' :
      !baseline && !repeat ? (records.length === 3 ? 'candidate only' : 'candidate only, single control') :
      baseline && repeat ? 'all runs' : 'candidate and one control'
  }
  return Array.from(all.values()).sort((a, b) => a.at - b.at)
}

async function inspect(runs, id, output, row) {
  const inputs = runs.map(r => r.report.results[id])
  const [base] = inputs
  assert(inputs.every(Boolean), 'Missing job result')
  assert(inputs.every(r => r.job.id === id && same(r.job, base.job)), 'Different case or requested camera')
  assert(base.job.kind === 'motion' || base.job.cameras, 'Live screenshots lack per-image pose and simulation time')
  const { camera, zoom, speed, width, height } = base.job
  row.flight = { camera, zoom, speed, width, height, route: base.route }
  if (runs[2]) assert(runs[2].report.builds[base.job.kind] === runs[0].report.builds[base.job.kind], 'Repeat uses a different build')
  const records = runs.map(run => recording(run, id))
  const [first] = records
  assert(new Set(records.map(r => r.digest)).size === runs.length, 'Duplicate recording')
  for (const r of records) {
    const info = row.sources[r.role]
    info.machine = r.machine
    info.digest = r.digest
    info.faults = r.faults
    info.flashes = r.frames.filter(f => f.flash).map(f => f.at)
    info.warnings = r.result.warnings
    assert(r.result.route === base.route && same(r.scene, first.scene), r.role + ' different route, scene or settings')
    if (!same(r.machine, first.machine)) row.notes.push(r.role + ' changed runner, browser or GPU')
    if (!same(r.jitter, first.jitter)) row.notes.push(r.role + ' changed starting jitter')
    if (r.result.adapter === 'software') row.notes.push(r.role + ' software rendering')
  }
  row.alerts = occurrences(records)
  for (const { observed, at } of row.alerts) for (const { role, frames, directory } of records) {
    const f = frames[at]
    if (!observed[role] || !f?.strip || f.strip !== 'alert-' + f.frame + '.png') continue
    const path = join(directory, f.strip)
    if (!existsSync(path)) continue
    const name = output.prefix + '-' + role + '-' + f.strip
    copyFileSync(path, join(output.out, name))
    observed[role].strip = name
  }
  row.expected = first.plates.size
  row.waypoints = first.frames.length
  let previous, previousPlate
  for (const { at, level, distance, fov, sim } of first.frames) {
    const frames = records.map(r => r.frames[at])
    const error = poseError(frames)
    if (error) {
      row.excluded.push({ at, error })
      previous = previousPlate = undefined
      continue
    }
    const event = previous && temporal(frames, previous)
    if (event) row.changes.push(event)
    previous = frames
    if (!first.plates.has(at)) continue
    try {
      const paths = records.map(r => r.plates.get(at))
      const decoded = await Promise.all(paths.map((path, i) => readPlate(path, width, height, frames[i])))
      assert(decoded.every(d => d.profile === decoded[0].profile), 'Different PNG colour profiles')
      const rgb = decoded.map(d => d.rgb)
      const { metrics, flags, diff } = differences(rgb, width, height, previousPlate)
      const images = {}
      for (const [i, { role }] of records.entries()) {
        images[role] = output.prefix + '-' + at + '-' + role + '.png'
        copyFileSync(paths[i], join(output.out, images[role]), constants.COPYFILE_FICLONE)
      }
      images.diff = output.prefix + '-' + at + '-diff.png'
      await sharp(diff, { raw: { width, height, channels: 3 } }).png().toFile(join(output.out, images.diff))
      const action = first.scene.params.legs?.[frames[0].zoomLeg]?.name
      row.plates.push({ at, action, sim, level, distance, fov, metrics, flags, images })
      previousPlate = rgb
    } catch (e) {
      row.excluded.push({ at, error: e.message })
      previousPlate = undefined
    }
  }
  if (row.excluded.length || row.plates.length !== row.expected) return 'incomparable'
  if (row.changes.length || row.plates.some(p => p.flags.length)) return 'review'
  if (row.notes.length || Object.values(row.sources).some(s => s.status !== 'captured' || s.flashes.length || s.warnings.length)) return 'diagnostic'
  return runs[2] ? 'within-limits' : 'no-repeat'
}

const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function gallery({ rows }) {
  const parts = [`<!doctype html><meta charset="utf-8"><title>Flight comparisons</title>
<style>body{font:16px/1.45 system-ui;background:#14181d;color:#eef4f7;margin:2em}summary{cursor:pointer}
article{display:flex;gap:6px}a{flex:1;min-width:0;color:#c8e1ff}img{display:block;width:100%}hr{border:1px solid #345}
section{overflow:auto}figure{margin:0;position:relative;width:max-content}figure img{width:auto}
figure img+img{position:absolute;inset:0;opacity:0}figure:is(:hover,:focus) img+img{opacity:1}</style>
<h1>Flight comparisons</h1>
<p>Open an image for original resolution. Difference is absolute RGB ×6. Scores use the unscaled game canvas.
Tile coordinates start at the top left. A repeat samples natural variation. Excess measures changes outside the
two controls on each channel of each pixel. Bright differences can saturate in the amplified picture.</p>
<p>Each waypoint has a preview check. Full-size images sample only selected waypoints.
Steps compare signed errors at adjacent captures and can include motion. No row proves perceptual equivalence.</p>
<p>Alert strips show 256×144 luma previews before, during and after an event. Local rebound measures the
share of changes in the alert's direction that reverse at the same pixels. Repetition alone cannot rule out a defect.</p>
<p>Review above these limits in RGB code values or channel fraction <code>${JSON.stringify(limits)}</code>.
Preview thresholds <code>${JSON.stringify(preview)}</code>. See comparison.json for full metrics and recorder faults.</p>`]
  for (const row of rows) {
    const notes = [...row.notes, ...row.excluded.slice(0, 3).map(x => 'Waypoint ' + x.at + ' ' + x.error)]
    for (const [role, s] of Object.entries(row.sources)) {
      if (s.errors?.length) notes.push(role + ' ' + s.errors.join(', '))
      if (s.flashes?.length) notes.push(role + ' flash at ' + s.flashes.join(', '))
      if (s.warnings?.length) notes.push(role + ' ' + s.warnings.join(', '))
    }
    parts.push(`<hr><details><summary><b>${escape(row.id)} · ${row.status}</b> · ${row.plates.length}/${row.expected ?? '–'} images ·
${row.excluded.length} exclusions · ${row.changes.length} preview changes</summary><p>${notes.map(escape).join('<br>')}</p>`)
    for (const { pattern, observed } of row.alerts ?? []) for (const [role, event] of Object.entries(observed)) {
      parts.push(`<p>${escape(pattern + ' · ' + role + ' · ' + describeAlert(event))}</p>`)
      if (event.strip) parts.push(`<img style="max-width:768px" loading="lazy" src="${event.strip}" alt="Before, during and after">`)
    }
    for (const { at, action, level, distance, flags, metrics, images } of row.plates) {
      const { x, y, meanAbsolute } = metrics.candidate.worstTile
      parts.push(`<p>Waypoint ${at} ${escape(action ?? '')} · zoom ${level.toFixed(2)} · ${distance.toFixed(1)} m · worst tile (${x}, ${y}) mean ${meanAbsolute.toFixed(2)}
 · ${flags.join(', ')}</p><article>`)
      for (const [label, file] of Object.entries(images))
        parts.push(`<a href="${file}">${label}<img loading="lazy" alt="${label}" src="${file}"></a>`)
      parts.push(`</article><details><summary>Native size · hover or focus to switch from baseline to candidate</summary>
<section><figure tabindex="0"><img loading="lazy" src="${images.baseline}" alt="Baseline">
<img loading="lazy" src="${images.candidate}" alt="Candidate"></figure></section></details>`)
    }
    parts.push('</details>')
  }
  return parts.join('\n')
}

export async function compare({ baseline, candidate, repeat, out }) {
  assert(baseline && candidate && out, 'Supply --baseline --candidate --out and optional --repeat')
  const runs = Object.entries({ baseline, candidate, repeat }).filter(([, path]) => path).map(([role, path]) => {
    const file = realpathSync(statSync(path).isDirectory() ? join(path, 'report.json') : path)
    const report = JSON.parse(readFileSync(file, 'utf8'))
    assert(report.visual === true, role + ' requires frame-suite --visual')
    return { role, root: dirname(file), report }
  })
  const ids = new Set(runs.flatMap(({ report }) => [...report.jobs.map(j => j.id), ...Object.keys(report.results)]))
  assert(ids.size, 'Empty visual suite')
  mkdirSync(out)
  const review = { limits, preview, repeat: !!repeat, rows: [] }
  for (const id of ids) {
    const sources = Object.fromEntries(runs.map(({ report, role }) => {
      const r = report.results[id]
      return [role, { status: r?.status ?? 'missing', errors: r?.errors, artifact: r?.artifact, build: report.builds[r?.job.kind] }]
    }))
    const row = { id, sources, notes: [], excluded: [], plates: [], changes: [] }
    try { row.status = await inspect(runs, id, { out, prefix: review.rows.length }, row) }
    catch (error) { row.status = 'incomparable'; row.notes.push(error.message) }
    if (Object.values(sources).some(r => r.status === 'failed' || r.status === 'unqualified' || r.errors?.length)) row.status = 'failed'
    review.rows.push(row)
  }
  writeFileSync(join(out, 'comparison.json'), JSON.stringify(review, null, 2) + '\n')
  writeFileSync(join(out, 'index.html'), gallery(review))
  return review
}

if (import.meta.main) {
  const s = { type: 'string' }
  const { values } = parseArgs({ options: { baseline: s, candidate: s, repeat: s, out: s } })
  const { rows } = await compare(values)
  for (const r of rows) {
    console.log(r.id, r.status, r.plates.length + ' images', r.changes.length + ' preview changes', ...r.notes)
    for (const [role, s] of Object.entries(r.sources)) {
      if (s.errors?.length || s.flashes?.length) console.log(' ', role, s.errors, 'flashes at', s.flashes)
    }
    if (r.excluded.length) console.log(' ', r.excluded.length, 'excluded, first', r.excluded[0])
    for (const a of r.alerts ?? []) console.log(' ', a.kind, a.at, a.pattern)
  }
  if (rows.some(r => r.status !== 'within-limits')) process.exitCode = 1
}
