import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { once } from 'node:events'

const start = performance.now()
const operation = process.argv[2] ?? 'timer'
const input = operation === 'probe' ? '' : readFileSync(0, 'utf8')
if (!['timer', 'probe', 'orbit', 'flight'].includes(operation) || input.length > 4 * 1024 ** 2)
  throw Error('expected timer, probe or orbit with bounded input')
const load = (file) =>
  readFileSync(
    process.env.GRAVITY_PKG
      ? process.env.GRAVITY_PKG + '/' + file
      : new URL('../src/pkg/' + file, import.meta.url),
  )
const js = load('gravity.js'),
  wasm = load('gravity_bg.wasm')
const hash = (data) => createHash('sha256').update(data).digest('hex')
const worker = `
  import init,* as api from './gravity.js';
  onmessage = async ({data:{operation,input}})=>{
    try {
      let start=performance.now(), bridge=await init(), ready=performance.now();
      let response=operation==='probe'?api.probe():api[operation](input);
      postMessage({response,setup_ms:ready-start,run_ms:performance.now()-ready,heap_bytes:bridge.memory.buffer.byteLength});
    } catch (error) { postMessage({error:String(error)}) }
  }`
const files = new Map([
  ['/', ['text/html', '<!doctype html><title>Gravity worker</title>']],
  ['/worker.js', ['text/javascript', worker]],
  ['/gravity.js', ['text/javascript', js]],
  ['/gravity_bg.wasm', ['application/wasm', wasm]],
])
const server = createServer(({ url }, res) => {
  const file = files.get(url)
  if (!file) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': file[0], 'Cache-Control': 'no-store' }).end(file[1])
})
let browser
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port)
  const { response, error, ...timing } = await page.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const w = new Worker('/worker.js', { type: 'module' })
        const timeout = setTimeout(() => {
          w.terminate()
          reject(Error('worker timeout'))
        }, 6500)
        w.onmessage = ({ data }) => {
          clearTimeout(timeout)
          w.terminate()
          resolve(data)
        }
        w.onerror = (event) => reject(Error(event.message))
        w.postMessage(data)
      }),
    { operation, input },
  )
  if (error) throw Error(error)
  if (hash(load('gravity.js')) !== hash(js) || hash(load('gravity_bg.wasm')) !== hash(wasm))
    throw Error('worker build changed during probe')
  const result = JSON.parse(response)
  console.error(
    JSON.stringify({
      operation,
      browser: browser.version(),
      ...timing,
      total_ms: performance.now() - start,
      wasm_bytes: wasm.length,
      gzip_bytes: gzipSync(wasm, { level: 1 }).length,
      wasm_sha256: hash(wasm),
      input_sha256: hash(input),
    }),
  )
  console.log(JSON.stringify(result))
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
} finally {
  await browser?.close()
  server.close()
}
