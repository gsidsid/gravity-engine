/// <reference lib="webworker" />
import type { WorldKey } from '../simulation/worlds'
import { passenger } from '../view/passenger'
import { portTheme } from '../berths/reserve'
import { pieceName, pieces } from '../simulation/pieces'
import { skyline, type Block } from './skyline'

// The hash of all that shapes a port is in the name of this file.
const kept = pieces('skyline', import.meta.env?.PROD ? self.location.pathname : '')
self.onmessage = async ({ data: world }: MessageEvent<WorldKey>) => {
  // Every seed has the same port.
  const name = pieceName({ theme: world.theme, seed: 0, port: true }, 'skyline')
  // The upper gates are above the original skyline. Seat them before
  // the rest of the worker's assembly so U1 and U2 are usable on arrival.
  const gate = passenger(portTheme(world.theme))
  self.postMessage({ gate }, { transfer: Object.values(gate).map(a => a.buffer as ArrayBuffer) })
  let blocks = await kept.take<Block[]>(name)
  if (!blocks) {
    blocks = skyline(world.theme)
    await kept.keep(name, blocks)
  }
  self.postMessage(blocks, {
    transfer: blocks.flatMap((b) => Object.values(b).map((a) => a.buffer as ArrayBuffer)),
  })
}
