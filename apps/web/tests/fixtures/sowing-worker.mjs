// Provide only the browser message envelope. The handler, channel endpoints
// and transferable plant buffers are the ones used by the flight renderer.
import { parentPort } from 'node:worker_threads'

globalThis.self = {
  postMessage(data, options) {
    parentPort.postMessage(data, options?.transfer)
  },
}
await import('../../src/sandbox/land/sowing.worker.ts')
parentPort.on('message', data => self.onmessage({ data }))
