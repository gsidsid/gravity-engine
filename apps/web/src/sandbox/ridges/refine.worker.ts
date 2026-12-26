import { reconstruct, type Survey } from './surface.ts'
self.onmessage = ({ data }: MessageEvent<Survey>) => {
  const result = reconstruct(data)
  self.postMessage(result, {
    transfer: result ? Object.values(result).map((v) => v.buffer as ArrayBuffer) : [],
  })
}
