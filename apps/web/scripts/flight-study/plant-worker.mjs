// Stand-in for the end of the joining worker's survey. No persistent
// crown atlas, climate array, or tree copies are required by prepare().
import { parentPort, workerData } from 'node:worker_threads'
import { buffers, prepareFloor } from '../../src/sandbox/land/plantingLane.ts'
const build = prepareFloor(workerData)
parentPort.on('message', job => {
  const start = performance.now()
  const packet = build(job)
  packet.workerMs = performance.now() - start
  parentPort.postMessage(packet, buffers(packet))
})
parentPort.postMessage({ ready: true })
