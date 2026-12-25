// Only verify_tasks.py supplies the random marker for this disposable board.
import { chromium } from '../../apps/web/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const [url, identity, marker, staticPath, imagePath] = process.argv.slice(2)
assert.match(url ?? '', /^http:\/\/127\.0\.0\.1:\d+$/)
assert.notEqual(new URL(url).port, '8794')
const get = async (path) => {
  const r = await fetch(url + path)
  assert.ok(r.ok, await r.clone().text())
  return r.json()
}
assert.equal((await get('/health')).instance, identity)
assert.equal((await get('/api/requirements')).roots[0].id, marker)
const board = () => get('/api/tasks')
const task = async (id) => (await board()).tasks.find((t) => t.id === id)
const initial = await board()
assert.ok(initial.tasks.length >= 1)
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1430, height: 920 } })
  ctx.on('page', (p) => {
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error('Script error', e)
    })
    p.on('request', (r) => {
      if (r.url().startsWith('http') && !r.url().startsWith(url + '/')) errors.push('External request')
    })
  })
  const p = await ctx.newPage()
  const $ = (s, page = p) => page.locator(s)
  const click = (s, page) => $(s, page).click()
  const fill = (s, v, page) => $(s, page).fill(v)
  const act = (key) => '[data-task-action="' + key + '"]'
  const chosen = (id, page = p) =>
    page.waitForSelector('#taskRows [data-task-select="' + id + '"][aria-pressed="true"]')
  const write = async (sel, page = p, expected = 200) => {
    const res = page.waitForResponse(
      (r) => r.url() === url + '/api/tasks' && r.request().method() === 'PUT',
    )
    await click(sel, page)
    const reply = await res
    const value = await reply.json()
    assert.equal(reply.status(), expected, JSON.stringify(value.error))
    if (expected === 200) await chosen(value.selected, page)
    return value
  }
  const present = async (label, page = p) =>
    page.waitForFunction(
      (txt) => document.querySelector('#taskInspector')?.innerText.includes(txt),
      label,
    )
  const selectTask = (id, page = p) => click('#taskRows [data-task-select="' + id + '"]', page)
  await p.goto(url + '/#tasks')
  const first = initial.tasks.find((t) => t.available)
  await chosen(first.id)
  await fill('#taskActor', 'atlas.1')
  assert.equal(await $('#taskRows .task-row').count(), initial.tasks.length)
  const copyText = async () => {
    await p.waitForSelector('#message:not([hidden])')
    return p.evaluate(() => navigator.clipboard.readText())
  }
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url })
  await click('#copyKickoff')
  assert.match(await copyText(), /\.\/gravity tasks next/)
  const picked = await write('#claimNext')
  assert.equal(picked.selected, first.id)
  assert.equal((await task(first.id)).owner, 'atlas.1')
  await click('[data-task-brief]')
  await p.waitForFunction(() => document.querySelector('#message')?.textContent.includes('Task brief'))
  assert.ok((await copyText()).includes(first.id))
  await write(act('heartbeat'))
  await click(act('block'))
  await fill('#taskNote', 'Waiting on a test fixture')
  await write('#saveTask')
  assert.equal((await task(first.id)).status, 'blocked')
  await write(act('resume'))
  assert.equal((await task(first.id)).status, 'claimed')
  console.log('Pickup, check-in, kickoff, brief and block/resume passed')
  await click(act('assign'))
  await fill('#taskOwner', 'atlas.2')
  await fill('#taskNote', 'Take over from my checkpoint.')
  await write('#saveTask')
  assert.equal((await task(first.id)).owner, 'atlas.2')
  assert.equal(await $(act('submit')).count(), 0)
  await fill('#taskActor', 'atlas.2')
  await click(act('note'))
  await fill('#taskNote', 'Fixture ready.')
  await write('#saveTask')
  await click(act('submit'))
  await fill('#taskNote', 'Ready for independent verification.')
  await fill('#taskEvidence', 'cargo test --locked -p gravity-processes\ncrates/processes/src/lib.rs')
  await write('#saveTask')
  assert.equal(await $(act('approve')).count(), 0)
  const review = await task(first.id)
  assert.equal(review.status, 'review')
  assert.equal(review.history[0].evidence.length, 2)
  await fill('#taskActor', 'reviewer')
  await click(act('reopen'))
  await fill('#taskNote', 'Add restart coverage.')
  await write('#saveTask')
  assert.equal((await task(first.id)).owner, 'atlas.2')
  await fill('#taskActor', 'atlas.2')
  await click(act('submit'))
  await fill('#taskNote', 'Added replay checks.')
  await fill('#taskEvidence', 'Independent replay report')
  await write('#saveTask')
  await fill('#taskActor', 'reviewer')
  await click(act('approve'))
  await fill('#taskNote', 'Verified replay.')
  await write('#saveTask')
  assert.equal((await task(first.id)).status, 'done')
  const child = initial.tasks.find((t) => t.requires.length === 1 && t.requires[0] === first.id)
  if (child) assert.equal((await task(child.id)).available, true)
  console.log('Assignment, evidence, change request and independent approval passed')
  await click('[data-tab="requirements"]')
  await click('[data-task-create="' + marker + '"]')
  assert.equal(await $('#taskTitle').inputValue(), 'Adjustable engine mounts')
  assert.equal(await $('#taskDescription').inputValue(), 'Support variable nozzle gimbals.')
  await fill('#taskOwner', 'orbit-2')
  await fill('#taskPaths', 'crates/example-test/src\ncrates/example-test/tests')
  const custom = (await write('#saveTask')).selected
  assert.deepEqual((await task(custom)).requirements, [marker])
  assert.deepEqual((await task(custom)).links, ['G13', 'assembly'])
  console.log('Creation from requirement and direct links passed')
  await click('[data-tab="modules"]')
  await click('[data-id="assembly"]')
  assert.ok((await $('#detail [data-task-select="' + custom + '"]').textContent()).includes('orbit-2'))
  await click('#detail [data-task-create="assembly"]')
  await fill('#taskTitle', 'Nested temporary file scope')
  await fill('#taskPaths', 'crates/example-test/src/mounts.rs')
  const prior = (await write('#saveTask')).selected
  assert.equal((await task(prior)).available, false)
  assert.equal(await $(act('claim')).count(), 0)
  await click('[data-tab="packages"]')
  await click('[data-id="G13"]')
  await click('#detail [data-task-select="' + custom + '"]')
  await chosen(custom)
  await fill('#taskActor', 'orbit-2')
  await click(act('release'))
  await write('#saveTask')
  assert.equal((await task(prior)).available, true)
  await selectTask(prior)
  await write(act('claim'))
  await click(act('edit'))
  await fill('#taskTitle', 'Verify mount geometry')
  await write('#saveTask')
  assert.equal((await task(prior)).title, 'Verify mount geometry')
  console.log('Module creation, scope conflict, direct navigation, edits and release passed')

  const b = await ctx.newPage()
  await b.goto(url + '/#tasks/' + prior)
  await chosen(prior, b)
  await click(act('note'), b)
  await fill('#taskNote', 'Retain my draft.', b)
  await click(act('note'))
  await fill('#taskNote', 'A newer version.')
  await write('#saveTask')
  await write('#saveTask', b, 409)
  await b.waitForSelector('[data-draft-copy]')
  assert.equal(await $('#taskNote', b).inputValue(), 'Retain my draft.')
  assert.equal((await task(prior)).history[0].note, 'A newer version.')
  await click('[data-latest-task]', b)
  await click('#proceed', b)
  await present('A newer version.', b)
  await b.close()
  console.log('Competing versions preserved draft and server activity')
  await click(act('note'))
  await fill('#taskNote', '<img src=x onerror=alert(1)>')
  await write('#saveTask')
  assert.equal(await $('#taskInspector img').count(), 0)

  // Race two visible pickup buttons against one version. Neither client learns
  // about the competing attempt until both requests have left the browser.
  const compete = async (id, action, prefix) => {
    const rivals = await Promise.all([ctx.newPage(), ctx.newPage()])
    let ready = 0,
      release
    const barrier = new Promise((resolve) => {
      release = resolve
    })
    const race = await Promise.all(
      rivals.map(async (tab, index) => {
        await tab.goto(url + '/#tasks/' + id)
        await chosen(id, tab)
        await fill('#taskActor', prefix + (index + 1), tab)
        await tab.route('**/api/tasks', async (route) => {
          if (route.request().method() === 'PUT') {
            if (++ready === 2) release()
            await Promise.race([
              barrier,
              new Promise((_, reject) =>
                setTimeout(() => reject(Error('claim barrier timeout')), 3500),
              ),
            ])
          }
          await route.continue()
        })
        const response = tab.waitForResponse(
          (r) => r.url() === url + '/api/tasks' && r.request().method() === 'PUT',
        )
        await click(act(action), tab)
        return (await response).status()
      }),
    )
    assert.deepEqual([...race].sort(), [200, 409])
    await Promise.all(rivals.map((tab) => tab.close()))
    assert.equal((await task(id)).history.filter((h) => h.action === action).length, 1)
    return prefix + (race.indexOf(200) + 1)
  }
  const prize = (await board()).tasks.find((t) => t.available)
  const winner = await compete(prize.id, 'claim', 'agent-')
  assert.equal((await task(prize.id)).owner, winner)
  console.log('Simultaneous browser claims produced one owner and one conflict')

  const maker = 'pilot.audit'
  await fill('#taskActor', maker)
  await click('[data-tab="modules"]')
  await click('[data-id="assembly"]')
  await click('#detail [data-task-create="assembly"]')
  await fill('#taskTitle', 'Independent synthetic recovery review')
  await fill('#taskOwner', maker)
  const reviewId = (await write('#saveTask')).selected
  await click(act('submit'))
  await fill('#taskReviewer', maker)
  await fill('#taskNote', 'First submission for independent reproduction')
  await fill('#taskEvidence', 'Review-only fixture reference')
  await click('#saveTask')
  await p.waitForSelector('#taskError:visible')
  assert.match(await $('#taskError').innerText(), /other than the implementer/)
  await fill('#taskReviewer', '')
  await write('#saveTask')
  assert.equal(await $(act('take-review')).count(), 0)
  const reviewer = await compete(reviewId, 'take-review', 'inspector-')
  await p.reload()
  await chosen(reviewId)
  await fill('#taskActor', 'coordinator')
  await present('Reviewer ' + reviewer)
  assert.equal((await task(reviewId)).owner, maker)
  for (const op of ['take-review', 'heartbeat', 'release-review', 'approve', 'reopen']) {
    assert.equal(await $(act(op)).count(), 0, 'reserved action visible to outsider: ' + op)
  }
  await click('[data-tab="modules"]')
  await click('[data-id="assembly"]')
  const linkedReview = '#detail [data-task-select="' + reviewId + '"]'
  assert.ok((await $(linkedReview).innerText()).includes(reviewer))
  await click(linkedReview)
  await fill('#taskActor', reviewer)
  await click('[data-task-filter="mine"]')
  assert.equal(await $('[data-task-filter="mine"]').getAttribute('aria-pressed'), 'true')
  await chosen(reviewId)
  await fill('#findTask', reviewer)
  assert.equal(await $('#taskRows .task-row').count(), 1)
  assert.ok((await $('#taskRows .owner').innerText()).includes(maker))
  assert.ok((await $('#taskRows .owner').innerText()).includes(reviewer))
  await write(act('heartbeat'))
  console.log(
    'Competing reviewers produced one reservation. Mine, search, links, check-in and verdict guards passed',
  )

  await click(act('assign-review'))
  await fill('#taskReviewer', 'inspector.handoff')
  assert.ok(await $('#taskNote').evaluate((e) => e.required))
  await click('#saveTask')
  assert.equal((await task(reviewId)).reviewer, reviewer)
  await fill('#taskNote', 'Transfer the pending independent verification.')
  await write('#saveTask')
  assert.equal(await $(act('approve')).count(), 0)
  await fill('#taskActor', 'inspector.handoff')
  await click(act('release-review'))
  await fill('#taskNote', 'Can no longer finish this review.')
  await write('#saveTask')
  assert.equal((await task(reviewId)).reviewer, '')
  await click(act('assign-review'))
  await fill('#taskReviewer', 'inspector.direct')
  assert.equal(await $('#taskNote').evaluate((e) => e.required), false)
  await write('#saveTask')
  assert.equal((await task(reviewId)).reviewer, 'inspector.direct')
  await fill('#taskActor', 'inspector.direct')
  await click(act('release-review'))
  await write('#saveTask')
  await fill('#taskActor', 'inspector.queue')
  await click('[data-task-filter="review"]')
  assert.equal(await $('[data-task-filter="review"]').getAttribute('aria-pressed'), 'true')
  assert.equal(await $('#claimNext').isVisible(), false)
  const queued = await write('#nextReview')
  assert.equal(queued.selected, reviewId)
  assert.equal((await task(reviewId)).reviewer, 'inspector.queue')
  assert.ok(await $('#nextReview').isDisabled())
  assert.match(await $('.task-submission').innerText(), /Review-only fixture reference/)
  await click(act('reopen'))
  await fill('#taskNote', 'Please add a late event.')
  await write('#saveTask')
  const returned = await task(reviewId)
  assert.deepEqual([returned.owner, returned.reviewer, returned.status], [maker, '', 'claimed'])
  console.log(
    'Explicit review handoff, release, next review, pinned evidence and return to implementer passed',
  )

  const finalReviewer = 'reviewer.' + 'q'.repeat(55)
  await fill('#taskActor', maker)
  await click(act('submit'))
  await fill('#taskReviewer', finalReviewer)
  await fill('#taskNote', 'Added late event and reran the comparison.')
  await fill('#taskEvidence', 'Second verification fixture')
  await write('#saveTask')
  assert.equal((await task(reviewId)).reviewer, finalReviewer)
  assert.equal(await $(act('reopen')).count(), 0)
  await fill('#taskActor', finalReviewer)
  for (const width of [320, 390, 850, 1430]) {
    await p.setViewportSize({ width, height: 920 })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'review overflow ' + width,
    )
  }
  await click(act('approve'))
  await fill('#taskNote', 'Late event reproduced.')
  await write('#saveTask')
  const approved = await task(reviewId)
  assert.deepEqual([approved.owner, approved.reviewer, approved.status], [maker, finalReviewer, 'done'])
  await present('Approved by ' + finalReviewer)
  for (const op of ['approve', 'assign-review', 'take-review', 'release-review', 'heartbeat'])
    assert.equal(await $(act(op)).count(), 0)
  console.log(
    'Named reviewer on submit, long mobile identities, completed review and retained owner passed',
  )
  await p.goto(url + '/#tasks/' + prior)
  await chosen(prior)
  if (imagePath) {
    // The screenshot only ever targets the isolated board above.
    await p.reload()
    await chosen(prior)
    await fill('#taskActor', 'pilot-3')
    await write('#claimNext')
    await click(act('block'))
    await fill('#taskNote', 'Waiting for a shared scenario fixture.')
    await write('#saveTask')
    await fill('#taskActor', 'systems-4')
    await write('#claimNext')
    await click(act('submit'))
    await fill('#taskReviewer', 'check.flight')
    await fill('#taskNote', 'Test handoff for the demonstration board.')
    await fill('#taskEvidence', 'Comparison report from a local test fixture')
    const example = (await write('#saveTask')).selected
    await fill('#taskActor', 'check.flight')
    await $('#taskOrder').selectOption('recent')
    await chosen(example)
    await p.evaluate(() => {
      document.activeElement?.blur()
      document.querySelector('#message').hidden = true
      document.querySelector('#taskRows').scrollTop = 0
      window.scrollTo(0, 0)
      document.querySelector('#taskSync').prepend('Sample workspace · ')
    })
    await p.screenshot({ path: imagePath })
  }
  await fill('#taskActor', '')
  await click('[data-tab="packages"]')
  await click('[data-id="G13"]')
  await click('#detail [data-task-create="G13"]')
  await fill('#taskBy', 'fresh-worker')
  await fill('#taskTitle', 'Check a new task from the package inspector')
  await $('select[data-pick="requires"]').selectOption(prior)
  const fresh = (await write('#saveTask')).selected
  assert.deepEqual((await task(fresh)).links, ['G13'])
  assert.deepEqual((await task(fresh)).requires, [prior])
  assert.ok((await task(fresh)).waiting.length)
  assert.equal(await $('#taskActor').inputValue(), 'fresh-worker')
  await click(act('edit'))
  await fill('#taskPaths', '../rejected')
  await write('#saveTask', p, 400)
  await p.waitForSelector('#taskError:visible')
  assert.equal(await $('#taskPaths').inputValue(), '../rejected')
  await fill('#taskPaths', 'crates/isolated-test')
  await write('#saveTask')
  assert.deepEqual((await task(fresh)).paths, ['crates/isolated-test'])
  console.log('First-time identity, package creation, prerequisite and path error recovery passed')
  await p.setViewportSize({ width: 390, height: 844 })
  for (const tab of ['tasks', 'packages', 'requirements', 'modules']) {
    await click('[data-tab="' + tab + '"]')
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      tab + ' overflows',
    )
  }
  await click('[data-tab="tasks"]')
  await click('#addTask')
  assert.ok(
    await p.evaluate(
      () =>
        document.querySelector('#taskDialog').scrollWidth <=
        document.querySelector('#taskDialog').clientWidth,
    ),
  )
  await click('#cancelTask')
  const offline = await ctx.newPage()
  offline.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push('Live request from offline file')
  })
  await offline.goto(pathToFileURL(staticPath).href + '#tasks')
  assert.equal(await offline.locator('#addTask').count(), 0)
  assert.equal(await offline.locator('#taskActor').count(), 0)
  assert.equal(await offline.locator('#tasks').isVisible(), true)
  assert.deepEqual(errors, [])
  console.log('Mobile layout, escaping and snapshot isolation passed')
} finally {
  await browser.close()
}
