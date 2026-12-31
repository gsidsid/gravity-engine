// A local window for the same WebGPU client, with no privileged page bridge.
const { app, BrowserWindow, dialog } = require('electron')

const entry = new URL(process.argv[2])
if (!entry.port || entry.href !== `http://127.0.0.1:${entry.port}/sandbox.html`) {
  throw Error('Expected the loopback flight address')
}

app.setName('Gravity Engine')
app.on('window-all-closed', () => app.quit())
app.whenReady().then(async () => {
  const flight = new BrowserWindow({
    title: 'Gravity Engine',
    width: 1440,
    height: 900,
    backgroundColor: '#080d14',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  const page = flight.webContents
  page.setWindowOpenHandler(() => ({ action: 'deny' }))
  page.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== entry.origin) event.preventDefault()
  })
  page.session.setPermissionRequestHandler((_, __, respond) => respond(false))
  page.session.setPermissionCheckHandler(() => false)
  page.session.webRequest.onBeforeRequest(({ url }, decide) => {
    const resource = new URL(url)
    decide({ cancel: resource.origin !== entry.origin && resource.protocol !== 'data:' })
  })
  page.on('render-process-gone', (_, details) => {
    if (details.reason === 'clean-exit') return
    dialog.showErrorBox('Flight stopped', `Renderer stopped (${details.reason}). Relaunch the sandbox to retry.`)
    app.exit(1)
  })
  await flight.loadURL(entry.href)
}).catch(error => {
  dialog.showErrorBox('Cannot open flight', error.message)
  app.exit(1)
})
