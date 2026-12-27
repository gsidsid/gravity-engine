import { harvest, type Harvest, type Order } from './driftwood.ts'

// One survey, nearest beds first. The owner may already have evaluated a
// few under a fast-moving craft, and can discard their duplicate results.
self.onmessage = ({ data }: MessageEvent<Order>) => {
  const grow = harvest(data.data), batch: Harvest[] = []
  for (let i = 0; i < data.beds.length; i++) {
    batch.push({ i, plants: grow(data.beds[i]) })
    if (batch.length === 64 || i + 1 === data.beds.length) {
      self.postMessage(batch, { transfer: batch.map((b) => b.plants.buffer) })
      batch.length = 0
    }
  }
  self.close()
}
