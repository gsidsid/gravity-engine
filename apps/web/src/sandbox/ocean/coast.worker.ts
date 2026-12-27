/// <reference lib="webworker" />
import { surveyCoast } from './coast'

export type CoastRequest = { id: number; land: Parameters<typeof surveyCoast>[0] | undefined; mean: number; gravity: number; wind: [number, number] }
export type CoastResult = { id: number; rows: number; cells: Float32Array }

// The land and what no wind changes stay here between two winds.
let land: CoastRequest['land'], open: Float32Array | undefined
self.onmessage = ({ data }: MessageEvent<CoastRequest>) => {
  if (data.land) {
    land = data.land
    open = undefined
  }
  if (!land) return
  const { rows, cells, open: known } = surveyCoast(land, data.mean, data.gravity, data.wind, open)
  open = known
  self.postMessage({ id: data.id, rows, cells } satisfies CoastResult, [cells.buffer as ArrayBuffer])
}
