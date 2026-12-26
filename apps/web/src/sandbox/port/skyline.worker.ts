/// <reference lib="webworker" />
import type { WorldKey } from '../simulation/worlds'
import { pieceName, pieces } from '../simulation/pieces'
import { skyline, type Block } from './skyline'

// The hash of all that shapes a port is in the name of this file.
const kept = pieces('skyline', import.meta.env?.PROD ? self.location.pathname : '')
self.onmessage = async ({ data: world }: MessageEvent<WorldKey>) => {
  // Every seed has the same port.
  const name = pieceName({ theme: world.theme, seed: 0, port: true }, 'skyline')
  let blocks = await kept.take<Block[]>(name)
  if (!blocks) {
    blocks = skyline(world.theme)
    await kept.keep(name, blocks)
  }
  self.postMessage(blocks, {
    transfer: blocks.flatMap((b) => Object.values(b).map((a) => a.buffer as ArrayBuffer)),
  })
}
