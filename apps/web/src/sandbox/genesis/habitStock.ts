// Production replaces this module with the stock species profiles. Only
// the first forest worker in a visit needs to expand the table.
export type SpeciesStock = { world: number; data: string }
export const speciesStock: SpeciesStock | undefined = undefined
