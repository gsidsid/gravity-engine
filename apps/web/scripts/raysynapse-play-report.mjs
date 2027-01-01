// A static file next to the pictures. Keep it usable from file:// without a server or remote resources.
import assert from 'node:assert/strict'

export function pairs(results) {
  const runs = new Map()
  for (const row of results) {
    if (!row.scene) continue
    const key = row.scene + '-' + row.round
    if (!runs.has(key)) runs.set(key, { scene: row.scene, round: row.round })
    const pair = runs.get(key)
    assert(!pair[row.build], 'Duplicate scene, round and build')
    pair[row.build] = row
  }
  return Array.from(runs.values(), pair => {
    const a = pair.baseline?.timing, b = pair.candidate?.timing
    if (a && b) pair.delta = { fps: b.fps - a.fps, low1Fps: b.low1Fps - a.low1Fps, p95Ms: b.p95Ms - a.p95Ms }
    return pair
  })
}

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const fmt = n => Number.isFinite(n) ? n.toFixed(1) : '—'
const signed = n => (n > 0 ? '+' : '') + fmt(n)
const label = row => row.build === 'baseline' ? 'Baseline' : 'RaySynapse'

// Every submission contributes one interval. A slow run may span more
// wall time than another, so averaging FPS or percentiles loses stalls.
function combine(runs) {
  const ms = runs.flatMap(t => t.intervalsMs).sort((a, b) => a - b)
  const elapsed = runs.reduce((total, t) => total + t.elapsedMs, 0)
  const low = ms.slice(-Math.ceil(ms.length * .01))
  return {
    fps: 1000 * ms.length / elapsed,
    low: 1000 * low.length / low.reduce((total, dt) => total + dt, 0),
    p95: ms[Math.ceil(ms.length * .95) - 1],
    over25: 100 * runs.reduce((total, t) => total + t.over25Ms, 0) / ms.length,
  }
}

export function flightSummary(trials, paired) {
  const scenes = new Map()
  for (const trial of trials) {
    if (!scenes.has(trial.scene)) scenes.set(trial.scene, [])
    scenes.get(trial.scene).push(trial)
  }
  const measured = row => row?.timing?.intervalsMs?.length && row.timing.elapsedMs > 0
  return Array.from(scenes, ([scene, rows]) => {
    const complete = rows.filter(row => measured(row.candidate) && (!paired || measured(row.baseline)))
    const baseline = paired && complete.length ? combine(complete.map(row => row.baseline.timing)) : undefined
    const candidate = complete.length ? combine(complete.map(row => row.candidate.timing)) : undefined
    return { scene, baseline, candidate, rounds: complete.length, first: rows[0].round }
  })
}

const anchor = (scene, round) => 'flight-' + encodeURIComponent(scene) + '-' + encodeURIComponent(round)

function overview(trials, paired, repeat) {
  if (!trials.length) return ''
  const rows = flightSummary(trials, paired).map(({ scene, first, rounds, candidate: c, baseline: b }) => {
    const gain = b && c ? c.fps - b.fps : undefined
    return '<tr><td><a href="#' + anchor(scene, first) + '">' + esc(scene) + '</a></td>' +
      '<td>' + rounds + ' / ' + esc(repeat) + '</td>' +
      (paired ? '<td>' + fmt(b?.fps) + '</td>' : '') + '<td><b>' + fmt(c?.fps) + '</b></td>' +
      (paired ? '<td class="' + (gain > 0 ? 'gain' : gain < 0 ? 'loss' : '') + '">' + signed(gain) + '</td>' : '') +
      '<td>' + fmt(c?.low) + '</td><td>' + fmt(c?.p95) + '</td><td>' + (c ? fmt(c.over25) + '%' : '—') + '</td></tr>'
  })
  return '<section id="overview"><h2>Frame pacing</h2><p>At 60 FPS each picture has 16.67 ms. ' +
    'Each row pools the intervals from completed ' + (paired ? 'pairs' : 'runs') +
    '. The low, p95 and slow-frame share describe RaySynapse. Choose a scene for the individual flights.</p>' +
    '<div class="scroll"><table><thead><tr><th>Scene</th><th>Rounds</th>' +
    (paired ? '<th>Baseline FPS</th>' : '') + '<th>RaySynapse FPS</th>' + (paired ? '<th>Δ FPS</th>' : '') +
    '<th>1% low</th><th>p95 ms</th><th>Over 25 ms</th></tr></thead><tbody>' + rows.join('') +
    '</tbody></table></div><small><a href="report.json">View raw timings and build hashes</a></small></section>'
}

function intervals(rows) {
  const measured = rows.filter(r => r.timing?.intervalsMs?.length && r.timing.elapsedMs > 0)
  if (!measured.length) return ''
  const width = 1000, height = 96, duration = Math.max(...measured.map(r => r.timing.elapsedMs))
  const plots = measured.map(row => {
    let at = 0
    const line = row.timing.intervalsMs.map(ms => {
      at += ms
      return (width * at / duration).toFixed(2) + ',' + (height * (1 - Math.min(50, ms) / 50)).toFixed(2)
    })
    return '<polyline class="' + (row.build === 'baseline' ? 'loss' : 'gain') + '" points="' + line.join(' ') + '"/>'
  })
  return '<details><summary>Frame intervals over ' + fmt(duration / 1000) + ' s</summary>' +
    '<svg role="img" aria-label="Frame times in milliseconds" viewBox="0 0 1000 96" preserveAspectRatio="none">' +
    '<path stroke="#7d8da3" stroke-dasharray="4 4" d="M0 64H1000"/>' + plots.join('') + '</svg>' +
    '<small><span class="gain">RaySynapse</span>' +
    (measured.some(row => row.build === 'baseline') ? ' · <span class="loss">Baseline</span>' : '') +
    ' · The dashed line marks 16.67 ms. Peaks above 50 ms stop at the top of the plot.</small></details>'
}

function timing(row) {
  const t = row.timing
  if (!t) return '<tr><td>' + label(row) + '</td><td colspan="7">Incomplete</td></tr>'
  return '<tr><td>' + label(row) + (row.errors.length ? ' *' : '') + '</td>' +
    [t.fps, t.low1Fps, t.p50Ms, t.p95Ms, t.p99Ms, t.worstMs, t.over25Ms]
      .map((value, i) => '<td>' + (i < 6 ? fmt(value) : value) + '</td>').join('') + '</tr>'
}

function shot(file, name) {
  assert(/^[a-z0-9-]+\.jpg$/.test(file), 'Expected a local flight screenshot')
  return '<img loading="lazy" src="' + file + '" alt="' + esc(name) + '">'
}

function compare(before, after, title) {
  const split = before && after
  return '<figure><div class="pictures">' + (before || '') + (after || '') +
    (split ? '<i></i></div><input type="range" aria-label="' + esc(title) + '" value="50">' : '</div>') +
    '<figcaption>' + esc(title) + '</figcaption></figure>'
}

function trial({ baseline, candidate, scene, round, delta }) {
  const rows = [baseline, candidate].filter(Boolean)
  const title = scene + ' · ' + round
  const illustration = (property, caption, state) => {
    const image = row => row?.[property] && shot(row[property], label(row) + ' ' + scene + ' ' + caption)
    const names = rows.filter(row => row[property]).map(row => label(row) + ' ' + fmt(+row[state].clock) + ' s')
    return names.length ? compare(image(baseline), image(candidate), caption + ' · ' + names.join(' / ')) : ''
  }
  const summary = rows.filter(r => r.timing).map(row => {
    const sizes = Object.entries(row.timing.sizes).map(([size, n]) => size + ' × ' + n).join(', ')
    const spikes = row.stability ? ' · ' + (100 * row.stability.reversal.over12).toFixed(3) + '% paused spikes' : ''
    const p = row.input?.pilot
    const updates = p ? ' · Pilot round trips, ' + fmt(p.p95Ms) + ' ms p95, peak ' + fmt(p.worstMs) +
      ' ms at ' + fmt(p.worstAtMs / 1000) + ' s, ' + p.over50Ms + ' over 50 ms' : ''
    return label(row) + ' ' + sizes + ' · ' + fmt(row.input?.clockRate) + '× clock' + spikes + updates
  }).join('  /  ')
  return '<section id="' + anchor(scene, round) + '"><a class="back" href="#overview">All scenes ↑</a><h2>' + esc(title) + '</h2>' + (delta ?
    '<p>Change from baseline &nbsp; ' + signed(delta.fps) + ' FPS &nbsp; ' + signed(delta.low1Fps) +
    ' FPS at 1% low &nbsp; ' + signed(delta.p95Ms) + ' ms at p95</p>' : '') +
    '<div class="scroll"><table><thead><tr><th>Build</th><th>FPS</th><th>1% low</th><th>p50 ms</th>' +
    '<th>p95 ms</th><th>p99 ms</th><th>Max ms</th><th>Over 25 ms</th></tr></thead><tbody>' +
    rows.map(timing).join('') + '</tbody></table></div><small>' + esc(summary) + '</small>' + intervals(rows) + '<div class="pair">' +
    illustration('initialImage', 'Paused start', 'paused') + illustration('image', scene === 'tanker' ? 'Following tanker' : 'After turn', 'end') + '</div></section>'
}

function behavior(row) {
  const result = row.errors.length ? 'Check failed' : 'Passed'
  if (row.check === 'unsupported') return '<h2>Unavailable WebGPU · ' + result + '</h2>'
  return '<section><h2>Recovery and travel · ' + result + '</h2>' +
    (row.dragDifference !== undefined ? '<p>Paused camera after dragging · ' + fmt(row.dragDifference) + ' / 255 mean change</p>' : '') +
    (row.restoreDifference !== undefined ? '<p>Mean absolute channel difference after device replacement ' +
      fmt(row.restoreDifference) + ' / 255 at 320 × 180</p><div class="pair">' +
      compare(shot('cockpit.jpg', 'Paused cockpit'), shot('restored.jpg', 'Restored cockpit'), 'Before / after recovery') +
      (row.liftoff ? compare(shot('berth.jpg', 'Copper terminal P1'), shot('liftoff.jpg', 'Lift-off'), 'Parked / lifting off') : '') +
      '</div>' : '') + '</section>'
}

export function pageFor(report) {
  const { run, results } = report, { width, height } = run.viewport
  const trials = pairs(results)
  const paired = !!report.assets?.baseline || trials.some(r => r.baseline)
  const failed = results.filter(r => r.errors.length).length
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gravity · RaySynapse flights</title>
<style>
*{box-sizing:border-box}body{background:#0b1118;color:#f3f7fb;font:16px/1.5 system-ui;margin:0 auto;padding:3vw;max-width:1720px}
h1,h2{line-height:1.15;font-weight:550;letter-spacing:-.03em}h1{font-size:clamp(32px,4vw,60px);margin:.35em 0}
h2{font-size:26px;text-transform:capitalize}p,small,figcaption{color:#afbdcc}
header p{max-width:86ch}section{border-top:1px solid #384757;margin:36px 0}
a,.gain{color:#8ce1df}.loss{color:#f3bc82}a{text-underline-offset:3px}.back{float:right;font-size:14px;margin:24px 0 0}
tbody tr+tr{border-top:1px solid #203143}details{margin:14px 0 0}summary{color:#afbdcc;cursor:pointer;font-size:14px}
svg{display:block;width:100%;height:96px;background:#121c27;margin-top:8px}polyline{fill:none;stroke:currentColor;vector-effect:non-scaling-stroke}
.scroll{overflow:auto}table{font-variant-numeric:tabular-nums;text-align:right;width:100%;white-space:nowrap;border-collapse:collapse}
th,td{padding:8px 12px;background:#121c27}th{color:#94d6dc;font-weight:500;font-size:14px}td:first-child,th:first-child{text-align:left}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,540px),1fr));gap:2vw}
figure{margin:20px 0 0;--cut:50%}.pictures{position:relative}img{display:block;width:100%}
img+img{position:absolute;inset:0;clip-path:inset(0 0 0 var(--cut))}i{position:absolute;inset:0 auto 0 var(--cut);width:1px;background:#fff9}
input{width:100%;margin:8px 0;accent-color:#8ce1df}figcaption,small{display:block;font-size:14px;margin-top:7px}
</style>
<header><small>GRAVITY ENGINE &nbsp; / &nbsp; FLIGHT SANDBOX</small><h1>RaySynapse flights</h1>
<p>${width} × ${height} CSS pixels · ${run.dpr}× scale · ${run.seconds} s per run · Chromium ${esc(report.browser)}
${report.softwareRequested ? ' · software allowed' : ' · hardware required'}</p>
<p>${esc(report.metrics)} Drag the slider or use its arrow keys. Captures use the same launch settings.
Flight clocks and camera poses can differ after real inputs.</p>
<p>${failed ? '* ' + failed + ' checks failed. See report.json for details.' : 'All recorded checks passed.'}</p></header>
${overview(trials, paired, run.repeat)}
${trials.map(trial).join('')}
${results.filter(r => r.check).map(behavior).join('')}
<script>for (const slider of document.querySelectorAll('input')) {
  slider.addEventListener('input', () => slider.closest('figure').style.setProperty('--cut', slider.value + '%'))
}</script></html>`
}
