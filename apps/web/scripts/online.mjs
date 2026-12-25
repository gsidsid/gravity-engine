import { runBrowser } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

await runBrowser(
  async ({ page: a, url, browser }) => {
    assert.equal(url, 'http://127.0.0.1:5173', 'relay probe needs port 5173')
    const b = await browser.newPage()
    const by = (page, name) => page.getByRole('button', { name, exact: true })
    await Promise.all([a.goto(url + '/?online=alpha'), b.goto(url + '/?online=beta')])
    await Promise.all([a.getByText(/Available/).waitFor(), b.getByText(/Available/).waitFor()])
    await by(a, 'Claim').click()
    await b.getByText(/In use/).waitFor()
    assert(await by(b, 'Claim').isDisabled())
    await by(a, 'Run 4 s').click()
    await b.getByText(/Running/).waitFor()
    await by(b, 'Drain 5,000').click()
    await a.getByText(/Idle/).waitFor()
    await a.getByText('0 / 10,000', { exact: true }).waitFor()
    await b.reload()
    await b.getByText('0 / 10,000', { exact: true }).waitFor()
    await b.getByText(/In use/).waitFor()
    await a.screenshot({ path: 'artifacts/online.png' })
    await by(b, 'Refill').click()
    await a.getByText('10,000 / 10,000', { exact: true }).waitFor()
    const result = {
      browser: browser.version(),
      url,
      steps: ['claim', 'contention', 'run', 'drain', 'interrupt', 'resume', 'refill'],
    }
    console.log(result)
    writeFileSync('artifacts/online.json', JSON.stringify(result, null, 2))
  },
  { port: 5173 },
)
