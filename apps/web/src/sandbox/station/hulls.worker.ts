/// <reference lib="webworker" />
import { buildHulls } from './hulls'

// The dock and the ring arrive together. The renderer owns all the buffers
// after this one transfer. No hull data is downloaded or cached separately.
const hulls = buildHulls()
self.postMessage(hulls, {
  transfer: Object.values(hulls).flatMap(hull => Object.values(hull).map(array => array.buffer)),
})
