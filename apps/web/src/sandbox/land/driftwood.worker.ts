import { harvest, type Harvest, type Order } from './driftwood.ts'

// One survey, nearest beds first. The owner may already have evaluated a
// few under a fast-moving craft, and can discard their duplicate results.
self.onmessage = ({ data }: MessageEvent<Order>) => {
  const grow = harvest(data.data), batch: Harvest[] = []
  const { beds, x, z } = data
  const at = Array.from({ length: beds.length / 3 }, (_, i) => i)
  const distance = (i: number) => (beds[i * 3] - x) ** 2 + (beds[i * 3 + 1] - z) ** 2
  at.sort((a, b) => distance(a) - distance(b))
  for (let j = 0; j < at.length; j++) {
    const i = at[j], k = i * 3
    batch.push({ i, plants: grow({ x: beds[k], z: beds[k + 1], half: beds[k + 2] }) })
    if (batch.length === 64 || j + 1 === at.length) {
      self.postMessage(batch, { transfer: batch.map((b) => b.plants.buffer) })
      batch.length = 0
    }
  }
  self.close()
}
