/// <reference lib="webworker" />
import { chartCoast } from './coast.ts'
import { closedLakes, type Lake } from './lake.ts'

export type CoastRequest = { id: number; land: Parameters<typeof chartCoast>[0] | undefined; mean: number; gravity: number; wind: [number, number] }
export type CoastResult = { id: number; rows: number; cells: Float32Array; lakes: Lake[] }

// A new chart supplies land, sea level and gravity together. The vertex
// packet can be released once the fixed parts of the survey are ready.
let chart: ReturnType<typeof chartCoast> | undefined,
  lakes: Lake[] = []
self.onmessage = ({ data }: MessageEvent<CoastRequest>) => {
  if (data.land) {
    lakes = closedLakes(data.land, data.mean)
    chart = chartCoast(data.land, data.mean, data.gravity)
  }
  if (!chart) return
  const { rows, cells } = chart(data.wind)
  self.postMessage({ id: data.id, rows, cells, lakes } satisfies CoastResult, [cells.buffer as ArrayBuffer])
}
