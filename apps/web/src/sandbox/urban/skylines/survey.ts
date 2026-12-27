import commissions from '../commissions.json' with { type: 'json' }

// Half X, half Z and roof height in metres. The reserved plaza lies beyond
// the six building lines. The seventh entry belongs to the old city spire.
export const landmarkSizes: readonly (readonly [number,number,number])[] =
  commissions.slice(0,6) as [number,number,number][]
