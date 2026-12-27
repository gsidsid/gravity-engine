// A fresh instance prevents one port's plan from retaining the next.
import { workerData } from 'node:worker_threads'
import { preparePort } from './releaseRoads.ts'

await preparePort(workerData.root, workerData.revision, workerData.coverage)
