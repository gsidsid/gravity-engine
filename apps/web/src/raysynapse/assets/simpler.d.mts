// The portion of the RaySynapse asset importer used by the flight detail worker.
export const simplifierReady: Promise<unknown>
export function simplerLevels(
  vertex: Float32Array,
  indices: Uint16Array | Uint32Array,
  first: number,
  options: { held: Uint8Array; flags?: 'Permissive'[]; ratio?: number; firstRatio?: number; weight?: number },
): { index: Uint32Array; error: number }[]
