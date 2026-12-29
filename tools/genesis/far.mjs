// node far.mjs NAME QUERY 'JSON list of shots' [WIDTHxHEIGHT] : pictures of distant trees with the shaders of the game.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../../', import.meta.url))
const need = createRequire(repo + 'apps/web/package.json')
const { createServer } = await import(need.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js'))
const { chromium } = need('playwright')
const [, , name = 'far', query = '', list = '[]', size = '1200x675'] = process.argv
const [width, height] = size.split('x').map(Number)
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
      const page = readFileSync(repo + 'tools/genesis/far/index.html', 'utf8')
        .replace('<title>', '<link rel="icon" href="data:,"><title>')
        .replace('./view.ts', '/@fs/' + repo + 'tools/genesis/far/view.ts')
      vite.middlewares.use('/forest', (_request, response) => {
        response.setHeader('Content-Type', 'text/html')
        response.end(page)
      })
    },
  }],
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [repo] } },
})
await server.listen()
const browser = await chromium.launch({
  headless: !process.env.GRAVITY_HEADED,
  channel: process.env.GRAVITY_CHROME ? undefined : process.env.GRAVITY_BROWSER,
  ...(process.env.GRAVITY_CHROME && { executablePath: process.env.GRAVITY_CHROME }),
  args: process.env.GRAVITY_SOFTWARE
    ? ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader']
    : ['--enable-gpu'],
})
try {
  const page = await browser.newPage({ viewport: { width, height } })
  const said = new Set()
  page.on('console', (m) => {
    const fault = m.type() === 'error' && (m.text().match(/ERROR: .*/)?.[0] ?? (m.text().startsWith('BJS') ? '' : m.text()))
    if (fault && !said.has(fault)) console.log(fault.slice(0, 600))
    said.add(fault)
  })
  const failure = new Promise((_, reject) => {
    page.on('pageerror', reject)
    page.on('crash', () => reject(Error('GPU page crashed')))
  })
  await Promise.race([failure, page.goto(`http://127.0.0.1:${server.httpServer.address().port}/forest?${query}`)])
  await Promise.race([failure, page.waitForFunction(() => window.shoot, undefined, { timeout: 60000 })])
  for (const [i, shot] of JSON.parse(list).entries()) {
    const { png, info } = await Promise.race([failure, page.evaluate((s) => window.shoot(s), shot)])
    const file = `target/genesis/${name}${shot.name ?? i}.png`
    writeFileSync(repo + file, Buffer.from(png.slice(22), 'base64'))
    console.log(file, JSON.stringify(info))
  }
} finally {
  await browser.close()
  await server.close()
}
