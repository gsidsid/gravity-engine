
// This observer is appended by the isolated launch test, never packaged.
const { setTimeout: wait } = require('timers/promises')
const assert = require('node:assert/strict')
setTimeout(() => { console.error('Desktop launch timed out'); app.exit(1) }, 525000).unref()
app.on('browser-window-created', (_, win) => {
  const page = win.webContents
  const errors = []
  page.on('console-message', (_, detail) => {
    if (detail.level === 'error') errors.push(detail.message.slice(0, 230))
  })
  async function until(expression, label) {
    for (let t = 0; t < 560; t++) {
      const value = await page.executeJavaScript(expression)
      if (value) return value
      if (t % 40 === 20) console.log('waiting', label, await page.executeJavaScript("document.body.innerText.slice(0,240)"), errors.slice(0, 3))
      await wait(350)
    }
    throw Error('No ' + label)
  }
  async function check() {
    const initial = await page.executeJavaScript("[location.href, window.isSecureContext, !!navigator.gpu, typeof require, typeof process]")
    console.log('Window', initial, app.getGPUFeatureStatus())
    assert.deepEqual(initial, [entry.href, true, true, 'undefined', 'undefined'])
    await until("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Start flight'&&!b.disabled)", 'flight menu')
    console.log('Start flight ready')
    await win.loadURL(entry.href + '?flight=station')
    await until("document.querySelector('#space')?.dataset.state === 'ready'", 'station scene')
    const output = await page.executeJavaScript("[document.querySelector('main').dataset.mission, document.querySelector('#space').dataset.graphics]")
    console.log('Ready', output, await page.executeJavaScript("navigator.gpu.requestAdapter().then(a=>a&&[a.info.vendor,a.info.architecture,a.info.description,a.info.isFallbackAdapter])"))
    assert.equal(output[1], 'webgpu')
    const clock = "Number(document.querySelector('main').dataset.clock)"
    const before = await page.executeJavaScript(clock)
    win.focus()
    page.focus()
    await wait(350)
    page.sendInputEvent({ type: 'keyDown', keyCode: 'Space' })
    page.sendInputEvent({ type: 'keyUp', keyCode: 'Space' })
    await until(clock + ' > ' + (before + .1), 'time after keypress')
    console.log('Flight advanced', before, 'to', await page.executeJavaScript(clock), errors.slice(0, 3))
    assert.equal(errors.length, 0)
    for (const name of ['forest','dustport&stand=C4']) {
      const start = Date.now()
      await win.loadURL(entry.href + '?flight=' + name)
      await until("document.querySelector('#space')?.dataset.state === 'ready'", name)
      const adapter = await page.executeJavaScript("navigator.gpu.requestAdapter().then(a=>a&&[a.info.vendor,a.info.isFallbackAdapter])")
      assert.deepEqual(adapter, ['apple', false])
      const output = await page.executeJavaScript("[document.querySelector('main').dataset.mission, document.querySelector('#space').dataset.graphics]")
      assert.equal(output[1], 'webgpu')
      const first = await page.executeJavaScript(clock)
      const ready = Date.now()-start
      page.focus()
      await wait(300)
      page.sendInputEvent({ type: 'keyDown', keyCode: 'Space' })
      page.sendInputEvent({ type: 'keyUp', keyCode: 'Space' })
      await until(clock + ' > ' + (first + .1), 'time after keypress in ' + name)
      console.log('Flight ready', name, ready, 'ms', output,'clock',first, 'to', await page.executeJavaScript(clock))
      assert.equal(errors.length, 0)
    }
    win.close()
  }
  page.once('did-finish-load', () => check().catch(err => {
    console.error(err, errors.slice(0, 3)); app.exit(1)
  }))
})
