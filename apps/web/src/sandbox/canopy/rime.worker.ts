import { freeze } from './rime.ts'

const host = self as unknown as { postMessage(m: Uint8Array, transfer: Transferable[]): void }
const texels = freeze()
host.postMessage(texels, [texels.buffer])
