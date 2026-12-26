'use strict'
const $ = (id) => document.getElementById(id)
const all = (s, root = document) => [...root.querySelectorAll(s)]
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const fmt = (n) => Number(n).toLocaleString('en-US')
const local = location.protocol === 'http:' || location.protocol === 'https:'
let D = JSON.parse($('embedded').textContent)
const names = {
  passed: 'Current',
  failed: 'Failed',
  stale: 'Recheck',
  source: 'Source only',
  recorded: 'Prior files',
  open: 'No source',
}
const paths = {
  passed: 'M3 8l3.2 3.2L13 4.8',
  failed: 'M4 4l8 8M12 4l-8 8',
  stale: 'M8 4v4l3 2',
  source: 'M4.5 8h7',
  recorded: 'M5 6h6M5 9h4',
  open: '',
  idea: '',
  planned: 'M5 8h6',
  active: 'M7 5l3 3-3 3',
  done: 'M3 8l3.2 3.2L13 4.8',
}
const mark = (s) =>
  `<span class="mark ${esc(s)}" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.8" opacity=".79" ${s === 'open' ? 'stroke-dasharray="2 3"' : ''}/><path d="${esc(paths[s])}"/></svg></span>`
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const groups = [
  ['Core', 'runtime composition experiment timers lab'],
  ['Flight', 'dynamics flight forecast guidance avionics'],
  ['Physics', 'spatial contact assembly mechanisms environment aero'],
  ['Systems', 'networks conversion coupling processes berthing content workshop'],
  ['World', 'regions cosmos travel effects interception'],
  ['Persistence', 'authority store transport foresight custody exchange'],
  ['Applications', 'fleet worker web host universe'],
]
const gates = ['Baseline', 'Runtime', 'Motion', 'Engineering', 'Multiplayer', 'World', 'Release']
const planLabels = { passed: 'Passed', failed: 'Failed', stale: 'Changed', open: 'Pending' }
const planStates = {
  current: ['passed', 'Passed', 'The latest run matches this command, scope and source.'],
  failed: ['failed', 'Failed', 'The last matching run failed. Inspect its receipt before retrying.'],
  empty: ['failed', 'No tests', 'No matching tests ran. Check filters and ignored tests.'],
  changed: ['stale', 'Changed', 'Source inputs changed during or after this run.'],
  command: ['stale', 'Command', 'The latest receipt does not match the required command.'],
  scope: ['stale', 'Scope', 'The modules or work packages differ from this plan.'],
  pending: ['open', 'Pending', 'No receipt with this check name has been recorded.'],
}
const planTiers = { native: 'Native', database: 'Database', client: 'Clients' }
const planTitles = {
  'client-sdk': 'Client SDK',
  'composition-lab': 'Integrated lab',
  'client-web': 'Web',
}
const planRows = () =>
  (D.verification?.checks || []).map((r) => {
    const [state, label, reason] = planStates[r.status]
    const title = planTitles[r.name] || r.name.replace(/^(native|database)-/, '')
    return { ...r, id: r.name, title, state, label, reason }
  })
const passedCount = (rows) => rows.filter((r) => r.status === 'current').length
let page = 'modules',
  selected = { modules: 'flight', packages: 'G25' },
  filter = 'all',
  trial = null
let timer
function toast(text) {
  $('message').hidden = false
  $('message').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('message').hidden = true), 4500)
}
function ask(title, text, yes) {
  return new Promise((resolve) => {
    $('dialogTitle').textContent = title
    $('dialogText').textContent = text
    $('proceed').textContent = yes
    $('cancel').onclick = () => $('dialog').close('no')
    $('proceed').onclick = () => $('dialog').close('yes')
    $('dialog').returnValue = 'no'
    $('dialog').onclose = () => resolve($('dialog').returnValue === 'yes')
    $('dialog').showModal()
    $('cancel').focus()
  })
}
const link = (path, label = path.split('/').pop()) =>
  `<a target="_blank" rel="noopener" href="${local ? '/files/' : '../../'}${esc(path.split('/').map(encodeURIComponent).join('/'))}">${esc(label)} ↗</a>`
const refs = (id) => D.checks.filter((c) => c.gates.includes(id) || Object.hasOwn(c.modules, id))
const current = (id) => refs(id).find((c) => c.current && c.result === 'passed')
const mod = (id) => (Object.hasOwn(D.modules, id) ? D.modules[id] : null)
const pkg = (id) => D.packages.find((p) => p.id === id)
const clocks = (n) =>
  n >= 3600
    ? `${+(n / 3600).toFixed(2)}h`
    : n >= 60
      ? `${Math.floor(n / 60)}m${n % 60 ? ' ' + (n % 60) + 's' : ''}`
      : `${n}s`
function entries() {
  if (page === 'verification') {
    const id = $('checkModule').value
    return planRows().filter((r) => !id || r.modules.includes(id))
  }
  return page === 'modules' ? Object.values(D.modules) : D.packages
}
function partitions(data) {
  if (page === 'verification') {
    return [...new Set(data.map((r) => r.tier))].map((tier) => {
      const rows = data.filter((r) => r.tier === tier)
      return [planTiers[tier] || tier, rows, `${passedCount(rows)} / ${rows.length} passed`]
    })
  }
  if (page === 'packages')
    return gates.map((label, i) => [label, D.packages.filter((p) => p.gate === i), `Gate ${i}`])
  const used = new Set()
  const list = groups.map(([label, str]) => {
    const items = str.split(' ').map(mod).filter(Boolean)
    items.forEach((it) => used.add(it.id))
    return [label, items]
  })
  const rest = Object.values(D.modules).filter((m) => !used.has(m.id))
  if (rest.length) list.push(['Other', rest])
  return list
}
function select(id, scroll = true) {
  selected[page] = id
  all('#matrix [data-id]').forEach((e) => e.setAttribute('aria-pressed', e.dataset.id === id))
  detail()
  if (scroll && innerWidth <= 980) $('detail').scrollIntoView({ block: 'start' })
}
function jump(id) {
  if (!mod(id) && !pkg(id)) return
  const to = mod(id) ? 'modules' : 'packages'
  selected[to] = id
  view(to)
  if (innerWidth <= 980) $('detail').scrollIntoView({ block: 'start' })
}
function view(to) {
  page = to
  history.replaceState(null, '', '#' + page)
  filter = 'all'
  $('query').value = ''
  $('checkModule').value = ''
  all('[data-tab]').forEach((el) =>
    el.dataset.tab === page
      ? el.setAttribute('aria-current', 'page')
      : el.removeAttribute('aria-current'),
  )
  $('progress').hidden = page === 'requirements' || page === 'tasks'
  $('requirements').hidden = page !== 'requirements'
  $('tasks').hidden = page !== 'tasks'
  if (page === 'tasks') window.engineTasks?.enter()
  else if (page === 'requirements') drawTree()
  else drawProgress()
  document.title = `Gravity Engine · ${{ tasks: 'Tasks', requirements: 'Requirements', verification: 'Verification plan', packages: 'Work packages', modules: 'Modules' }[page]}`
}
function filtered(item) {
  const s = $('query').value.trim().toLowerCase()
  return [
    item.id,
    item.title,
    item.package,
    item.path,
    item.owner,
    item.evidence,
    ...(item.modules || []),
    ...(item.gates || []),
  ]
    .join(' ')
    .toLowerCase()
    .includes(s)
}
function grid() {
  const focused = document.activeElement?.dataset.id
  const data = entries()
  const plan = page === 'verification'
  if (!plan && !data.some((i) => i.state === filter)) filter = 'all'
  const facets = [
    ['all', 'All', data.length],
    ...Object.entries(plan ? planLabels : names)
      .map(([state, label]) => [state, label, data.filter((i) => i.state === state).length])
      .filter((x) => x[2] || plan),
  ]
  $('filters').innerHTML = facets
    .map(
      ([state, label, count]) =>
        `<button data-filter="${state}" aria-pressed="${filter === state}">${state === 'all' ? '' : mark(state)}${label} <b>${count}</b></button>`,
    )
    .join('')
  const groups = partitions(data)
  const visible = (i) => (filter === 'all' || filter === i.state) && filtered(i)
  let first = null
  $('matrix').className = plan ? 'plan' : page === 'packages' ? 'gates' : ''
  $('matrix').innerHTML =
    groups
      .map(([label, values, tag]) => {
        const list = values.filter(visible)
        if (!list.length) return ''
        first ??= list[0].id
        const checked = values.filter((x) => x.state === 'passed').length
        return `<section class="group"><div class="group-title"><h3>${esc(label)}</h3><span class="note">${tag || checked + ' / ' + values.length + ' current'}</span></div><div class="cells">${list
          .map((i) => {
            if (plan) {
              const label =
                i.state === 'passed' && i.receipt?.passed ? `${fmt(i.receipt.passed)} passed` : i.label
              return `<button class="cell ${i.state}" data-id="${esc(i.id)}" title="${esc(i.name)} · ${i.reason}" aria-label="${esc(i.name)} · ${label}" aria-pressed="${selected[page] === i.id}"><span class="name">${esc(i.title)}</span><span class="status">${mark(i.state)}${label}</span></button>`
            }
            const run = current(i.id)
            let desc = names[i.state]
            if (i.state === 'passed' && run?.passed)
              desc = Object.keys(run.modules).length > 1 ? 'Group pass' : `${run.passed} passed`
            const isGate = page === 'packages'
            const stamps = isGate ? i.modules.map((id) => mod(id)?.state) : []
            const matched = stamps.filter((s) => s === 'passed').length
            const related = stamps.length
              ? `<span class="match"><span class="segments" aria-hidden="true">${stamps.map((s) => `<i class="${esc(s)}"></i>`).join('')}</span>${matched}/${stamps.length} current</span>`
              : ''
            return `<button class="cell ${i.state}" data-id="${esc(i.id)}" title="${esc(i.title || i.package)} · ${esc(names[i.state])}" aria-pressed="${selected[page] === i.id}"><span class="name">${esc(isGate ? i.short : i.id)}</span><span class="status">${mark(i.state)}${isGate ? `<span class="mono">${i.id}</span> · ` : ''}${esc(desc)}</span>${related}</button>`
          })
          .join('')}</div></section>`
      })
      .join('') ||
    '<div class="empty-row">No matching items<br><button data-reset>Clear filters</button></div>'
  if (!data.some((i) => i.id === selected[page] && visible(i)))
    selected[page] = (plan && data.find((r) => r.state === 'failed' && visible(r))?.id) || first
  if (first) select(selected[page], false)
  else
    $('detail').innerHTML = plan
      ? '<p>No checks match these filters.</p>'
      : '<p>Choose a module or work package to inspect its evidence.</p>'
  if (focused)
    all('#matrix [data-id]')
      .find((i) => i.dataset.id === focused)
      ?.focus({ preventScroll: true })
}
function chips(items) {
  return `<div class="chips">${items.map((id) => `<button data-jump="${esc(id)}" title="${esc(pkg(id)?.title || mod(id)?.package || id)}">${mark((mod(id) || pkg(id))?.state)}${esc(id)}</button>`).join('') || '<small>None</small>'}</div>`
}
function planSummary() {
  const rows = planRows()
  const passed = passedCount(rows)
  const missing = D.verification?.unmapped || []
  const choice = $('checkModule')
  const before = choice.value
  choice.innerHTML =
    '<option value="">All modules</option>' +
    Object.keys(D.modules)
      .sort()
      .map((m) => `<option value="${esc(m)}">${esc(m)}</option>`)
      .join('')
  if (mod(before)) choice.value = before
  $('planSummary').innerHTML =
    `<div class="spread"><h2>All checks</h2><small>${rows.length - passed} remaining</small></div>
    <div class="plan-total"><strong>${passed}</strong> of ${rows.length} passed</div>
    ${partitions(rows)
      .map(
        ([label, list]) => `<div class="plan-tier">
      <span>${esc(label)}</span><span class="bar"><i style="width:${(100 * passedCount(list)) / list.length}%"></i></span>
      <small class="mono">${passedCount(list)} / ${list.length}</small></div>`,
      )
      .join('')}
    ${missing.length ? `<div class="subhead">Unmapped modules · ${missing.length}</div>${chips(missing)}` : ''}
    <p>Only the latest matching command, scope and source count here. Each work package still needs an acceptance review.</p>`
}
function planDetail(id) {
  const row = planRows().find((r) => r.id === id)
  if (!row) return
  const c = row.receipt
  const summary =
    c && (c.passed || c.failed || c.ignored || row.status === 'empty')
      ? `<code>${fmt(c.passed || 0)} passed · ${fmt(c.failed || 0)} failed · ${fmt(c.ignored || 0)} ignored</code>`
      : ''
  $('detail').innerHTML =
    `<div class="spread"><span class="tag ${row.state}">${mark(row.state)}${row.label}</span>
      ${c ? link(c.path, 'View receipt') : '<small>No receipt</small>'}</div>
    <h2>${esc(row.name)}</h2><p>${row.reason}</p>
    ${c ? `<div class="receipt-line"><code>${row.state === 'stale' ? 'Prior' : 'Latest'} · ${esc(c.result)} · ${esc(c.finished?.slice(0, 19).replace('T', ' '))} UTC</code>${summary}</div>` : ''}
    <div class="subhead">Run from project root</div>
    <code id="rerun">${esc(row.rerun)}</code>
    <button id="copyRerun">Copy command</button>
    <details><summary>Underlying command</summary><code>${esc(row.command)}</code></details>
    <div class="subhead">Modules</div>${chips(row.modules)}
    <div class="subhead">Work packages</div>${chips(row.gates)}
    <button class="plain" data-top>↑ Back to checks</button>`
}
async function copyCommand() {
  const el = $('rerun')
  try {
    await navigator.clipboard.writeText(el.textContent)
    toast('Command copied')
  } catch {
    const selection = window.getSelection()
    selection.selectAllChildren(el)
    toast('Command selected. Copy with ⌘ or Ctrl + C.')
  }
}
function detail() {
  if (page === 'verification') return planDetail(selected[page])
  const id = selected[page],
    item = mod(id) || pkg(id)
  if (!item) return
  const runs = refs(id),
    attached = item.attachments || []
  const check = (c) =>
    `<div class="check"><div class="spread">${mark(c.current ? (c.result === 'passed' ? 'passed' : 'failed') : 'stale')}${esc(c.name)} <small>${c.current ? esc(c.result) : 'changed'}</small></div><code>${esc(c.finished?.slice(11, 19))} UTC · ${fmt(c.passed)} passed · ${fmt(c.failed)} failed · ${fmt(c.ignored)} ignored</code>${link(c.path, 'View receipt')}</div>`
  const left = page === 'modules' ? D.modules : D.packages
  const related = Object.values(left)
    .filter((i) => (i.deps || i.depends || []).includes(id))
    .map((i) => i.id)
  const status = `<div class="spread"><span class="tag ${item.state}">${mark(item.state)} ${esc(names[item.state])}</span><button class="plain" data-note="${esc(id)}">+ Add requirement</button></div>`
  const links = treeLinks(id)
  const checks = planRows().filter((r) => r.modules.includes(id) || r.gates.includes(id))
  $('detail').innerHTML = `${status}<h2>${esc(item.title || item.package)}</h2>${
    mod(id)
      ? `<code>${esc(item.path)} · ${item.files} files</code><code title="${esc(item.revision)}">Revision ${esc(item.revision.slice(0, 16))}</code>
 <div class="subhead">Work packages</div>${chips(item.gates)}`
      : `<p>${esc(item.evidence)}</p><div class="subhead">Review</div><p>${esc(item.review)}</p><div class="subhead">Modules</div>${chips(item.modules)}`
  }
 ${links.length ? `<div class="subhead">Linked requirements</div>${links.map((n) => `<button class="plain" data-go-note="${esc(n.id)}">${esc(n.title)}</button>`).join('')}` : ''}
 <div data-assignments="link" data-for="${esc(id)}"></div>
 ${checks.length ? `<button class="plain" data-plan="${esc(id)}">Verification plan · ${passedCount(checks)} of ${checks.length} passed →</button>` : ''}
 <div class="subhead">Recent checks</div>
 ${runs.length ? runs.slice(0, 2).map(check).join('') : '<p>No check tied directly to this source revision.</p>'}
 ${runs.length > 2 ? `<details><summary>Previous checks · ${runs.length - 2}</summary>${runs.slice(2, 24).map(check).join('')}</details>` : ''}
 ${attached.length ? `<div class="subhead">Prior files · ${attached.length}</div><ul>${attached.map((file) => `<li>${link(file)}</li>`).join('')}</ul>` : ''}
 <div class="subhead">Depends on</div>${chips(item.deps || item.depends || [])}
 ${related.length ? `<div class="subhead">Used by</div>${chips(related)}` : ''}
 <button class="plain" data-top>↑ Back to coverage</button>`
  window.engineTasks?.refreshLinks()
}
const runLabels = {
  planned: 'Skipped',
  live: 'Last sample',
  replaying: 'Replay sample',
  verified: 'Replayed',
  failed: 'Failed',
  stopped: 'Stopped',
  stale: 'No update',
  unavailable: 'Unreadable',
}
const runTime = (n) => (Number.isFinite(n) ? `${n} ms` : '—')
const buildTag = (source) =>
  source ? `<code title="Frozen build ${esc(source)}">${esc(source.slice(0, 7))}</code>` : ''
function holdLabel(p = {}) {
  if (p.holds)
    return `${fmt(p.holds)} ${p.holds === 1 ? 'hold' : 'holds'}${p.held_s != null ? ' · ' + p.held_s + ' s' : ''}`
  if (p.uninterrupted === true) return 'Uninterrupted'
  if (p.uninterrupted === false) return 'Interrupted'
  return ''
}
function targetLabel(t) {
  if (!t.complete) return t.samples && (t.ms >= 12 || t.lag >= 100) ? 'Sample p99 outside target' : ''
  return t.p99_target_met == null
    ? 'p99 unknown'
    : t.p99_target_met
      ? 'p99 targets met'
      : 'p99 target missed'
}
function timing(t) {
  const pace = t.pacing || {}
  const target = targetLabel(t)
  const hold = holdLabel(pace)
  const mode =
    pace.recover_stalls === true
      ? 'Opt-in holds'
      : pace.recover_stalls === false
        ? 'Holds disabled'
        : ''
  return `<div class="run-verdict">
    ${target ? `<span class="${!t.complete || t.p99_target_met === false ? 'warn' : ''}">${target}</span>` : ''}
    ${hold ? `<span class="${pace.uninterrupted === false ? 'warn' : ''}">${hold}${!t.complete ? ' observed' : ''}</span>` : ''}
    ${mode && !hold ? `<span>${mode}</span>` : ''}
  </div>`
}
function runDiagnostics(t) {
  const pace = t.pacing || {}
  const headroom = (goal, value) => {
    const margin = +(goal - value).toFixed(3)
    return margin > 0 ? `${margin} ms below` : margin < 0 ? `${-margin} ms over` : 'at the limit'
  }
  const measured = t.complete && t.p99_target_met != null && t.ms != null && t.lag != null
  return `<p>${fmt(t.samples)} steps · Peak lag ${runTime(t.peak)}</p>
    ${t.status === 'verified' ? `<p>${fmt(t.verified)} ticks replayed · ${fmt(t.events)} events verified</p>` : '<p>Replay unverified</p>'}
    <p class="note">Targets require simulation p99 below 12 ms and committed lag p99 below 100 ms.</p>
    ${measured ? `<p>Simulation ${headroom(12, t.ms)} · Lag ${headroom(100, t.lag)}</p>` : ''}
    ${pace.recover_stalls === true ? '<p class="note">Opt-in clock holds pause simulation time. Their duration is additional wall time.</p>' : pace.recover_stalls === false ? '<p class="note">Clock holds disabled.</p>' : t.complete ? '<p class="note">No clock-hold report for this build.</p>' : ''}
    ${t.planned_seconds && t.planned_seconds !== t.seconds ? `<p class="warn">Planned window ${clocks(t.planned_seconds)} · Observed ${clocks(t.seconds)}</p>` : ''}`
}
function runHistory(attempts, probe) {
  const stopped = attempts
    .map((a) => {
      const at =
        a.stop_tick != null
          ? `Stopped at tick ${fmt(a.stop_tick)}`
          : a.sample_tick != null
            ? `Last sample at tick ${fmt(a.sample_tick)}`
            : 'No full sample'
      const hold = holdLabel(a.pacing)
      return `<li><div>${link(a.path, a.title)} ${buildTag(a.source)}
      <time datetime="${esc(a.started)}">${esc(a.started.slice(5, 19).replace('T', ' '))}</time></div>
      ${at}${hold ? ' · ' + hold : ''}</li>`
    })
    .join('')
  return `${
    stopped
      ? `<details id="run-stops"><summary>${attempts.length} safety stop${attempts.length === 1 ? '' : 's'} · No replay</summary>
    <p class="note">Separate attempts, newest first. Start times in UTC. Each stopped before verification.</p><ol>${stopped}</ol></details>`
      : ''
  }
    ${
      probe
        ? `<details id="run-probe"><summary>Stall recovery test · ${holdLabel(probe.pacing) || runLabels[probe.status]}</summary>
      <p class="note">${link('evidence/world/stall-recovery.json', clocks(probe.seconds) + ' test')} · ${runLabels[probe.status]} · ${buildTag(probe.source)} · Excluded from totals</p>
      ${timing(probe)}
      <p>Sim p99 ${runTime(probe.ms)} · Lag p99 ${runTime(probe.lag)}</p>${runDiagnostics(probe)}</details>`
        : ''
    }`
}
function runs() {
  const panel = $('runs')
  const intro =
    '<h2>Optional load history</h2><p class="note">Extended soaks skipped by request. Prior samples are outside the verification plan.</p>'
  if (!D.trials.some((t) => t.status !== 'planned') && !D.probe && !D.attempts?.length) {
    panel.innerHTML = intro
    return
  }
  const opened = all('details[open]', panel).map((d) => d.id)
  const focused = document.activeElement
  const live = D.trials.find((t) => ['live', 'replaying'].includes(t.status))
  const active =
    D.trials.find((t) => t.id === trial) ||
    live ||
    D.trials.find((t) => ['failed', 'stale'].includes(t.status)) ||
    D.trials.filter((t) => t.status === 'verified').at(-1) ||
    D.trials[0]
  const attempts = D.attempts || []
  const latest = (t) =>
    t.source || (t.status === 'stopped' && attempts.find((a) => a.id === t.id)?.source)
  const row = (t) => {
    const state = runLabels[t.status]
    const duration = `${clocks(t.elapsed)} of ${clocks(t.seconds)}`
    const label = [t.title, state, duration, targetLabel(t), holdLabel(t.pacing)]
      .filter(Boolean)
      .join(' · ')
    const caution = t.p99_target_met === false || t.pacing?.uninterrupted === false
    const text = t.status === 'live' ? `${clocks(t.elapsed)} / ${clocks(t.seconds)}` : state
    return `<button class="trial ${t.status === 'planned' ? 'idle' : t.status}${caution ? ' caution' : ''}" data-run="${t.id}" aria-pressed="${t.id === active.id}" aria-label="${esc(label)}" title="${esc(label)}"><span class="trial-name">${t.title}</span>${buildTag(latest(t)) || '<span></span>'}<span class="bar"><i style="width:${(100 * t.elapsed) / t.seconds}%"></i></span><span class="run-number">${text}</span></button>`
  }
  const inactive = ['planned', 'stopped', 'unavailable'].includes(active.status)
  const sample = active.complete ? 'Full window' : active.samples ? 'Latest sample' : 'No sample'
  const stopped = attempts.filter((a) => a.id === active.id).length
  const title =
    active.status === 'stopped'
      ? `${active.title} · ${stopped} stopped attempt${stopped === 1 ? '' : 's'}`
      : `${active.title} · ${runLabels[active.status]}`
  panel.innerHTML = `${intro}<p class="note">${D.trials.filter((t) => t.status === 'verified').length} of ${D.trials.length} replayed</p>
    ${D.trials.map(row).join('')}
    ${
      inactive
        ? `<p class="note">${title} · ${clocks(active.seconds)} window</p>`
        : `<div class="stats"><div><small>Sim p99</small><strong>${runTime(active.ms)}</strong></div><div><small>Lag p99</small><strong>${runTime(active.lag)}</strong></div><div><small>Actors</small><strong>${active.actors || '—'}</strong></div></div>
    <p class="note">${title} · ${sample} · ${clocks(active.elapsed)} / ${clocks(active.seconds)}</p>
    ${timing(active)}
    <details id="run-details"><summary>${fmt(active.tick)} ticks · ${active.source ? `Build ${buildTag(active.source)}` : 'Build unknown'}</summary>${runDiagnostics(active)}</details>`
    }
    ${runHistory(attempts, D.probe)}`
  for (const id of opened) if ($(id)) $(id).open = true
  if (focused?.dataset.run)
    panel.querySelector(`[data-run="${focused.dataset.run}"]`)?.focus({ preventScroll: true })
  if (focused?.tagName === 'SUMMARY' && focused.parentElement?.id?.startsWith('run-'))
    $(focused.parentElement.id)?.querySelector('summary')?.focus({ preventScroll: true })
}
function heading(ok = true) {
  $('modCount').textContent = Object.keys(D.modules).length
  $('pkgCount').textContent = D.packages.length
  const rows = D.verification?.checks || []
  $('planCount').parentElement.hidden = !D.verification
  $('planCount').textContent = `${passedCount(rows)}/${rows.length}`
  $('planCount').parentElement.title =
    `Verification plan · ${passedCount(rows)} of ${rows.length} passed`
  $('sourceLabel').innerHTML =
    `<i></i><span class="prefix">${local ? (ok ? 'Live' : 'Paused') : 'Snapshot'} · </span>${esc(D.updated.slice(11, 19))} UTC`
  $('sourceLabel').title = local
    ? 'Progress refreshes every 30 seconds'
    : 'Run ./gravity desk --open for live updates'
  $('sourceLabel').parentElement.classList.toggle('live', local && ok)
  $('refresh').hidden = !local
  $('foot').textContent =
    `${D.updated.replace('T', ' ').replace('Z', ' UTC')}  ·  Workspace ${D.revision.slice(0, 16)}  ·  ${local ? 'Local data · Progress refreshes every 30 seconds' : 'Static copy · Run ./gravity desk --open for live progress'}`
}
function drawProgress() {
  const plan = page === 'verification'
  $('runs').hidden = plan
  $('newRequirement').hidden = plan
  $('checkModule').hidden = !plan
  $('planSummary').hidden = !plan
  if (plan) {
    const rows = D.verification?.checks || []
    $('eyebrow').textContent =
      `${passedCount(rows)} of ${rows.length} passed  /  ${Object.keys(D.modules).length} modules`
    $('mainTitle').textContent = 'Verification plan'
    $('query').placeholder = 'Search checks…'
    $('definition').textContent =
      'Changed includes different sources, commands or scopes. Empty test runs count as failed. Pending means no named receipt yet. Copy a command to run it in your terminal.'
    planSummary()
    grid()
    return
  }
  const overview = page === 'modules'
  $('eyebrow').textContent = overview
    ? `${Object.values(D.modules).filter((i) => i.kind === 'crate').length} crates  /  ${Object.values(D.modules).filter((i) => i.kind === 'app').length} apps`
    : 'Engine specification  /  7 gates'
  $('mainTitle').textContent = overview ? 'Module coverage' : 'Work packages'
  $('query').placeholder = overview ? 'Search modules…' : 'Search packages…'
  $('definition').textContent = overview
    ? 'Current means a linked check passed on this source and its dependencies. A group pass covers the named command. Recheck marks changed inputs. Source only means there is no linked check yet.'
    : 'The badge tracks checks explicitly linked to a package. The boxes count modules with a current pass. Each package still needs a full acceptance review. Prior files may come from earlier builds.'
  grid()
  runs()
}
let refreshing = false
async function refresh() {
  if (!local || refreshing) return
  refreshing = true
  try {
    const response = await fetch('/api/progress', {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw Error()
    const updated = await response.json()
    if (updated.format !== 1) throw Error()
    D = updated
    heading()
    if (page !== 'requirements' && page !== 'tasks') {
      const keep = all('#detail details[open]').map((d) => d.closest('.panel')?.id)
      const scroll = window.scrollY
      drawProgress()
      for (const panel of keep) {
        const el = $(panel)?.querySelector('details')
        if (el) el.open = true
      }
      window.scrollTo(0, scroll)
    }
  } catch {
    heading(false)
  } finally {
    refreshing = false
  }
}
$('query').oninput = grid
$('checkModule').onchange = grid
$('refresh').onclick = refresh
document.addEventListener('click', (e) => {
  const el = e.target.closest('button')
  if (!el) return
  const d = el.dataset
  if (d.tab) view(d.tab)
  if (d.id) select(d.id)
  if (d.jump) jump(d.jump)
  if (el.id === 'copyRerun') copyCommand()
  if (d.plan) {
    view('verification')
    $(mod(d.plan) ? 'checkModule' : 'query').value = d.plan
    grid()
    window.scrollTo(0, 0)
  }
  if (d.goNote) {
    clearFilter()
    view('requirements')
    choose(d.goNote)
  }
  if (d.note) create('root', d.note)
  if (d.run) {
    trial = d.run
    runs()
    if ($('run-stops') && D.trials.find((t) => t.id === trial)?.status === 'stopped')
      $('run-stops').open = true
  }
  if (d.filter) {
    filter = d.filter
    grid()
  }
  if ('reset' in d) {
    filter = 'all'
    $('query').value = ''
    $('checkModule').value = ''
    grid()
  }
  if ('top' in d) window.scrollTo(0, 0)
})

// Drafts and notes stay separate from the engine evidence object.
const statuses = ['idea', 'planned', 'active', 'done']
const notebook = 'gravity.desk.requirements.v1'
let tree = { revision: 'empty', roots: [] }
let selectedNote = null,
  loaded = false,
  saving = false,
  dirty = false,
  blocked = false,
  saveTimer,
  change = 0
let undo = [],
  undoBytes = 0,
  lastKey = '',
  lastEdit = 0,
  collapsed = new Set()
const emptyTree = () => ({ revision: 'empty', roots: [] })
const byteSize = (s) => new TextEncoder().encode(s).length
function validate(t) {
  const ids = new Set()
  if (!t || typeof t.revision !== 'string') throw Error('A revision and roots array are required.')
  const ok = (value, limit, multi = false) =>
    typeof value === 'string' &&
    value.length <= limit &&
    (multi || value.trim()) &&
    !(multi ? /[\0-\x08\x0b\x0c\x0e-\x1f]/ : /[\0-\x1f]/).test(value)
  function walk(nodes, depth) {
    if (!Array.isArray(nodes) || (nodes.length && depth > 32)) throw Error('Use up to 32 levels.')
    for (const n of nodes) {
      if (!n || typeof n.id !== 'string' || !/^[\w-]{1,80}$/.test(n.id) || ids.has(n.id))
        throw Error('Each note needs a unique, valid ID.')
      if (
        Object.keys(n).sort().join(',') !== 'children,id,links,notes,status,title' ||
        !ok(n.title, 240) ||
        !ok(n.notes, 32768, true) ||
        !statuses.includes(n.status)
      )
        throw Error('A note has an invalid title, text or status.')
      if (
        !Array.isArray(n.links) ||
        n.links.length > 64 ||
        new Set(n.links).size !== n.links.length ||
        !n.links.every((l) => ok(l, 128))
      )
        throw Error('Use up to 64 unique links.')
      ids.add(n.id)
      if (ids.size > 4096) throw Error('Up to 4,096 requirements can be stored.')
      walk(n.children, depth + 1)
    }
  }
  walk(t.roots, 1)
  if (byteSize(JSON.stringify(t)) > 4194304)
    throw Error('The tree exceeds 4 MiB. Export or shorten your notes.')
  return t
}
function walk(nodes = tree.roots, parent = null, depth = 1, list = []) {
  nodes.forEach((node, index) => {
    const row = { node, parent, depth, index, nodes }
    list.push(row)
    walk(node.children, row, depth + 1, list)
  })
  return list
}
const treeLinks = (id) =>
  walk()
    .filter((r) => r.node.links.includes(id))
    .map((r) => r.node)
const row = (id) => walk().find((r) => r.node.id === id)
const newId = () => crypto.randomUUID()
function saveState(label, ok = false) {
  $('saving').innerHTML = `<i class="save-dot ${ok ? 'saved' : ''}"></i>${esc(label)}`
}
function conflict(message, isConflict = false) {
  blocked = true
  $('conflict').hidden = false
  $('conflict').innerHTML =
    `<p>${esc(message)}</p><div class="tools">${dirty ? '<button id="keepCopy">Export this draft</button>' : ''}<button id="reloadNotes">${isConflict ? 'Load other version' : dirty ? 'Discard draft and reload' : 'Reload'}</button></div>`
  if ($('keepCopy')) $('keepCopy').onclick = () => download()
  $('reloadNotes').onclick = async () => {
    if (
      dirty &&
      !(await ask(
        'Reload the saved tree?',
        'This discards your unsaved draft. Export a copy first if you need to keep it.',
        'Reload',
      ))
    )
      return
    await loadNotes(true)
  }
  saveState('Attention needed')
}
async function loadNotes(force = false) {
  try {
    let next
    if (local) {
      const r = await fetch('/api/requirements', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      if (!r.ok) throw Error('The local tree could not be read.')
      next = await r.json()
    } else next = JSON.parse(localStorage.getItem(notebook) || 'null') || emptyTree()
    if (
      !force &&
      loaded &&
      ($('dialog').open || saving || dirty || blocked || next.revision === tree.revision)
    )
      return
    tree = validate(next)
    dirty = false
    blocked = false
    loaded = true
    undo = []
    undoBytes = 0
    lastKey = ''
    $('conflict').hidden = true
    saveState(local ? 'Saved locally' : 'Saved in this browser', true)
    if (page === 'requirements') drawTree()
    else if (page === 'tasks') window.engineTasks?.requirementUpdate()
    else detail()
    updateCounts()
  } catch (error) {
    if (!loaded || force) conflict(error.message)
  }
}
async function saveNotes() {
  if (!loaded || saving || !dirty || blocked) return
  saving = true
  const sent = change
  saveState('Saving…')
  try {
    const sentBody = JSON.stringify(validate(tree))
    if (local) {
      const r = await fetch('/api/requirements', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: sentBody,
        signal: AbortSignal.timeout(10000),
      })
      const result = await r.json()
      if (r.status === 409) {
        conflict(
          'Another session changed the tree. Your draft is still here. Export it before loading the saved version.',
          true,
        )
        return
      }
      if (!r.ok) throw Error(result.error || 'Save failed')
      tree.revision = validate(result).revision
    } else {
      const saved = JSON.parse(localStorage.getItem(notebook) || 'null')
      if ((saved?.revision || 'empty') !== tree.revision) {
        conflict('Another tab changed the tree. Export this draft and reload the saved version.', true)
        return
      }
      const next = newId()
      localStorage.setItem(notebook, JSON.stringify({ ...tree, revision: next }))
      tree.revision = next
    }
    dirty = change !== sent
    saveState(dirty ? 'Unsaved changes' : local ? 'Saved locally' : 'Saved in this browser', !dirty)
    $('conflict').hidden = true
  } catch (error) {
    $('conflict').hidden = false
    $('conflict').innerHTML =
      `<p>Unsaved changes. ${esc(error.message)}</p><button id="retrySave">Try again</button>`
    $('retrySave').onclick = saveNotes
    saveState('Unsaved changes')
  } finally {
    saving = false
    if (sent !== change && !blocked) schedule()
  }
}
function schedule() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveNotes, 350)
  if (!blocked && !saving) saveState('Unsaved changes')
}
function changed() {
  change++
  dirty = true
  schedule()
  updateCounts()
}
function memo(key = '') {
  const now = Date.now()
  if (!key || key !== lastKey || now - lastEdit > 1500) {
    const raw = JSON.stringify(tree.roots)
    undo.push([raw, selectedNote])
    undoBytes += raw.length
    while (undo.length > 40 || undoBytes > 12 * 1024 * 1024) undoBytes -= undo.shift()[0].length
  }
  lastKey = key
  lastEdit = now
}
function undoLast() {
  const saved = undo.pop()
  if (!saved) return
  undoBytes -= saved[0].length
  lastKey = ''
  tree.roots = JSON.parse(saved[0])
  selectedNote = saved[1]
  changed()
  clearFilter()
  drawTree()
}
function updateCounts() {
  $('reqCount').textContent = fmt(walk().length)
  $('undo').disabled = !undo.length
  $('addRoot').disabled = !loaded
  $('newRequirement').disabled = !loaded
}
function clearFilter() {
  $('findNote').value = ''
  $('filterStatus').value = ''
}
function choose(id, focus = false) {
  selectedNote = id
  for (let r = row(id)?.parent; r; r = r.parent) collapsed.delete(r.node.id)
  drawTree()
  if (focus && $('title')) {
    $('title').focus()
    $('title').select()
  }
}
function create(where = 'root', linkId = '', anchor = selectedNote) {
  if (!loaded) {
    toast('Wait for the requirements tree to load.')
    return
  }
  if (walk().length >= 4096) {
    toast('This tree contains 4,096 entries.')
    return
  }
  const r = row(anchor)
  if (where === 'child' && r?.depth >= 32) {
    toast('This branch already has 32 levels.')
    return
  }
  memo()
  const n = {
    id: newId(),
    title: 'Untitled requirement',
    notes: '',
    status: 'idea',
    links: linkId ? [linkId] : [],
    children: [],
  }
  if (where === 'child' && r) {
    r.node.children.push(n)
    collapsed.delete(r.node.id)
  } else if (where === 'sibling' && r) r.nodes.splice(r.index + 1, 0, n)
  else tree.roots.push(n)
  clearFilter()
  changed()
  if (page !== 'requirements') view('requirements')
  choose(n.id, true)
}
function move(kind) {
  const r = row(selectedNote)
  if (!r) return
  const { nodes, index, parent, node } = r
  const prev = nodes[index - 1]
  if (kind === 'indent' && prev) {
    if (walk([node], null, r.depth).some((ref) => ref.depth >= 32)) {
      toast('This would exceed 32 levels.')
      return
    }
    memo()
    nodes.splice(index, 1)
    prev.children.push(node)
    collapsed.delete(prev.id)
  } else if (kind === 'outdent' && parent) {
    memo()
    nodes.splice(index, 1)
    parent.nodes.splice(parent.index + 1, 0, node)
  } else if ((kind === 'up' && prev) || (kind === 'down' && nodes[index + 1])) {
    memo()
    nodes.splice(index, 1)
    nodes.splice(index + (kind === 'up' ? -1 : 1), 0, node)
  } else return
  changed()
  clearFilter()
  choose(node.id)
}
async function removeNote() {
  const r = row(selectedNote)
  if (!r) return
  const count = walk([r.node]).length
  if (
    !(await ask(
      'Delete this branch?',
      `“${r.node.title}”${count > 1 ? ` and ${count - 1} nested requirements` : ''} will be removed. You can undo this change.`,
      'Delete',
    ))
  )
    return
  memo()
  r.nodes.splice(r.index, 1)
  selectedNote = (r.nodes[r.index] || r.nodes[r.index - 1] || r.parent?.node)?.id
  changed()
  drawTree()
}
function drawRows() {
  const q = $('findNote').value.trim().toLowerCase(),
    state = $('filterStatus').value
  const visible = new Set(),
    matches = new Set(),
    rows = walk()
  for (const r of rows) {
    const n = r.node
    if (
      (!q || [n.title, n.notes, ...n.links].join(' ').toLowerCase().includes(q)) &&
      (!state || n.status === state)
    ) {
      matches.add(n.id)
      for (let branch = r; branch; branch = branch.parent) visible.add(branch.node.id)
    }
  }
  const searching = q || state
  $('treeHeader').innerHTML =
    `<small>${searching ? fmt(matches.size) + ' matches' : fmt(rows.length) + ' requirements'} · ${rows.filter((r) => r.node.status === 'done').length} done</small><div><button class="plain" id="expand">Expand all</button><button class="plain" id="collapse">Collapse all</button></div>`
  $('expand').onclick = () => {
    collapsed.clear()
    drawRows()
  }
  $('collapse').onclick = () => {
    clearFilter()
    collapsed = new Set(rows.filter((r) => r.node.children.length).map((r) => r.node.id))
    drawRows()
  }
  const render = (nodes) =>
    `<ul>${nodes
      .filter((n) => visible.has(n.id))
      .map((n) => {
        const has = n.children.length > 0,
          show = has && (!collapsed.has(n.id) || searching)
        const label = esc(n.title)
        return `<li><div class="branch ${matches.has(n.id) ? '' : 'context'}" data-active="${selectedNote === n.id}">
  ${has ? `<button class="icon" data-fold="${n.id}" aria-label="${show ? 'Collapse' : 'Expand'} ${label}" aria-expanded="${!!show}" ${searching ? 'disabled' : ''}>${show ? '▾' : '▸'}</button>` : '<span class="spacer"></span>'}
  <button class="node" data-node="${n.id}" aria-current="${selectedNote === n.id}" title="${label}">${mark(n.status)}<span>${label}</span><small class="state ${n.status}">${cap(n.status)}</small></button>
  <button class="icon plus" data-add="${n.id}" title="Add child" aria-label="Add child to ${label}">+</button>
  </div>${show ? render(n.children) : ''}</li>`
      })
      .join('')}</ul>`
  $('tree').innerHTML = visible.size
    ? render(tree.roots)
    : rows.length
      ? '<div class="empty-row">No matching requirements.<br><button id="clear">Clear filters</button></div>'
      : '<div class="empty-row"><h2>Start a requirements tree</h2><p>Add a top-level idea, then break it into smaller tasks.</p><button class="primary" id="first">+ Add first requirement</button></div>'
  if ($('first')) $('first').onclick = () => create()
  if ($('clear'))
    $('clear').onclick = () => {
      clearFilter()
      drawRows()
    }
}
function drawTree() {
  updateCounts()
  if (!loaded) {
    $('editor').innerHTML = '<p>Waiting for the local tree.</p>'
    return
  }
  if (!row(selectedNote)) selectedNote = tree.roots[0]?.id || null
  drawRows()
  const r = row(selectedNote)
  if (!r) {
    $('editor').innerHTML =
      '<h2>Details</h2><p class="empty-hint">Choose a requirement to edit its notes, status and links. You can also add one from any module or work package.</p>'
    return
  }
  const n = r.node
  const lineage = []
  for (let p = r.parent; p; p = p.parent) lineage.unshift(p.node)
  const available = [...Object.keys(D.modules), ...D.packages.map((g) => g.id)].filter(
    (id) => !n.links.includes(id),
  )
  $('editor').innerHTML =
    `<div class="spread"><h2>Requirement</h2><button class="plain" id="remove">Delete</button></div>
 <p class="note ancestry">${lineage.map((x) => `<button class="plain" data-parent="${x.id}">${esc(x.title)}</button> / `).join('')}Level ${r.depth}</p>
 <label>Title<input id="title" maxlength="240" value="${esc(n.title)}" autocomplete="off"></label>
 <div class="tools"><select id="status" aria-label="Status">${statuses.map((s) => `<option value="${s}" ${n.status === s ? 'selected' : ''}>${cap(s)}</option>`).join('')}</select><button class="primary" id="child">+ Add child</button><button id="sibling">+ Sibling</button></div>
 <label>Notes<textarea id="notes" rows="6" maxlength="32768" placeholder="Describe the outcome and how to check it…"></textarea></label>
 <div class="subhead">Linked modules &amp; work packages</div>
 <div class="chips">${n.links.map((id, i) => `<button data-unlink="${i}" title="Remove link" aria-label="Remove ${esc(id)} link">${esc(id)} ×</button>`).join('')}</div>
 <select aria-label="Link module or work package" id="link" ${n.links.length >= 64 ? 'disabled' : ''}><option value="">+ Link module or work package…</option>${available.map((id) => `<option value="${esc(id)}">${esc(pkg(id) ? id + ' · ' + pkg(id).title : mod(id).package)}</option>`).join('')}</select>
 <div data-assignments="requirement" data-for="${esc(n.id)}"></div>
 <div class="subhead">Move branch</div><div class="tools">
 <button data-move="up" ${r.index === 0 ? 'disabled' : ''}>↑ Up</button>
 <button data-move="down" ${r.index + 1 === r.nodes.length ? 'disabled' : ''}>↓ Down</button>
 <button data-move="outdent" ${r.parent ? '' : 'disabled'}>← Outdent</button>
 <button data-move="indent" ${r.index === 0 ? 'disabled' : ''}>→ Indent</button>
 </div>`
  window.engineTasks?.refreshLinks()
  $('notes').value = n.notes
  $('child').onclick = () => create('child')
  $('sibling').onclick = () => create('sibling')
  $('remove').onclick = removeNote
  $('title').oninput = (e) => {
    const value = e.target.value.trim()
    if (value && value !== n.title) {
      memo(n.id + '-title')
      n.title = value
      changed()
      const btn = $('tree').querySelector(`[data-node="${n.id}"]`)
      if (btn) {
        btn.title = value
        btn.querySelector('span:not(.mark)').textContent = value
      }
    }
  }
  $('title').onblur = () => {
    if ($('title')) $('title').value = n.title
  }
  $('title').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      create(e.ctrlKey || e.metaKey ? 'child' : 'sibling')
    }
  }
  $('notes').oninput = (e) => {
    memo(n.id + '-notes')
    n.notes = e.target.value
    changed()
  }
  $('status').onchange = (e) => {
    memo()
    n.status = e.target.value
    changed()
    drawRows()
  }
  $('link').onchange = (e) => {
    if (e.target.value) {
      memo()
      n.links.push(e.target.value)
      changed()
      drawTree()
    }
  }
  all('[data-unlink]').forEach(
    (b) =>
      (b.onclick = () => {
        memo()
        n.links.splice(+b.dataset.unlink, 1)
        changed()
        drawTree()
      }),
  )
  all('[data-move]').forEach((b) => (b.onclick = () => move(b.dataset.move)))
  all('[data-parent]').forEach((b) => (b.onclick = () => choose(b.dataset.parent)))
}
$('tree').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const { fold, node, add } = b.dataset
  if (fold) {
    collapsed.has(fold) ? collapsed.delete(fold) : collapsed.add(fold)
    drawRows()
  }
  if (node) {
    choose(node)
    if (innerWidth > 800) $('title').focus({ preventScroll: true })
    else $('editor').scrollIntoView()
  }
  if (add) create('child', '', add)
})
$('tree').addEventListener('keydown', (e) => {
  const id = e.target.dataset.node
  if (!id || !e.key.startsWith('Arrow')) return
  e.preventDefault()
  const cells = all('[data-node]', $('tree')),
    i = cells.indexOf(e.target),
    r = row(id)
  let next = id
  if (e.key === 'ArrowUp') next = cells[i - 1]?.dataset.node || id
  if (e.key === 'ArrowDown') next = cells[i + 1]?.dataset.node || id
  if (e.key === 'ArrowRight') {
    if (collapsed.has(id)) collapsed.delete(id)
    else next = r.node.children[0]?.id || id
  }
  if (e.key === 'ArrowLeft') {
    if (!collapsed.has(id) && r.node.children.length) collapsed.add(id)
    else next = r.parent?.node.id || id
  }
  choose(next)
  $('tree').querySelector(`[data-node="${next}"]`)?.focus()
})
$('findNote').oninput = drawRows
$('filterStatus').onchange = drawRows
$('newRequirement').onclick = () => create()
$('addRoot').onclick = () => create()
$('undo').onclick = undoLast
function download(md = false) {
  if (local && !dirty && loaded && !blocked) {
    const a = document.createElement('a')
    a.href = '/api/requirements.' + (md ? 'md' : 'json')
    a.download = 'gravity-requirements.' + (md ? 'md' : 'json')
    a.click()
    return
  }
  const text = md
    ? [
        '# Gravity requirements',
        '',
        ...walk().map(({ node: n, depth: d }) => {
          const indent = '    '.repeat(d - 1)
          return `${indent}- [${n.status === 'done' ? 'x' : ' '}] ${n.title} (${[n.status, ...n.links].join(', ')})${
            n.notes
              ? '\n' +
                n.notes
                  .split('\n')
                  .map((s) => indent + '    ' + s)
                  .join('\n')
              : ''
          }`
        }),
      ].join('\n')
    : JSON.stringify(tree)
  const url = URL.createObjectURL(new Blob([text], { type: md ? 'text/markdown' : 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'gravity-requirements.' + (md ? 'md' : 'json')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
$('export').onclick = () => download()
$('markdown').onclick = () => download(true)
$('import').onclick = () => $('upload').click()
$('upload').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || !loaded) return
  try {
    if (file.size > 4194304) throw Error('Imports are limited to 4 MiB.')
    const incoming = JSON.parse(await file.text())
    const candidate = validate({ revision: tree.revision, roots: incoming.roots })
    const count = walk(candidate.roots).length
    if (
      !(await ask(
        'Import a requirements tree?',
        `Replace all ${walk().length} current requirements with ${count} from this file? You can undo this change.`,
        'Import',
      ))
    )
      return
    memo()
    tree.roots = candidate.roots
    selectedNote = null
    collapsed.clear()
    clearFilter()
    changed()
    drawTree()
  } catch (error) {
    toast(error.message)
  }
}
$('location').innerHTML = local
  ? 'Private to this workspace · <code>.local/requirements/tree.json</code>'
  : 'Browser copy only. Run <code>./gravity desk --open</code> to edit the <a rel="noopener" target="_blank" href="http://127.0.0.1:8794/#requirements">live tree ↗</a>. Transfer drafts with Export JSON and Import.'
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
window.addEventListener('storage', (e) => {
  if (!local && e.key === notebook) loadNotes()
})
window.addEventListener('hashchange', () => {
  const tab = location.hash.slice(1)
  if (['modules', 'packages', 'verification', 'requirements'].includes(tab)) view(tab)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveNotes()
  else if (local) refresh()
})
heading()
updateCounts()
window.initialTaskId = /^#tasks\/(T[0-9]+)$/.exec(location.hash)?.[1]
view(
  window.initialTaskId
    ? 'tasks'
    : ['modules', 'packages', 'verification', 'requirements', 'tasks'].includes(location.hash.slice(1))
      ? location.hash.slice(1)
      : 'modules',
)
loadNotes()
if (local)
  setInterval(() => {
    if (!document.hidden) {
      refresh()
      if (!document.activeElement?.closest('#editor') && !$('dialog').open) loadNotes()
    }
  }, 30000)
