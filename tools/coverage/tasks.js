// Tasks are private and live. Only the chosen agent name is stored in this browser.
// Keep dialogs mounted across progress refreshes and server-side lease changes.
;(function installTaskBoard() {
  if (!local || location.hostname !== '127.0.0.1') return
  const identityKey = 'gravity.desk.actor.v1'
  const actorPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
  const tones = {
    ready: 'recorded',
    claimed: 'active',
    blocked: 'failed',
    review: 'planned',
    done: 'done',
    waiting: 'idle',
  }
  const statusNames = {
    ready: 'Available',
    claimed: 'Claimed',
    blocked: 'Blocked',
    review: 'In review',
    done: 'Done',
    waiting: 'Waiting',
  }
  const priorities = ['', 'High', 'Normal', 'Low']
  const events = {
    create: 'Created',
    edit: 'Edited',
    next: 'Claimed',
    claim: 'Claimed',
    assign: 'Assigned',
    release: 'Released',
    block: 'Blocked',
    resume: 'Resumed',
    note: 'Added a note',
    heartbeat: 'Checked in',
    submit: 'Requested review',
    'take-review': 'Took review',
    'next-review': 'Took next review',
    'assign-review': 'Assigned review',
    'release-review': 'Released review',
    approve: 'Approved',
    reopen: 'Reopened',
  }
  const headings = {
    create: 'New task',
    edit: 'Edit task',
    assign: 'Assign task',
    release: 'Release task',
    block: 'Block task',
    note: 'Add a note',
    submit: 'Submit for review',
    'assign-review': 'Assign reviewer',
    'release-review': 'Release review',
    approve: 'Approve task',
    reopen: 'Reopen task',
  }
  const submitLabels = {
    create: 'Create task',
    edit: 'Save changes',
    assign: 'Assign',
    release: 'Release',
    block: 'Block task',
    note: 'Post note',
    submit: 'Submit for review',
    'assign-review': 'Assign reviewer',
    'release-review': 'Release review',
    approve: 'Approve',
    reopen: 'Reopen',
  }
  const symbols = {
    ready: '<circle cx="8" cy="8" r="6.4"/>',
    claimed:
      '<circle cx="8" cy="8" r="6.4"/><path fill="currentColor" stroke="none" d="M8 3.6a4.4 4.4 0 0 1 0 8.8Z"/>',
    waiting: '<circle cx="8" cy="8" r="6.4" stroke-dasharray="2 3"/><path d="M8 5v3l2 1"/>',
    blocked: '<circle cx="8" cy="8" r="6.4"/><path d="M4 4l8 8"/>',
    review: '<path d="M1 8q7-10 14 0Q8 18 1 8Z"/><circle cx="8" cy="8" r="2"/>',
    done: '<circle cx="8" cy="8" r="6.4"/><path d="m4.8 8.2 2.2 2.2L11.5 6"/>',
  }
  const symbol = (s) =>
    `<span class="task-symbol ${esc(tones[s])}" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">${symbols[s] || ''}</svg></span>`
  const stateOf = (t) => (t.status === 'ready' && !t.available ? 'waiting' : t.status)
  const reviewable = (t) => t.status === 'review' && typeof t.reviewer === 'string'
  const stateLabel = (t) => (reviewable(t) && !t.reviewer ? 'Needs review' : statusNames[stateOf(t)])
  const reviewerText = (t) =>
    t.reviewer ? `${t.status === 'done' ? 'Approved by' : 'Reviewer'} ${t.reviewer}` : ''
  const responsibility = (t) => [t.owner || 'Unassigned', reviewerText(t)].filter(Boolean).join(' · ')
  const badge = (t) =>
    `<span class="task-badge ${esc(tones[stateOf(t)])}">${symbol(stateOf(t))}${esc(stateLabel(t))}</span>`
  const touched = (at) => {
    const d = new Date(at)
    if (Number.isNaN(+d)) return ''
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }
  const compact = (s, n = 90) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
  const tasks = $('tasks')
  const getRoute = () => /^#tasks\/(T[0-9]+)$/.exec(location.hash)?.[1]
  let selectedId = window.initialTaskId || getRoute() || null
  let byId = new Map(),
    entries = [],
    state = null,
    activeFilter = 'open',
    busy = false,
    requestNo = 0
  let form = null,
    failed = false,
    syncing = false
  tasks.innerHTML = `<div class="heading"><div><p class="eyebrow" id="taskSync" role="status">Connecting</p><h1>Task board</h1></div>
 <div class="tools">
 <div id="taskActors"><label for="taskActor">Your name</label><input id="taskActor" type="text" autocomplete="off" spellcheck="false" maxlength="64" placeholder="e.g. orbit-1" title="Local name for this tab. Use a unique name for each person or agent."></div>
 <button id="copyKickoff" disabled>Copy kickoff</button><button id="claimNext" disabled>Claim next</button><button id="nextReview" hidden>Take next review</button>
 <button class="primary" id="addTask" disabled>+ New task</button></div></div>
 <div role="alert" id="taskWarning" hidden></div>
 <div class="board-grid">
 <section class="panel" id="taskBoard" aria-label="Task list">
 <div class="filters" id="taskFilters" aria-label="Task filters"></div>
 <div id="taskSort"><input id="findTask" type="search" autocomplete="off" aria-label="Search tasks" placeholder="Search task, owner, reviewer or path…">
 <select id="taskOrder" aria-label="Sort tasks"><option value="priority">By priority</option><option value="recent">Last updated</option><option value="owner">By owner</option></select></div>
 <div id="taskRows"><div class="empty-row">Loading assignments…</div></div>
 </section>
 <section class="panel" id="taskInspector" aria-label="Selected task"><p>Choose a task to inspect its scope and handoff.</p></section>
 </div>
 <p class="footnote" id="taskFoot"></p>`
  const dialog = document.createElement('dialog')
  dialog.id = 'taskDialog'
  dialog.setAttribute('aria-labelledby', 'taskDialogTitle')
  document.body.append(dialog)
  const actorField = $('taskActor')
  try {
    actorField.value = localStorage.getItem(identityKey) || ''
  } catch {}
  const self = () => actorField.value.trim()
  const sourceTitle = (id) => pkg(id)?.title || mod(id)?.package || id
  const label = (t) => `${t.id} · ${t.title}`
  function remember(name) {
    actorField.value = name
    try {
      if (name) localStorage.setItem(identityKey, name)
      else localStorage.removeItem(identityKey)
    } catch {}
  }
  function nameOK(name) {
    if (actorPattern.test(name)) return true
    toast(
      'Enter a short name starting with a letter or number. Use letters, digits, dots, underscores and hyphens.',
    )
    actorField.focus()
    return false
  }
  function entriesFor(id, kind) {
    return entries.filter((t) =>
      kind === 'requirement' ? t.requirements.includes(id) : t.links.includes(id),
    )
  }
  function refreshLinks() {
    if (!state) return
    for (const slot of all('[data-assignments]')) {
      const id = slot.dataset.for,
        kind = slot.dataset.assignments
      const list = entriesFor(id, kind).sort(
        (a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.priority - b.priority,
      )
      const snippets = list.map(
        (t) =>
          `<button class="task-ref" data-task-select="${esc(t.id)}">${symbol(stateOf(t))}<span>${esc(compact(label(t), 66))}<small>${esc(stateLabel(t))} · ${esc(responsibility(t))}${t.stale ? ' · Check-in overdue' : ''}</small></span></button>`,
      )
      const markup = `<div class="spread"><div class="subhead">Tasks${list.length ? ' · ' + list.length : ''}</div><button class="plain" data-task-create="${esc(id)}" data-task-kind="${esc(kind)}">+ New task</button></div>
   ${snippets.slice(0, 3).join('')}${snippets.length > 3 ? `<details><summary>${snippets.length - 3} more tasks</summary>${snippets.slice(3).join('')}</details>` : ''}`
      if (slot.innerHTML !== markup) slot.innerHTML = markup
    }
  }
  function can(t, action) {
    if (!t) return false
    const mine = self() === t.owner && !!t.owner
    const reviewing = reviewable(t) && !!t.reviewer && t.reviewer === self()
    switch (action) {
      case 'claim':
        return t.status === 'ready' && t.available
      case 'assign':
        return ['ready', 'claimed', 'blocked'].includes(t.status)
      case 'note':
        return true
      case 'edit':
        return (t.status === 'ready' && !t.owner) || (mine && ['claimed', 'blocked'].includes(t.status))
      case 'release':
        return mine && ['claimed', 'blocked'].includes(t.status)
      case 'heartbeat':
        return reviewing || (mine && ['claimed', 'blocked'].includes(t.status))
      case 'block':
      case 'submit':
        return mine && t.status === 'claimed'
      case 'resume':
        return mine && t.status === 'blocked'
      case 'take-review':
        return reviewable(t) && !mine && !t.reviewer
      case 'release-review':
        return reviewing
      case 'assign-review':
        return reviewable(t)
      case 'approve':
        return !mine && t.status === 'review' && (!t.reviewer || reviewing)
      case 'reopen':
        return t.status === 'done' || (t.status === 'review' && (!t.reviewer || reviewing))
      default:
        return false
    }
  }
  function taskAction(t, op, title, primary = false) {
    return can(t, op)
      ? `<button data-task-action="${op}" data-task-id="${esc(t.id)}" data-version="${t.version}" class="${primary ? 'primary' : ''}" ${busy ? 'disabled' : ''}>${esc(title)}</button>`
      : ''
  }
  function taskButtons(t) {
    const a = (op, title, primary = false) => taskAction(t, op, title, primary)
    const activeOwner = t.owner === self() && ['claimed', 'blocked'].includes(t.status)
    const main = [
      a('claim', 'Claim task', true),
      a('submit', 'Submit for review', true),
      a('resume', 'Resume', true),
      a('approve', 'Approve', !!t.reviewer),
      a('reopen', t.status === 'review' ? 'Request changes' : 'Reopen'),
      a('note', 'Add note'),
      a('heartbeat', 'Check in'),
    ].join('')
    const secondary = [
      a('assign', t.owner ? 'Reassign' : 'Assign'),
      a('edit', 'Edit'),
      a('block', 'Block'),
      a('release', 'Release'),
    ].join('')
    return activeOwner
      ? '<div class="task-action-group">' +
          main +
          '</div><div class="task-action-group">' +
          secondary +
          '</div>'
      : main + secondary
  }
  function reviewControls(t) {
    if (!reviewable(t)) return ''
    const take = taskAction(t, 'take-review', 'Take review', true)
    const assign = taskAction(
      t,
      'assign-review',
      t.reviewer ? 'Reassign review' : 'Assign reviewer',
      !t.reviewer && !take,
    )
    const release = taskAction(t, 'release-review', 'Release review')
    return `<div class="review-controls">
      <span>Reviewer <strong>${esc(t.reviewer || 'Unassigned')}</strong></span>
      <div class="task-action">${take}${release}${assign}</div>
    </div>`
  }
  function assignmentTarget(event) {
    if (event.owner && ['assign', 'create'].includes(event.action)) return ' to ' + event.owner
    if (event.reviewer && ['submit', 'assign-review'].includes(event.action))
      return ' · ' + event.reviewer
    return ''
  }
  function renderHistory(t) {
    // Keep the current submission visible through reviewer handoffs and check-ins.
    const submission = t.status === 'review' ? t.history.find((h) => h.action === 'submit') : null
    const proof = (h) =>
      h.evidence?.length ? `<div class="proof-list">${h.evidence.map(evidence).join('')}</div>` : ''
    const items = t.history.map(
      (
        h,
      ) => `<li><div class="event"><b>${esc(h.actor)}</b><span>${esc(events[h.action] || cap(h.action))}${esc(assignmentTarget(h))}</span>
  <time title="${esc(h.at)}" datetime="${esc(h.at)}">${esc(touched(h.at))}</time></div>${h !== submission && h.note ? `<p>${esc(h.note)}</p>` : ''}
  ${h !== submission ? proof(h) : ''}</li>`,
    )
    const submitted = submission
      ? `<div class="task-area task-submission"><h3>Submitted evidence</h3><p class="task-detail-copy">${esc(submission.note)}</p>${proof(submission)}</div>`
      : ''
    return (
      submitted +
      `<div class="task-area"><h3>Activity</h3><ol class="task-history">${items.slice(0, 4).join('')}</ol>${items.length > 4 ? `<details><summary>Earlier activity · ${items.length - 4}</summary><ol class="task-history">${items.slice(4).join('')}</ol></details>` : ''}</div>`
    )
  }
  function evidence(ref) {
    const path = ref.replace(/^\.\//, '')
    if (
      /^(evidence\/|apps\/web\/artifacts\/)[\w.\/-]+\.(json|log|txt|ndjson|md|png)$/.test(path) &&
      !path.split('/').some((p) => !p || p.startsWith('.'))
    ) {
      return link(path, path)
    }
    return `<code>${esc(ref)}</code>`
  }
  function taskConnections(t) {
    const deps = t.requires.map((id) => byId.get(id)).filter(Boolean)
    const dependents = entries.filter((x) => x.requires.includes(t.id))
    const reqs = t.requirements.map((id) => {
      const n = row(id)?.node
      return n
        ? `<button data-go-note="${esc(id)}">${esc(compact(n.title, 70))}</button>`
        : `<span class="chip">${loaded ? 'Missing requirement' : 'Requirement'} · ${esc(id)}</span>`
    })
    const list = (items) =>
      items
        .map(
          (x) =>
            `<button data-task-select="${esc(x.id)}">${symbol(stateOf(x))}${esc(compact(label(x), 58))}</button>`,
        )
        .join('')
    const group = (title, body) =>
      body ? `<div class="subhead">${title}</div><div class="chips">${body}</div>` : ''
    return [
      group('Requirements', reqs.join('')),
      group(
        'Linked work',
        t.links
          .map((id) =>
            mod(id) || pkg(id)
              ? `<button data-jump="${esc(id)}" title="${esc(sourceTitle(id))}">${esc(id)}</button>`
              : `<span class="chip">${esc(id)}</span>`,
          )
          .join(''),
      ),
      group('Requires', list(deps)),
      group('Unblocks', list(dependents)),
    ].join('')
  }
  function drawDetails(force = false) {
    const box = $('taskInspector')
    const t = byId.get(selectedId)
    if (!t) {
      box.innerHTML = '<h2>Task details</h2><p>Choose a task to inspect its scope and handoff.</p>'
      box.removeAttribute('data-stamp')
      return
    }
    const stamp = JSON.stringify([
      t.id,
      t.version,
      t.available,
      t.waiting,
      t.stale,
      t.owner === self(),
      t.reviewer === self(),
      busy,
      tree.revision,
      state.revision,
    ])
    if (!force && box.dataset.stamp === stamp) return
    const expanded = box.querySelector('details')?.open
    const sameTask = box.dataset.for === t.id
    box.dataset.for = t.id
    box.dataset.stamp = stamp
    const note =
      t.status === 'review' && t.reviewer && t.reviewer !== self()
        ? 'Only the assigned reviewer can approve or request changes.'
        : t.status === 'review' && t.owner === self()
          ? 'A different contributor must review this task.'
          : t.status === 'claimed' && t.owner !== self()
            ? 'Only the owner can submit work or release this task.'
            : ''
    box.innerHTML = `<div class="spread"><span class="tag">${esc(t.id)} · v${t.version}</span>
  <button class="plain" data-task-brief="${esc(t.id)}">Copy task brief</button></div>
  <h2>${esc(t.title)}</h2><div class="task-info">${badge(t)}<span aria-hidden="true">·</span><span>${t.status === 'review' || t.reviewer ? 'Owner ' : ''}<strong>${esc(t.owner || 'Unassigned')}</strong></span>
  ${t.status === 'done' && t.reviewer ? `<span>${esc(reviewerText(t))}</span>` : ''}
  <span>${priorities[t.priority]} priority</span></div>
  ${reviewControls(t)}
  ${t.heartbeat && ['claimed', 'blocked', 'review'].includes(t.status) ? `<p class="task-time">${t.status === 'review' ? 'Reviewer' : 'Last'} check-in ${esc(touched(t.heartbeat))}${t.stale ? ' · <strong>Overdue</strong>' : ''}</p>` : ''}
  ${t.waiting.length ? `<p class="task-blocked">${t.waiting.map(esc).join('<br>')}</p>` : ''}
  <div class="task-action">${taskButtons(t)}</div>
  ${note ? `<p class="task-time">${esc(note)}</p>` : ''}
  ${t.description ? `<div class="task-area"><h3>Scope</h3><p class="task-detail-copy">${esc(t.description)}</p></div>` : ''}
  ${t.acceptance ? `<div class="task-area"><h3>Acceptance</h3><p class="task-detail-copy">${esc(t.acceptance)}</p></div>` : ''}
  ${t.paths.length ? `<div class="task-area"><h3>Editable paths</h3><div class="proof-list">${t.paths.map((p) => `<code>${esc(p)}</code>`).join('')}</div></div>` : ''}
  ${taskConnections(t)}${renderHistory(t)}`
    if (expanded && sameTask && box.querySelector('details')) box.querySelector('details').open = true
  }
  function drawRows() {
    if (!state || page !== 'tasks') return
    const q = $('findTask').value.trim().toLowerCase()
    boardButtons()
    const order = $('taskOrder').value
    const mine = self()
    const matches = (t, f) =>
      f === 'all' ||
      (f === 'open' && t.status !== 'done') ||
      (f === 'mine' &&
        mine &&
        (t.owner === mine || (t.status === 'review' && t.reviewer === mine)) &&
        t.status !== 'done') ||
      f === stateOf(t)
    const filters = [
      ['open', 'Open'],
      ['ready', 'Available'],
      ['mine', 'Mine'],
      ['blocked', 'Blocked'],
      ['review', 'Review'],
      ['done', 'Done'],
      ['all', 'All'],
    ]
    $('taskFilters').innerHTML = filters
      .map(
        ([key, title]) =>
          `<button data-task-filter="${key}" aria-pressed="${key === activeFilter}">${title} <b>${entries.filter((t) => matches(t, key)).length}</b></button>`,
      )
      .join('')
    const list = entries.filter(
      (t) =>
        matches(t, activeFilter) &&
        [
          t.id,
          t.title,
          t.description,
          t.owner,
          t.reviewer,
          t.status,
          stateLabel(t),
          ...t.links,
          ...t.paths,
          ...t.requires,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
    )
    list.sort((a, b) => {
      if (order === 'recent') return b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id)
      if (order === 'owner') return a.owner.localeCompare(b.owner) || a.id.localeCompare(b.id)
      return (
        a.priority - b.priority ||
        Number(b.available) - Number(a.available) ||
        a.id.localeCompare(b.id, undefined, { numeric: true })
      )
    })
    if (!list.some((t) => t.id === selectedId)) selectedId = list[0]?.id || null
    const previous = document.activeElement?.dataset.taskSelect
    $('taskRows').innerHTML =
      list
        .map(
          (
            t,
          ) => `<button class="task-row" data-task-select="${esc(t.id)}" aria-pressed="${t.id === selectedId}">
  ${symbol(stateOf(t))}
  <span><span class="title">${esc(t.title)}</span><span class="meta"><span class="mono">${esc(t.id)}</span>
  <span class="priority-${t.priority}">${priorities[t.priority]}</span>
  ${t.links
    .slice(0, 2)
    .map((id) => `<span class="task-mini">${esc(compact(id, 22))}</span>`)
    .join('')} ${t.links.length > 2 ? `+${t.links.length - 2}` : ''}
  ${t.stale ? '<span class="priority-1">Check-in overdue</span>' : ''}</span></span>
  <span class="owner"><span class="task-badge ${tones[stateOf(t)]}">${esc(stateLabel(t))}</span><span>${t.reviewer ? 'Owner ' : ''}${esc(t.owner || 'Unassigned')}</span>
  ${t.reviewer ? `<span class="reviewer">${esc(reviewerText(t))}</span>` : ''}</span>
  </button>`,
        )
        .join('') ||
      (!entries.length
        ? '<div class="empty-row"><h2>Create the first task</h2><p>Give it a clear scope and a way to check the result.</p><button class="primary" data-task-blank>+ New task</button></div>'
        : '<div class="empty-row">No matching tasks.<br><button data-task-clear>Show all tasks</button></div>')
    if (previous)
      all('#taskRows [data-task-select]')
        .find((el) => el.dataset.taskSelect === previous)
        ?.focus({ preventScroll: true })
    drawDetails()
    const hash = '#tasks' + (selectedId ? '/' + selectedId : '')
    if (location.hash !== hash) window.history.replaceState(null, '', hash)
  }
  function selectTask(id, scroll = true) {
    if (!byId.has(id)) {
      toast('Task unavailable. Refresh the board.')
      return
    }
    if (
      page !== 'tasks' ||
      !all('#taskRows [data-task-select]').some((e) => e.dataset.taskSelect === id)
    ) {
      activeFilter = byId.get(id).status === 'done' ? 'all' : 'open'
      $('findTask').value = ''
    }
    selectedId = id
    if (page !== 'tasks') view('tasks')
    else drawRows()
    if (scroll) {
      const selected = $('taskRows').querySelector('[aria-pressed="true"]')
      const rows = $('taskRows')
      if (selected) {
        const b = selected.getBoundingClientRect(),
          area = rows.getBoundingClientRect()
        if (b.top < area.top) rows.scrollTop += b.top - area.top
        else if (b.bottom > area.bottom) rows.scrollTop += b.bottom - area.bottom
      }
      if (innerWidth > 830 && $('taskInspector').getBoundingClientRect().top < 0) window.scrollTo(0, 0)
      if (innerWidth <= 830) $('taskInspector').scrollIntoView({ block: 'start' })
    }
  }

  // Each form holds the revision that was visible when the user started an edit.
  function lines(s) {
    return [
      ...new Set(
        s
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean),
      ),
    ]
  }
  const validNameHint =
    'Use 1–64 letters, numbers, dots, underscores or hyphens. Start with a letter or number.'
  const actorInput = (id, title, name = '', required = false) => `<label>${esc(title)}
<input id="${id}" value="${esc(name)}" maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{0,63}" title="${validNameHint}" ${required ? 'required' : ''} autocomplete="off" spellcheck="false" placeholder="${required ? 'e.g. orbit-1' : 'Unassigned'}"></label>`
  function optionsFor(field, t) {
    switch (field) {
      case 'links':
        return [
          ...D.packages.map((g) => [g.id, `${g.id} · ${g.title}`]),
          ...Object.values(D.modules).map((m) => [m.id, m.package]),
        ]
      case 'requirements':
        return walk().map((r) => [r.node.id, `${'— '.repeat(Math.min(r.depth - 1, 6))}${r.node.title}`])
      case 'requires':
        return entries.filter((dep) => dep.id !== t?.id).map((dep) => [dep.id, label(dep)])
    }
    return []
  }
  const pickTitles = {
    links: 'Modules and work packages',
    requirements: 'Requirements',
    requires: 'Prerequisite tasks',
  }
  function drawPick(field) {
    const el = $('pick-' + field)
    if (!el || !form) return
    const choices = optionsFor(field, form.target)
    const names = new Map(choices),
      items = form[field]
    const display = (id) => (field === 'links' ? id : names.get(id) || id)
    const add = `<select aria-label="Add ${pickTitles[field].toLowerCase()}" data-pick="${field}" ${items.length >= 32 || !choices.some((r) => !items.includes(r[0])) ? 'disabled' : ''}>
 <option value="">${choices.length ? '+ Choose…' : 'None available'}</option>
 ${choices
   .filter(([id]) => !items.includes(id))
   .map(([id, title]) => `<option value="${esc(id)}">${esc(compact(title, 100))}</option>`)
   .join('')}
 </select>`
    el.innerHTML = `<div class="pick-label">${pickTitles[field]}</div>
 <div class="chips">${items.map((id, i) => `<button type="button" data-remove-pick="${field}" data-index="${i}" aria-label="Remove ${esc(display(id))}">${esc(compact(display(id), 68))} ×</button>`).join('')}</div>${add}`
  }
  function newFrom(kind, id) {
    const fields = {}
    if (kind === 'requirement') {
      const n = row(id)?.node
      if (!n) {
        toast('Choose a requirement first.')
        return
      }
      fields.title = n.title.slice(0, 160)
      fields.description = n.notes.slice(0, 4000)
      fields.requirements = [id]
      fields.links = n.links.filter((id) => mod(id) || pkg(id)).slice(0, 32)
      if (n.notes.length > 4000 || n.title.length > 160)
        fields.warning = 'The title or notes were shortened to fit. The full requirement stays linked.'
    } else if (kind === 'link') {
      fields.links = [id]
      if (pkg(id)) fields.acceptance = pkg(id).evidence
    }
    openForm('create', null, fields)
  }
  function pick(field) {
    return `<div id="pick-${field}" class="pick"></div>`
  }
  function evidencePicker(t) {
    const latest = D.checks
      .filter(
        (c) =>
          c.current &&
          c.result === 'passed' &&
          t.links.some((id) => c.gates.includes(id) || Object.hasOwn(c.modules, id)),
      )
      .slice(0, 6)
    return latest.length
      ? `<div class="subhead">Related checks · choose relevant evidence</div><div class="chips">${latest.map((c) => `<button type="button" data-proof="${esc(c.path)}" title="${esc(c.path)}">+ ${esc(c.name)}</button>`).join('')}</div>`
      : ''
  }
  function openForm(action, target = null, defaults = {}) {
    if (!state || busy || dialog.open) return
    if (action !== 'create' && !can(target, action)) {
      toast('This action is no longer available.')
      return
    }
    const fields = target || defaults
    const writing = action === 'create' || action === 'edit'
    const assigningReview = action === 'assign-review'
    const transfer = (action === 'assign' && !!target.owner) || (assigningReview && !!target.reviewer)
    const requiredNote = transfer || ['block', 'note', 'reopen', 'submit'].includes(action)
    const title = transfer
      ? assigningReview
        ? 'Reassign review'
        : 'Reassign task'
      : action === 'reopen' && target.status === 'review'
        ? 'Request changes'
        : headings[action]
    const noteTitle = transfer
      ? 'Handoff reason'
      : {
          block: 'What needs to change?',
          submit: 'What changed and how did you verify it?',
          approve: 'Review notes',
          release: 'Handoff notes',
          reopen: 'What still needs work?',
          note: 'Note',
        }[action] || 'Notes'
    const subtitle = target ? label(target) : 'Define one outcome and the files an agent may change.'
    form = {
      action,
      target,
      dirty: false,
      links: [...(fields.links || [])],
      requires: [...(fields.requires || [])],
      requirements: [...(fields.requirements || [])],
    }
    const identify = !actorPattern.test(self())
    const assign = action === 'create' || action === 'assign'
    dialog.innerHTML = `<form id="taskForm" autocomplete="off">
 <div class="spread"><h2 id="taskDialogTitle">${esc(title)}</h2>${target ? `<small>v${target.version}</small>` : ''}</div>
 <p>${esc(subtitle)}</p>
 ${defaults.warning ? `<p class="task-blocked">${esc(defaults.warning)}</p>` : ''}
 <div class="task-fields">
 ${writing ? `<label>Title<input id="taskTitle" required maxlength="160" value="${esc(fields.title || '')}" placeholder="One specific outcome"></label>` : ''}
 ${identify ? actorInput('taskBy', 'Your name', self(), true) : ''}
 ${transfer ? `<p>Current ${assigningReview ? 'reviewer' : 'owner'} <strong>${esc(assigningReview ? target.reviewer : target.owner)}</strong></p>` : ''}
 <div class="${assign && writing ? 'side' : ''}">
 ${assign ? actorInput('taskOwner', transfer ? 'New owner' : action === 'create' ? 'Assign to (optional)' : 'Assign to', '', action !== 'create') : ''}
 ${assigningReview || (action === 'submit' && typeof target.reviewer === 'string') ? actorInput('taskReviewer', assigningReview ? (transfer ? 'New reviewer' : 'Reviewer') : 'Reviewer (optional)', '', assigningReview) : ''}
 ${writing ? `<label>Priority<select id="taskPriority">${[1, 2, 3].map((n) => `<option value="${n}" ${n === (fields.priority || 2) ? 'selected' : ''}>${priorities[n]}</option>`).join('')}</select></label>` : ''}
 </div>
 ${
   writing
     ? `<label>Scope<textarea id="taskDescription" rows="3" maxlength="4000" placeholder="What should the assignee build or investigate?"></textarea></label>
 <label>Acceptance<textarea id="taskAcceptance" rows="3" maxlength="4000" placeholder="What should work? Include a test or reproduction command."></textarea></label>
 <label>Editable paths <small>· One relative file or folder per line</small><textarea id="taskPaths" rows="2" maxlength="8300" spellcheck="false" placeholder="crates/flight/src"></textarea></label>
 ${pick('links')}<div class="side">${pick('requires')}${pick('requirements')}</div>`
     : `<label>${esc(noteTitle)} ${requiredNote ? '' : '<small>· Optional</small>'}
 <textarea id="taskNote" rows="4" maxlength="4000" ${requiredNote ? 'required' : ''}></textarea></label>
 ${action === 'submit' || action === 'note' || action === 'approve' ? `<label>Evidence <small>· ${action === 'submit' ? 'Required' : 'Optional'} · One path or check per line</small><textarea id="taskEvidence" spellcheck="false" rows="3" maxlength="16450" ${action === 'submit' ? 'required' : ''} placeholder="evidence/progress/checks/…"></textarea></label>${evidencePicker(target)}` : ''}`
 }
 </div>
 <div id="taskError" role="alert" hidden></div>
 <div class="tools">${identify ? '' : `<span>As ${esc(self())}</span>`}
 <button type="button" id="cancelTask">Cancel</button><button id="saveTask" type="submit" class="primary">${esc(transfer ? 'Reassign' : submitLabels[action])}</button></div>
 </form>`
    if (writing) {
      $('taskDescription').value = fields.description || ''
      $('taskAcceptance').value = fields.acceptance || ''
      $('taskPaths').value = (fields.paths || []).join('\n')
      Object.keys(pickTitles).forEach(drawPick)
    }
    $('taskForm').oninput = () => {
      form.dirty = true
    }
    $('taskForm').onchange = (e) => {
      const field = e.target.dataset.pick
      if (!field || !e.target.value) return
      form[field].push(e.target.value)
      form.dirty = true
      drawPick(field)
    }
    $('taskForm').onsubmit = (e) => {
      e.preventDefault()
      submitForm()
    }
    $('cancelTask').onclick = cancelForm
    dialog.showModal()
    const focus =
      $('taskBy') ||
      $('taskTitle') ||
      $('taskOwner') ||
      (assigningReview && $('taskReviewer')) ||
      $('taskNote')
    if (focus) {
      focus.focus()
      if (focus.id === 'taskTitle') focus.select()
    }
  }
  function submission() {
    const { action, target } = form
    const actor = ($('taskBy')?.value || self()).trim()
    if (!actorPattern.test(actor)) throw Error(validNameHint)
    const cmd = { action, actor }
    if (target) Object.assign(cmd, { id: target.id, version: target.version })
    if ($('taskOwner')?.value.trim()) {
      cmd.owner = $('taskOwner').value.trim()
      if (!actorPattern.test(cmd.owner)) throw Error(validNameHint)
    }
    if ($('taskReviewer')?.value.trim()) {
      cmd.reviewer = $('taskReviewer').value.trim()
      if (!actorPattern.test(cmd.reviewer)) throw Error(validNameHint)
      if (cmd.reviewer === target.owner) throw Error('Choose a reviewer other than the implementer.')
      if (cmd.reviewer === target.reviewer) throw Error('This reviewer already has the task.')
    }
    if ($('taskTitle')) {
      const title = $('taskTitle').value.trim()
      if (!title) throw Error('Give the task a title.')
      const paths = lines($('taskPaths').value)
      if (paths.length > 32 || paths.some((p) => p.length > 256))
        throw Error('Use up to 32 paths, each up to 256 characters.')
      cmd.fields = {
        title,
        description: $('taskDescription').value.trim(),
        acceptance: $('taskAcceptance').value.trim(),
        priority: Number($('taskPriority').value),
        paths,
        links: form.links,
        requires: form.requires,
        requirements: form.requirements,
      }
    }
    if ($('taskNote')?.value.trim()) cmd.note = $('taskNote').value.trim()
    if ($('taskEvidence')?.value.trim()) {
      cmd.evidence = lines($('taskEvidence').value)
      if (cmd.evidence.length > 32 || cmd.evidence.some((p) => p.length > 512))
        throw Error('Use up to 32 evidence entries, each up to 512 characters.')
    }
    return cmd
  }
  function formWarning(message, conflict = false) {
    const box = $('taskError')
    if (!box) return
    box.hidden = false
    box.innerHTML = `<div>${esc(message)}</div>`
    if (conflict && form?.target) {
      const latest = byId.get(form.target.id)
      $('saveTask').disabled = true
      box.innerHTML += `<p>${latest ? esc(`Latest · v${latest.version} · ${stateLabel(latest)} · ${responsibility(latest)}`) : 'Task unavailable'}</p>
  <button type="button" data-draft-copy>Copy draft</button> <button type="button" data-latest-task>Review latest</button>`
    }
    box.scrollIntoView({ block: 'nearest' })
  }
  function conflictDuringEdit() {
    const previous = form?.target
    return previous && byId.get(previous.id)?.version !== previous.version
  }
  async function submitForm() {
    if (!form || busy) return
    if (conflictDuringEdit()) {
      formWarning('This task changed while you were editing. No draft was submitted.', true)
      return
    }
    let cmd
    try {
      cmd = submission()
    } catch (error) {
      formWarning(error.message)
      return
    }
    remember(cmd.actor)
    await mutate(cmd)
  }
  function closeForm() {
    dialog.close()
    dialog.innerHTML = ''
    form = null
  }
  async function cancelForm() {
    if (busy) return
    if (
      form?.dirty &&
      !(await ask('Discard this draft?', 'The changes in this dialog have not been saved.', 'Discard'))
    )
      return
    closeForm()
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    cancelForm()
  })
  dialog.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && form && !busy) {
      e.preventDefault()
      $('taskForm')?.requestSubmit()
    }
  })
  function draftText() {
    const text = all('label', dialog).map((label) => {
      const input = label.querySelector('input,textarea,select')
      if (!input) return ''
      const title = label.firstChild?.textContent || input.id
      return title.trim() + '\n' + input.value
    })
    if ($('taskTitle'))
      for (const field of Object.keys(pickTitles))
        text.push(pickTitles[field] + '\n' + form[field].join(', '))
    return text.join('\n\n')
  }
  async function copyText(text, title) {
    try {
      await navigator.clipboard.writeText(text)
      toast(title + ' copied')
    } catch {
      const fallback = document.createElement('dialog')
      fallback.className = 'manual-copy'
      fallback.innerHTML = `<h2>${esc(title)}</h2><p>Clipboard access is unavailable. Copy the selected text.</p><textarea rows="12" readonly aria-label="Copy manually"></textarea><button>Close</button>`
      fallback.querySelector('textarea').value = text
      fallback.querySelector('button').onclick = () => fallback.close()
      fallback.onclose = () => fallback.remove()
      document.body.append(fallback)
      fallback.showModal()
      fallback.querySelector('textarea').select()
    }
  }

  // One in-flight board read. Ignore any response issued before a write.
  function boardButtons() {
    $('addTask').disabled = busy || !state
    $('copyKickoff').disabled = !state?.kickoff
    $('claimNext').disabled = busy || !state || !entries.some((t) => t.available)
    $('claimNext').title = 'Claim the highest-priority available task across the whole board'
    const reviews = activeFilter === 'review' && entries.some((t) => typeof t.reviewer === 'string')
    $('claimNext').hidden = reviews
    $('nextReview').hidden = !reviews
    const held = self() && entries.find((t) => reviewable(t) && t.reviewer === self())
    $('nextReview').disabled = busy || !!held || !entries.some((t) => can(t, 'take-review'))
    $('nextReview').title = held
      ? `Finish or release your review of ${held.id} first`
      : 'Reserve the highest-priority unassigned review by another contributor'
    $('taskActor').disabled = busy
  }
  function indicate() {
    $('taskSync').dataset.ok = failed ? 'false' : state ? 'true' : ''
    $('taskSync').textContent = failed
      ? 'Updates paused'
      : state
        ? `${entries.filter((t) => t.available).length} available · ${entries.filter((t) => t.status === 'review').length} in review`
        : 'Connecting'
    if (state) {
      $('taskCount').hidden = false
      $('taskCount').textContent = String(entries.filter((t) => t.status !== 'done').length)
      $('taskCount').title = 'Open tasks'
      $('taskFoot').textContent =
        `Board revision ${state.revision} · ${state.updated ? 'Last activity ' + touched(state.updated) + ' · ' : ''}Assignments refresh every 10 seconds while this tab is open. Names identify trusted local collaborators.`
    }
    boardButtons()
  }
  function apply(next) {
    if (!Array.isArray(next.tasks) || !Number.isSafeInteger(next.revision))
      throw Error('Task service returned an invalid response.')
    const redraw =
      state?.revision !== next.revision || next.tasks.some((t) => t.stale !== byId.get(t.id)?.stale)
    state = next
    entries = next.tasks
    byId = new Map(entries.map((t) => [t.id, t]))
    failed = false
    indicate()
    if (!redraw) return
    if (selectedId && byId.get(selectedId)?.status === 'done' && activeFilter === 'open')
      activeFilter = 'all'
    refreshLinks()
    drawRows()
    if (conflictDuringEdit() && !busy)
      formWarning(
        'Another agent changed this task. You can copy your draft before reviewing the latest version.',
        true,
      )
  }
  function warning(text, retry = false) {
    $('taskWarning').hidden = !text
    $('taskWarning').innerHTML =
      esc(text) + (retry ? ' <button class="plain" data-task-retry>Retry</button>' : '')
  }
  async function readBoard() {
    if (busy || syncing) return
    const stamp = ++requestNo
    syncing = true
    try {
      const response = await fetch('/api/tasks', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      })
      if (!response.ok) throw Error()
      const next = await response.json()
      if (stamp !== requestNo) return
      if (failed) warning('')
      apply(next)
    } catch (error) {
      if (stamp !== requestNo) return
      failed = true
      indicate()
      warning('Task service unavailable. Start the updated local desk and retry.', true)
      if (!state)
        $('taskRows').innerHTML = '<div class="empty-row">Waiting for a local connection.</div>'
    } finally {
      if (stamp === requestNo) syncing = false
    }
  }
  function chooseUpdated(id) {
    if (!id) return
    const status = byId.get(id)?.status
    if (status !== 'review' || activeFilter !== 'review')
      activeFilter = status === 'done' ? 'done' : 'open'
    $('findTask').value = ''
    selectTask(id, true)
  }
  async function mutate(command) {
    if (busy) return
    busy = true
    syncing = false
    requestNo++
    warning('')
    boardButtons()
    drawDetails()
    const currentForm = form
    if (currentForm)
      for (const el of all('input,textarea,button,select', dialog)) {
        el.dataset.before = String(el.disabled)
        el.disabled = true
      }
    let problem = null,
      changed = null
    try {
      const response = await fetch('/api/tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command),
        signal: AbortSignal.timeout(16000),
      })
      const result = await response.json()
      if (!response.ok) {
        problem = result.error || 'The task could not be updated.'
      } else {
        if (form) closeForm()
        apply(result)
        changed = byId.get(result.selected)
      }
    } catch (error) {
      problem =
        'Connection interrupted. This action may have been saved. Check the latest activity before trying again.'
    } finally {
      busy = false
      boardButtons()
      if (form) {
        for (const el of all('[data-before]', dialog)) {
          el.disabled = el.dataset.before === 'true'
          delete el.dataset.before
        }
      }
      drawDetails()
    }
    if (changed) {
      chooseUpdated(changed.id)
      toast(
        `${changed.id} · ${events[command.action] || 'Saved'}${changed.owner && ['assign', 'claim', 'next', 'create'].includes(command.action) ? ' · ' + changed.owner : ''}`,
      )
    } else if (problem) {
      await readBoard()
      if (form) formWarning(problem, conflictDuringEdit())
      else {
        warning(problem)
        toast(problem)
      }
    }
  }
  function act(button) {
    if (busy) return
    const { taskAction: action, taskId: id, version } = button.dataset
    const t = byId.get(id)
    if (!t || t.version !== Number(version) || !can(t, action)) {
      toast('That task changed. Review the latest activity first.')
      drawDetails(true)
      return
    }
    if (['claim', 'heartbeat', 'resume', 'take-review'].includes(action)) {
      if (nameOK(self())) mutate({ action, actor: self(), id, version: t.version })
    } else openForm(action, t)
  }
  async function readBrief(id) {
    try {
      const res = await fetch('/api/tasks/' + encodeURIComponent(id) + '/brief', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      })
      if (!res.ok) throw Error()
      const { brief } = await res.json()
      if (!brief) throw Error()
      await copyText(brief, 'Task brief')
    } catch {
      toast('Could not fetch the latest brief. Refresh and try again.')
    }
  }
  $('findTask').oninput = drawRows
  $('taskOrder').onchange = drawRows
  $('claimNext').onclick = () => {
    if (nameOK(self())) mutate({ action: 'next', actor: self() })
  }
  $('nextReview').onclick = () => {
    if (nameOK(self())) mutate({ action: 'next-review', actor: self() })
  }
  $('copyKickoff').onclick = () => copyText(state.kickoff, 'Kickoff prompt')
  $('addTask').onclick = () => newFrom('blank')
  actorField.oninput = () => {
    if (actorPattern.test(self()) || !self()) remember(self())
    drawRows()
  }
  actorField.onchange = () => {
    if (self() && !nameOK(self())) return
    remember(self())
    // oninput already drew the rows. Replacing a filter on blur would remove
    // the user's pointer target between mousedown and click.
  }
  document.addEventListener('click', async (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const d = button.dataset
    if (d.taskFilter) {
      activeFilter = d.taskFilter
      drawRows()
      return
    }
    if ('taskClear' in d) {
      activeFilter = 'all'
      $('findTask').value = ''
      drawRows()
      return
    }
    if ('taskRetry' in d) {
      readBoard()
      return
    }
    if ('taskBlank' in d) {
      newFrom('blank')
      return
    }
    if (d.taskCreate) {
      newFrom(d.taskKind, d.taskCreate)
      return
    }
    if (d.taskSelect) {
      selectTask(d.taskSelect)
      return
    }
    if (d.taskAction) {
      act(button)
      return
    }
    if (d.taskBrief) {
      readBrief(d.taskBrief)
      return
    }
    if (d.removePick && form) {
      form[d.removePick].splice(Number(d.index), 1)
      form.dirty = true
      drawPick(d.removePick)
      return
    }
    if ('draftCopy' in d && form) {
      await copyText(draftText(), 'Draft')
      return
    }
    if ('latestTask' in d && form) {
      const id = form.target.id
      await cancelForm()
      if (!form) chooseUpdated(id)
      return
    }
    if (d.proof && form) {
      const input = $('taskEvidence')
      input.value = [...new Set([...lines(input.value), d.proof])].join('\n')
      input.focus()
      form.dirty = true
    }
  })
  function enter() {
    if (!state) {
      readBoard()
      return
    }
    drawRows()
    readBoard()
  }
  function requirementUpdate() {
    if (!form && page === 'tasks' && state) drawDetails(true)
  }
  window.engineTasks = { refreshLinks, enter, requirementUpdate }
  window.addEventListener('beforeunload', (e) => {
    if (form?.dirty || busy) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  window.addEventListener('hashchange', () => {
    const id = getRoute()
    if (id) {
      selectedId = id
      activeFilter = 'all'
      $('findTask').value = ''
      view('tasks')
    } else if (location.hash === '#tasks') view('tasks')
  })
  $('refresh').addEventListener('click', readBoard)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) readBoard()
  })
  let elapsed = 0
  setInterval(() => {
    if (document.hidden) return
    elapsed += 10
    if (page === 'tasks' || elapsed >= 30) {
      elapsed = 0
      readBoard()
    }
  }, 10000)
  readBoard()
})()
