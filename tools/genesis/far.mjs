// node far.mjs NAME QUERY 'JSON list of shots' [WIDTHxHEIGHT] : pictures of distant trees with the shaders of the game.
import { webGPUArgs } from '../../apps/web/scripts/gpu-observer.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../../', import.meta.url))
const lab = fileURLToPath(new URL('./far/', import.meta.url))
const need = createRequire(repo + 'apps/web/package.json')
const { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'))
const { chromium } = need('playwright')
const [, , name = 'far', query = '', list = '[]', size = '1200x675'] = process.argv
const [width, height] = size.split('x').map(Number)
if (!/^\d+x\d+$/.test(size) || ![width, height].every(n => Number.isSafeInteger(n) && n > 0)) throw Error('Expected positive WIDTHxHEIGHT')
const shots = JSON.parse(list)
if (!Array.isArray(shots) || !shots.length) throw Error('Expected one or more forest views')
for (const shot of shots) {
  const point = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)
  if (!/^[a-zA-Z0-9_.-]+$/.test(name + (shot.name ?? ''))) throw Error('Expected a plain output name')
  if (!point(shot.eye) || !point(shot.at)) throw Error('Expected eye and at vectors')
  if (![-1,0,1,2].includes(shot.only ?? -1)) throw Error('Use only 0, 1 or 2 to isolate a form')
  if (shot.frames !== undefined && (!Number.isSafeInteger(shot.frames) || shot.frames < 1)) throw Error('Expected positive frame count')
}
const site = new URLSearchParams(query)
if (shots.some(shot => shot.only >= 0)) site.set('study','1')
mkdirSync(repo + 'target/genesis', { recursive: true })
const server = await createServer({
  configFile: false,
  root: repo + 'apps/web',
  cacheDir: repo + 'target/genesis/vite',
  logLevel: 'error',
  resolve: { dedupe: ['@babylonjs/core'] },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'forest-comparison',
    configureServer(vite) {
      const page = readFileSync(lab + 'index.html', 'utf8')
        .replace('<title>', '<link rel="icon" href="data:,"><title>')
        .replace('./view.ts', '/@fs/' + lab + 'view.ts')
      vite.middlewares.use('/forest', (_request, response) => {
        response.setHeader('Content-Type', 'text/html')
        response.end(page)
      })
    },
  }],
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [repo] } },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    headless: !process.env.GRAVITY_HEADED,
    channel: process.env.GRAVITY_CHROME ? undefined : process.env.GRAVITY_BROWSER,
    ...(process.env.GRAVITY_CHROME && { executablePath: process.env.GRAVITY_CHROME }),
    args: webGPUArgs(),
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const said = new Set()
  page.on('console', (m) => {
    const fault = m.type() === 'error' && (m.text().match(/ERROR: .*/)?.[0] ?? (m.text().startsWith('BJS') ? '' : m.text()))
    if (fault && !said.has(fault)) console.log(fault.slice(0, 600))
    said.add(fault)
  })
  const failure = new Promise((_, reject) => {
    page.on('response', response => {
      if (response.status() >= 400) reject(Error(response.status() + ' ' + response.url()))
    })
    page.on('pageerror', reject)
    page.on('crash', () => reject(Error('GPU page crashed')))
  })
  await Promise.race([failure, page.goto(`http://127.0.0.1:${server.httpServer.address().port}/forest?${site}`)])
  await Promise.race([failure, page.waitForFunction(() => !!window.shoot, undefined, { timeout: 60000 })])
  for (const [i, shot] of shots.entries()) {
    const { png, info } = await Promise.race([failure, page.evaluate((s) => window.shoot(s), shot)])
    const file = `target/genesis/${name}${shot.name ?? i}.png`
    writeFileSync(repo + file, Buffer.from(png.slice(22), 'base64'))
    console.log(file, JSON.stringify(info))
  }
} finally {
  await browser?.close()
  await server.close()
}
