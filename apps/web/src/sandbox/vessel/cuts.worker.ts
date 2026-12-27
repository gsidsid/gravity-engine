/// <reference lib="webworker" />
import { finish } from '../view/slices.ts'
import { cutHull, type Cuts } from './cuts.ts'

// Run the exact same fracture and interior geometry as an immediate impact.
// The index lists share one backing store to avoid cloning a million numbers.
self.onmessage = ({ data }: MessageEvent<Parameters<typeof cutHull>>) => {
  const { data: vertices, skin, lining, caps } = finish(cutHull(...data))
  const chunks = [...skin.flat(), ...lining.flat(), ...caps.map(cap => cap.index)]
  const indices = new Uint32Array(chunks.reduce((total, list) => total + list.length, 0))
  let offset = 0
  function store(list: ArrayLike<number>) {
    const from = offset
    indices.set(list, from)
    offset += list.length
    return indices.subarray(from, offset)
  }
  const cuts: Cuts = {
    data: vertices,
    skin: skin.map(row => row.map(store)),
    lining: lining.map(row => row.map(store)),
    caps: caps.map(cap => ({ ...cap, index: store(cap.index) })),
  }
  self.postMessage(cuts, {
    transfer: [indices.buffer, ...Object.values(vertices).map(a => a.buffer as ArrayBuffer)],
  })
}
